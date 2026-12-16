// Rekordbox → roteiro: lê a coleção exportada em XML (Arquivo → Exportar coleção em formato xml) e converte a grade
// e os cues de uma faixa para o roteiro. Só regras, sem Svelte nem Tauri. Formato: atributos em TRACK / TEMPO /
// POSITION_MARK e as playlists em NODE (o XML do Rekordbox não tem texto entre tags, então regex basta; DOMParser
// não existe no node dos checks).
import { beatAt, uid, type Cue, type Roteiro, type Tempo } from './roteiro.ts';
import type { OscArg } from './osc.ts';

/** TEMPO: a partir de `t` s, `bpm`; `beat` = posição no compasso (1–4) do beat que cai em `t` ("Battito"). */
export type RbTempo = { t: number; bpm: number; beat: number };
/** POSITION_MARK: `num` −1 = memory cue, 0–7 = hot cue A–H; `type` 4 = loop. */
export type RbMark = { name: string; type: number; start: number; num: number };
export type RbTrack = {
  id: string; name: string; artist: string; bpm: number; key: string; duration: number;
  location: string; // caminho no disco (Windows: C:\...)
  tempo: RbTempo[]; marks: RbMark[];
};
export type RbPlaylist = { name: string; ids: string[] };
export type RbCollection = { tracks: RbTrack[]; playlists: RbPlaylist[] };

export const MAX_TRACKS = 100_000;
const MAX_TEMPO = 20_000; // grade dinâmica pode ter um marcador por beat
const MAX_MARKS = 200;
const MAX_SEGS = 500; // o mesmo teto do validTempo do roteiro

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const unescape = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] !== '#') return ENT[e] ?? m;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });

/** Atributos de uma tag (valores entre aspas duplas, como o Rekordbox escreve). */
function attrs(s: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:]+)="([^"]*)"/g)) o[m[1]] = unescape(m[2]);
  return o;
}

/** `file://localhost/C:/M%C3%BAsicas/a.mp3` → `C:\Músicas\a.mp3` (macOS: `/Users/...`). */
export function locationToPath(loc: string): string {
  let p = loc.replace(/^file:\/\/(localhost)?\//i, '');
  try { p = decodeURIComponent(p); } catch { /* % solto: fica como veio */ }
  return /^[a-z]:\//i.test(p) ? p.replace(/\//g, '\\') : '/' + p;
}

const num = (v: string | undefined, d = 0) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : d; };
// tag com atributos que podem conter '>' entre aspas
const TAG = String.raw`((?:[^>"]|"[^"]*")*)`;

/** XML da coleção → faixas e playlists. Lança se não for um export do Rekordbox. */
export function parseCollection(xml: string): RbCollection {
  if (!/<DJ_PLAYLISTS\b/.test(xml)) throw new Error('não é uma coleção exportada do Rekordbox (falta DJ_PLAYLISTS)');
  const cut = xml.search(/<PLAYLISTS\b/);
  const coll = cut < 0 ? xml : xml.slice(0, cut), lists = cut < 0 ? '' : xml.slice(cut);

  const tracks: RbTrack[] = [];
  for (const m of coll.matchAll(new RegExp(String.raw`<TRACK\b${TAG}>`, 'g'))) {
    if (tracks.length >= MAX_TRACKS) break;
    const selfClose = m[1].endsWith('/');
    const a = attrs(m[1]);
    if (!a.Location) continue;
    const body = selfClose ? '' : coll.slice(m.index! + m[0].length, coll.indexOf('</TRACK>', m.index!));
    const tempo: RbTempo[] = [], marks: RbMark[] = [];
    for (const t of body.matchAll(new RegExp(String.raw`<TEMPO\b${TAG}>`, 'g'))) {
      if (tempo.length >= MAX_TEMPO) break;
      const x = attrs(t[1]);
      const tt = { t: num(x.Inizio, NaN), bpm: num(x.Bpm, NaN), beat: Math.round(num(x.Battito, 1)) };
      if (Number.isFinite(tt.t) && tt.t >= 0 && tt.bpm >= 20 && tt.bpm <= 400) tempo.push(tt);
    }
    for (const p of body.matchAll(new RegExp(String.raw`<POSITION_MARK\b${TAG}>`, 'g'))) {
      if (marks.length >= MAX_MARKS) break;
      const x = attrs(p[1]);
      const mk = { name: (x.Name ?? '').slice(0, 40), type: Math.round(num(x.Type)), start: num(x.Start, NaN), num: Math.round(num(x.Num, -1)) };
      if (Number.isFinite(mk.start) && mk.start >= 0) marks.push(mk);
    }
    tempo.sort((x, y) => x.t - y.t);
    tracks.push({
      id: a.TrackID ?? '', name: a.Name ?? '', artist: a.Artist ?? '', bpm: num(a.AverageBpm), key: a.Tonality ?? '',
      duration: num(a.TotalTime), location: locationToPath(a.Location), tempo, marks,
    });
  }

  // playlists: NODE Type="1" com <TRACK Key=.../> (KeyType 0 = TrackID, 1 = Location); pastas (Type 0) viram "Pasta / Lista"
  const byLoc = new Map(tracks.map((t) => [t.location, t.id]));
  const playlists: RbPlaylist[] = [], path: string[] = [];
  let cur: (RbPlaylist & { byLoc: boolean }) | null = null;
  for (const m of lists.matchAll(new RegExp(String.raw`<(/?)(NODE|TRACK)\b${TAG}>`, 'g'))) {
    const [, close, tag, rest] = m;
    if (tag === 'TRACK') {
      const k = attrs(rest).Key;
      if (cur && k) cur.ids.push(cur.byLoc ? byLoc.get(locationToPath(k)) ?? '' : k);
      continue;
    }
    if (close) { path.pop(); cur = null; continue; }
    const a = attrs(rest), selfClose = rest.endsWith('/');
    const name = a.Name ?? '';
    if (a.Type === '1') {
      cur = { name: [...path.slice(1), name].join(' / '), ids: [], byLoc: a.KeyType === '1' };
      playlists.push(cur);
    }
    if (!selfClose) path.push(name); else if (a.Type === '1') cur = null;
  }
  for (const p of playlists) { p.ids = p.ids.filter(Boolean); delete (p as { byLoc?: boolean }).byLoc; }
  return { tracks, playlists };
}

export type RbGrid = { bpm: number; anchor: number; barShift: number; tempo?: Tempo[] };

/**
 * Grade do Rekordbox → grade do roteiro. O beat 0 do roteiro é o 1º beat da grade a partir do início do arquivo
 * (como o track.rs faz); o índice é contínuo entre trechos (âncora de cada trecho = beat 0 extrapolado).
 * null = faixa sem grade (não analisada no Rekordbox).
 */
export function gridOf(t: RbTrack): RbGrid | null {
  const ts = t.tempo;
  if (!ts.length) return null;
  const f = ts[0], p0 = 60 / f.bpm;
  const k = Math.floor(f.t / p0 + 1e-6); // beats da grade antes do 1º marcador (grade estendida até o início do arquivo)
  const segs: Tempo[] = [];
  let n = k, prev = f;
  for (const m of ts) {
    if (m !== f) n += Math.round(((m.t - prev.t) * prev.bpm) / 60);
    prev = m;
    if (segs.length && Math.abs(segs[segs.length - 1].bpm - m.bpm) < 1e-3) continue; // mesmo andamento: um trecho só
    segs.push({ t: segs.length ? m.t : 0, bpm: m.bpm, anchor: m.t - (n * 60) / m.bpm });
  }
  const barShift = (((5 - f.beat + k) % 4) + 4) % 4; // beat com Battito 1 = início do compasso
  if (segs.length > MAX_SEGS) {
    // grade dinâmica fina demais para o roteiro: BPM médio entre o 1º e o último marcador, mesma fase no início
    const l = ts[ts.length - 1], bpm = ((n - k) * 60) / (l.t - f.t);
    return { bpm: +bpm.toFixed(3), anchor: f.t - k * (60 / bpm), barShift };
  }
  const g: RbGrid = { bpm: segs[0].bpm, anchor: segs[0].anchor, barShift };
  if (segs.length > 1) g.tempo = segs;
  return g;
}

/** Roteiro novo a partir da faixa do Rekordbox (a música já guardada no app com o id `track`). */
export function roteiroOf(t: RbTrack, track: string): Roteiro {
  const g = gridOf(t);
  const file = t.location.split(/[\\/]/).pop() ?? t.location;
  const r: Roteiro = {
    id: uid(), name: (t.artist ? `${t.artist} - ${t.name}` : t.name || file).slice(0, 40), track, trackName: file,
    bpm: g?.bpm ?? 0, anchor: g?.anchor ?? 0, barShift: g?.barShift ?? 0, goBeat: 0, cues: [], rb: t.location,
  };
  if (g?.tempo) r.tempo = g.tempo;
  return r;
}

const HOT = 'ABCDEFGH';

/**
 * Cues do Rekordbox → pontos de cena no beat mais próximo. Hot cue A–H → pad 1–8; memory cue e loop → pad 1.
 * No mesmo beat, o hot cue ganha do memory cue. Todos com `src: 'rb'` (re-importar troca só estes).
 */
export function cuesOf(t: RbTrack, r: Roteiro): Cue[] {
  if (!r.bpm) return [];
  const at = new Map<number, Cue & { hot: boolean }>();
  for (const m of t.marks) {
    const beat = Math.round(beatAt(r, m.start)), hot = m.num >= 0 && m.num < 8;
    if (at.get(beat)?.hot && !hot) continue;
    const label = m.name || (hot ? `Hot ${HOT[m.num]}` : m.type === 4 ? 'Loop' : 'Memory');
    at.set(beat, { id: uid(), beat, kind: 'scene', scene: hot ? m.num : 0, fade: 0, label, src: 'rb', hot });
  }
  return [...at.values()].sort((a, b) => a.beat - b.beat).map(({ hot: _, ...c }) => c);
}

// ---------- análise (ANLZ) que o Rust lê da pasta do Rekordbox: src-tauri/src/rekordbox.rs ----------
export type RbGroup = 'intro' | 'up' | 'down' | 'chorus' | 'verse' | 'bridge' | 'outro';
export type RbPhrase = { t: number; end: number; group: RbGroup; label: string };
/** Waveform de 3 bandas a cada 20 ms (a base do TrackInfo) + frases em segundos. */
export type RbAnlz = { wave: { low: number[]; mid: number[]; high: number[] } | null; phrases: RbPhrase[] };

/** Cena padrão de cada tipo de frase (pad 1–8 = 0–7); o DJ troca depois no ponto. */
export const PHRASE_SCENE: Record<RbGroup, number> = { intro: 0, verse: 1, up: 1, chorus: 2, down: 3, bridge: 3, outro: 0 };
export const PHRASE_COLOR: Record<RbGroup, string> = {
  intro: '#5b8cff', verse: '#8f7cff', up: '#ffb020', chorus: '#ff4d6d', down: '#3ec7c2', bridge: '#3ec7c2', outro: '#5b8cff',
};

/** Um ponto de cena no começo de cada frase, só onde ainda não há ponto (clicar de novo não duplica). */
export function phraseCues(phrases: RbPhrase[], r: Roteiro): Cue[] {
  if (!r.bpm) return [];
  const taken = new Set(r.cues.map((c) => c.beat)), out: Cue[] = [];
  for (const p of phrases) {
    const beat = Math.round(beatAt(r, p.t));
    if (taken.has(beat)) continue;
    taken.add(beat);
    out.push({ id: uid(), beat, kind: 'scene', scene: PHRASE_SCENE[p.group] ?? 0, fade: 0, label: p.label, src: 'rb' });
  }
  return out;
}

/** Troca os pontos que vieram do Rekordbox pelos novos; os pontos do DJ ficam. */
export const mergeRbCues = (cues: Cue[], rb: Cue[]) => [...cues.filter((c) => c.src !== 'rb'), ...rb];

// ---------- ao vivo: OSC do rkbx_link (github.com/grufkork/rkbx_link), só o deck master ----------
/** O que o rkbx_link conta do deck master: faixa e posição (s). */
export type RbLiveMsg = { title?: string; artist?: string; time?: number };

/** Mensagem do rkbx_link → parte do estado ao vivo; null = não é do rkbx_link (ou é de outro deck). */
export function rkbxMsg(addr: string, args: OscArg[] = []): RbLiveMsg | null {
  const a = args[0];
  if (addr === '/master/time' || addr === '/time/master') {
    return (a?.t === 'f' || a?.t === 'i') && typeof a.v === 'number' && Number.isFinite(a.v) && a.v >= 0 ? { time: a.v } : null;
  }
  const m = /^\/master\/track\/(title|artist)$/.exec(addr);
  return m && a?.t === 's' && typeof a.v === 'string' ? { [m[1]]: a.v.slice(0, 200) } : null;
}

/** Estado do rkbx_link embutido (comando `rkbx_status`); `lines` = últimas linhas dele, a mais nova no fim. */
export type RkbxStatus = { state: 'off' | 'external' | 'running' | 'exited'; version: string; lines: string[] };

/** O que a linha do rkbx_link quer dizer para o DJ. Vale a mais nova que estiver aqui. */
const RKBX_SAYS: [string, (v: string) => string, boolean][] = [
  ['Connected to Rekordbox!', (v) => `Conectado ao Rekordbox ${v}.`, false],
  ['Rekordbox process not found', () => 'Esperando o Rekordbox abrir…', false],
  ['Snapshot failed', () => 'Esperando o Rekordbox abrir…', false],
  ['Connection to Rekordbox lost', () => 'O Rekordbox fechou ou parou de responder. Tentando de novo a cada 3 s…', true],
  ['Read memory failed', (v) => `Rekordbox aberto, mas sem leitura: carregue uma faixa em cada deck e confira se a versão aberta é a ${v}.`, true],
  ['Failed to start module OSC', () => 'O leitor não conseguiu mandar os dados para o DoubleK. Desmarque e marque a caixa.', true],
];
export function rkbxState(st: RkbxStatus): { text: string; warn: boolean } {
  if (st.state === 'off') return { text: 'Leitor parado: ligue o OSC (aba Saída).', warn: true };
  if (st.state === 'external') return { text: 'Usando o rkbx_link que já estava aberto (ele precisa mandar para a porta do OSC do DoubleK). Para usar o embutido, feche-o, desmarque e marque a caixa.', warn: false };
  if (st.state === 'exited') return { text: `O leitor fechou sozinho. Desmarque e marque a caixa para abrir de novo.${st.lines.length ? ` Última mensagem: ${st.lines.at(-1)}` : ''}`, warn: true };
  for (const l of [...st.lines].reverse()) {
    const hit = RKBX_SAYS.find(([k]) => l.includes(k));
    if (hit) return { text: hit[1](st.version), warn: hit[2] };
  }
  return { text: 'Abrindo o leitor do Rekordbox…', warn: false };
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/**
 * Roteiro da faixa que está no master. Com a coleção aberta: título (+ artista) → caminho → roteiro com esse `rb`.
 * Sem ela: o nome padrão do roteiro ("Artista - Título", até 40 letras).
 */
export function matchLive(list: Roteiro[], title: string, artist: string, coll: RbCollection | null): Roteiro | null {
  if (!title) return null;
  if (coll) {
    const locs = new Set(coll.tracks.filter((t) => fold(t.name) === fold(title) && (!artist || fold(t.artist) === fold(artist))).map((t) => t.location));
    const r = list.find((x) => x.rb && locs.has(x.rb));
    if (r) return r;
  }
  const want = fold((artist ? `${artist} - ${title}` : title).slice(0, 40));
  return list.find((x) => x.rb && fold(x.name) === want) ?? null;
}

/** Busca por título/artista (sem acento, sem caixa) dentro da playlist escolhida ('' = coleção inteira). */
export function search(c: RbCollection, q: string, playlist = -1, max = 200): RbTrack[] {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const words = norm(q).split(/\s+/).filter(Boolean);
  const pool = playlist >= 0 && c.playlists[playlist]
    ? (() => { const ids = new Map(c.tracks.map((t) => [t.id, t])); return c.playlists[playlist].ids.map((i) => ids.get(i)!).filter(Boolean); })()
    : c.tracks;
  const out: RbTrack[] = [];
  for (const t of pool) {
    const s = norm(`${t.artist} ${t.name}`);
    if (words.every((w) => s.includes(w))) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}
