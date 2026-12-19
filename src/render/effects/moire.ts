// Moiré (DK-153): dois conjuntos de anéis concêntricos com centros que giram em sentidos opostos; onde se cruzam
// nasce a interferência. Por baixo da logo (máscara de brilho). Listras de alto contraste incomodam quem é
// fotossensível mesmo sem piscar: com o limite de flashes, contraste e densidade param em SAFE_PATTERN_MAX.
// Custo: 1 passe; 1 leitura de textura + 2 senos por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { moireSafe } from '../../lib/safety';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass } from './pass';

export const MOIRE = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes, uC;
uniform float uMix, uFreq;
uniform vec3 uColor, uC2;

void main() {
  vec3 src = texture(uSrc, uv).rgb;
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  float a = 0.5 + 0.5 * sin(length(p - uC) * uFreq), b = 0.5 + 0.5 * sin(length(p + uC) * uFreq);
  vec3 col = mix(uC2, uColor, a * b) * (a * b);
  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  float mask = 1.0 - smoothstep(0.15, 0.5, lum);
  o = vec4(mix(src, max(src, col), uMix * mask), 1.0);
}`;

export class MoireEffect extends Pass {
  id = 'moire';
  protected fs = MOIRE;
  protected label = 'moiré';
  private rot = 0;

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.moire * U.fx * d('moire');
    const dt = this.dt(U.now);
    if (!(amt > 0.001) || !ctx.src) return null;
    this.rot = (this.rot + dt * v.moireSpin * (0.3 + m('moire'))) % (2 * Math.PI);
    const [mix, lines] = moireSafe(Math.min(1, amt), v.moireLines, v.safeFlash);
    const u = this.begin(ctx);
    const r = 0.06 + 0.04 * m('moire');
    gl.uniform2f(u('uC'), r * Math.cos(this.rot), r * Math.sin(this.rot));
    gl.uniform1f(u('uMix'), mix);
    gl.uniform1f(u('uFreq'), 60 + 240 * lines); // radianos por altura de tela
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform3f(u('uC2'), ...hex(v.bgc2));
    return this.end(gl);
  }
}
