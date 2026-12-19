// Raios de luz (DK-158): luz volumétrica saindo da logo. Cada pixel caminha em direção ao centro e soma o alfa da
// logo (máscara da logo, não o quadro: o fundo não vira raio), com peso caindo ao longo do caminho; fica atrás da
// logo. A fonte de modulação acende e estica os raios. Com "Esconder a logo" não há de onde sair luz.
// Custo: 1 passe; 2 + {6, 10, 16} leituras por pixel cujo caminho cruza a logo (no mipmap 3); os outros, só 2.
// Medido em 1080p (2026-12-18): a 1ª versão (40 amostras no caminho inteiro) custava ~22 ms em Alta.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass, quality } from './pass';
import { LOGO_GLSL, logoSize } from './logo-mask';

export const RAYS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uMix, uLen, uTime;
uniform vec3 uColor;
uniform int uN;
${LOGO_GLSL}
void main() {
  vec3 src = texture(uSrc, uv).rgb, acc = vec3(0.0);
  float a0 = logoAt(uv, 1.0).a;
  // o caminho até o centro é 0.5 + e·s, s de 1 (o pixel) a 1 − uLen; a logo só existe onde s ≤ sMax (dentro do
  // retângulo dela): as amostras vão só nesse trecho, e quem não cruza a logo nem entra no laço
  vec2 e = uv - 0.5, hl = uLogoSize / uRes * 0.5;
  float sMax = min(hl.x / max(abs(e.x), 1e-5), hl.y / max(abs(e.y), 1e-5));
  float lo = 1.0 - uLen, hi = min(1.0, sMax);
  if (hi > lo && a0 < 0.99) {
    float ds = (hi - lo) / float(uN);
    for (int i = 0; i < 16; i++) {
      if (i >= uN) break;
      float s = hi - (float(i) + 0.5) * ds;
      vec2 l = (e * s * uRes) / uLogoSize + 0.5;
      vec4 c = textureLod(uLogo, vec2(l.x, 1.0 - l.y), 3.0); // mipmap 3 (1/8): o raio é borrado, e a leitura sai barata
      acc += mix(c.rgb, uColor, 0.5) * c.a * ((s - lo) / uLen) * ds; // peso cai com a distância do pixel
    }
    acc /= uLen * 0.5; // integral do peso no caminho inteiro: a intensidade não depende de uN nem de uLen
  }
  vec2 d = e * vec2(uRes.x / uRes.y, 1.0);
  float a = atan(d.y, d.x);                     // feixes girando devagar: viram raio até com logo redonda
  float beams = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(a * 24.0 + 2.0 * sin(a * 7.0 + uTime)), 3.0);
  o = vec4(src + acc * 2.2 * beams * uMix * (1.0 - a0), 1.0);
}`;

export class RaysEffect extends Pass {
  id = 'rays';
  protected fs = RAYS;
  protected label = 'raios de luz';

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v, textures: T, W, H } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.rays * U.fx * d('rays');
    if (!(amt > 0.001) || !ctx.src) return null;
    const push = m('rays');
    const u = this.begin(ctx);
    const [lw, lh] = logoSize(v, m('amount'), W, H, T.logoAspect);
    gl.uniform1f(u('uMix'), Math.min(1.5, amt * (0.3 + push)));
    gl.uniform1f(u('uLen'), (0.4 + 0.55 * v.raysLength) * (0.8 + 0.2 * push)); // fração do caminho até o centro
    gl.uniform1f(u('uTime'), (U.now / 1000) % 1000);
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform1i(u('uN'), [6, 10, 16][quality(v)]);
    gl.uniform2f(u('uLogoSize'), lw, lh);
    this.h.bind(1, T.logo, u('uLogo'));
    return this.end(gl);
  }
}
