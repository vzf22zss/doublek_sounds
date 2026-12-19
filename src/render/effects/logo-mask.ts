// Máscara da logo (DK-150): onde a logo está na tela, para um módulo desenhar "atrás" dela sem tocar na cena.
// A conta é a MESMA de scene.ts (uLogoSize e luv), duplicada de propósito: a cena não pode mudar
// (docs/PLANO-EFEITOS-NOVOS.md §1). Se a conta mudar lá, mude aqui; logo-mask.check.ts fixa os números.
import { LOGO_PAD } from '../../lib/assets.ts';
import type { Visual } from '../../lib/settings.ts';

/** GLSL: precisa de `uniform vec2 uRes` declarado antes. `s` escala a logo em volta do centro (1 = a da cena). */
export const LOGO_GLSL = `
uniform sampler2D uLogo;
uniform vec2 uLogoSize;
vec4 logoAt(vec2 uv, float s) {
  vec2 l = (uv * uRes - uRes * 0.5) / (uLogoSize * s) + 0.5;
  l.y = 1.0 - l.y;
  return all(equal(l, clamp(l, 0.0, 1.0))) ? texture(uLogo, l) : vec4(0.0);
}`;

/** uLogoSize da cena em px: largura da logo (com o pulso `pulse` = mod(amount)) mais a margem do glow. */
export function logoSize(v: Pick<Visual, 'size' | 'amount'>, pulse: number, W: number, H: number, aspect: number): [number, number] {
  const w = (v.size / 100) * Math.min(W, H) * (1 + pulse * v.amount);
  return [w * (1 + 2 * LOGO_PAD), w * aspect * (1 + 2 * LOGO_PAD)];
}
