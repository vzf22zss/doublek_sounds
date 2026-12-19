// Base visual (DK-150): prova que os efeitos de hoje desenham pixel a pixel igual depois de uma mudança.
// Sobe o vite em modo dev, abre o Edge headless com renderização por software (swiftshader: determinística na mesma
// máquina), congela o relógio (performance.now) e o sorteio (Math.random), toca 2 s de um "psy" sintético a 145 BPM
// e tira o SHA-256 de 12 quadros de cada caso: as cenas padrão, todos os presets e cada módulo do Psy Engine.
//
// Uso: DOUBLEK_MOCK=<pasta com node_modules/puppeteer-core> node scripts/visual/golden.mjs [--write] [--out=<pasta>]
//   sem --write: compara com baseline.json (código 1 se algum caso de lá mudou; casos novos só aparecem na lista)
//   --write:     grava baseline.json (só faça isso a partir da main, antes de mexer em efeito)
//   --out:       também salva o PNG de cada caso (para olhar um efeito novo)
//   --gpu:       usa a placa de vídeo (ANGLE/D3D11, como o WebView2) em vez do swiftshader: só confere que todo
//                shader compila e desenha sem erro; não compara hash
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { puppeteer, EDGE } from '../e2e/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = path.join(ROOT, 'scripts/visual/baseline.json');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}`))?.split('=')[1] ?? (process.argv.includes(`--${k}`) ? '' : undefined);
const write = arg('write') !== undefined, out = arg('out'), gpu = arg('gpu') !== undefined;

// Casos extras além das cenas e presets: cada módulo sozinho (os efeitos novos entram AQUI, no fim)
const SOLO = {
  'solo:organic': { organic: 0.8 }, 'solo:tunnel': { tunnel: 0.8 }, 'solo:particles': { particles: 0.8 },
  'solo:mandala': { mandala: 0.8 }, 'solo:kaleido': { kaleido: 0.8 }, 'solo:glitch': { glitch: 0.8 },
  'solo:trail': { trail: 0.8 },
  'solo:lasers': { lasers: 0.9 }, 'solo:echo': { echo: 0.9 }, // DK-155/156
  'opcao:hideLogo': { hideLogo: true, bgGrad: true, fxRings: 0 },
  'solo:fractal': { fractal: 0.9 }, 'solo:stars': { stars: 0.9 }, 'solo:rays': { rays: 0.9 }, // DK-151/152/158
  'solo:moire': { moire: 0.9 }, 'solo:invert': { invert: 0.9, invertHue: 30 }, 'solo:mosaic': { mosaic: 0.9 }, // DK-153/154/159
  'solo:scope': { scope: 0.9 }, 'solo:tilt': { tilt: 0.9 }, // DK-160/157
  'combo:tilt+stars': { tilt: 0.5, tiltSway: 1, stars: 1 }, // cantos do quadro inclinado (relato do telão, 2026-12-19)
};

const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });

const port = await freePort();
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), logLevel: 'error', server: { port, strictPort: true } });
await vite.listen();
const dir = fs.mkdtempSync(path.join(process.env.TEMP ?? '/tmp', 'doublek-golden-'));
const browser = await puppeteer().launch({
  executablePath: EDGE, headless: true, userDataDir: dir,
  args: ['--no-first-run', '--force-device-scale-factor=1', ...(gpu ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
});
let code = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error('página:', e.message); code = 1; });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location()?.url ?? '')) { console.error('console:', m.text(), m.location()?.url ?? ''); code = 1; } }); // shader que não compila cai aqui
  await page.goto(`http://localhost:${port}/src/lib/types.ts`); // qualquer arquivo servido com 200: só para ter a origem do vite
  const res = await page.evaluate(async (SOLO, png) => {
    const { Renderer } = await import('/src/render/renderer.ts');
    const { VISUAL, loadScenes, validVisual } = await import('/src/lib/settings.ts');
    const { FACTORY_PRESETS } = await import('/src/lib/presets.ts');
    const { assetSync } = await import('/src/lib/assets.ts');
    let T = 0, seed = 1;
    Object.defineProperty(performance, 'now', { value: () => T, configurable: true });
    Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

    const cases = [];
    loadScenes().forEach((s, i) => s && cases.push([`cena:${i + 1}:${s.name}`, s.look]));
    for (const p of FACTORY_PRESETS) cases.push([`preset:${p.id}`, p.look]);
    for (const [k, o] of Object.entries(SOLO)) cases.push([k, o]);

    const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
    const out = {};
    for (const [name, look] of cases) {
      T = 0; seed = 1;
      const v = validVisual({ ...structuredClone(VISUAL), ...structuredClone(look) });
      const cv = document.createElement('canvas');
      cv.style.cssText = 'width:320px;height:180px;display:block';
      document.body.replaceChildren(cv);
      const r = new Renderer(cv, v);
      await assetSync(r)(v, true);
      const bpm = 145, beatMs = 60000 / bpm, gl = cv.getContext('webgl2'), shots = [];
      for (let f = 0; f < 120; f++) {
        T = f * (1000 / 60);
        const ab = T / beatMs, beat = Math.floor(ab), ph = ab - beat, kick = ph < (1000 / 60) / beatMs ? 1 : 0;
        const env = Math.exp(-ph * 6);
        r.setFrame({
          peak: 0.8, rms: 0.4, bands: [0.7 * env, 0.6 * env, 0.4, 0.3 + 0.2 * (ph > 0.5), 0.2], levels: [0.8 * env, 0.7 * env, 0.5, 0.4, 0.3],
          kick, bpm, locked: true, holding: false, beatPhase: ph, beat, flux: 0.3, thr: 0.2,
          spectrum: Array.from({ length: 64 }, (_, i) => Math.max(0, 0.9 - i / 70) * (0.6 + 0.4 * env)), low: 1, pos: -1,
        });
        r.render(T);
        if (f % 10 === 9) { // 12 quadros ao longo dos 2 s: pega o glitch (120 ms depois do kick) e o que anda com o tempo
          const px = new Uint8Array(cv.width * cv.height * 4);
          gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
          shots.push(px);
        }
      }
      const all = new Uint8Array(shots.reduce((n, x) => n + x.length, 0));
      shots.reduce((o, x) => (all.set(x, o), o + x.length), 0);
      out[name] = { hash: hex(await crypto.subtle.digest('SHA-256', all)), png: png ? cv.toDataURL('image/png') : null };
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    return out;
  }, SOLO, !!out);

  if (out) {
    fs.mkdirSync(out, { recursive: true });
    for (const [k, { png }] of Object.entries(res)) fs.writeFileSync(path.join(out, k.replace(/[^\w.-]+/g, '_') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  }
  const hashes = Object.fromEntries(Object.entries(res).map(([k, x]) => [k, x.hash]));
  if (gpu) {
    console.log(`--gpu: ${Object.keys(hashes).length} casos desenhados na placa de vídeo (hash não se compara fora do swiftshader)`);
  } else if (write) {
    fs.writeFileSync(BASE, JSON.stringify(hashes, null, 2) + '\n');
    console.log(`baseline.json gravado: ${Object.keys(hashes).length} casos`);
  } else {
    const base = JSON.parse(fs.readFileSync(BASE, 'utf8'));
    let same = 0;
    for (const [k, h] of Object.entries(base)) {
      if (!(k in hashes)) { console.log(`SUMIU   ${k}`); code = 1; } else if (hashes[k] !== h) { console.log(`MUDOU   ${k}`); code = 1; } else same++;
    }
    for (const k of Object.keys(hashes)) if (!(k in base)) console.log(`NOVO    ${k}`);
    console.log(`${same}/${Object.keys(base).length} casos da base iguais pixel a pixel`);
  }
} finally {
  await browser.close();
  await vite.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
process.exit(code);
