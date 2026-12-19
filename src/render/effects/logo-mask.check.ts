// npm run check — máscara da logo (DK-150): a mesma conta do uLogoSize de scene.ts (que não pode mudar).
import assert from 'node:assert/strict';
import { logoSize } from './logo-mask.ts';

// size 40 (% do lado menor), sem pulso: 1920×1080 → 432 px de logo + 25 % de margem de cada lado = 648
assert.deepEqual(logoSize({ size: 40, amount: 0.45 }, 0, 1920, 1080, 1), [648, 648]);
// pulso cheio: × (1 + amount)
assert.deepEqual(logoSize({ size: 40, amount: 0.5 }, 1, 1920, 1080, 1), [972, 972]);
// logo deitada (altura/largura 0,5) num telão vertical: o lado menor é a largura
assert.deepEqual(logoSize({ size: 50, amount: 0 }, 1, 1080, 1920, 0.5), [810, 405]);

console.log('logo-mask: ok');
