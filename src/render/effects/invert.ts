// Negativo (DK-154): inverte as cores numa rajada curta quando a fonte bate, e opcionalmente gira a paleta do quadro
// todo a cada beat. Inverter é um flash: usa o mesmo limitador do glitch (`burst`: ≤ 3 por segundo com o limite de
// flashes, 6 sem) e, com o limite ligado, a intensidade para em SAFE_FLASH_MAX.
// Custo: 1 passe; 1 leitura de textura por pixel. Sem rajada e sem giro de paleta, não desenha.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { SAFE_FLASH_MAX } from '../../lib/safety';
import { burst, burstState, gate, mod } from '../music';
import type { Ctx } from './types';
import { Pass } from './pass';

export const INVERT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uInv, uHue;

vec3 hue(vec3 c, float a) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 y = toYIQ * c;
  float s = sin(a), k = cos(a);
  y.yz = mat2(k, s, -s, k) * y.yz;
  return toRGB * y;
}

void main() {
  vec3 c = clamp(hue(texture(uSrc, uv).rgb, uHue), 0.0, 1.0);
  o = vec4(mix(c, 1.0 - c, uInv), 1.0);
}`;

export class InvertEffect extends Pass {
  id = 'invert';
  protected fs = INVERT;
  protected label = 'negativo';
  private b = burstState();

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.invert * U.fx;
    if (!(amt > 0.001) || !ctx.src) return null;
    const env = burst(this.b, U.now, m('invert') * d('invert'), v.safeFlash);
    const inv = Math.min(1, amt, v.safeFlash ? SAFE_FLASH_MAX : 1) * env;
    const hueA = ((U.absBeat + U.beatPhase) * v.invertHue * Math.PI) / 180 % (2 * Math.PI);
    if (!(inv > 0.001) && !(Math.abs(v.invertHue) > 0.5)) return null;
    const u = this.begin(ctx);
    gl.uniform1f(u('uInv'), inv);
    gl.uniform1f(u('uHue'), hueA * Math.min(1, amt));
    return this.end(gl);
  }
}
