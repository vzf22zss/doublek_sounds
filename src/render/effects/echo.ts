// Eco da logo (DK-155): cópias da logo cada vez maiores e mais apagadas, por trás dela (máscara da logo), com a cor
// puxada para a cor da logo e o matiz girando a cada cópia. A fonte de modulação empurra as cópias para fora.
// Custo: 1 passe; 2 + {3, 6, 6} leituras de textura por pixel (baixa/média/alta: a baixa limita a 3 cópias).
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { hex, Pass, quality } from './pass';
import { LOGO_GLSL, logoSize } from './logo-mask';

export const ECHO = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform float uMix, uSpread;
uniform int uCopies;
uniform vec3 uColor;
${LOGO_GLSL}

vec3 hue(vec3 c, float a) {
  const mat3 toYIQ = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRGB = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 y = toYIQ * c;
  float s = sin(a), k = cos(a);
  y.yz = mat2(k, s, -s, k) * y.yz;
  return toRGB * y;
}

void main() {
  vec3 src = texture(uSrc, uv).rgb, acc = vec3(0.0);
  for (int i = 1; i <= 6; i++) {
    if (i > uCopies) break;
    float k = float(i), fade = 1.0 - k / float(uCopies + 1);
    vec4 l = logoAt(uv, 1.0 + k * uSpread);
    acc += hue(mix(l.rgb, uColor, 0.6), k * 0.5) * l.a * fade;
  }
  o = vec4(src + max(acc, 0.0) * uMix * (1.0 - logoAt(uv, 1.0).a), 1.0);
}`;

export class EchoEffect extends Pass {
  id = 'echo';
  protected fs = ECHO;
  protected label = 'eco da logo';

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v, textures: T, W, H } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = v.echo * U.fx * d('echo');
    if (!(amt > 0.001) || !ctx.src) return null;
    const u = this.begin(ctx);
    const [lw, lh] = logoSize(v, m('amount'), W, H, T.logoAspect);
    const copies = Math.max(2, Math.min(6, Math.round(v.echoCopies), [3, 6, 6][quality(v)]));
    gl.uniform1i(u('uCopies'), copies);
    gl.uniform1f(u('uSpread'), v.echoSpread * (0.3 + 0.5 * m('echo'))); // abertura 0,5: cada cópia ~15–40 % maior que a anterior
    gl.uniform1f(u('uMix'), Math.min(1, amt) * 0.8);
    gl.uniform3f(u('uColor'), ...hex(v.color));
    gl.uniform2f(u('uLogoSize'), lw, lh);
    this.h.bind(1, T.logo, u('uLogo'));
    return this.end(gl);
  }
}
