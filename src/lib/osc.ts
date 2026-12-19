// OSC → comando (DK-091): o servidor Rust (src-tauri/src/osc.rs) entrega `{ addr, args }`; aqui o endereço versionado
// `/doublek/v1/...` vira um `ShowCommand` para o dispatcher único. Só regras, sem Svelte nem Tauri. Faixas de valor
// (fade, nudge) quem confere é o `validate` do dispatcher; aqui, endereço, índice e tipo de argumento.
import { AUTOMATION_MODES, type AutomationMode, type MacroId, type ShowCommand } from './commands.ts';
import { OPTIONS } from './options.ts';
import { FX_KINDS, type FxKind } from './roteiro-fx.ts';
import { KNOBS } from './roteiro.ts';
import { MAX_BANKS } from './banks.ts';
import { PAUSES, type Pause } from './settings.ts';

export type OscArg = { t: 'i' | 'f' | 's' | 'b' | 'T' | 'F'; v?: unknown };
export type OscResult = { cmd: ShowCommand } | { error: string };

export const OSC_PREFIX = '/doublek/v1/';
const OSC_MACROS: readonly MacroId[] = ['BUILD_UP', 'DROP', 'CHAOS', 'RESET'];

/**
 * Faixa [mín, máx, passo] de cada ajuste que `/parameter/{chave}` aceita (0–1 → mín–máx). Vem do KNOBS do roteiro
 * e, para o resto, dos sliders da tela. Fora daqui (de propósito): strobeDiv e psyQuality (escolhas: vão por
 * `/option`) e os ajustes de operação (renderScale, psyBudgetMs, white, black), que não mudam no meio do set.
 */
export const OSC_PARAMS: Record<string, [number, number, number]> = {
  ...Object.fromEntries(Object.entries(KNOBS).map(([k, [, lo, hi]]) => [k, [lo, hi, 0.001]])),
  offset: [-150, 50, 1], // sincronia (atraso do projetor): calibrar andando pela pista com o celular
  rel: [0.03, 0.5, 0.01], wave: [0, 1, 0.01], pauseThr: [0, 0.3, 0.01], rbWeight: [0, 0.5, 0.01], dropFade: [0.25, 8, 0.25], bgAngle: [0, 360, 1], bgBlur: [0, 40, 1],
  kaleido: [0, 1, 0.01], kaleidoN: [3, 12, 1], kaleidoSpin: [-1, 1, 0.01], kaleidoZoom: [0.5, 2, 0.01],
  tunnel: [0, 1, 0.01], tunnelSpeed: [0, 2, 0.01], tunnelDensity: [0, 1, 0.01],
  mandala: [0, 1, 0.01], mandalaPetals: [4, 16, 2],
  particles: [0, 1, 0.01], particlesDensity: [0, 1, 0.01], particlesDir: [0, 360, 1], particlesTurb: [0, 1, 0.01],
  organic: [0, 1, 0.01], organicScale: [0.3, 3, 0.01], glitch: [0, 1, 0.01],
  lasers: [0, 1, 0.01], lasersN: [2, 12, 1], lasersSweep: [0, 1, 0.01],
  echo: [0, 1, 0.01], echoCopies: [2, 6, 1], echoSpread: [0, 1, 0.01],
  fractal: [0, 1, 0.01], fractalSpeed: [0, 2, 0.01], fractalShape: [0, 1, 0.01],
  stars: [0, 1, 0.01], starsSpeed: [0, 2, 0.01], starsDensity: [0, 1, 0.01], rays: [0, 1, 0.01], raysLength: [0, 1, 0.01],
  moire: [0, 1, 0.01], moireLines: [0, 1, 0.01], moireSpin: [-1, 1, 0.01], invert: [0, 1, 0.01], invertHue: [-90, 90, 1],
  mosaic: [0, 1, 0.01], mosaicSize: [0, 1, 0.01], scope: [0, 1, 0.01], scopeHeight: [0, 1, 0.01], scopeWidth: [0, 1, 0.01],
  tilt: [0, 1, 0.01], tiltAngle: [0, 1, 0.01], tiltSway: [0, 1, 0.01],
};

const num = (a?: OscArg) => (a?.t === 'i' || a?.t === 'f') && typeof a.v === 'number' && Number.isFinite(a.v) ? a.v : undefined;
const intArg = (a?: OscArg) => { const n = num(a); return n !== undefined && Number.isInteger(n) ? n : undefined; };
/** Liga/desliga: T/F, ou inteiro (0 = desliga). */
const onArg = (a?: OscArg) => (a?.t === 'T' ? true : a?.t === 'F' ? false : a?.t === 'i' && typeof a.v === 'number' ? a.v !== 0 : undefined);
/** "1".."hi" → índice 0-based, ou undefined. */
const slot = (s: string | undefined, hi: number) => (s && /^[1-9]\d*$/.test(s) && +s <= hi ? +s - 1 : undefined);

/** Endereço + argumentos → comando, ou o motivo da recusa (em português, para o Diagnóstico). Nunca lança. */
export function oscToCommand(addr: string, args: OscArg[] = []): OscResult {
  if (typeof addr !== 'string' || !addr.startsWith(OSC_PREFIX)) return { error: `endereço fora do protocolo (use ${OSC_PREFIX}...): ${String(addr)}` };
  if (!Array.isArray(args)) args = [];
  const [head, sub, ...extra] = addr.slice(OSC_PREFIX.length).split('/');
  const a = args[0];
  const err = (e: string): OscResult => ({ error: `${addr}: ${e}` });
  // /layer/{id}/on|opacity: o único endereço de 3 partes
  if (head === 'layer') {
    const field = extra[0];
    if (!sub || extra.length !== 1 || (field !== 'on' && field !== 'opacity')) return err('use /layer/{id}/on ou /layer/{id}/opacity');
    const key = `layers.${sub}.${field}`;
    if (field === 'on') {
      const on = a ? onArg(a) : undefined;
      if (a && on === undefined) return err('argumento precisa ser i, T ou F');
      return { cmd: { type: 'SET_PARAMETER', key, value: on === undefined ? -1 : on ? 1 : 0 } }; // sem argumento = alterna
    }
    const x = num(a);
    return x === undefined || x < 0 || x > 1 ? err('opacidade de 0 a 1') : { cmd: { type: 'SET_PARAMETER', key, value: x } };
  }
  if (extra.length) return err('endereço desconhecido');
  const noSub = sub === undefined;

  // liga/desliga com argumento opcional (sem argumento = alterna)
  const toggle = (type: 'BLACKOUT' | 'LOGO_ONLY'): OscResult => {
    if (!noSub) return err('endereço desconhecido');
    if (!a) return { cmd: { type } };
    const on = onArg(a);
    return on === undefined ? err('argumento precisa ser i, T ou F') : { cmd: { type, on } };
  };
  // fade opcional em beats (i ou f)
  const fade = (): number | undefined | null => (a ? num(a) ?? null : undefined);

  switch (head) {
    case 'preview':
      if (sub === 'clear') return { cmd: { type: 'PREVIEW_CLEAR' } };
      if (sub === 'mode') {
        if (!a) return { cmd: { type: 'PREVIEW_MODE' } };
        const on = onArg(a);
        return on === undefined ? err('argumento precisa ser i, T ou F') : { cmd: { type: 'PREVIEW_MODE', on } };
      }
    // fallthrough: /preview/{1–8}
    case 'scene': {
      const index = slot(sub, 8);
      if (index === undefined) return err('cena de 1 a 8');
      if (head === 'preview') return { cmd: { type: 'SCENE_PREVIEW', index } };
      const f = fade();
      if (f === null) return err('fade precisa ser número (beats)');
      return { cmd: f === undefined ? { type: 'SCENE_RECALL', index } : { type: 'SCENE_RECALL', index, fade: f } };
    }
    case 'take': {
      if (!noSub) return err('endereço desconhecido');
      const f = fade();
      if (f === null) return err('fade precisa ser número (beats)');
      return { cmd: f === undefined ? { type: 'SCENE_TAKE' } : { type: 'SCENE_TAKE', fade: f } };
    }
    case 'save': {
      const index = slot(sub, 8);
      return index === undefined ? err('cena de 1 a 8') : { cmd: { type: 'SCENE_SAVE', index } };
    }
    case 'bank': {
      if (sub === 'next' || sub === 'prev') return { cmd: { type: 'BANK_STEP', delta: sub === 'next' ? 1 : -1 } };
      const index = slot(sub, MAX_BANKS);
      return index === undefined ? err(`banco de 1 a ${MAX_BANKS}`) : { cmd: { type: 'BANK_SET', index } };
    }
    case 'blackout': return toggle('BLACKOUT');
    case 'logo': return toggle('LOGO_ONLY');
    case 'tap': return noSub ? { cmd: { type: 'TAP' } } : err('endereço desconhecido');
    case 'nudge': { // fase do beat em ms (como ← → no teclado)
      if (!noSub) return err('endereço desconhecido');
      const ms = num(a);
      return ms === undefined ? err('nudge precisa de ms (número)') : { cmd: { type: 'NUDGE', ms } };
    }
    case 'tempo':
      if (sub === 'half') return { cmd: { type: 'TEMPO_HALF' } };
      if (sub === 'double') return { cmd: { type: 'TEMPO_DOUBLE' } };
      return err('tempo aceita half ou double');
    case 'auto': // modo da automação; sem modo = o próximo
      if (noSub) return { cmd: { type: 'AUTOMATION_MODE' } };
      return (AUTOMATION_MODES as readonly string[]).includes(sub) ? { cmd: { type: 'AUTOMATION_MODE', mode: sub as AutomationMode } } : err(`automação: use ${AUTOMATION_MODES.join(', ')}`);
    case 'fx': { // rajada de N beats (padrão 4), divisão opcional no 2º argumento
      if (!FX_KINDS.includes(sub as FxKind)) return err(`efeito: use ${FX_KINDS.join(', ')}`);
      const beats = a ? num(a) : 4, div = args[1] ? intArg(args[1]) : undefined;
      if (beats === undefined) return err('beats precisa ser número');
      if (args[1] && div === undefined) return err('divisão precisa ser inteiro (1, 2 ou 4)');
      return { cmd: div === undefined ? { type: 'FX_BURST', fx: sub as FxKind, beats } : { type: 'FX_BURST', fx: sub as FxKind, beats, div } };
    }
    case 'video': return { cmd: { type: 'VIDEO_SET', id: sub ?? '' } }; // /video = sem vídeo; o id quem confere é o validate
    case 'output':
      if (sub === 'open') return { cmd: { type: 'OUTPUT_OPEN' } };
      if (sub === 'close') return { cmd: { type: 'OUTPUT_CLOSE' } };
      return err('output aceita open ou close');
    case 'rec':
      if (sub === 'start') return { cmd: { type: 'REC_START' } };
      if (sub === 'stop') return { cmd: { type: 'REC_STOP' } };
      return err('rec aceita start ou stop');
    case 'option': { // o tipo do argumento segue a tabela: liga/desliga (T/F ou i), texto (s) ou número
      const spec = sub !== undefined && Object.hasOwn(OPTIONS, sub) ? OPTIONS[sub] : undefined;
      if (!spec) return err('opção desconhecida');
      const value = spec.t === 'bool' ? onArg(a) : a?.t === 's' && typeof a.v === 'string' ? a.v : num(a);
      return value === undefined ? err('falta o valor (T/F, número ou texto)') : { cmd: { type: 'SET_OPTION', key: sub!, value } };
    }
    case 'panic': return noSub ? { cmd: { type: 'PANIC' } } : err('endereço desconhecido');
    case 'pause': // Na pausa (D-25): /pause/stop|breathe|beat; sem modo = o próximo
      if (noSub) return { cmd: { type: 'PAUSE_MODE' } };
      return Object.hasOwn(PAUSES, sub) ? { cmd: { type: 'PAUSE_MODE', mode: sub as Pause } } : err(`na pausa: use ${Object.keys(PAUSES).join(', ')}`);
    case 'macro':
      return OSC_MACROS.includes(sub as MacroId) ? { cmd: { type: 'MACRO', id: sub as MacroId } } : err(`macro desconhecida (use ${OSC_MACROS.join(', ')})`);
    case 'parameter': {
      const r = sub !== undefined && Object.hasOwn(OSC_PARAMS, sub) ? OSC_PARAMS[sub] : undefined;
      if (!r) return err('ajuste desconhecido ou sem faixa para OSC');
      const x = num(a);
      if (x === undefined || x < 0 || x > 1) return err('valor precisa ser número de 0 a 1');
      const [lo, hi, st] = r;
      const v = Math.min(hi, Math.max(lo, Math.round((lo + x * (hi - lo)) / st) * st));
      return { cmd: { type: 'SET_PARAMETER', key: sub!, value: +v.toFixed(6) } };
    }
    case 'roteiro':
      if (sub === 'go') return { cmd: { type: 'ROTEIRO_GO' } };
      if (sub === 'stop') return { cmd: { type: 'ROTEIRO_STOP' } };
      if (sub === 'ab') return { cmd: { type: 'ROTEIRO_AB' } };
      if (sub === 'nudge') {
        const beats = intArg(a);
        return beats === undefined ? err('nudge precisa de um inteiro (beats)') : { cmd: { type: 'ROTEIRO_NUDGE', beats } };
      }
      return err('roteiro aceita go, stop, ab ou nudge');
    default: return err('endereço desconhecido');
  }
}
