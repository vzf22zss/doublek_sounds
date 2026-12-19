// Fractal (DK-151): conjunto de Julia em metamorfose contínua (a constante `c` anda num círculo de raio 0,7885,
// a família clássica), girando devagar; a fonte de modulação dá o zoom. Paleta: cores do fundo → cor da logo.
// Desenhado "por baixo", como o túnel: a luminância do quadro é a máscara. Sem mergulho infinito de propósito:
// o centro de um Julia costuma ser preto, e o float do shader acaba em ~1e-5 de zoom.
// Custo: 1 passe; 1 leitura de textura + {24, 48, 96} iterações por pixel (baixa/média/alta).
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass, quality } from './pass';

export const FRACTAL = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uMix, uZoom, uRot, uShape, uHue;
uniform vec3 uC1, uC2, uColor;
uniform int uIter;

void main() {
  vec3 src = texture(uSrc, uv).rgb;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.2 * uZoom;
  float cr = cos(uRot), sr = sin(uRot);
  vec2 z = mat2(cr, -sr, sr, cr) * p, c = 0.7885 * vec2(cos(uShape), sin(uShape));
  float n = 0.0, m2 = 0.0;
  for (int i = 0; i < 96; i++) {
    if (i >= uIter) break;
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    m2 = dot(z, z);
    if (m2 > 256.0) break;
    n += 1.0;
  }
  float v = m2 > 256.0 ? clamp((n - log2(log2(m2)) + 4.0) / 48.0, 0.0, 1.0) : 0.0; // contagem suave; dentro = 0
  vec3 pal = mix(mix(uC1, uC2, 0.5 + 0.5 * cos(18.85 * v + uHue)), uColor, smoothstep(0.25, 0.9, v));
  vec3 fr = pal * smoothstep(0.0, 0.12, v) * 1.5;
  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  float mask = 1.0 - smoothstep(0.15, 0.5, lum);
  o = vec4(mix(src, max(src, fr), uMix * mask), 1.0);
}`;

export class FractalEffect extends Pass {
  id = 'fractal';
  protected fs = FRACTAL;
  protected label = 'fractal';
  private clock = 0;

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.fractal * U.fx * d('fractal');
    const dt = this.dt(U.now);
    if (!(amt > 0.001) || !ctx.src) return null;
    this.clock = (this.clock + dt * v.fractalSpeed) % 1000; // precisão do float no shader
    const u = this.begin(ctx);
    gl.uniform1f(u('uMix'), Math.min(1, amt));
    gl.uniform1f(u('uZoom'), 1 / (1 + 0.4 * m('fractal')));
    gl.uniform1f(u('uRot'), this.clock * 0.1);
    gl.uniform1f(u('uShape'), 2 * Math.PI * v.fractalShape + this.clock * 0.15);
    gl.uniform1f(u('uHue'), this.clock * 0.5);
    gl.uniform3f(u('uC1'), ...hex(v.bgc1));
    gl.uniform3f(u('uC2'), ...hex(v.bgc2));
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform1i(u('uIter'), [24, 48, 96][quality(v)]);
    return this.end(gl);
  }
}
