// Osciloscópio (DK-160): uma linha de neon atravessando a tela, ondulando com a música. A forma da onda vem das 64
// bandas do espectro, espelhadas (graves no meio): o `Frame` não traz a forma de onda do áudio, e trazer mudaria o
// Rust. Passa por trás da logo (máscara da logo).
// Custo: 1 passe; 2 leituras de textura por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass } from './pass';
import { LOGO_GLSL, logoSize } from './logo-mask';

export const SCOPE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uMix, uAmp, uW, uT;
uniform float uSpec[64];
uniform vec3 uColor;
${LOGO_GLSL}

float spec(float x) { // 0..1 → banda (0 = grave, no meio da tela), interpolada
  float f = clamp(x, 0.0, 1.0) * 63.0;
  int i = int(floor(f));
  return mix(uSpec[i], uSpec[min(i + 1, 63)], fract(f));
}

void main() {
  vec3 src = texture(uSrc, uv).rgb;
  float e = abs(uv.x - 0.5) * 2.0;
  float y = 0.5 + uAmp * spec(e) * sin(uv.x * 75.0 - uT) * (1.0 - e * e);
  float dpx = abs(uv.y - y) * uRes.y;
  float line = exp(-dpx * dpx / (uW * uW)) + 0.3 * exp(-dpx / (uW * 4.0));
  vec3 c = mix(uColor, vec3(1.0), 0.6 * exp(-dpx * dpx / (uW * uW * 0.3)));
  o = vec4(src + c * line * uMix * (1.0 - logoAt(uv, 1.0).a), 1.0);
}`;

export class ScopeEffect extends Pass {
  id = 'scope';
  protected fs = SCOPE;
  protected label = 'osciloscópio';
  private clock = 0;

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v, textures: T, W, H, px } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.scope * U.fx * d('scope');
    const dt = this.dt(U.now);
    if (!(amt > 0.001) || !ctx.src) return null;
    this.clock = (this.clock + dt * 4) % 1000;
    const u = this.begin(ctx);
    const [lw, lh] = logoSize(v, m('amount'), W, H, T.logoAspect);
    gl.uniform1f(u('uMix'), Math.min(1.5, amt * (0.4 + m('scope'))));
    gl.uniform1f(u('uAmp'), 0.05 + 0.4 * v.scopeHeight);
    gl.uniform1f(u('uW'), (1 + 5 * v.scopeWidth) * Math.max(1, px));
    gl.uniform1f(u('uT'), this.clock);
    gl.uniform1fv(u('uSpec'), U.spec);
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform2f(u('uLogoSize'), lw, lh);
    this.h.bind(1, T.logo, u('uLogo'));
    return this.end(gl);
  }
}
