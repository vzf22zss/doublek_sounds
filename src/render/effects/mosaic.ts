// Mosaico (DK-159): o quadro quebra em blocos quando a fonte bate e volta liso quando ela cai. O tamanho do bloco
// acompanha a fonte, então a volta é contínua (sem piscar). Bloco menor que 1,5 px = não desenha.
// Custo: 1 passe; 1 leitura de textura por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { Pass } from './pass';

export const MOSAIC = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uBlock;

void main() {
  vec2 q = (floor(uv * uRes / uBlock) + 0.5) * uBlock / uRes;
  o = vec4(texture(uSrc, q).rgb, 1.0);
}`;

export class MosaicEffect extends Pass {
  id = 'mosaic';
  protected fs = MOSAIC;
  protected label = 'mosaico';

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v, px } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.mosaic * U.fx * d('mosaic');
    if (!(amt > 0.001) || !ctx.src) return null;
    const block = 1 + (4 + 60 * v.mosaicSize) * px * Math.min(1, amt) * m('mosaic'); // px a 1080p: até ~64
    if (block < 1.5) return null;
    const u = this.begin(ctx);
    gl.uniform1f(u('uBlock'), block);
    return this.end(gl);
  }
}
