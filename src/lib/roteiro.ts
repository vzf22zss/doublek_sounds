// Roteiro: pontos marcados numa música, em BEATS (não em segundos). Assim o mesmo roteiro serve
// quando o app toca o arquivo (grade exata) e quando o DJ toca nos decks com o pitch mexido (GO).
import { load, save } from './store.ts';
import { MAX_BANKS } from './banks.ts';

export type CueKind = 'scene' | 'fx' | 'video' | 'knob';
export type FxKind = 'strobe' | 'flash' | 'blackout' | 'logoOnly';

export type Cue = {
  id: string;
  beat: number;
  kind: CueKind;
  scene?: number; fade?: number;              // cena i, crossfade em beats
  bank?: number;                              // banco da cena (0–3); ausente = o banco aberto na hora (DK-143)
  fx?: FxKind; beats?: number; div?: number;  // efeito pontual por N beats (strobe em 1/div)
  video?: string;                             // id do vídeo ('' = sem vídeo)
  key?: string; to?: number; ramp?: number;   // ajuste visual até `to` em `ramp` beats
  label?: string;                             // nome mostrado na timeline (ex.: cue do Rekordbox)
  src?: 'rb';                                 // veio do Rekordbox: re-importar troca só estes
};

/** Trecho do mapa de andamento (análise do arquivo): a partir de `t` s, o beat n cai em anchor + n·60/bpm. */
export type Tempo = { t: number; bpm: number; anchor: number };

export type Roteiro = {
  id: string;
  name: string;
  track: string;     // id da música guardada no app
  trackName: string;
  bpm: number;
  anchor: number;    // s do 1º beat no arquivo
  tempo?: Tempo[];   // andamento que muda no arquivo (≥ 2 trechos, o 1º = bpm/anchor); ausente = bpm/anchor valem para tudo
  barShift: number;  // 0..3: em qual beat começa o compasso
  goBeat: number;    // modo DJ: em que beat do roteiro o GO é apertado
  cues: Cue[];
  rb?: string;       // faixa do Rekordbox (caminho do arquivo na coleção): grade e cues vieram dele
};

export const FX_NAMES: Record<FxKind, string> = { strobe: 'Strobe', flash: 'Flash', blackout: 'Blackout', logoOnly: 'Só logo' };
export const KIND_NAMES: Record<CueKind, string> = { scene: 'Cena', fx: 'Efeito', video: 'Vídeo', knob: 'Knob' };

// ajustes que um ponto "Knob" pode levar até um valor: [nome, mín, máx] (mesma faixa dos sliders)
export const KNOBS: Record<string, [string, number, number]> = {
  amount: ['Pulso', 0, 1.5], glow: ['Glow', 0, 1], size: ['Tamanho da logo', 10, 150], chroma: ['Aberração', 0, 40],
  fxFlash: ['Flash', 0, 1], fxRings: ['Anéis', 0, 1], fxBars: ['Espectro barras', 0, 1], fxRadial: ['Espectro radial', 0, 1],
  trail: ['Rastro', 0, 1], trailZoom: ['Zoom do rastro', -1, 1], trailRot: ['Giro do rastro', -1, 1], strobe: ['Strobe', 0, 1],
  fxShake: ['Tremor', 0, 30], fxVig: ['Vinheta', 0, 1], fxScan: ['Linhas de TV', 0, 1], fxGrain: ['Granulado', 0, 1],
  bgPulse: ['Zoom do fundo', 0, 0.4], bgFlash: ['Brilho do fundo', 0, 1], bgOpacity: ['Opacidade do fundo', 0, 1],
  bgDim: ['Brilho da foto/vídeo', 0, 150], bgHue: ['Girar matiz', -180, 180], videoSpeed: ['Velocidade do vídeo', 0.25, 2],
};

/** Lista salva → só roteiros válidos, mantendo os ids (os pontos e o roteiro atual apontam para eles). */
export function validRoteiros(raw: unknown): Roteiro[] {
  if (!Array.isArray(raw)) throw new Error('roteiros: precisa ser lista');
  return raw.map((x) => sanitizeRoteiro(x, true)).filter((r): r is Roteiro => !!r);
}
export function loadRoteiros(): Roteiro[] {
  return load('doublek.roteiros', validRoteiros, () => []);
}
export function saveRoteiros(r: Roteiro[]) {
  save('doublek.roteiros', r);
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export function newCue(kind: CueKind, beat: number): Cue {
  const base = { id: uid(), beat, kind };
  if (kind === 'scene') return { ...base, scene: 0, fade: 4 };
  if (kind === 'fx') return { ...base, fx: 'strobe', beats: 4, div: 2 };
  if (kind === 'video') return { ...base, video: '' };
  return { ...base, key: 'trail', to: 0.7, ramp: 8 };
}

// ---------- tempo ----------
// com mapa, o trecho vale a partir do seu início (em s ou no seu 1º beat); antes do 1º, vale o 1º
type Grid = { bpm: number; anchor: number };
// Na troca de trecho do mapa de andamento o índice do beat pode voltar até ¼ de beat (track.rs): isso não é salto
export const jumped = (last: number, cur: number) => cur < last - 0.25 || cur - last > 8;
export const period = (r: Grid) => 60 / r.bpm;
const segBy = (r: Roteiro, ok: (s: Tempo) => boolean): Grid => (r.tempo ? [...r.tempo].reverse().find(ok) ?? r.tempo[0] : r);
export const beatAt = (r: Roteiro, t: number) => {
  const s = segBy(r, (s) => s.t <= t);
  return (t - s.anchor) / period(s);
};
export const timeAt = (r: Roteiro, beat: number) => {
  const s = segBy(r, (s) => (s.t - s.anchor) / period(s) <= beat);
  return s.anchor + beat * period(s);
};
/** Arrasta a grade inteira (com mapa, todos os trechos) `dt` segundos. */
export function nudgeGrid(r: Roteiro, dt: number) {
  r.anchor += dt;
  for (const s of r.tempo ?? []) {
    if (s.t) s.t += dt; // o 1º trecho continua no início do arquivo
    s.anchor += dt;
  }
}
/** "140.00 BPM" ou, com mapa, "140.00 → 146.00 BPM". */
export const bpmLabel = (r: Roteiro) => (r.tempo ?? [r]).map((s) => s.bpm.toFixed(2)).join(' → ') + ' BPM';
/** "33.2" = compasso 33, 2º tempo (compassos de 4, começando no barShift). */
export function barLabel(r: Roteiro, beat: number) {
  const b = Math.floor(beat) - r.barShift;
  return `${Math.floor(b / 4) + 1}.${(((b % 4) + 4) % 4) + 1}`;
}
export const snap = (r: Roteiro, beat: number, bar: boolean) =>
  bar ? Math.round((beat - r.barShift) / 4) * 4 + r.barShift : Math.round(beat);

// ---------- execução ----------
/** Pontos a disparar quando o cursor anda de `from` (exclusivo) até `to` (inclusivo). */
export const due = (cues: Cue[], from: number, to: number) =>
  cues.filter((c) => c.beat > from && c.beat <= to).sort((a, b) => a.beat - b.beat);

/** Começando (ou pulando) no meio: a última cena e o último vídeo antes do cursor valem já. */
export function stateAt(cues: Cue[], beat: number) {
  const last = (k: CueKind) => cues.filter((c) => c.kind === k && c.beat <= beat).sort((a, b) => b.beat - a.beat)[0];
  return { scene: last('scene'), video: last('video') };
}

/** Valor da rampa de knob no beat `beat` (começa em `from` no beat do ponto). */
export function rampAt(c: Cue, from: number, beat: number) {
  const r = c.ramp ?? 0, to = c.to ?? from;
  if (r <= 0 || beat >= c.beat + r) return to;
  return from + (to - from) * Math.max(0, (beat - c.beat) / r);
}

export function cueLabel(c: Cue, scenes: ({ name: string } | null)[], videos: { id: string; name: string }[]): string {
  if (c.label) return `${c.label} · ${cueLabel({ ...c, label: undefined }, scenes, videos)}`; // "Hot A · Drop"
  if (c.kind === 'scene') return (c.bank !== undefined ? `B${c.bank + 1}·` : '') + (scenes[c.scene ?? 0]?.name ?? `Cena ${(c.scene ?? 0) + 1}`);
  if (c.kind === 'fx') return `${FX_NAMES[c.fx ?? 'strobe']} ${c.beats ?? 1}b`;
  if (c.kind === 'video') return c.video ? videos.find((v) => v.id === c.video)?.name ?? 'vídeo' : 'sem vídeo';
  return `${KNOBS[c.key ?? '']?.[0] ?? c.key} → ${+(c.to ?? 0).toFixed(2)}`;
}

/** Roteiro vindo de arquivo (ids novos) ou do armazenamento (`keepIds`): só campos conhecidos com o tipo certo. */
export function sanitizeRoteiro(x: any, keepIds = false): Roteiro | null {
  if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !Array.isArray(x.cues)) return null;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const str = (v: unknown, d: string) => (typeof v === 'string' ? v.slice(0, 80) : d);
  const id = (v: unknown) => (keepIds && typeof v === 'string' && v ? v : uid());
  const kinds = Object.keys(KIND_NAMES), fxs = Object.keys(FX_NAMES);
  return {
    id: id(x.id), name: str(x.name, 'Roteiro'), track: str(x.track, ''), trackName: str(x.trackName, ''),
    bpm: num(x.bpm, 0), anchor: num(x.anchor, 0), barShift: num(x.barShift, 0) & 3, goBeat: num(x.goBeat, 0),
    ...(typeof x.rb === 'string' && x.rb ? { rb: x.rb.slice(0, 260) } : {}),
    ...(validTempo(x.tempo) ? { tempo: x.tempo.map((s: Tempo) => ({ t: s.t, bpm: s.bpm, anchor: s.anchor })) } : {}),
    cues: x.cues
      .filter((c: any) => c && kinds.includes(c.kind) && Number.isFinite(c.beat))
      .map((c: any): Cue => ({
        id: id(c.id), beat: c.beat, kind: c.kind,
        scene: num(c.scene, 0), fade: num(c.fade, 4),
        ...(Number.isInteger(c.bank) && c.bank >= 0 && c.bank < MAX_BANKS ? { bank: c.bank } : {}),
        fx: fxs.includes(c.fx) ? c.fx : 'strobe', beats: num(c.beats, 4), div: num(c.div, 1),
        video: str(c.video, ''), key: str(c.key, 'trail'), to: num(c.to, 0), ramp: num(c.ramp, 0),
        ...(typeof c.label === 'string' && c.label ? { label: c.label.slice(0, 40) } : {}),
        ...(c.src === 'rb' ? { src: 'rb' as const } : {}),
      })),
  };
}

/** Mapa de 2 a 500 trechos em ordem, o 1º no início do arquivo, números finitos e BPM numa faixa possível. */
function validTempo(v: unknown): v is Tempo[] {
  const ok = (s: any) => s && [s.t, s.bpm, s.anchor].every(Number.isFinite) && s.bpm >= 20 && s.bpm <= 400;
  return Array.isArray(v) && v.length >= 2 && v.length <= 500 && v.every(ok) && v[0].t === 0 && v.every((s, i) => !i || s.t > v[i - 1].t);
}
