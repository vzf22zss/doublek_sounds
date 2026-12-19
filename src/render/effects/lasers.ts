// Lasers (DK-156): N feixes finos saindo do centro, por trás da logo (máscara da logo), na cor da logo.
// Giram devagar e varrem para lá e para cá no compasso; a fonte de modulação acende os feixes.
// Sem laço: o feixe mais próximo sai do ângulo direto. Custo: 1 passe; 2 leituras de textura por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass } from './pass';
import { LOGO_GLSL, logoSize } from './logo-mask';

export const LASERS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uN, uRot, uMix, uW, uR0;
uniform vec3 uColor;
${LOGO_GLSL}

void main() {
  vec3 src = texture(uSrc, uv).rgb;
  vec2 d = uv * uRes - uRes * 0.5;
  float r = length(d), seg = 6.28318531 / uN;
  float a = mod(atan(d.y, d.x) - uRot + seg * 0.5, seg) - seg * 0.5; // ângulo até o feixe mais próximo
  float perp = r * abs(sin(a));
  float beam = exp(-perp * perp / (uW * uW)) + 0.25 * exp(-perp / (uW * 5.0)); // miolo + halo
  beam *= smoothstep(uR0 * 0.6, uR0 * 1.2, r); // nasce atrás da logo
  vec3 c = mix(uColor, vec3(1.0), 0.6 * exp(-perp * perp / (uW * uW * 0.3)));
  o = vec4(src + c * beam * uMix * (1.0 - logoAt(uv, 1.0).a), 1.0);
}`;

export class LasersEffect extends Pass {
  id = 'lasers';
  protected fs = LASERS;
  protected label = 'lasers';
  private rot = 0;

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v, textures: T, W, H, px } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.lasers * U.fx * d('lasers');
    const dt = this.dt(U.now);
    if (!(amt > 0.001) || !ctx.src) return null;
    this.rot += dt * 0.15;
    const u = this.begin(ctx);
    const [lw, lh] = logoSize(v, m('amount'), W, H, T.logoAspect);
    gl.uniform1f(u('uN'), Math.max(2, Math.min(12, Math.round(v.lasersN))));
    gl.uniform1f(u('uRot'), this.rot + v.lasersSweep * 0.6 * Math.sin(2 * Math.PI * U.bar));
    gl.uniform1f(u('uMix'), Math.min(1.5, amt * (0.25 + m('lasers'))));
    gl.uniform1f(u('uW'), 2.5 * Math.max(1, px));
    gl.uniform1f(u('uR0'), Math.min(lw, lh) / 3); // ~ metade da logo (a textura tem a margem do glow)
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform2f(u('uLogoSize'), lw, lh);
    this.h.bind(1, T.logo, u('uLogo'));
    return this.end(gl);
  }
}
