// SET_OPTION (celular e OSC): o que não é fader — liga/desliga, escolhas, cores, fonte e chip "drop" de cada efeito
// e os ajustes de áudio da detecção. Só regras, sem Svelte. Os faders do visual continuam no SET_PARAMETER.
import { RANGES, SOURCES, VISUAL, type Visual } from './settings.ts';
import { sanitizeLayers } from '../render/layers.ts';

export type OptValue = boolean | number | string;
export type OptSpec =
  | { t: 'bool' }
  | { t: 'enum'; vals: readonly (string | number)[] }
  | { t: 'color' }
  | { t: 'num'; lo: number; hi: number; step: number }
  | { t: 'layer' }; // id de camada que existe agora, ou '' (layerSolo)

const bool = { t: 'bool' } as const;
const color = { t: 'color' } as const;
const num = (lo: number, hi: number, step: number): OptSpec => ({ t: 'num', lo, hi, step });

/** Ajustes da aba Áudio (os sliders da tela); vão para `doublek.settings`, não para o visual. */
export const AUDIO_NUM = { sens: num(0.5, 3, 0.05), gain: num(0.25, 40, 0.25), gate: num(0, 0.2, 0.001), dropThr: num(0.1, 0.8, 0.01) };

export const OPTIONS: Record<string, OptSpec> = {
  ...Object.fromEntries(['kaleidoMirror', 'bgGrad', 'rmWhite', 'rmBlack', 'hideLogo', 'predict', 'psyAuto', 'psySafe', 'react', 'safeFlash', 'fxSafe'].map((k) => [k, bool])),
  strobeDiv: { t: 'enum', vals: [1, 2, 4] },
  bgFit: { t: 'enum', vals: ['cover', 'contain'] },
  psyQuality: { t: 'enum', vals: [0, 1, 2] },
  layerSolo: { t: 'layer' },
  color, bgc1: color, bgc2: color,
  ...Object.fromEntries(Object.keys(VISUAL.mod).map((k) => [`mod.${k}`, { t: 'enum', vals: Object.keys(SOURCES) }])),
  ...Object.fromEntries(Object.keys(VISUAL.drop).map((k) => [`drop.${k}`, bool])),
  ...Object.fromEntries(Object.entries(AUDIO_NUM).map(([k, v]) => [`audio.${k}`, v])),
  'audio.range': { t: 'enum', vals: Object.keys(RANGES) },
  'audio.lock': bool,
  'audio.needClick': bool,
};

/** Seguranças que a rede (celular, OSC) só pode LIGAR; desligar é no computador. */
export const SAFETY: readonly string[] = ['safeFlash', 'fxSafe'];

/** Motivo da recusa, ou null. */
export function optionError(key: unknown, value: unknown): string | null {
  const spec = typeof key === 'string' && Object.hasOwn(OPTIONS, key) ? OPTIONS[key] : undefined;
  if (!spec) return `opção desconhecida (${String(key)})`;
  switch (spec.t) {
    case 'bool': return typeof value === 'boolean' ? null : `${key}: precisa ser true/false`;
    case 'enum': return spec.vals.includes(value as string | number) ? null : `${key}: use ${spec.vals.join(', ')}`;
    case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? null : `${key}: cor #rrggbb`;
    case 'num': return typeof value === 'number' && Number.isFinite(value) && value >= spec.lo && value <= spec.hi ? null : `${key}: de ${spec.lo} a ${spec.hi}`;
    case 'layer': return typeof value === 'string' && /^[A-Za-z0-9:._-]{0,80}$/.test(value) ? null : `${key}: id de camada`;
  }
}

/** Aplica uma opção já validada. `audio.*` vai em `audio` (doublek.settings); o resto no visual. Lança se a camada
 *  do solo não existe (solo de camada inexistente apagaria tudo). */
export function applyOption(vs: Visual, audio: Record<string, unknown>, key: string, value: OptValue) {
  const [head, sub] = key.split('.');
  if (head === 'audio') audio[sub] = value;
  else if (head === 'mod') (vs.mod as Record<string, unknown>)[sub] = value;
  else if (head === 'drop') (vs.drop as Record<string, unknown>)[sub] = value;
  else {
    if (key === 'layerSolo' && value && !sanitizeLayers(vs.layers).some((l) => l.id === value)) throw new Error(`a camada ${value} não está na lista`);
    (vs as Record<string, unknown>)[key] = value;
  }
}
