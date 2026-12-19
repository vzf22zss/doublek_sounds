// npm run check — Inclinação 3D: o quadro inclinado cobre a tela toda (sem borda espelhada nos cantos, 2026-12-19).
import assert from 'node:assert/strict';
import { tiltCover, tiltMap, tiltMatrix } from './tilt-cover.ts';

// ângulos do efeito: ax até 0,8 rad (tudo no máximo), ay até ±0,35; telões 16:9, 4:3 e vertical
let leaks = 0;
for (const aspect of [16 / 9, 4 / 3, 9 / 16]) for (const ax of [0.05, 0.2, 0.4, 0.8]) for (const ay of [-0.35, 0, 0.2, 0.35]) {
  const r = tiltMatrix(ax, ay), z = tiltCover(r, aspect);
  assert.ok(z > 0.3 && z <= 1, `zoom ${z}`);
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
    const [x, y] = tiltMap(r, i / 20, j / 20, aspect);
    for (const k of [(x - 0.5) * z + 0.5, (y - 0.5) * z + 0.5]) assert.ok(k >= -1e-9 && k <= 1 + 1e-9, `fora do quadro: ${k} (ax ${ax}, ay ${ay})`);
    if (x < 0 || x > 1 || y < 0 || y > 1) leaks++; // sem o zoom: o que o telão mostrava espelhado
  }
}
assert.ok(leaks > 0, 'sem o zoom, algum ponto deveria cair fora do quadro');
assert.equal(tiltCover(tiltMatrix(0, 0), 16 / 9), 1); // sem inclinação, sem zoom
console.log('tilt-cover: ok');
