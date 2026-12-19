// Hiperespaço (DK-152): estrelas saindo do centro e acelerando para fora, cada uma um traço que estica com a fonte
// de modulação (no drop, vira salto para o hiperespaço). Analítico em coordenadas polares: cada fatia de ângulo tem
// no máximo uma estrela por camada, então não há laço sobre estrelas. Desenhado "por baixo" (máscara de brilho).
// Custo: 1 passe; 1 leitura de textura + {3, 4, 6} camadas × 3 hashes por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass, quality } from './pass';

export const STARS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uMix, uT, uStretch, uCells;
uniform vec3 uColor;
uniform int uLayers;
float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }

void main() {
  vec3 src = texture(uSrc, uv).rgb;
  vec2 d = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float r = length(d), a = atan(d.y, d.x) / 6.28318531 + 0.5, px = 1.5 / uRes.y, acc = 0.0;
  for (int k = 0; k < 6; k++) {
    if (k >= uLayers) break;
    float fk = float(k), ca = a * uCells + fk * 0.37, id = floor(ca);
    float seed = h(id + fk * 91.7);
    float z = fract(seed + uT * (0.5 + seed));          // 0 = nasce no centro, 1 = sai da tela
    float rs = z * z * 1.2, len = 0.01 + uStretch * rs * 0.5;
    float w = abs(fract(ca) - 0.5) / uCells * 6.28318531 * r; // distância até o traço, em altura de tela
    acc += smoothstep(rs - len, rs, r) * step(r, rs) * exp(-w * w / (px * px)) * z * step(0.3, h(id * 3.1 + fk));
  }
  vec3 col = mix(uColor, vec3(1.0), 0.7) * acc;
  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  float mask = 1.0 - smoothstep(0.15, 0.5, lum);
  o = vec4(mix(src, max(src, col), uMix * mask), 1.0);
}`;

export class StarsEffect extends Pass {
  id = 'stars';
  protected fs = STARS;
  protected label = 'hiperespaço';
  private clock = 0;

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.stars * U.fx * d('stars');
    const dt = this.dt(U.now);
    if (!(amt > 0.001) || !ctx.src) return null;
    const push = m('stars');
    this.clock = (this.clock + dt * v.starsSpeed * (0.3 + push)) % 1000;
    const u = this.begin(ctx);
    gl.uniform1f(u('uMix'), Math.min(1, amt));
    gl.uniform1f(u('uT'), this.clock);
    gl.uniform1f(u('uStretch'), 0.15 + 1.2 * push);
    gl.uniform1f(u('uCells'), Math.floor(60 + 240 * v.starsDensity));
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform1i(u('uLayers'), [3, 4, 6][quality(v)]);
    return this.end(gl);
  }
}
