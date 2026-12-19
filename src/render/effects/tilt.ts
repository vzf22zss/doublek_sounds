// Inclinação 3D (DK-157): o quadro inteiro vira uma tela inclinada em perspectiva, balançando no compasso e com o
// kick. Decisão do mantenedor (2026-12-18): inclinar o quadro todo, sem mexer na cena. Raio da câmera → plano
// girado → coordenada no quadro; fora do quadro, espelha a borda (como o caleidoscópio), nunca preto.
// Custo: 1 passe; 1 leitura de textura por pixel.
import type { DropTarget, ModTarget } from '../../lib/settings';
import { gate, mod } from '../music';
import type { Ctx } from './types';
import { Pass } from './pass';

export const TILT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform mat3 uR; // rotação do plano

void main() {
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  const float F = 2.0;                               // distância focal (altura de tela = 1)
  vec3 ro = vec3(0.0, 0.0, -F), rd = vec3((uv - 0.5) * asp, F), n = uR * vec3(0.0, 0.0, 1.0);
  float den = dot(rd, n);
  vec2 k = uv;
  if (abs(den) > 1e-4) {
    vec3 hit = ro + rd * (-dot(ro, n) / den);
    k = (transpose(uR) * hit).xy / asp + 0.5;
  }
  k = 1.0 - abs(1.0 - mod(k, 2.0));                  // fora do quadro: espelha
  o = vec4(texture(uSrc, k).rgb, 1.0);
}`;

export class TiltEffect extends Pass {
  id = 'tilt';
  protected fs = TILT;
  protected label = 'inclinação 3D';

  render(ctx: Ctx) {
    const { gl, uniforms: U, visual: v } = ctx;
    const m = (k: ModTarget) => mod(U, v, k), d = (k: DropTarget) => gate(U, v, k);
    const amt = Math.min(1, v.tilt * U.fx * d('tilt'));
    if (!(amt > 0.001) || !ctx.src) return null;
    const ax = amt * (0.25 + 0.4 * v.tiltAngle + 0.15 * v.tiltSway * m('tilt')); // deita para trás; o kick empurra
    const ay = amt * 0.35 * v.tiltSway * Math.sin(2 * Math.PI * U.bar);           // balança no compasso
    const [cx, sx, cy, sy] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay)];
    const u = this.begin(ctx);
    // R = Ry · Rx, em colunas (WebGL)
    gl.uniformMatrix3fv(u('uR'), false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]);
    return this.end(gl);
  }
}
