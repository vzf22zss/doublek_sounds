// Inclinação 3D (DK-157): contas do quadro inclinado, puras (o check roda no node). A mesma conta do shader TILT.
const F = 2;

/** Rotação R = Ry·Rx em colunas (como o WebGL lê o mat3). */
export const tiltMatrix = (ax: number, ay: number) => {
  const [cx, sx, cy, sy] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay)];
  return [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
};

/** Onde o ponto (u, v) da tela cai no quadro inclinado (a mesma conta do shader, sem o zoom). */
export function tiltMap(r: number[], u: number, v: number, aspect: number): [number, number] {
  const rd = [(u - 0.5) * aspect, v - 0.5, F], n = [r[6], r[7], r[8]];
  const den = rd[0] * n[0] + rd[1] * n[1] + rd[2] * n[2];
  if (Math.abs(den) <= 1e-4) return [u, v];
  const t = (F * n[2]) / den, h = [rd[0] * t, rd[1] * t, rd[2] * t - F];
  return [(r[0] * h[0] + r[1] * h[1] + r[2] * h[2]) / aspect + 0.5, r[3] * h[0] + r[4] * h[1] + r[5] * h[2] + 0.5];
}

/** Zoom (≤ 1) para o quadro inclinado cobrir a tela: a projeção leva retângulo em quadrilátero convexo (sem
 *  horizonte até ~76°; aqui o teto é ~46°), então os 4 cantos da tela bastam. */
export function tiltCover(r: number[], aspect: number): number {
  let dev = 0.5;
  for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) for (const k of tiltMap(r, u, v, aspect)) dev = Math.max(dev, Math.abs(k - 0.5));
  return 0.5 / dev;
}
