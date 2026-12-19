// npm run check — limite de flashes por segundo (DK-006).
import assert from 'node:assert/strict';
import { strobeEvery, strobeAllowed, strobeRate, MAX_FLASH_HZ, SAFE_LOOK, SAFE_PATTERN_MAX, moireSafe } from './safety.ts';
import { burst, burstState } from '../render/music.ts';
import { lookOf, VISUAL } from './settings.ts';
import { NAMES } from '../render/budget.ts';

assert.equal(strobeEvery(140, 1), 1);   // 2,33 Hz: passa inteiro
assert.equal(strobeEvery(180, 1), 1);   // 3,00 Hz: no limite, passa
assert.equal(strobeEvery(220, 1), 2);   // 3,67 Hz → 1 a cada 2 = 1,83 Hz
assert.equal(strobeEvery(148, 2), 2);   // 4,93 Hz → 2,47 Hz
assert.equal(strobeEvery(148, 4), 4);   // 9,87 Hz → 2,47 Hz
assert.equal(strobeEvery(220, 4), 5);   // 14,7 Hz → 2,93 Hz
assert.equal(strobeEvery(0, 4), 1);     // sem BPM: não divide por zero

// nunca passa do limiar, em toda a faixa de uso (80–220 BPM, 1/1 1/2 1/4)
for (let bpm = 80; bpm <= 220; bpm++) for (const div of [1, 2, 4]) assert.ok(strobeRate(bpm, div, true) <= MAX_FLASH_HZ + 1e-9, `${bpm} 1/${div}`);
assert.ok(strobeRate(220, 4, false) > 14); // sem o limite, é isso que o strobe faria

assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => strobeAllowed(n, 3)), [true, false, false, true, false, false]);
assert.equal(strobeAllowed(-3, 3), true); // beat negativo antes do 1º kick
assert.ok(Object.keys(SAFE_LOOK).every((k) => k in lookOf(VISUAL)), 'SAFE_LOOK só com chaves de cena');
// PÂNICO e Reset acalmam o Psy Engine inteiro: todo módulo (lista do orçamento do renderer) vai a 0
for (const m of Object.keys(NAMES)) assert.equal((SAFE_LOOK as Record<string, number>)[m], 0, `SAFE_LOOK zera o módulo ${m}`);
assert.equal(Object.keys(NAMES).length, 16); // 6 de antes + 10 efeitos novos (docs/PLANO-EFEITOS-NOVOS.md)

// Moiré (DK-153): com o limite, contraste e densidade das listras param em SAFE_PATTERN_MAX; sem ele, passam
assert.deepEqual(moireSafe(1, 1, true), [SAFE_PATTERN_MAX, SAFE_PATTERN_MAX]);
assert.deepEqual(moireSafe(0.3, 0.2, true), [0.3, 0.2]);
assert.deepEqual(moireSafe(1, 0.9, false), [1, 0.9]);
// Negativo (DK-154) usa o limitador do glitch: fonte em semicolcheia a 220 BPM (14,7 Hz) por 10 s → ≤ 3 rajadas/s
{
  const b = burstState(), per = 60000 / 220 / 4;
  for (let t = 0; t < 10000; t++) burst(b, t, t % per < per / 2 ? 1 : 0, true);
  assert.ok(b.n <= 30 && b.n >= 25, `${b.n} rajadas em 10 s`);
}

console.log('safety: ok');
