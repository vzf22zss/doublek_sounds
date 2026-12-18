'use strict';
// Celular do DoubleK: pareia (código ou QR com #c=) e manda comandos /doublek/v1/... (os mesmos do OSC, ver
// docs/OSC.md) por POST /cmd. O estado chega empurrado pelo app em GET /events (SSE): sem polling. As abas Efeitos,
// Áudio e Mais se montam pelo esquema que o app manda (src/lib/remote-ui.ts). Sem framework. Nada vindo do app vira
// HTML: só textContent.

const $ = (id) => document.getElementById(id);
const P = '/doublek/v1/';
const KEY = 'doublek.pair'; // localStorage {token, exp}: o pareamento vale 12 h, mesmo fechando a aba
const HOLD = 1500; // depois de mexer, o estado do app não desfaz o controle por este tempo
let token = null, exp = 0;
try { ({ token, exp } = JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
if (!token || exp * 1000 <= Date.now()) token = null;
let st = {}, vals = {}, schema = null, blockedUntil = 0, offlineOn = false;
const touched = {}; // chave → hora do último toque
const ctls = []; // controles do esquema: { c, row, set(v) }
let q = Promise.resolve(); // botões em fila: dois toques rápidos chegam no app na ordem certa

function saveToken(t, e) {
  token = t; exp = e || 0;
  try { t ? localStorage.setItem(KEY, JSON.stringify({ token: t, exp })) : localStorage.removeItem(KEY); } catch {}
}

/** fetch com tempo-limite de 2 s; status 0 = não chegou no app. */
async function api(method, path, body) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 2000);
  try {
    const headers = {};
    if (token) headers.authorization = 'Bearer ' + token;
    if (body) headers['content-type'] = 'application/json';
    const r = await fetch(path, { method, headers, body: body && JSON.stringify(body), signal: ctl.signal, cache: 'no-store' });
    let j = {};
    try { j = await r.json(); } catch {}
    return { status: r.status, j };
  } catch {
    return { status: 0, j: {}, timeout: ctl.signal.aborted };
  } finally {
    clearTimeout(timer);
  }
}

function show(paired) {
  $('pair').hidden = paired;
  $('ctl').hidden = !paired;
  if (!paired) { $('code').value = ''; $('code').focus(); }
}

/** O app desconectou ou o pareamento venceu → volta ao pareamento. */
function lost(why) {
  disconnect();
  saveToken(null);
  show(false);
  $('pairErr').textContent = (why || 'Desconectado pelo app') + '.';
}

// ---------- pareamento ----------
let pairSeq = 0;
async function pair() {
  const code = $('code').value.replace(/\D/g, '');
  if (code.length !== 6) { $('pairErr').textContent = 'O código tem 6 dígitos.'; return; }
  $('pairBtn').disabled = true;
  const my = ++pairSeq;
  const r = await api('POST', '/pair', { code });
  if (my !== pairSeq) return;
  $('pairBtn').disabled = false;
  if (r.status === 200 && r.j.token) {
    saveToken(r.j.token, r.j.exp);
    $('pairErr').textContent = '';
    show(true);
    connect();
    return;
  }
  if (r.status === 429) { blockedUntil = Date.now() + 60000; countdown(); return; }
  $('pairErr').textContent = r.status === 401 ? 'Código errado ou vencido: confira no app.' : r.status ? r.j.error || 'Erro ' + r.status : 'Sem conexão com o app.';
  $('code').select();
}

function countdown() {
  const left = Math.ceil((blockedUntil - Date.now()) / 1000);
  if (left <= 0) { $('pairErr').textContent = ''; return; }
  $('pairErr').textContent = `Muitas tentativas: espere ${left} s (ou mostre um código novo no app).`;
  setTimeout(countdown, 1000);
}

$('code').addEventListener('input', () => {
  const v = $('code').value.replace(/\D/g, '').slice(0, 6);
  $('code').value = v;
  if (v.length === 6) pair();
});
$('pairBtn').addEventListener('click', pair);

// ---------- conexão: stream de eventos com vigia ----------
let es = null, lastEv = 0, backoff = 500, retryT = 0, parked = false;

function offline(on) {
  offlineOn = on;
  $('offline').hidden = !on;
  $('conn').classList.toggle('on', !on);
  document.body.classList.toggle('off', on);
  for (const el of document.querySelectorAll('main button, main input, main select, #panic')) el.disabled = on || el.dataset.lock === '1';
}

function disconnect() {
  clearTimeout(retryT);
  if (es) { es.close(); es = null; }
}

function alive() {
  lastEv = Date.now();
  backoff = 500;
  offline(false);
}

function connect() {
  disconnect();
  if (!token) return;
  parked = false;
  lastEv = Date.now();
  es = new EventSource('/events?t=' + encodeURIComponent(token));
  es.addEventListener('schema', (e) => { alive(); try { schema = JSON.parse(e.data); build(); } catch {} });
  es.addEventListener('state', (e) => { alive(); try { render(JSON.parse(e.data)); } catch {} });
  es.addEventListener('ping', alive);
  es.addEventListener('bye', (e) => {
    let why = '';
    try { why = JSON.parse(e.data); } catch {}
    disconnect();
    if (/outra conexão/.test(why)) { parked = true; offline(true); $('offline').textContent = 'Controle aberto em outra aba — toque aqui para usar este.'; return; }
    if (/desligado/.test(why)) { offline(true); retry(); return; } // o pareamento volta a valer quando o app religar
    lost(why);
  });
  es.onerror = () => { if (es && es.readyState === EventSource.CLOSED) { disconnect(); retry(); } };
}

/** Depois de cair: pergunta ao /state se o token ainda vale (401 = desconectado) e reconecta com espera crescente. */
function retry() {
  clearTimeout(retryT);
  retryT = setTimeout(async () => {
    const r = await api('GET', '/state');
    if (r.status === 401) return lost(r.j.error);
    if (r.status === 200) return connect();
    offline(true);
    backoff = Math.min(backoff * 2, 5000);
    retry();
  }, backoff);
}

// vigia: 5 s sem nenhum evento (o app manda ping a cada 2 s) = conexão morta, mesmo que o navegador não saiba
setInterval(() => {
  if (!es || parked) return;
  const quiet = Date.now() - lastEv;
  if (quiet > 3000) offline(true);
  if (quiet > 5000) { disconnect(); retry(); }
}, 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && token && !parked && (!es || Date.now() - lastEv > 2500)) { backoff = 0; connect(); }
});
$('offline').addEventListener('click', () => { if (parked) connect(); });

// ---------- comandos ----------
function flash(el, ok) {
  if (!el) return;
  el.classList.add(ok ? 'sent' : 'fail');
  setTimeout(() => el.classList.remove('sent', 'fail'), 250);
}

async function send(addr, args, el) {
  const r = await api('POST', '/cmd', { addr, args: args || [] });
  if (r.status === 401) { lost(r.j.error); return false; }
  if (!r.status && es) { disconnect(); offline(true); retry(); } // não chegou: rede caiu; não espera o vigia
  flash(el, r.status === 200);
  $('msg').textContent = r.status === 200 ? '' : r.status === 429 ? 'Devagar: comandos demais por segundo.' : r.status ? r.j.error || 'Erro ' + r.status : 'Não chegou no app (sem conexão).';
  return r.status === 200;
}
const queued = (addr, args, el) => (q = q.then(() => send(addr, args, el)));
const bool = (on) => ({ t: on ? 'T' : 'F', v: on });
const arg = (v) => (typeof v === 'boolean' ? bool(v) : typeof v === 'string' ? { t: 's', v } : Number.isInteger(v) ? { t: 'i', v } : { t: 'f', v });
const hold = (k) => (touched[k] = Date.now());
const held = (k) => Date.now() - (touched[k] || 0) < HOLD;
const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch {} };

/** Opção liga/desliga, escolha ou cor: otimista na hora; volta se não chegou. */
async function setOpt(key, v, el) {
  const old = vals[key];
  vals[key] = v;
  hold(key);
  refresh();
  if (!(await queued(P + 'option/' + key, [arg(v)], el))) { vals[key] = old; touched[key] = 0; refresh(); }
}

document.addEventListener('pointerdown', (e) => { if (e.target.closest('button:not(:disabled)')) buzz(); }, { passive: true });

$('ctl').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.go) return go(b.dataset.go);
  if (b.dataset.skip) { delete b.dataset.skip; return; } // toque longo já salvou
  if (b.id === 'blackout' || b.id === 'logo') {
    const key = b.id === 'blackout' ? 'blackout' : 'logoOnly', on = !st[key];
    st[key] = on;
    hold(key);
    b.classList.toggle('on', on);
    if (!(await queued(P + b.id, [bool(on)], b))) { st[key] = !on; touched[key] = 0; b.classList.toggle('on', !on); }
    return;
  }
  if (b.id === 'rec') return queued(P + (st.rec === 'idle' || !st.rec ? 'rec/start' : 'rec/stop'), [], b);
  if (b.id === 'forget') {
    if (confirm('Esquecer este celular? Vai precisar de um código novo para parear.')) { disconnect(); saveToken(null); show(false); }
    return;
  }
  if (b.dataset.addr) queued(b.dataset.addr, b.dataset.arg ? [{ t: 'i', v: +b.dataset.arg }] : [], b);
});

// faders: um envio em voo por fader e o último valor vence; no máximo 25 por segundo somando todos (o app aceita 40)
let slot = 0;
function fader(input, key, toArg) {
  let busy = false, sent = null;
  const flush = async () => {
    if (busy) return;
    busy = true;
    while (+input.value !== sent) {
      const now = Date.now(), at = Math.max(now, slot);
      slot = at + 40;
      if (at > now) await new Promise((r) => setTimeout(r, at - now));
      sent = +input.value;
      const [addr, a] = toArg(sent);
      await send(addr, [a]);
    }
    busy = false;
  };
  input.addEventListener('input', () => { hold(key); flush(); });
}

// ---------- abas ----------
function go(tab) {
  for (const t of document.querySelectorAll('.tab')) t.hidden = t.id !== 't-' + tab;
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.go === tab);
  try { sessionStorage.setItem('doublek.tab', tab); } catch {}
  scrollTo(0, 0);
}

// ---------- esquema → controles ----------
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
const fmt = (c, v) => (typeof v !== 'number' ? '' : c.pct ? Math.round(v * 100) + '%' : v.toFixed(c.d ?? 2).replace('.', ',') + (c.u || ''));

function control(c) {
  const row = el('div', 'ctl');
  let set = () => {};
  if (c.k === 'p' || c.k === 'n') {
    const top = el('div', 'head'), name = el('span', '', c.label), out = el('output');
    top.append(name, out);
    const r = el('input');
    Object.assign(r, { type: 'range', min: c.lo, max: c.hi, step: c.step });
    r.setAttribute('aria-label', c.label);
    row.append(top, r);
    fader(r, c.key, (v) => (c.k === 'p' ? [P + 'parameter/' + c.key, { t: 'f', v: +((v - c.lo) / (c.hi - c.lo)).toFixed(4) }] : [P + 'option/' + c.key, { t: 'f', v }]));
    // otimista: o ajuste que depende deste efeito (Fatias do Caleidoscópio…) aparece/some na hora
    r.addEventListener('input', () => { out.textContent = fmt(c, +r.value); vals[c.key] = +r.value; refresh(); });
    set = (v) => { if (typeof v === 'number' && !held(c.key)) { r.value = v; out.textContent = fmt(c, v); } };
    if (c.mod || c.drop) {
      const chips = el('div', 'chips');
      if (c.mod) {
        const s = el('select', 'chip');
        s.setAttribute('aria-label', 'Fonte de ' + c.label);
        for (const [k, l] of schema.src) { const o = el('option', '', l); o.value = k; s.append(o); }
        s.addEventListener('change', () => setOpt('mod.' + c.key, s.value, s));
        chips.append(s);
        ctls.push({ c: { key: 'mod.' + c.key }, row, set: (v) => { if (!held('mod.' + c.key) && v) s.value = v; } });
      }
      if (c.drop) {
        const b = el('button', 'chip', 'só no drop');
        b.addEventListener('click', () => setOpt('drop.' + c.drop, !vals['drop.' + c.drop], b));
        chips.append(b);
        ctls.push({ c: { key: 'drop.' + c.drop }, row, set: (v) => b.classList.toggle('on', !!v) });
      }
      row.append(chips);
    }
  } else if (c.k === 'o') {
    const b = el('button', 'tog wide', c.label);
    b.addEventListener('click', () => setOpt(c.key, !vals[c.key], b));
    set = (v) => {
      const on = c.inv ? !v : !!v;
      b.classList.toggle('on', on);
      // segurança: o celular só liga; ligada, o botão trava (desligar é no computador)
      b.dataset.lock = c.only && v ? '1' : '';
      b.disabled = offlineOn || !!(c.only && v);
      b.textContent = c.label + (c.only && v ? ' — desligar só no computador' : '');
    };
    row.append(b);
  } else if (c.k === 'sel') {
    row.append(el('span', 'lbl', c.label));
    const seg = el('div', 'row');
    for (const [v, l] of c.opts) {
      const b = el('button', '', l);
      b.addEventListener('click', () => setOpt(c.key, v, b));
      seg.append(b);
    }
    row.append(seg);
    set = (v) => [...seg.children].forEach((b, i) => b.classList.toggle('on', c.opts[i][0] === v));
  } else if (c.k === 'color') {
    const l = el('label', 'color', c.label), i = el('input');
    i.type = 'color';
    i.addEventListener('change', () => setOpt(c.key, i.value, i));
    l.append(i);
    row.append(l);
    set = (v) => { if (typeof v === 'string' && !held(c.key)) i.value = v; };
  }
  ctls.push({ c, row, set });
  return row;
}

/** Seção recolhível (toque no título); o que ficou fechado é lembrado neste celular. */
let closed = {};
try { closed = JSON.parse(localStorage.getItem('doublek.closed')) || {}; } catch {}
function section(box, sec) {
  const d = el('details'), body = el('div', 'sec');
  d.open = !closed[sec.title];
  d.append(el('summary', '', sec.title), body);
  d.addEventListener('toggle', () => {
    closed[sec.title] = !d.open;
    try { localStorage.setItem('doublek.closed', JSON.stringify(closed)); } catch {}
  });
  box.append(d);
  let card = null;
  for (const c of sec.items) {
    const row = control(c);
    if (c.card) { card = el('div', 'card'); card.dataset.key = c.key; body.append(card); card.append(row); }
    else if (c.parent && card && card.dataset.key === c.parent) card.append(row);
    else { card = null; body.append(row); }
  }
}

function build() {
  ctls.length = 0;
  for (const [id, list] of [['t-fx', schema.fx], ['t-audio', schema.audio], ['t-more-x', schema.more]]) {
    const box = $(id);
    box.replaceChildren();
    for (const sec of list || []) section(box, sec);
  }
  offline(offlineOn); // aplica o desabilitado aos controles novos
  refresh();
}

/** Valores → controles; ajuste que só vale com o efeito ligado aparece só com ele (como na tela do PC). */
function refresh() {
  for (const { c, row, set } of ctls) {
    set(vals[c.key]);
    if (c.parent) row.hidden = !(typeof vals[c.parent] === 'number' ? vals[c.parent] > 0 : vals[c.parent]);
  }
  for (const card of document.querySelectorAll('.card')) card.classList.toggle('on', vals[card.dataset.key] > 0);
}

// ---------- estado do app ----------
/** Garante `n` filhos `tag` na caixa e preenche cada um. */
function kids(box, n, fill, tag = 'button') {
  while (box.children.length < n) box.append(document.createElement(tag));
  while (box.children.length > n) box.lastChild.remove();
  [...box.children].forEach(fill);
}

let lastBeat = -1, notice = -1;
function render(s) {
  s = s || {};
  for (const k of ['blackout', 'logoOnly']) if (held(k)) s[k] = st[k];
  const v = s.vals || {};
  for (const k in v) if (!held(k)) vals[k] = v[k];
  st = s;
  $('bpm').textContent = typeof s.bpm === 'number' ? s.bpm.toFixed(1) : '---.-';
  $('music').textContent = s.music || '';
  $('drop').classList.toggle('on', !!s.drop);
  $('status').textContent = s.state || '';
  if (s.beat !== lastBeat) {
    lastBeat = s.beat;
    $('led').classList.add('on');
    setTimeout(() => $('led').classList.remove('on'), 110);
  }
  if (s.notice && s.notice.t !== notice) {
    if (notice !== -1 && s.notice.msg) toast(s.notice.msg);
    notice = s.notice.t;
  }
  // Show
  $('blackout').classList.toggle('on', !!s.blackout);
  $('logo').classList.toggle('on', !!s.logoOnly);
  $('pvmode').classList.toggle('on', !!s.previewMode);
  $('staged').textContent = s.staged ? 'Preparada: ' + s.staged + ' — TAKE manda para o telão' : s.previewMode ? 'Modo preview: o pad prepara, TAKE manda.' : '';
  $('take').dataset.lock = s.staged ? '' : '1';
  $('take').disabled = offlineOn || !s.staged;
  for (const b of $('pause').children) b.classList.toggle('on', b.dataset.pause === s.pause);
  for (const b of $('macros').children) b.classList.toggle('on', !!b.dataset.macro && b.dataset.macro === s.macro);
  const names = Array.isArray(s.bankNames) && s.bankNames.length ? s.bankNames : null;
  kids($('banks'), names ? names.length : 4, (b, i) => {
    b.textContent = names ? `${i + 1} · ${names[i]}` : `Banco ${i + 1}`;
    b.dataset.addr = `${P}bank/${i + 1}`;
    b.classList.toggle('on', s.bank === i + 1);
  });
  kids($('pads'), 8, (b, i) => {
    const n = (Array.isArray(s.sceneNames) && s.sceneNames[i]) || `Cena ${i + 1}`;
    b.textContent = n;
    b.dataset.addr = `${P}scene/${i + 1}`;
    b.dataset.n = i + 1;
    b.classList.toggle('on', s.scene === i + 1);
    b.classList.toggle('staged', !!s.staged && s.staged === n);
  });
  // Camadas
  const layers = Array.isArray(s.layers) ? s.layers : [];
  if ($('layers').dataset.ids !== layers.map((l) => l.id).join()) buildLayers(layers);
  layers.forEach((l, i) => {
    const r = $('layers').children[i], [on, op, solo] = r.querySelectorAll('button, input');
    on.classList.toggle('on', !!l.on);
    if (!held('op.' + l.id)) op.value = l.op;
    solo.classList.toggle('on', s.solo === l.id);
    r.classList.toggle('dim', !!s.solo && s.solo !== l.id);
  });
  // Mais
  $('outOpen').classList.toggle('on', !!s.output);
  const recOn = s.rec && s.rec !== 'idle';
  $('rec').classList.toggle('on', !!recOn);
  $('rec').textContent = recOn ? '● Gravando — parar' : 'Gravar a saída do telão';
  $('rtName').textContent = s.roteiro ? s.roteiro.name + (s.roteiro.running ? ' · tocando' : '') : '(nenhum aberto)';
  $('rtGo').classList.toggle('on', !!(s.roteiro && s.roteiro.running));
  for (const b of $('auto').children) b.classList.toggle('on', b.dataset.auto === s.auto);
  const vids = [{ id: '', name: 'Sem vídeo' }].concat(Array.isArray(s.videos) ? s.videos : []);
  kids($('videos'), vids.length, (b, i) => {
    b.textContent = vids[i].name;
    b.dataset.addr = P + 'video' + (vids[i].id ? '/' + vids[i].id : '');
    b.classList.toggle('on', (s.video || '') === vids[i].id);
  });
  $('until').textContent = exp ? `Pareado até ${new Date(exp * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : '';
  if (offlineOn) for (const b of document.querySelectorAll('#banks button, #pads button, #videos button')) b.disabled = true;
  refresh();
}

function buildLayers(layers) {
  const box = $('layers');
  box.dataset.ids = layers.map((l) => l.id).join();
  box.replaceChildren();
  for (const l of layers) {
    const r = el('div', 'layer'), on = el('button', 'tog', l.name), op = el('input'), solo = el('button', 'solo', 'S');
    Object.assign(op, { type: 'range', min: 0, max: 1, step: 0.05 });
    op.setAttribute('aria-label', 'Opacidade ' + l.name);
    solo.setAttribute('aria-label', 'Solo ' + l.name);
    on.addEventListener('click', () => queued(`${P}layer/${l.id}/on`, [bool(!on.classList.contains('on'))], on));
    solo.addEventListener('click', () => setOpt('layerSolo', st.solo === l.id ? '' : l.id, solo));
    fader(op, 'op.' + l.id, (v) => [`${P}layer/${l.id}/opacity`, { t: 'f', v }]);
    r.append(on, op, solo);
    box.append(r);
  }
  if (offlineOn) for (const x of box.querySelectorAll('button, input')) x.disabled = true;
}

let toastT = 0;
function toast(m) {
  $('toast').textContent = m;
  $('toast').hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('toast').hidden = true), 3500);
}

// toque longo no pad = salvar o visual atual nele (com confirmação)
let pressT = 0;
$('pads').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  clearTimeout(pressT);
  pressT = setTimeout(() => {
    b.dataset.skip = '1'; // o click que vem depois do toque longo não chama a cena
    if (confirm(`Salvar o visual atual na cena ${b.dataset.n} (${b.textContent})?`)) queued(`${P}save/${b.dataset.n}`, [], b);
    setTimeout(() => delete b.dataset.skip, 500);
  }, 650);
});
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('pads').addEventListener(ev, () => clearTimeout(pressT));
$('pads').addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- início ----------
let tab0 = 'show';
try { tab0 = sessionStorage.getItem('doublek.tab') || 'show'; } catch {}
go(tab0);
const fromQr = /(?:^#|&)c=(\d{6})/.exec(location.hash);
if (fromQr) {
  history.replaceState(null, '', location.pathname); // o código não fica no histórico
  show(false);
  $('code').value = fromQr[1];
  pair();
} else {
  show(!!token);
  if (token) connect();
}
