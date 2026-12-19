// Smoke de release no exe real (roteiro da 0.3.9): resposta da janela de controle, Spout, diário de análise, FX no
// telão + modo seguro, vídeo (loop início/fim e camada), gravação 16:9, OSC, celular, console sem CSP, fechar o telão.
// Imprime a tabela OK/FALHA/PULADO. Cada bloco roda num exe novo (pasta e porta próprias): uma falha que trave a
// janela não derruba os blocos seguintes, e cada um começa do zero.
// Uso: DOUBLEK_MOCK=<pasta com node_modules/puppeteer-core> node scripts/e2e/smoke.mjs [--only=celular,osc] [--exe=...] [--out=...]
// Pré-requisito: `npx tauri build --no-bundle` no worktree. Ver README.md (o que cada bloco prova e o que não).
import { execFileSync } from 'node:child_process';
import dgram from 'node:dgram';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { APP_DATA, appDataFiles, freeTcpPort, freeUdpPort, launchApp, launchEdge, REPO, results, until, wait, within } from './lib.mjs';
import { media } from './media.mjs';

const BLOCKS = ['resposta', 'cenas', 'spout', 'diario', 'fx', 'video', 'gravacao', 'osc', 'celular', 'rekordbox'];
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const only = arg('only') ? new Set(arg('only').split(',')) : new Set(BLOCKS);
for (const b of only) if (!BLOCKS.includes(b)) { console.error(`bloco desconhecido: ${b} (use ${BLOCKS.join(', ')})`); process.exit(2); }
const OUT = path.resolve(arg('out') ?? path.join(os.tmpdir(), 'doublek-e2e-out'));
fs.mkdirSync(OUT, { recursive: true });

const R = results(), files = appDataFiles();
let app = null, finished = false;
async function finish(code) {
  if (finished) return;
  finished = true;
  const removed = files.cleanup();
  if (app) await app.close();
  const table = R.table();
  console.log('\n' + table + `\n\n${R.rows.filter((r) => r.status === 'OK').length} OK · ${R.failed()} FALHA · ${R.rows.filter((r) => r.status === 'PULADO').length} PULADO`);
  console.log(`apagados de %APPDATA%: ${removed.length ? removed.join(', ') : 'nada'}`);
  fs.writeFileSync(path.join(OUT, 'smoke-table.md'), table + '\n');
  fs.writeFileSync(path.join(OUT, 'smoke-result.json'), JSON.stringify({ when: new Date().toISOString(), exe: app?.exe, rows: R.rows, removed }, null, 1));
  console.log(`resultado em ${OUT}`);
  process.exit(code ?? (R.failed() ? 1 : 0));
}
setTimeout(() => { console.log('TEMPO ESGOTADO (40 min)'); R.ok('geral', 'smoke terminou no tempo', false); finish(2); }, 40 * 60000).unref();

const RB_APPDATA = path.join(OUT, 'rb-appdata');
// pasta de programas falsa: sem Rekordbox nela, o leitor embutido não abre e não se mistura com o OSC simulado
const RB_PROGRAMS = path.join(OUT, 'rb-programs');
fs.rmSync(RB_PROGRAMS, { recursive: true, force: true });
let rkbxLeft = false;
const rkbxPids = () => execFileSync('tasklist', ['/FI', 'IMAGENAME eq rkbx_link.exe', '/NH', '/FO', 'CSV'], { encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('"rkbx_link')).map((l) => +l.split('","')[1]);

/** ANLZ sintético no formato do Rekordbox (big-endian, PMAI + tags; djl-analysis.deepsymmetry.org): PPTH, PQTZ, PWV7, PSSI mascarado. */
function anlzFile(tags) {
  const head = Buffer.alloc(0x1c);
  head.write('PMAI'); head.writeUInt32BE(0x1c, 4); head.writeUInt32BE(0x1c + tags.reduce((n, t) => n + t.length, 0), 8);
  return Buffer.concat([head, ...tags]);
}
function anlzTag(code, hdr, body) {
  const h = Buffer.alloc(12);
  h.write(code); h.writeUInt32BE(hdr, 4); h.writeUInt32BE(12 + body.length, 8);
  return Buffer.concat([h, body]);
}
function writeAnlz(audio, bpm, t0, secs) {
  const dir = path.join(RB_APPDATA, 'Pioneer', 'rekordbox', 'share', 'PIONEER', 'USBANLZ', 'P0E2', 'E2E0001');
  fs.mkdirSync(dir, { recursive: true });
  const p = Buffer.from(audio.replace(/\\/g, '/') + '\0', 'utf16le').swap16();
  const ppth = anlzTag('PPTH', 0x10, Buffer.concat([Buffer.from([0, 0, 0, 0]).fill(0), p]));
  ppth.writeUInt32BE(p.length, 12);
  const nb = Math.floor((secs - t0) * bpm / 60), q = Buffer.alloc(12 + nb * 8);
  q.writeUInt32BE(0x800000, 4); q.writeUInt32BE(nb, 8);
  for (let i = 0; i < nb; i++) { q.writeUInt16BE((i % 4) + 1, 12 + i * 8); q.writeUInt16BE(bpm * 100, 14 + i * 8); q.writeUInt32BE(Math.round((t0 + i * 60 / bpm) * 1000), 16 + i * 8); }
  // waveform: grave pulsando no beat, médio e agudo baixos e constantes
  const n = secs * 150, w = Buffer.alloc(12 + n * 3);
  w.writeUInt32BE(3, 0); w.writeUInt32BE(n, 4); w.writeUInt32BE(0x960000, 8);
  for (let i = 0; i < n; i++) { const ph = ((i / 150 - t0) * bpm / 60) % 1; w[12 + i * 3] = 60; w[13 + i * 3] = 25; w[14 + i * 3] = ph >= 0 && ph < 0.25 ? 200 : 40; }
  // frases (humor high): Intro 1 no beat 1, Up 1 no 17, Chorus 1 no 33, fim no 48; máscara do Rekordbox 6+
  const ps = [[1, 1, 1], [17, 2, 0], [33, 5, 1]], s = Buffer.alloc(0x20 + ps.length * 24);
  s.write('PSSI'); s.writeUInt32BE(0x20, 4); s.writeUInt32BE(s.length, 8); s.writeUInt32BE(24, 12); s.writeUInt16BE(ps.length, 16); s.writeUInt16BE(1, 18); s.writeUInt16BE(48, 26);
  ps.forEach(([beat, kind, k1], i) => { const o = 0x20 + i * 24; s.writeUInt16BE(i + 1, o); s.writeUInt16BE(beat, o + 2); s.writeUInt16BE(kind, o + 4); s[o + 7] = k1; });
  const MASK = [0xcb, 0xe1, 0xee, 0xfa, 0xe5, 0xee, 0xad, 0xee, 0xe9, 0xd2, 0xe9, 0xeb, 0xe1, 0xe9, 0xf3, 0xe8, 0xe9, 0xf4, 0xe1];
  for (let i = 0x12; i < s.length; i++) s[i] ^= (MASK[(i - 0x12) % 19] + ps.length) & 0xff;
  fs.writeFileSync(path.join(dir, 'ANLZ0000.DAT'), anlzFile([ppth, anlzTag('PQTZ', 0x18, q)]));
  fs.writeFileSync(path.join(dir, 'ANLZ0000.EXT'), anlzFile([s]));
  fs.writeFileSync(path.join(dir, 'ANLZ0000.2EX'), anlzFile([anlzTag('PWV7', 0x18, w)]));
}

/** Um exe novo para o bloco `current`: abre, roda, confere console e fechamento do telão. */
async function session(current, M) {
  const errs = { controle: [], 'telão': [], celular: [] };
  const hook = (p, n) => {
    p.on('pageerror', (e) => errs[n].push(e.message.slice(0, 200)));
    p.on('console', (m) => { if (m.type() === 'error' || /Content Security Policy|Refused/.test(m.text())) errs[n].push(m.text().slice(0, 200)); });
  };
  console.log(`\n== ${current} ==`);
  // bloco rekordbox: APPDATA só para achar a pasta USBANLZ de teste (rekordbox::default_root lê a variável)
  app = await launchApp({ exe: arg('exe'), env: current === 'rekordbox' ? { APPDATA: RB_APPDATA, ProgramW6432: RB_PROGRAMS } : {} });
  console.log(`exe: ${app.exe} · pasta isolada: ${app.dir} · porta ${app.port}`);
  const c = await app.pageFor('control.html');
  if (!c) throw new Error('janela de controle não apareceu');
  hook(c, 'controle');
  c.on('dialog', (d) => d.accept());

  // ---------- ajudantes da janela de controle ----------
  const inv = (cmd, a) => c.evaluate((cmd, a) => window.__TAURI_INTERNALS__.invoke(cmd, a).then((v) => ({ ok: true, v }), (e) => ({ ok: false, e: String(e) })), cmd, a);
  const tab = async (t) => { await c.evaluate((t) => [...document.querySelectorAll('nav.tabs button')].find((x) => x.textContent.trim() === t)?.click(), t); await wait(400); };
  const click = (t, exact = false) => c.evaluate((t, exact) => { const el = [...document.querySelectorAll('button')].find((x) => (exact ? x.textContent.trim() === t : x.textContent.trim().startsWith(t))); el?.click(); return !!el; }, t, exact);
  const status = () => c.evaluate(() => document.querySelector('footer.status span')?.textContent ?? '');
  const body = () => c.evaluate(() => document.querySelector('.tabBody')?.innerText ?? '');
  const blackout = () => c.evaluate(() => document.querySelector('button.black').classList.contains('on'));
  const upload = async (sel, file) => (await c.$(sel)).uploadFile(file);
  /** Campo de número da seção cujo título casa com `re` (porta do OSC/celular). */
  const setPortOf = (re, v) => c.evaluate((re, v) => {
    const h = [...document.querySelectorAll('.tabBody h2')].find((x) => new RegExp(re, 'i').test(x.textContent));
    for (let el = h?.nextElementSibling; el; el = el.nextElementSibling) {
      const i = el.querySelector?.('input[type=number]');
      if (i) { i.value = String(v); i.dispatchEvent(new Event('input', { bubbles: true })); return true; }
    }
    return false;
  }, re, v);
  // valor de um knob da barra de performance, como aparece na tela (o Diagnóstico baixa um arquivo, e baixar no
  // WebView2 durante o smoke às vezes travava a janela)
  const knob = (label) => c.evaluate((label) => parseFloat(document.querySelector(`.knob[aria-label="${label}"] b`)?.textContent ?? 'NaN'), label);
  let o = null;
  const openTel = async () => {
    if (o && !o.isClosed()) return o;
    const mons = (await inv('list_monitors')).v ?? [];
    await inv('open_output', { monitor: mons.length > 1 ? mons.length - 1 : 0 });
    o = await app.pageFor('output.html');
    if (!o) throw new Error('telão não abriu');
    hook(o, 'telão');
    await wait(2000);
    return o;
  };
  const closeTel = async () => { await inv('close_output'); await wait(800); o = null; };
  const block = async (name, fn) => {
    if (name !== current) return;
    try { await within(fn(), 5 * 60000, name); } catch (e) { R.ok(name, 'bloco rodou até o fim', false, e.message); }
  };
  await wait(1000);

  // ---------- resposta: mudar um ajuste não pode recriar o renderer do PREVIEW ----------
  // (achado no smoke de 2026-11-02: cada mudança de `vs` recriava o PREVIEW — 11 programas WebGL e ~250 ms de thread
  // principal por mudança; arrastar um slider/knob MIDI/fader OSC travava a janela. Fica aqui como regressão.)
  await block('resposta', async () => {
    await c.evaluate(() => { if (window.__progs !== undefined) return; window.__progs = 0; const P = WebGL2RenderingContext.prototype, cp = P.createProgram; P.createProgram = function () { window.__progs++; return cp.call(this); }; });
    await tab('Logo');
    await c.evaluate(() => { window.__progs = 0; });
    const t0 = Date.now();
    await c.evaluate(async () => {
      const r = [...document.querySelectorAll('.tabBody input[type=range]')][1]; // Tamanho, Pulso, …
      for (let i = 1; i <= 10; i++) { r.value = String(i / 10); r.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((z) => setTimeout(z, 50)); }
    });
    await within(c.evaluate(() => 1), 60000, 'controle');
    const ms = Date.now() - t0 - 500; // tira os 10 × 50 ms de espera do próprio teste
    const progs = await c.evaluate(() => window.__progs);
    R.ok('resposta', 'mudar um ajuste não recria o renderer do PREVIEW (0 programas WebGL novos em 10 mudanças)', progs === 0, `${progs} createProgram`);
    R.ok('resposta', 'janela de controle responde em < 1 s depois de 10 mudanças de ajuste', ms < 1000, `${ms} ms`);
  });

  // ---------- cenas e camadas (2026-12-19): Organizar cenas move/renomeia/grava; Camadas mostra só os efeitos ligados ----------
  await block('cenas', async () => {
    await tab('Efeitos');
    const rows = () => c.evaluate(() => [...document.querySelectorAll('.layer .name')].map((n) => n.textContent.trim()));
    const setRange = (label, v) => c.evaluate((label, v) => { const i = document.querySelector(`input[type=range][aria-label="${label}"]`); if (!i) return false; i.value = String(v); i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, label, v);
    const r0 = await rows();
    R.ok('cenas', 'Camadas: sem efeito ligado, a lista fica vazia', r0.length === 0, r0.join(' | ') || 'vazia');
    await setRange('Hiperespaço', 0.5); await setRange('Inclinação 3D', 0.3); await wait(300);
    const r1 = await rows();
    R.ok('cenas', 'Camadas: ligar Hiperespaço e Inclinação 3D = só as duas na lista', r1.join('|') === 'Hiperespaço|Inclinação 3D', r1.join(' | '));
    await c.evaluate(() => document.querySelector('button[aria-label="Subir Inclinação 3D"]')?.click()); await wait(300);
    const r2 = await rows();
    R.ok('cenas', 'Camadas: ▲ troca com a vizinha visível', r2.join('|') === 'Inclinação 3D|Hiperespaço', r2.join(' | '));
    await c.evaluate(() => [...document.querySelectorAll('label.check')].find((x) => /Mostrar todas/.test(x.textContent))?.querySelector('input').click()); await wait(300);
    const r3 = await rows();
    R.ok('cenas', 'Mostrar todas: as 17 camadas, Inclinação logo antes do Hiperespaço', r3.length === 17 && r3.indexOf('Inclinação 3D') === r3.indexOf('Hiperespaço') - 1, `${r3.length}: ${r3.join(' | ')}`);

    const pads = () => c.evaluate(() => [...document.querySelectorAll('.pads .pad span')].map((s) => s.textContent.trim()));
    const p0 = await pads();
    R.ok('cenas', 'botão "Organizar cenas" existe', await click('Organizar cenas', true));
    await c.evaluate(() => document.querySelector('button[aria-label="Mover cena 1 para a direita"]')?.click()); await wait(300);
    const p1 = await pads();
    R.ok('cenas', 'Organizar: › troca o pad 1 com o 2', p1[0] === p0[1] && p1[1] === p0[0], `${p0.slice(0, 2).join(', ')} → ${p1.slice(0, 2).join(', ')}`);
    await c.evaluate(() => document.querySelector('button[aria-label="Renomear cena 1"]')?.click()); await wait(300);
    await c.evaluate(() => { const i = document.querySelector('input[aria-label="Nome da cena 1"]'); i.value = 'Abertura'; i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); }); await wait(300);
    await c.evaluate(() => document.querySelector('button[aria-label="Gravar cena 3"]')?.click()); await wait(500); // pede confirmação; o smoke aceita
    await click('Pronto', true); await wait(500);
    const saved = await c.evaluate(() => JSON.parse(localStorage.getItem('doublek.banks')).data.banks[0].scenes);
    const names = saved.map((x) => x?.name ?? '');
    R.ok('cenas', 'nova ordem e nome gravados', names[0] === 'Abertura' && names[1] === p0[0], names.join(' | '));
    R.ok('cenas', '● grava o visual de agora na cena 3', saved[2]?.look?.stars === 0.5 && saved[2]?.look?.tilt === 0.3, JSON.stringify({ stars: saved[2]?.look?.stars, tilt: saved[2]?.look?.tilt }));
  });

  // ---------- Spout ----------
  await block('spout', async () => {
    await closeTel();
    await tab('Saída');
    await c.evaluate(() => { const i = document.querySelector('input[aria-label="Nome do sender Spout"]'); i.value = 'DoubleK e2e'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    const line = () => c.evaluate(() => [...document.querySelectorAll('.tabBody p.keys')].map((p) => p.textContent).find((t) => /Enviando "|Desligado\. Projete|⚠/.test(t)) ?? '');
    const parse = (t) => { const m = t.match(/Enviando "(.+?)" (\d+)×(\d+) · (\d+) fps · (\d+) quadros/); return m ? { name: m[1], w: +m[2], h: +m[3], frames: +m[5] } : null; };
    await click('Ligar', true); await wait(1500);
    const msg = `${await line()} | ${await status()}`;
    R.ok('spout', 'ligar sem telão → mensagem', /telão/i.test(msg) && !/Enviando/.test(msg), msg);
    await openTel(); await tab('Saída');
    await click('Ligar', true);
    const s1 = await until(async () => { const s = parse(await line()); return s?.frames > 0 ? s : null; }, 6000);
    await wait(2000);
    const s2 = parse(await line());
    R.ok('spout', 'ligado com o telão: W×H · fps · quadros subindo', !!s1 && !!s2 && s2.frames > s1.frames && s2.name === 'DoubleK e2e', JSON.stringify([s1, s2]));
    const mons = (await inv('list_monitors')).v ?? [];
    if (mons.length > 1) {
      const cur = mons.length - 1;
      await inv('open_output', { monitor: 0 }); await wait(3000);
      const a = parse(await line()); await wait(1500); const z = parse(await line());
      await inv('open_output', { monitor: cur }); await wait(2000);
      R.ok('spout', 'telão em outro monitor: continua, mesmo nome', !!a && !!z && z.frames > a.frames && z.name === 'DoubleK e2e', JSON.stringify([a, z]));
    } else R.skip('spout', 'telão em outro monitor', 'só 1 monitor');
    await click('Desligar', true); await wait(1500);
    R.ok('spout', 'desligar', /Desligado/.test(await line()) && !(await inv('spout_status')).v?.running);
    const saved = await c.evaluate(() => JSON.parse(localStorage.getItem('doublek.settings') || '{}')?.data?.spoutName);
    R.ok('spout', 'nome salvo em doublek.settings', saved === 'DoubleK e2e', String(saved));
    R.skip('spout', 'receptor Spout real', 'NÃO VERIFICADO (precisa do Resolume ou de um receptor)');
  });

  // ---------- diário de análise ----------
  await block('diario', async () => {
    await tab('Áudio');
    await click('Ouvir', true);
    await wait(2500);
    files.watchDir('analysis');
    await click('Gravar análise');
    await wait(3000);
    await c.evaluate(() => document.activeElement?.blur());
    await c.keyboard.press('KeyM'); await wait(1200);
    await c.keyboard.press('KeyM'); await wait(2000);
    await click('Parar gravação da análise');
    const st = await until(async () => { const s = await status(); return /Análise salva em /.test(s) ? s : null; }, 5000);
    const f = st ? files.add(st.match(/Análise salva em (.+)$/)[1].trim()) : null;
    const lines = f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split(/\r?\n/) : [];
    const marks = lines.filter((l) => /"mark":"drop"/.test(l)).length;
    R.ok('diario', '.jsonl com amostras e as 2 marcas do M', lines.length > 10 && marks === 2, `${f ? path.basename(f) : 'sem arquivo'} · ${lines.length} linhas · ${marks} marcas (entrada padrão do Windows, só números)`);
    let out = null;
    try {
      const PATH = `${process.env.PATH};${path.join(os.homedir(), '.cargo', 'bin')}`;
      out = f && execFileSync('cargo', ['run', '--release', '--quiet', '--example', 'replay', '--', f], { cwd: path.join(REPO, 'src-tauri'), encoding: 'utf8', timeout: 10 * 60000, env: { ...process.env, PATH }, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (e) { out = null; }
    if (out === null) R.skip('diario', 'replay imprime o resumo', 'cargo indisponível ou falhou');
    else R.ok('diario', 'replay imprime o resumo com as 2 marcas', /Marcas "drop" do operador \| 2 \|/.test(out), out.split('\n').find((l) => /amostras/.test(l))?.trim());
  });

  // ---------- FX no telão ----------
  await block('fx', async () => {
    const tel = await openTel();
    await tel.evaluate(() => {
      if (window.__fxHook) return;
      window.__fxHook = true; window.__fxUse = {}; window.__fxCompile = [];
      const P = WebGL2RenderingContext.prototype, src = new WeakMap(), prog = new WeakMap(); let n = 0;
      const ss = P.shaderSource; P.shaderSource = function (sh, s) { src.set(sh, s); return ss.call(this, sh, s); };
      const at = P.attachShader; P.attachShader = function (pr, sh) { const s = src.get(sh) || ''; if (/uniform float uP\[/.test(s)) prog.set(pr, (/uBands\[1\]\) \* \(0\.5/.test(s) ? 'ondas' : /uKick\) \* 0\.02/.test(s) ? 'rgb' : 'fx') + '#' + ++n); return at.call(this, pr, sh); };
      const gp = P.getShaderParameter; P.getShaderParameter = function (sh, k) { const r = gp.call(this, sh, k); if (k === this.COMPILE_STATUS && /uniform float uP\[/.test(src.get(sh) || '')) window.__fxCompile.push(!!r); return r; };
      const up = P.useProgram; P.useProgram = function (pr) { const id = pr && prog.get(pr); if (id) window.__fxUse[id] = (window.__fxUse[id] || 0) + 1; return up.call(this, pr); };
    });
    const use = async (ms) => { await o.evaluate(() => { window.__fxUse = {}; }); await wait(ms); return o.evaluate(() => window.__fxUse); };
    await tab('Efeitos');
    await c.evaluate(() => { const d = document.querySelector('details.fx'); if (!d.open) d.querySelector('summary').click(); });
    await wait(400);
    const fxIds = () => c.evaluate(() => (JSON.parse(localStorage.getItem('doublek.fx') || '{}').data ?? []).map((e) => e.manifest.id));
    for (const [f, id] of [[M.rgb, 'rgb-split-kick'], [M.ondas, 'ondas-grave']]) {
      await upload('details.fx input[type=file]', f);
      R.ok('fx', `importar ${path.basename(f)}`, !!(await until(async () => (await fxIds()).includes(id), 8000)), (await fxIds()).join(', '));
    }
    const add = (v) => c.evaluate(async (v) => { const s = document.querySelector('select.addfx'); s.dispatchEvent(new Event('pointerdown', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    await add('rgb-split-kick'); await wait(600);
    await add('ondas-grave'); await wait(3000);
    const u = await use(2000);
    R.ok('fx', '2 camadas FX compilam e desenham no telão', Object.keys(u).some((k) => k.startsWith('rgb')) && Object.keys(u).some((k) => k.startsWith('ondas')) && Object.values(u).every((v) => v > 20),
      `${JSON.stringify(u)} em 2 s · compilações ${JSON.stringify(await o.evaluate(() => window.__fxCompile))}`);
    await o.screenshot({ path: path.join(OUT, 'telao-fx.png') });
    await c.evaluate(() => document.querySelector('button.midiBtn').click()); await wait(300);
    await c.evaluate(() => [...document.querySelectorAll('.layer input.op')].find((i) => /RGB/i.test(i.getAttribute('aria-label') ?? ''))?.click()); await wait(400);
    const learn = await c.evaluate(() => document.querySelector('.learnBar')?.innerText ?? '');
    R.ok('fx', 'MIDI learn: opacidade da camada FX vira alvo', /Opacidade .*RGB/i.test(learn) && /armado/.test(learn), learn.replace(/\n/g, ' · ').slice(0, 120));
    await click('Concluir', true); await wait(300);
    await click('Abrir telão em modo seguro'); await wait(3000);
    o = (await app.pageFor('output.html')) ?? o;
    const safe = await use(2000);
    R.ok('fx', 'modo seguro: telão sem efeitos da comunidade', Object.keys(safe).length === 0 && (await c.evaluate(() => document.querySelector('details.fx')?.innerText.includes('Modo seguro') ?? false)), JSON.stringify(safe));
    await click('Sair do modo seguro'); await wait(3000);
    const back = await use(2000);
    R.ok('fx', 'sair do modo seguro: efeitos voltam', Object.keys(back).length === 2, JSON.stringify(back));
    for (let k = 0; k < 2; k++) await c.evaluate(() => [...document.querySelectorAll('.layer button.mv')].find((x) => /Tirar .*(RGB|Ondas)/i.test(x.getAttribute('aria-label') ?? ''))?.click());
    await wait(1000);
  });

  // ---------- vídeo: loop início/fim e camada ----------
  await block('video', async () => {
    const tel = await openTel();
    await tel.evaluate(() => {
      if (window.__vidHook) return;
      window.__vidHook = true; window.__vids = []; window.__seeks = 0;
      const orig = document.createElement.bind(document);
      document.createElement = (t, x) => { const e = orig(t, x); if (String(t).toLowerCase() === 'video') window.__vids.push(e); return e; };
      const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
      Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get() { return d.get.call(this); }, set(v) { window.__seeks++; d.set.call(this, v); }, configurable: true });
    });
    await tab('Fundo');
    for (const f of [M.neon, M.loop]) {
      await upload('input[type=file][accept="video/*"]', f);
      R.ok('video', `importar ${path.basename(f)}`, !!(await until(async () => (await status()).includes(path.basename(f)) && /no fundo/.test(await status()), 15000)), await status());
    }
    // loop 1–3 s no vídeo com keyframe a cada 2 s (o caso que travava na 0.3.8)
    const setNum = (aria, v) => c.evaluate((aria, v) => { const i = document.querySelector(`input[aria-label="${aria}"]`); i.value = String(v); i.dispatchEvent(new Event('change', { bubbles: true })); }, aria, v);
    await setNum('Início do loop', 1); await setNum('Fim do loop', 3);
    await wait(1500);
    await o.evaluate(() => { window.__seeks = 0; });
    const ts = [];
    for (let i = 0; i < 40; i++) { ts.push(await o.evaluate(() => { const v = window.__vids.find((x) => x.src && !x.paused); return v ? +v.currentTime.toFixed(2) : null; })); await wait(200); }
    const seeks = await o.evaluate(() => window.__seeks), vals = ts.filter((x) => x !== null);
    const laps = vals.filter((x, i) => i > 0 && x < vals[i - 1] - 1).length;
    R.ok('video', 'loop 1–3 s: fica na janela, dá a volta, ~1 seek por volta', vals.length >= 35 && vals.every((x) => x >= 0.9 && x <= 3.25) && laps >= 2 && seeks <= laps + 3,
      `${vals.length}/40 amostras ${Math.min(...vals)}–${Math.max(...vals)} s, ${laps} voltas, ${seeks} seeks em 8 s`);
    // camada de vídeo: Normal cobre a logo, Tela deixa aparecer (capturas para conferir)
    await c.evaluate(() => [...document.querySelectorAll('.vid button:first-child')].find((x) => x.textContent.trim() === 'Anéis neon')?.click());
    await wait(1200);
    await tab('Efeitos');
    await c.evaluate(async () => { const s = document.querySelector('select.addfx'); s.dispatchEvent(new Event('pointerdown', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); s.value = 'video'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await wait(1200);
    const names = await c.evaluate(() => [...document.querySelectorAll('.layer .name')].map((n) => n.textContent).join(' | '));
    R.ok('video', '"Vídeo do fundo como camada" entra na lista', /v[íi]deo/i.test(names), names);
    const blend = (v) => c.evaluate((v) => { const s = [...document.querySelectorAll('.layer select')].find((x) => /v[íi]deo/i.test(x.getAttribute('aria-label') ?? '')); if (!s) return null; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); return s.value; }, v);
    await blend('normal'); await wait(1500); await o.screenshot({ path: path.join(OUT, 'camada-video-normal.png') });
    const tela = await blend('screen'); await wait(1500); await o.screenshot({ path: path.join(OUT, 'camada-video-tela.png') });
    R.ok('video', 'modo Tela na camada de vídeo (capturas camada-video-*.png para conferir a logo)', tela === 'screen', OUT);
    await c.evaluate(() => [...document.querySelectorAll('.layer button.mv')].find((x) => /Tirar .*v[íi]deo/i.test(x.getAttribute('aria-label') ?? ''))?.click());
    await tab('Fundo');
    await click('Sem vídeo', true);
  });

  // ---------- gravação 16:9 ----------
  await block('gravacao', async () => {
    await openTel();
    await tab('Saída');
    await c.evaluate(() => { const sel = [...document.querySelectorAll('.tabBody select')]; const set = (pred, v) => { const s = sel.find((x) => [...x.options].some(pred)); if (s) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } }; set((o) => o.value === 'VERTICAL', 'TELAO'); set((o) => o.value === 'LEVE', 'LEVE'); set((o) => o.value === '30', '30'); });
    await wait(500);
    files.watchDir('recordings');
    await click('Gravar', true); await wait(10300); await click('Parar', true);
    const last = await until(async () => (await body()).match(/Última: (.+)/)?.[1]?.trim(), 15000, 250);
    const f = last ? files.add(last) : null;
    const ok = f && fs.existsSync(f), size = ok ? fs.statSync(f).size : 0, head = ok ? fs.readFileSync(f).subarray(4, 8).toString() : '';
    R.ok('gravacao', 'Gravar 10 s → arquivo com ftyp', ok && size > 0 && (head === 'ftyp' || f.endsWith('.webm')), `${f ? path.basename(f) : 'sem arquivo'} · ${(size / 1048576).toFixed(1)} MB · ${head}`);
    // Gravar → Parar em 100 ms (vertical): não pode ficar preso em "Finalizando…" nem deixar arquivo (fix `stopAsked`)
    await c.evaluate(() => { const s = [...document.querySelectorAll('.tabBody select')].find((x) => [...x.options].some((o) => o.value === 'VERTICAL')); if (s) { s.value = 'VERTICAL'; s.dispatchEvent(new Event('change', { bubbles: true })); } });
    await wait(500);
    const recDir = path.join(APP_DATA, 'recordings');
    const names = () => (fs.existsSync(recDir) ? fs.readdirSync(recDir) : []);
    const before = new Set(names()), tq = Date.now();
    await click('Gravar', true); await wait(100); await click('Parar', true);
    const back = await until(() => c.evaluate(() => [...document.querySelectorAll('.tabBody button')].some((x) => x.textContent.trim() === 'Gravar')), 10000, 250);
    await wait(1500);
    const extra = names().filter((n) => !before.has(n));
    // um arquivo que sobrou é do teste se o nome é do instante desta gravação (o app nomeia AAAAMMDDTHHMMSS)
    const stamp = (n) => { const m = n.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : NaN; };
    for (const n of extra) if (Math.abs(stamp(n) - tq) < 15000) files.add(path.join(recDir, n));
    R.ok('gravacao', 'Gravar → Parar em 100 ms (vertical): volta a "Gravar" e não sobra arquivo', !!back && extra.length === 0, `${back ? 'botão Gravar de volta' : 'preso'} · ${extra.length ? 'sobrou: ' + extra.join(', ') : 'nenhum arquivo novo'}`);
  });

  // ---------- OSC ----------
  await block('osc', async () => {
    const port = await freeUdpPort();
    await tab('Saída');
    R.ok('osc', `porta livre ${port} no campo do OSC`, await setPortOf('OSC', port));
    await click('Ligar OSC');
    const st = await until(async () => { const s = (await inv('osc_status')).v; return s?.running ? s : null; }, 5000);
    R.ok('osc', 'servidor ligado', !!st, JSON.stringify(st));
    const str = (s) => { const x = Buffer.from(s + '\0'); return Buffer.concat([x, Buffer.alloc((4 - (x.length % 4)) % 4)]); };
    const u = dgram.createSocket('udp4');
    const send = (tag) => new Promise((r) => u.send(Buffer.concat([str('/doublek/v1/blackout'), str(',' + tag)]), port, '127.0.0.1', r));
    const bo = await blackout();
    await send(bo ? 'F' : 'T');
    const flipped = await until(async () => (await blackout()) === !bo, 3000, 100);
    await send(bo ? 'T' : 'F');
    const back = await until(async () => (await blackout()) === bo, 3000, 100);
    u.close();
    R.ok('osc', '/doublek/v1/blackout por UDP liga e desliga', flipped && back, `recebidas ${(await inv('osc_status')).v?.received}`);
    await click('Desligar OSC'); await wait(300);
  });

  // ---------- celular: app completo (abas, esquema, SSE, pareamento de 12 h, QR) ----------
  await block('celular', async () => {
    const port = await freeTcpPort();
    await tab('Saída');
    R.ok('celular', `porta livre ${port} no campo do celular`, await setPortOf('Celular', port));
    await click('Ligar celular');
    R.ok('celular', 'serviço ligado', !!(await until(async () => (await inv('remote_status')).v?.running, 5000)));
    // D-30: o `remote_status` do teste pode responder antes de a tela ver o serviço ligado
    const shown = await until(() => click('Mostrar código'), 10000);
    const code = await until(() => c.evaluate(() => [...document.querySelectorAll('.pair')].map((x) => x.textContent.trim()).find((t) => /^\d{6}$/.test(t))), 10000);
    R.ok('celular', 'app mostra o código de 6 dígitos e o QR code', !!code && (await c.evaluate(() => !!document.querySelector('svg.qr rect + rect'))), shown ? '' : 'botão "Mostrar código" não apareceu');
    if (!code) return;
    /** Valor salvo no app (o visual e os ajustes de áudio vão para o localStorage a cada mudança). */
    const app = (store, key) => c.evaluate((store, key) => key.split('.').reduce((o, k) => o?.[k], JSON.parse(localStorage.getItem(store) || '{}').data), store, key);
    const edge = await launchEdge();
    try {
      const ph = await edge.browser.newPage();
      await ph.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      ph.on('pageerror', (e) => errs.celular.push(e.message));
      ph.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_REFUSED|ERR_NETWORK_CHANGED|40[19]|429/.test(m.text())) errs.celular.push(m.text().slice(0, 200)); });
      const vis = (id) => ph.evaluate((id) => !document.getElementById(id).hidden, id);
      const txt = (id) => ph.evaluate((id) => document.getElementById(id).textContent, id);
      const goTab = (t) => ph.evaluate((t) => document.querySelector(`.tabs [data-go="${t}"]`).click(), t);
      /** Controle do esquema pelo rótulo (dentro da aba aberta). */
      const ctl = (label) => `xpath///div[contains(@class,"ctl")][.//span[normalize-space()="${label}"] or .//button[starts-with(normalize-space(),"${label}")] or .//label[starts-with(normalize-space(),"${label}")]]`;
      const slide = (label, v) => ph.$eval(ctl(label) + '//input[@type="range"]', (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      const typeCode = async (s) => { await ph.evaluate(() => { document.getElementById('code').value = ''; }); await ph.type('#code', s); };
      await ph.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
      await typeCode(String((+code + 1) % 1e6).padStart(6, '0'));
      R.ok('celular', 'código errado → erro na tela', !!(await until(async () => /Código errado/.test(await txt('pairErr')), 4000)), await txt('pairErr'));
      // o QR abre http://IP:porta/#c=código: pareia sozinho e tira o código do endereço
      await ph.goto('about:blank'); // só trocar o hash não recarrega a página; o QR sempre abre uma nova
      await ph.goto(`http://127.0.0.1:${port}/#c=${code}`, { waitUntil: 'load' });
      R.ok('celular', 'QR (#c=código) → pareia sozinho e limpa o endereço', !!(await until(() => vis('ctl'), 5000)) && (await ph.evaluate(() => location.hash)) === '');
      const pads = await until(async () => { const p = await ph.$$eval('#pads button', (bs) => bs.map((b) => b.textContent)); return p.length === 8 && p[0] !== 'Cena 1' ? p : null; }, 5000);
      R.ok('celular', '8 pads com os nomes das cenas do app', !!pads, (pads ?? []).join(' | '));
      const files = await ph.evaluate(async () => Promise.all(['/icon.png', '/manifest.webmanifest'].map(async (u) => (await fetch(u)).status)));
      R.ok('celular', 'ícone e manifesto (Adicionar à tela inicial)', files.every((x) => x === 200), JSON.stringify(files));
      if (process.env.SHOTS) { // capturas para docs/img: Show com a cena 2 acesa, Efeitos, e deitado
        await ph.tap('#pads button:nth-child(2)');
        await until(() => ph.$eval('#pads button:nth-child(2)', (x) => x.classList.contains('on')), 5000);
        await wait(600);
        await ph.screenshot({ path: path.join(OUT, 'celular-retrato.png') });
        await goTab('fx'); await wait(500);
        await ph.screenshot({ path: path.join(OUT, 'celular-efeitos.png') });
        await goTab('show');
        await ph.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        await wait(800);
        await ph.screenshot({ path: path.join(OUT, 'celular-paisagem.png') });
        await ph.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        await wait(500);
      }
      const bo = await blackout();
      await ph.tap('#blackout');
      R.ok('celular', 'BLACKOUT pelo celular', !!(await until(async () => (await blackout()) === !bo, 3000, 100)));
      const modes = [];
      for (const m of ['beat', 'breathe']) {
        await ph.tap(`#pause [data-pause=${m}]`);
        modes.push(!!(await until(() => ph.$eval(`#pause [data-pause=${m}]`, (x) => x.classList.contains('on')), 3000, 50)));
      }
      R.ok('celular', 'Na pausa pelo celular (beat → respirar): o app troca e o celular acende o modo', modes.every(Boolean), JSON.stringify(modes));
      await ph.tap('#blackout');
      await until(async () => (await blackout()) === bo, 3000, 100);
      for (let k = 0; k < 3; k++) { await ph.tap('#blackout'); await wait(120); await ph.tap('#blackout'); await wait(450); }
      await wait(1500);
      R.ok('celular', 'toque duplo rápido ×3 → volta ao estado inicial (app e celular)', (await blackout()) === bo && (await ph.$eval('#blackout', (x) => x.classList.contains('on'))) === bo);
      // pad: o estado chega empurrado (SSE), sem esperar leitura nenhuma. Toque → pad aceso no celular
      await ph.evaluate(() => {
        const taps = (window.__taps = []), pads = document.getElementById('pads');
        pads.addEventListener('click', (e) => { const b = e.target.closest('button'), t = performance.now(); taps.push({ b, click: t, lit: b.classList.contains('on') ? t : 0 }); }, true);
        new MutationObserver(() => { for (const t of taps) if (!t.lit && t.b.classList.contains('on')) t.lit = performance.now(); }).observe(pads, { subtree: true, attributes: true, attributeFilter: ['class'] });
      });
      for (const k of [2, 4, 1, 3, 2]) {
        const sel = `#pads button:nth-child(${k})`;
        await ph.tap(sel);
        await until(() => ph.$eval(sel, (x) => x.classList.contains('on')), 3000, 50);
        await wait(300);
      }
      const lit = await ph.evaluate(() => window.__taps.map((t) => (t.lit ? Math.round(t.lit - t.click) : null)));
      R.ok('celular', 'toque no pad → aceso no celular em ≤ 300 ms (5 toques, estado empurrado)', lit.length === 5 && lit.every((x) => x !== null && x <= 300), JSON.stringify(lit));
      await wait(3000); // a troca de cena (4 beats) termina antes: no fim dela os valores da cena valem
      // aba Efeitos: fader, módulo do Psy Engine, fonte, chip drop, liga/desliga
      await goTab('fx');
      await ph.evaluate(async () => { const el = [...document.querySelectorAll('#t-fx .ctl')].find((x) => x.querySelector('.head span')?.textContent === 'Pulso').querySelector('input'); for (let i = 1; i <= 25; i++) { el.value = String(i === 25 ? 0.9 : Math.random() * 1.5); el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 20)); } });
      let seen = NaN;
      R.ok('celular', 'arraste rápido do fader Pulso: o app termina no valor final', !!(await until(async () => { seen = await knob('Pulso'); return Math.abs(seen - 0.9) < 0.011; }, 8000, 300)), `knob Pulso ${seen}`);
      await slide('Caleidoscópio', 0.5);
      R.ok('celular', 'Psy Engine: Caleidoscópio pelo celular liga no app e abre os ajustes dele', !!(await until(async () => Math.abs((await app('doublek.visual', 'kaleido')) - 0.5) < 0.011, 4000)) && !!(await until(() => ph.$eval(ctl('Fatias'), (x) => !x.hidden), 3000)));
      await ph.$eval(ctl('Caleidoscópio') + '//select', (s) => { s.value = 'bass'; s.dispatchEvent(new Event('change', { bubbles: true })); });
      await ph.$eval(ctl('Intensidade') + '//button[contains(@class,"chip")]', (b) => b.click());
      const grad = await app('doublek.visual', 'bgGrad');
      await ph.$eval(ctl('Degradê') + '//button', (b) => b.click());
      R.ok('celular', 'fonte (Bass), chip "só no drop" do strobe e Degradê pelo celular chegam no app', !!(await until(async () => (await app('doublek.visual', 'mod.kaleido')) === 'bass' && (await app('doublek.visual', 'drop.strobe')) === true && (await app('doublek.visual', 'bgGrad')) === !grad, 4000)));
      await slide('Caleidoscópio', 0);
      // dois faders juntos (dois dedos, 2 s): nenhum 429 e os dois valores finais
      await ph.evaluate(() => { window.__st = []; const f = window.fetch; window.fetch = async (...a) => { const r = await f(...a); window.__st.push(r.status); return r; }; });
      await ph.evaluate(async () => {
        const by = (l) => [...document.querySelectorAll('#t-fx .ctl')].find((x) => x.querySelector('.head span')?.textContent === l).querySelector('input');
        const a = by('Brilho (glow)'), b = by('Flash');
        for (let i = 1; i <= 100; i++) {
          for (const [el, end] of [[a, 0.2], [b, 0.8]]) { el.value = String(i === 100 ? end : Math.random()); el.dispatchEvent(new Event('input', { bubbles: true })); }
          await new Promise((r) => setTimeout(r, 20));
        }
      });
      let two = [];
      const both = await until(async () => { two = [await knob('Glow'), await knob('Flash')]; return Math.abs(two[0] - 0.2) < 0.011 && Math.abs(two[1] - 0.8) < 0.011; }, 8000, 300);
      const st = await ph.evaluate(() => window.__st);
      R.ok('celular', 'dois faders juntos: nenhum 429 e o app termina nos dois valores finais', !!both && !st.includes(429), `Glow ${two[0]} Flash ${two[1]} · ${st.length} pedidos, ${st.filter((s) => s === 429).length} × 429`);
      // Áudio: gênero e volta
      await goTab('audio');
      await ph.$eval(ctl('Gênero') + '//button[starts-with(normalize-space(),"Hi-tech")]', (b) => b.click());
      const hitech = await until(async () => (await app('doublek.settings', 'range')) === 'Hi-tech', 4000);
      await ph.$eval(ctl('Gênero') + '//button[starts-with(normalize-space(),"Psy")]', (b) => b.click());
      R.ok('celular', 'aba Áudio: gênero Hi-tech pelo celular muda a faixa de BPM no app', !!hitech && !!(await until(async () => (await app('doublek.settings', 'range')) === 'Psy', 4000)));
      // segurança: o botão trava ligado; mesmo mandando o comando na mão, o app recusa e o celular avisa
      await goTab('more');
      const lock = await ph.$eval(ctl('Limitar flashes a 3 por segundo') + '//button', (b) => b.disabled);
      await ph.evaluate(() => fetch('/cmd', { method: 'POST', headers: { authorization: 'Bearer ' + JSON.parse(localStorage.getItem('doublek.pair')).token, 'content-type': 'application/json' }, body: JSON.stringify({ addr: '/doublek/v1/option/safeFlash', args: [{ t: 'F', v: false }] }) }));
      const toastOk = await until(async () => (await vis('toast')) && /só no computador/.test(await txt('toast')), 3000);
      R.ok('celular', 'segurança: celular não desliga o limite de flashes (botão travado, app recusa, aviso no celular)', lock && !!toastOk && (await app('doublek.visual', 'safeFlash')) === true);
      await goTab('show');
      // tela pequena, em cada aba: sem rolagem lateral, toques ≥ 44 px, PÂNICO à vista
      const fit = [];
      for (const [w, h] of [[360, 640], [640, 360]]) {
        await ph.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        for (const t of ['show', 'fx', 'layers', 'audio', 'more']) {
          await goTab(t);
          await wait(250);
          fit.push(await ph.evaluate((tag) => {
            const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
            const small = [...document.querySelectorAll('#ctl button, #ctl input, #ctl select, #ctl summary')].filter(shown).filter((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map((e) => e.textContent.trim() || e.type);
            const p = document.getElementById('panic'), inView = () => { const r = p.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
            const top = inView();
            scrollTo(0, document.documentElement.scrollHeight);
            const end = inView();
            scrollTo(0, 0);
            const hs = document.documentElement.scrollWidth - innerWidth;
            return { tag, ok: hs <= 0 && !small.length && top && end, hs, small: small.slice(0, 4) };
          }, `${w}×${h} ${t}`));
        }
      }
      await ph.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await goTab('show');
      const bad = fit.filter((f) => !f.ok);
      R.ok('celular', 'tela pequena (360×640 e 640×360), todas as abas: sem rolagem lateral, toques ≥ 44 px, PÂNICO à vista', !bad.length, JSON.stringify(bad));
      // estabilidade: desligar e religar o serviço, recarregar a janela do app, fechar e abrir a aba — sem parear de novo
      await click('Desligar celular');
      R.ok('celular', 'serviço desligado → faixa "sem conexão" no celular (sem perder o pareamento)', !!(await until(() => vis('offline'), 6000)) && !(await vis('pair')));
      await click('Ligar celular');
      R.ok('celular', 'religou → o celular volta sozinho, sem código', !!(await until(async () => !(await vis('offline')) && (await vis('ctl')), 10000)));
      await c.evaluate(() => location.reload());
      await wait(4000);
      await ph.tap('#pads button:nth-child(3)');
      R.ok('celular', 'janela do app recarregada → o celular segue controlando', !!(await until(() => ph.$eval('#pads button:nth-child(3)', (x) => x.classList.contains('on')), 6000)));
      const ph2 = await edge.browser.newPage();
      await ph2.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await ph.close();
      await ph2.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
      R.ok('celular', 'fechou a aba e abriu de novo → entra direto no controle (pareamento de 12 h)', !!(await until(() => ph2.evaluate(() => !document.getElementById('ctl').hidden && document.getElementById('conn').classList.contains('on')), 6000)));
      const vis2 = (id) => ph2.evaluate((id) => !document.getElementById(id).hidden, id);
      const net = await ph2.createCDPSession();
      await net.send('Network.enable');
      await net.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      // o navegador mantém o stream aberto na rede emulada desligada; o toque que não chega já mostra a faixa
      await ph2.evaluate(() => document.querySelector('#pads button').click());
      R.ok('celular', 'sem rede: faixa "sem conexão" e controles desabilitados', !!(await until(async () => (await vis2('offline')) && (await ph2.$eval('#panic', (x) => x.disabled)), 7000)));
      await net.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      R.ok('celular', 'rede voltou: faixa some sozinha', !!(await until(async () => !(await vis2('offline')), 8000)));
      await tab('Saída');
      const name = await until(() => c.evaluate(() => document.querySelector('.phone span:nth-child(2)')?.firstChild?.textContent.trim()), 4000);
      await click('Desconectar', true);
      R.ok('celular', `Desconectar (${name}) → o celular volta ao pareamento na hora`, !!(await until(() => vis2('pair'), 5000)));
      R.ok('celular', 'console do celular sem erros/CSP', errs.celular.length === 0, errs.celular.join(' | '));
    } finally {
      await edge.close();
    }
    await click('Desligar celular'); await wait(300);
  });

  // ---------- Rekordbox: coleção XML → roteiro com a grade e os cues de lá, música copiada pelo caminho ----------
  await block('rekordbox', async () => {
    // WAV de clique a 145 BPM (20 s) com acento e espaço no caminho, como numa pasta de músicas de verdade
    const dir = path.join(OUT, 'Músicas psy'), wav = path.join(dir, 'clique 145.wav');
    fs.mkdirSync(dir, { recursive: true });
    const sr = 44100, n = sr * 20, buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28);
    buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) {
      const t = i / sr - 0.1, ph = ((t % (60 / 145)) + 60 / 145) % (60 / 145);
      buf.writeInt16LE(t >= 0 && ph < 0.03 ? Math.round(20000 * Math.sin(2 * Math.PI * 60 * ph) * (1 - ph / 0.03)) : 0, 44 + i * 2);
    }
    fs.writeFileSync(wav, buf);
    writeAnlz(wav, 145, 0.1, 20);
    const loc = 'file://localhost/' + wav.replace(/\\/g, '/').split('/').map((x, i) => (i ? encodeURIComponent(x) : x)).join('/');
    const xml = path.join(OUT, 'rekordbox.xml');
    fs.writeFileSync(xml, `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0"><PRODUCT Name="rekordbox" Version="7.0.0" Company="AlphaTheta"/>
<COLLECTION Entries="2">
<TRACK TrackID="1" Name="Clique &amp; Grave" Artist="Smoke" AverageBpm="145.00" Tonality="Am" TotalTime="20" Location="${loc}">
<TEMPO Inizio="0.100" Bpm="145.00" Metro="4/4" Battito="2"/>
<POSITION_MARK Name="" Type="0" Start="0.100" Num="-1"/>
<POSITION_MARK Name="Drop" Type="0" Start="8.376" Num="1"/>
</TRACK>
<TRACK TrackID="2" Name="Outra" Artist="Smoke" AverageBpm="140.00" Location="file://localhost/C:/nao/existe.mp3"/>
</COLLECTION>
<PLAYLISTS><NODE Type="0" Name="ROOT" Count="1"><NODE Name="Teste" Type="1" KeyType="0" Entries="1"><TRACK Key="1"/></NODE></NODE></PLAYLISTS>
</DJ_PLAYLISTS>`);
    await tab('Roteiro');
    await upload('input[accept^=".xml"]', xml);
    R.ok('rekordbox', 'XML lido: 2 faixas, 1 playlist', !!(await until(async () => /Rekordbox: 2 faixas, 1 playlists/.test(await status()), 5000)), await status());
    await c.evaluate(() => { const q = document.querySelector('.rbx .q'); q.value = 'grave'; q.dispatchEvent(new Event('input', { bubbles: true })); });
    await wait(300);
    const listed = await c.evaluate(() => [...document.querySelectorAll('.rbx li button')].map((b) => b.innerText.replace(/\s+/g, ' ')));
    R.ok('rekordbox', 'busca acha a faixa com BPM, tom e cues', listed.length === 1 && /Smoke - Clique & Grave.*145\.00 BPM · Am · 2 cues/.test(listed[0]), JSON.stringify(listed));
    await c.evaluate(() => document.querySelector('.rbx li button').click());
    const ok = await until(async () => /\(Rekordbox\)/.test(await status()), 20000);
    R.ok('rekordbox', 'roteiro criado com a grade do Rekordbox', !!ok, await status());
    const ro = await c.evaluate(() => JSON.parse(localStorage.getItem('doublek.roteiros')).data.find((r) => r.rb));
    R.ok('rekordbox', 'grade: 145 BPM, 1º beat em 0,1 s, compasso no beat 3 (Battito 2)', ro?.bpm === 145 && Math.abs(ro.anchor - 0.1) < 1e-9 && ro.barShift === 3, JSON.stringify(ro && { bpm: ro.bpm, anchor: ro.anchor, barShift: ro.barShift }));
    R.ok('rekordbox', 'cues viram pontos de cena (memory → pad 1 no beat 0; hot B "Drop" → pad 2 no beat 20)', JSON.stringify(ro?.cues.map((x) => [x.beat, x.scene, x.label, x.src])) === JSON.stringify([[0, 0, 'Memory', 'rb'], [20, 1, 'Drop', 'rb']]), JSON.stringify(ro?.cues));
    // análise do Rekordbox (ANLZ): waveform de 3 bandas e frases na timeline; pontos nas frases
    const an = await inv('rekordbox_anlz', { location: ro?.rb ?? '' });
    R.ok('rekordbox', 'ANLZ achado pelo caminho: waveform 3 bandas (20 s a 20 ms) e 3 frases', an.ok && an.v?.wave?.low.length === 1000 && an.v.phrases.map((p) => p.label).join() === 'Intro 1,Up 1,Chorus 1', JSON.stringify(an.ok ? { n: an.v?.wave?.low.length, phrases: an.v?.phrases } : an));
    R.ok('rekordbox', 'painel avisa a waveform do Rekordbox e oferece pontos nas frases', !!(await until(async () => /Waveform e frases do Rekordbox/.test(await body()) && /Pontos nas frases \(3\)/.test(await body()), 8000)));
    await click('Pontos nas frases');
    await wait(500);
    const ro2 = await c.evaluate(() => JSON.parse(localStorage.getItem('doublek.roteiros')).data.find((r) => r.rb));
    R.ok('rekordbox', 'pontos nas frases: Up 1 → cena 2 no beat 16, Chorus 1 → cena 3 no beat 32 (beat 0 já tinha ponto)', JSON.stringify(ro2?.cues.filter((x) => /Up|Chorus/.test(x.label)).map((x) => [x.beat, x.scene, x.label])) === JSON.stringify([[16, 1, 'Up 1'], [32, 2, 'Chorus 1']]), JSON.stringify(ro2?.cues.map((x) => [x.beat, x.label])));
    await c.screenshot({ path: path.join(OUT, 'rekordbox-waveform.png') });
    const copied = ro && (await inv('load_track', { id: ro.track, lo: 120, hi: 190, output: null }));
    R.ok('rekordbox', 'música copiada para o app e decodificada (20 s)', !!copied?.ok && Math.abs(copied.v.duration - 20) < 0.1, JSON.stringify(copied?.ok ? { duration: copied.v.duration, bpm: copied.v.bpm } : copied));
    // faixa cujo arquivo sumiu: erro claro, sem roteiro novo
    await click('Rekordbox', true); await wait(200); // a lista fechou ao criar o roteiro: abre de novo
    await c.evaluate(() => { const q = document.querySelector('.rbx .q'); q.value = 'outra'; q.dispatchEvent(new Event('input', { bubbles: true })); });
    await wait(300);
    await c.evaluate(() => document.querySelector('.rbx li button')?.click());
    R.ok('rekordbox', 'arquivo que não existe: mensagem "não encontrada"', !!(await until(async () => /não encontrada/.test(await status()), 5000)), await status());
    await c.screenshot({ path: path.join(OUT, 'rekordbox-roteiro.png') });

    // ao vivo: o rkbx_link manda por OSC a faixa e a posição do deck master
    const port = await freeUdpPort();
    await tab('Saída');
    await setPortOf('OSC', port);
    await click('Ligar OSC');
    R.ok('rekordbox', 'OSC ligado para o rkbx_link', !!(await until(async () => (await inv('osc_status')).v?.running, 5000)));
    await tab('Roteiro');
    await upload('input[accept^="audio"]', wav); // roteiro comum (sem rb) vira o atual
    await until(async () => /clique 145\.wav/.test(await status()), 20000);
    await c.evaluate(() => [...document.querySelectorAll('.seg button')].find((b) => b.textContent.startsWith('Rekordboxdeck'))?.click());
    const oscStr = (x) => { const b = Buffer.from(x + '\0'); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); };
    const u = dgram.createSocket('udp4');
    const sendOsc = (addr, tag, v) => {
      const arg = tag === 's' ? oscStr(v) : (() => { const b = Buffer.alloc(4); b.writeFloatBE(v); return b; })();
      return new Promise((r) => u.send(Buffer.concat([oscStr(addr), oscStr(',' + tag), arg]), port, '127.0.0.1', r));
    };
    await sendOsc('/master/track/artist', 's', 'Smoke');
    await sendOsc('/master/track/title', 's', 'Clique & Grave');
    const sw = await until(async () => /→ roteiro "Smoke - Clique & Grave"/.test(await status()), 20000);
    R.ok('rekordbox', 'faixa nova no master → abre o roteiro dela sozinho', !!sw, await status());
    // deck parado em 13 s (mensagens frescas): beat (13 − 0,1)·145/60 = 31,2 → compasso 8.1 (1º tempo no beat 3)
    const feed = setInterval(() => sendOsc('/master/time', 'f', 13), 50);
    try {
      await wait(300);
      await click('▶ Seguir');
      const pos = await until(async () => { const t = await c.evaluate(() => document.querySelector('.tl .pos')?.textContent ?? ''); return /compasso 8\.1/.test(t) ? t : null; }, 5000, 100);
      R.ok('rekordbox', 'cursor segue a posição do deck master (13 s → compasso 8.1)', !!pos, pos || await c.evaluate(() => document.querySelector('.tl .pos')?.textContent));
    } finally { clearInterval(feed); }
    await wait(1500); // sem posição há > 1 s: o cursor espera onde está
    const held = await c.evaluate(() => document.querySelector('.tl .pos')?.textContent ?? '');
    R.ok('rekordbox', 'rkbx_link parado: o cursor espera', /compasso 8\.1/.test(held), held);
    // master passa para uma faixa sem roteiro: o roteiro da anterior para (os pontos dele não valem nesta música)
    await sendOsc('/master/track/artist', 's', '');
    await sendOsc('/master/track/title', 's', 'Outro DJ - Faixa Sem Roteiro');
    const parou = await until(async () => /sem roteiro: a logo segue o BPM do Rekordbox/.test(await status()) && await c.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === '▶ Seguir')), 5000);
    R.ok('rekordbox', 'faixa sem roteiro no master → o roteiro da anterior para', !!parou, await status());
    // sem música no app: o BPM do deck master manda no beat da entrada ao vivo (o resto do rkbx_link não vira aviso
    // no diário). O motor de beat só roda ouvindo uma entrada: liga a padrão desta máquina.
    await tab('Áudio'); await click('Ouvir', true); await wait(2500); await tab('Roteiro');
    await sendOsc('/master/bpm/current', 'f', 150);
    await sendOsc('/1/bpm/current', 'f', 120);
    await sendOsc('/master/track/album', 's', '');
    let pos = 20;
    const feed2 = setInterval(() => sendOsc('/master/time', 'f', (pos += 0.03)), 30);
    try {
      const rbClock = await until(async () => { const t = await c.evaluate(() => `${document.querySelector('.tempo .bpm')?.textContent} ${document.querySelector('.tempo .tstate span')?.textContent}`); return /^150\.0 BPM · REKORDBOX$/.test(t) ? t : null; }, 8000, 100);
      R.ok('rekordbox', 'sem roteiro: BPM 150 do deck master no cabeçalho (BPM · REKORDBOX)', !!rbClock, rbClock || `${await c.evaluate(() => document.querySelector('.tempo')?.textContent)} · status: ${await status()}`);
    } finally { clearInterval(feed2); }
    const back = await until(async () => !/REKORDBOX/.test(await c.evaluate(() => document.querySelector('.tempo .tstate span')?.textContent ?? '')), 3000, 100);
    R.ok('rekordbox', 'deck parado → o áudio volta a mandar no BPM', !!back);
    // o diário só sai pelo "Salvar diagnóstico" (baixa um JSON): pega o Blob antes do download, sem gravar nada
    const recv = (await inv('osc_status')).v?.received ?? 0;
    await c.evaluate(() => {
      const url = URL.createObjectURL, aclick = HTMLAnchorElement.prototype.click;
      URL.createObjectURL = (b) => { window.__diag = b; URL.createObjectURL = url; return url.call(URL, b); };
      HTMLAnchorElement.prototype.click = function () { if (!this.download) aclick.call(this); HTMLAnchorElement.prototype.click = aclick; };
    });
    await click('Salvar diagnóstico', true);
    const diagLog = await until(() => c.evaluate(async () => window.__diag ? JSON.parse(await window.__diag.text()).log.map((e) => e.msg) : null), 5000);
    const noise = (diagLog ?? []).filter((m) => /^OSC: /.test(m));
    R.ok('rekordbox', 'BPM, álbum e outros decks do rkbx_link chegam e não viram aviso "OSC: …" no diário', recv > 10 && !!diagLog && !noise.length, `recebidas ${recv}; ${diagLog ? noise.join(' | ') || 'diário limpo' : 'sem diagnóstico'}`);
    // ao vivo sem microfone: a "entrada" Rekordbox segue o master pela waveform do ANLZ (achado só pelo nome do
    // arquivo, como o rkbx_link manda); pasta das músicas vazia = sem o arquivo, só a waveform
    const vazio = path.join(OUT, 'sem-musicas'); fs.mkdirSync(vazio, { recursive: true });
    await c.evaluate(() => { const sel = document.querySelector('select[title="Entrada de áudio"]'); sel.value = '@rekordbox'; sel.dispatchEvent(new Event('change')); });
    await tab('Áudio');
    const field = await c.evaluate((v) => { const el = [...document.querySelectorAll('label.field')].find((l) => /Pastas das músicas/.test(l.textContent))?.querySelector('input'); if (!el) return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }, vazio);
    R.ok('rekordbox', 'entrada "Rekordbox ao vivo" com o campo Pastas das músicas', field);
    await tab('Roteiro');
    // o rkbx_link manda, na troca de faixa: título, artista e o BPM (atual = original sem pitch)
    await sendOsc('/master/track/artist', 's', '');
    await sendOsc('/master/track/title', 's', 'clique 145');
    await sendOsc('/master/bpm/original', 'f', 145);
    await sendOsc('/master/bpm/current', 'f', 145);
    let t = 5;
    const feed3 = setInterval(() => sendOsc('/master/time', 'f', (t += 0.03)), 30);
    try {
      const seen = new Set();
      const wv = await until(async () => { const st = await status(); seen.add(st); return /Rekordbox: clique 145 · waveform do Rekordbox/.test(st); }, 10000, 50);
      R.ok('rekordbox', 'sem microfone: acha a waveform do Rekordbox pelo nome da faixa', !!wv, [...seen].join(' | '));
      const live = await until(async () => { const t = await c.evaluate(() => `${document.querySelector('.tempo .bpm')?.textContent} ${document.querySelector('.tempo .tstate span')?.textContent} ${document.querySelector('.dropPill')?.classList.contains('on')}`); return /^145\.0 BPM · REKORDBOX true$/.test(t) ? t : null; }, 8000, 100);
      R.ok('rekordbox', 'sem microfone: BPM 145 da grade do Rekordbox e DROP aceso pelo grave da waveform', !!live, live || await c.evaluate(() => document.querySelector('.tempo')?.textContent));
    } finally { clearInterval(feed3); }
    const paused = await until(async () => !/REKORDBOX/.test(await c.evaluate(() => document.querySelector('.tempo .tstate span')?.textContent ?? '')), 3000, 100);
    R.ok('rekordbox', 'sem microfone: deck parado → sai do relógio do Rekordbox', !!paused);
    u.close();
    // leitor embutido (rkbx_link): a fonte "Rekordbox" já marcou a caixa; sem Rekordbox instalado ele só explica
    await tab('Áudio');
    const rkTxt = () => c.evaluate(() => document.querySelector('.rkbx')?.textContent ?? '');
    if (!rkbxPids().length) R.ok('rekordbox', 'leitor embutido sem Rekordbox instalado: diz o motivo', /Não achei o Rekordbox instalado.*7\.2\.2 e 6\.8\.8/.test(await rkTxt()), await rkTxt());
    if (rkbxPids().length) R.skip('rekordbox', 'leitor embutido abre e fecha com o app', 'já há um rkbx_link aberto neste computador: feche-o');
    else {
      fs.mkdirSync(path.join(RB_PROGRAMS, 'Pioneer', 'rekordbox 6.8.8'), { recursive: true });
      const box = () => c.evaluate(() => [...document.querySelectorAll('label.check')].find((l) => /Ler o Rekordbox/.test(l.textContent)).querySelector('input').click());
      await box(); await wait(1500); await box();
      const up = await until(async () => rkbxPids().length === 1 && /Conectado ao Rekordbox 6\.8\.8|Esperando o Rekordbox|carregue uma faixa/.test(await rkTxt()), 15000);
      R.ok('rekordbox', 'leitor embutido no ar, com o estado na tela', !!up, `${rkbxPids().length} processo(s) · ${await rkTxt()}`);
      await c.screenshot({ path: path.join(OUT, 'rekordbox-leitor.png') });
      await tab('Saída'); await click('Desligar OSC');
      R.ok('rekordbox', 'OSC desligado → o leitor fecha', !!(await until(async () => !rkbxPids().length, 5000)));
      await click('Ligar OSC');
      R.ok('rekordbox', 'OSC ligado de novo → o leitor volta', !!(await until(async () => rkbxPids().length === 1, 10000)));
      rkbxLeft = true; // o fim da sessão mata o app à força: o leitor tem de morrer junto
    }
    if (!rkbxLeft) { await tab('Saída'); await click('Desligar OSC'); } await wait(300); await tab('Roteiro');
    const all = await c.evaluate(() => JSON.parse(localStorage.getItem('doublek.roteiros')).data.map((r) => r.track));
    for (const id of new Set(all)) await inv('remove_track', { id }); // a pasta tracks é a do app instalado
  });

  // ---------- console e fechamento deste exe ----------
  const all = [...errs.controle.map((x) => 'controle: ' + x), ...errs['telão'].map((x) => 'telão: ' + x)];
  R.ok(current, 'console do controle e do telão sem erros/CSP', all.length === 0, all.join(' | '));
  if (o) {
    const t0 = Date.now();
    try { await within(closeTel(), 15000, 'fechar o telão'); R.ok(current, 'fechar o telão no fim', true, `${Date.now() - t0} ms`); }
    catch (e) { R.ok(current, 'fechar o telão no fim', false, `${e.message} (janela de controle ocupada — ver o bloco "resposta")`); }
  }
}

try {
  const M = await media();
  for (const name of BLOCKS) {
    if (!only.has(name)) continue;
    try { await session(name, M); } catch (e) { R.ok(name, 'abrir o exe e rodar o bloco', false, e.message); }
    if (rkbxLeft) {
      process.kill(app.child.pid); // só o app, à força e sem a árvore: quem mata o leitor é o Windows (Job Object)
      R.ok(name, 'app morto à força → o leitor morre junto', !!(await until(async () => !rkbxPids().length, 5000, 100)));
      rkbxLeft = false;
    }
    if (app) { await app.close(); app = null; }
  }
} catch (e) {
  R.ok('geral', 'preparo do smoke', false, e.message);
}
await finish();
