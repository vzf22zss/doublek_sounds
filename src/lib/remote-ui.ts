// Como a tela do celular se monta (abas Efeitos, Áudio e Mais): a janela de controle manda este esquema uma vez e o
// celular desenha sozinho. Efeito novo no PC = uma linha aqui (o remote-ui.check.ts cobra). Faixas do OSC_PARAMS;
// rótulos iguais aos da tela do PC. Os valores chegam no estado em `vals` (chave → valor), ver `phoneVals`.
import { OSC_PARAMS } from './osc.ts';
import { AUDIO_NUM } from './options.ts';
import { RANGES, SOURCES, type Visual } from './settings.ts';

/** p = fader do visual (/parameter, 0–1) · n = fader de opção (/option, valor real) · o = liga/desliga (/option)
 *  · sel = escolha (/option) · color = cor (/option). `mod`/`drop` = chips da fonte e do "só no drop";
 *  `parent` = só aparece com aquele efeito ligado (a convenção `.sub` da tela do PC); `d` casas, `u` unidade,
 *  `pct` mostra 0–1 como %; `inv` = o botão acende com o valor false; `only` = o celular só liga (segurança). */
export type Ctl = {
  k: 'p' | 'n' | 'o' | 'sel' | 'color'; key: string; label: string;
  lo?: number; hi?: number; step?: number; d?: number; u?: string; pct?: 1;
  mod?: 1; drop?: string; parent?: string; opts?: [string | number, string][]; inv?: 1; only?: 1; card?: 1;
};
export type Section = { title: string; items: Ctl[] };
export type Schema = { v: 1; src: [string, string][]; fx: Section[]; audio: Section[]; more: Section[] };

const p = (key: string, label: string, x: Partial<Ctl> = {}): Ctl => {
  const [lo, hi, step] = OSC_PARAMS[key];
  return { k: 'p', key, label, lo, hi, step: Math.max(step, 0.01), ...x };
};
const n = (key: keyof typeof AUDIO_NUM, label: string, x: Partial<Ctl> = {}): Ctl => {
  const s = AUDIO_NUM[key] as { lo: number; hi: number; step: number };
  return { k: 'n', key: `audio.${key}`, label, lo: s.lo, hi: s.hi, step: s.step, ...x };
};
const o = (key: string, label: string, x: Partial<Ctl> = {}): Ctl => ({ k: 'o', key, label, ...x });
const color = (key: string, label: string): Ctl => ({ k: 'color', key, label });
const psy = (key: string, label: string, subs: Ctl[]): Ctl[] =>
  [p(key, label, { mod: 1, drop: key, card: 1 }), ...subs.map((c) => ({ ...c, parent: key }))];

export const REMOTE_SCHEMA: Schema = {
  v: 1,
  src: Object.entries(SOURCES), // fontes do chip de cada efeito (Auto, Kick, Sub…)
  fx: [
    { title: 'Logo', items: [
      p('size', 'Tamanho', { d: 0, u: '%' }), p('amount', 'Pulso', { mod: 1 }), p('glow', 'Brilho (glow)', { mod: 1 }),
      p('chroma', 'Aberração cromática', { mod: 1, drop: 'chroma', d: 1, u: ' px' }), color('color', 'Cor do brilho'),
      o('rmWhite', 'Remover fundo branco'), o('rmBlack', 'Remover fundo preto'), o('hideLogo', 'Esconder a logo'),
    ] },
    { title: 'Flash, anéis e espectro', items: [
      p('fxFlash', 'Flash', { mod: 1, drop: 'fxFlash' }), p('fxRings', 'Anéis a cada kick', { drop: 'fxRings' }),
      p('fxBars', 'Espectro em barras', { drop: 'fxBars' }), p('fxRadial', 'Espectro radial na logo', { drop: 'fxRadial' }),
    ] },
    { title: 'Strobe', items: [
      p('strobe', 'Intensidade', { drop: 'strobe' }),
      { k: 'sel', key: 'strobeDiv', label: 'Divisão', opts: [[1, '1/1'], [2, '1/2'], [4, '1/4']] },
    ] },
    { title: 'Rastro / túnel', items: [
      p('trail', 'Rastro', { drop: 'trail' }), p('trailZoom', 'Zoom do rastro', { mod: 1 }), p('trailRot', 'Giro do rastro'),
    ] },
    { title: 'Psy Engine', items: [
      o('psySafe', 'Psy Engine ligado', { inv: 1 }),
      ...psy('kaleido', 'Caleidoscópio', [p('kaleidoN', 'Fatias', { d: 0 }), p('kaleidoSpin', 'Giro'), p('kaleidoZoom', 'Zoom'), o('kaleidoMirror', 'Espelhar as fatias')]),
      ...psy('tunnel', 'Túnel fractal', [p('tunnelSpeed', 'Velocidade'), p('tunnelDensity', 'Densidade')]),
      ...psy('mandala', 'Mandala', [p('mandalaPetals', 'Pétalas', { d: 0 })]),
      ...psy('particles', 'Partículas', [p('particlesDensity', 'Quantidade'), p('particlesDir', 'Direção', { d: 0, u: '°' }), p('particlesTurb', 'Turbulência')]),
      ...psy('organic', 'Orgânico', [p('organicScale', 'Escala')]),
      ...psy('glitch', 'Glitch', []),
      ...psy('lasers', 'Lasers', [p('lasersN', 'Feixes', { d: 0 }), p('lasersSweep', 'Varredura')]),
      ...psy('echo', 'Eco da logo', [p('echoCopies', 'Cópias', { d: 0 }), p('echoSpread', 'Abertura')]),
      ...psy('fractal', 'Fractal', [p('fractalSpeed', 'Velocidade'), p('fractalShape', 'Forma')]),
      ...psy('stars', 'Hiperespaço', [p('starsSpeed', 'Velocidade'), p('starsDensity', 'Quantidade')]),
      ...psy('rays', 'Raios de luz', [p('raysLength', 'Comprimento')]),
      ...psy('moire', 'Moiré', [p('moireLines', 'Densidade'), p('moireSpin', 'Giro')]),
      ...psy('invert', 'Negativo', [p('invertHue', 'Girar paleta', { d: 0, u: '°/beat' })]),
      ...psy('mosaic', 'Mosaico', [p('mosaicSize', 'Tamanho do bloco')]),
      ...psy('scope', 'Osciloscópio', [p('scopeHeight', 'Altura'), p('scopeWidth', 'Espessura')]),
      ...psy('tilt', 'Inclinação 3D', [p('tiltAngle', 'Inclinação'), p('tiltSway', 'Balanço')]),
      { k: 'sel', key: 'psyQuality', label: 'Qualidade', opts: [[0, 'Baixa'], [1, 'Média'], [2, 'Alta']] },
      o('psyAuto', 'Ajuste automático'),
    ] },
    { title: 'Fundo', items: [
      color('bgc1', 'Cor 1'), color('bgc2', 'Cor 2'), o('bgGrad', 'Degradê'), p('bgAngle', 'Ângulo do degradê', { parent: 'bgGrad', d: 0, u: '°' }),
      { k: 'sel', key: 'bgFit', label: 'Foto/vídeo', opts: [['cover', 'Preencher'], ['contain', 'Caber inteira']] },
      p('bgOpacity', 'Opacidade da foto/vídeo', { drop: 'bgMedia', pct: 1 }), p('bgBlur', 'Desfoque da foto/vídeo', { d: 0, u: ' px' }),
      p('bgDim', 'Brilho da foto/vídeo', { d: 0, u: '%' }), p('bgHue', 'Girar matiz', { d: 0, u: '°/s' }),
      p('bgPulse', 'Zoom do fundo', { mod: 1, drop: 'bgPulse' }), p('bgFlash', 'Brilho do fundo', { mod: 1, drop: 'bgFlash' }),
      p('videoSpeed', 'Velocidade do vídeo', { u: '×' }),
    ] },
    { title: 'Tela', items: [
      p('fxVig', 'Vinheta'), p('fxScan', 'Linhas de TV'), p('fxGrain', 'Granulado'), p('fxShake', 'Tremor', { mod: 1, drop: 'fxShake', d: 0, u: ' px' }),
    ] },
    { title: 'Reação', items: [
      p('rel', 'Duração do pulso', { u: ' s' }), p('wave', 'Seguir a música sem kick'), p('pauseThr', 'Sensibilidade do silêncio', { pct: 1 }),
      p('rbWeight', 'Peso da waveform do Rekordbox', { pct: 1 }), p('dropFade', 'Entrada/saída do drop', { u: ' beats' }),
    ] },
  ],
  audio: [
    { title: 'Entrada', items: [n('gain', 'Ganho', { u: '×' }), n('gate', 'Corte de ruído', { d: 3 })] },
    { title: 'Detecção de kick', items: [n('sens', 'Sensibilidade', { u: '×' }), o('audio.needClick', 'Exigir o "click" do kick')] },
    { title: 'Andamento', items: [
      { k: 'sel', key: 'audio.range', label: 'Gênero', opts: Object.entries(RANGES).map(([k, [lo, hi]]) => [k, `${k} ${lo}–${hi}`]) },
      o('audio.lock', 'Travar BPM'),
    ] },
    { title: 'Drop (grave)', items: [n('dropThr', 'Limiar do grave', { pct: 1 })] },
  ],
  more: [
    { title: 'Sincronia', items: [o('predict', 'Pulsar pelo relógio do beat'), p('offset', 'Offset visual', { d: 0, u: ' ms' })] },
    { title: 'Reação ao som', items: [o('react', 'Reagir ao som (desligado = só roteiro)')] },
    { title: 'Segurança', items: [o('safeFlash', 'Limitar flashes a 3 por segundo', { only: 1 }), o('fxSafe', 'Modo seguro (sem efeitos da comunidade)', { only: 1 })] },
  ],
};

/** Toda chave que o esquema usa, com os chips: `mod.x` e `drop.x`. */
export function schemaKeys(s: Schema = REMOTE_SCHEMA): string[] {
  return [...new Set([...s.fx, ...s.audio, ...s.more].flatMap((sec) => sec.items.flatMap((c) => [c.key, ...(c.mod ? [`mod.${c.key}`] : []), ...(c.drop ? [`drop.${c.drop}`] : [])])))];
}
const KEYS = schemaKeys();

/** Valores atuais de cada chave do esquema (o celular lê `vals[chave]`). */
export function phoneVals(vs: Visual, audio: Record<string, unknown>): Record<string, unknown> {
  const v = vs as unknown as Record<string, unknown>;
  return Object.fromEntries(KEYS.map((k) => {
    const [h, sub] = k.split('.');
    const x = h === 'audio' ? audio[sub] : h === 'mod' ? (vs.mod as Record<string, unknown>)[sub] : h === 'drop' ? (vs.drop as Record<string, unknown>)[sub] : v[k];
    return [k, typeof x === 'number' ? +x.toFixed(4) : x];
  }));
}

/** Chaves que o celular mexe fora do esquema (aba Show/Camadas/Mais montadas no JS). */
export const PHONE_EXTRA = ['layerSolo'];
