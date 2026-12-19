// npm run check — bancos de cenas (DK-041): migração de doublek.scenes, limites, saneamento, edição, roundtrip.
import assert from 'node:assert/strict';
import { useStorage, SCHEMA } from './store.ts';
import { loadScenes, VISUAL } from './settings.ts';
import { addBank, loadBanks, MAX_BANKS, removeBank, renameBank, saveBanks, shiftAfterRemove, stepBank, swapIndex, swapScenes, usedScenes, validBanks, type Banks } from './banks.ts';

const mem = new Map<string, string>();
useStorage({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) });
const env = (k: string) => JSON.parse(mem.get(k)!);
const look = { size: 40 };
const eight = (name = 'A') => [{ name, look }, null, null, null, null, null, null, null];

// --- sem nada salvo: 1 banco "Principal" com as cenas de fábrica ---
mem.clear();
{
  const b = loadBanks();
  assert.equal(b.active, 0);
  assert.equal(b.banks.length, 1);
  assert.equal(b.banks[0].name, 'Principal');
  assert.deepEqual(b.banks[0].scenes, loadScenes());          // fábrica
  assert.equal(b.banks[0].scenes[0]!.name, 'Psy clean');
}

// --- migração: só doublek.scenes (v0.3.1 ou v1) → banco 1 com essas cenas; doublek.scenes não é apagado ---
mem.clear();
mem.set('doublek.scenes', JSON.stringify(eight('Minha cena')));           // formato cru da v0.3.1
{
  const b = loadBanks();
  assert.equal(b.banks.length, 1);
  assert.equal(b.banks[0].name, 'Principal');
  assert.equal(b.banks[0].scenes[0]!.name, 'Minha cena');
  assert.equal(b.banks[0].scenes[0]!.look.size, 40);
  assert.equal(b.banks[0].scenes[0]!.look.glow, VISUAL.glow);             // look completado com o padrão
  assert.ok(mem.has('doublek.scenes'));
}

// --- roundtrip: grava envelope v1 e espelha o banco ativo em doublek.scenes ---
{
  let b = loadBanks();
  b = addBank(b, 'Drops');
  b.banks[1].scenes[2] = { name: 'Drop 1', look: { ...b.banks[0].scenes[0]!.look, size: 70 } };
  saveBanks(b);
  assert.equal(env('doublek.banks').v, SCHEMA['doublek.banks']);
  assert.equal(env('doublek.scenes').data[2].name, 'Drop 1');             // ativo = banco 2
  const r = loadBanks();
  assert.equal(r.active, 1);
  assert.deepEqual(r.banks.map((x) => x.name), ['Principal', 'Drops']);
  assert.equal(r.banks[1].scenes[2]!.look.size, 70);
  assert.equal(r.banks[1].scenes[0], null);
}

// --- validBanks: limites e saneamento ---
{
  const five = Array.from({ length: 5 }, (_, i) => ({ name: 'B' + i, scenes: eight() }));
  assert.equal(validBanks({ active: 0, banks: five }).banks.length, MAX_BANKS);
  assert.deepEqual(validBanks({ active: 0, banks: five }).banks.map((b) => b.name), ['B0', 'B1', 'B2', 'B3']);
  assert.equal(validBanks({ active: 7, banks: five }).active, 0);         // fora do intervalo
  assert.equal(validBanks({ active: -1, banks: five }).active, 0);
  assert.equal(validBanks({ active: 1.5, banks: five }).active, 0);
  assert.equal(validBanks({ active: 3, banks: five }).active, 3);
  const s = validBanks({ active: 0, banks: [{ name: 'x'.repeat(40), scenes: [{ name: 'ok', look }, 'lixo', 42, { look: 1 }, null, null, null, null] }] });
  assert.equal(s.banks[0].name.length, 24);
  assert.equal(s.banks[0].scenes[1], null);                               // cena inválida → posição vazia
  assert.equal(s.banks[0].scenes[2], null);
  assert.equal(s.banks[0].scenes[3]!.name, 'Cena 4');                     // objeto sem nome: nome padrão, look padrão
  assert.equal(validBanks({ banks: [{ name: '  ', scenes: eight() }] }).banks[0].name, 'Banco 1');
  // banco com scenes ≠ 8 é descartado; os outros ficam
  assert.deepEqual(validBanks({ banks: [{ name: 'ruim', scenes: [] }, { name: 'bom', scenes: eight() }] }).banks.map((b) => b.name), ['bom']);
  assert.throws(() => validBanks({ banks: [] }), /nenhum banco/);
  assert.throws(() => validBanks([]), /formato/);
  // doublek.banks ilegível → volta para a migração a partir de doublek.scenes (e o bruto vai para .bak)
  mem.clear();
  mem.set('doublek.scenes', JSON.stringify(eight('Salva')));
  mem.set('doublek.banks', JSON.stringify({ v: 1, data: { banks: 'x' } }));
  assert.equal(loadBanks().banks[0].scenes[0]!.name, 'Salva');
  assert.ok(mem.has('doublek.banks.bak'));
}

// --- edição ---
{
  let b: Banks = validBanks({ banks: [{ name: 'A', scenes: eight() }] });
  b = addBank(b); b = addBank(b); b = addBank(b);
  assert.deepEqual(b.banks.map((x) => x.name), ['A', 'Banco 2', 'Banco 3', 'Banco 4']);
  assert.equal(b.active, 3);
  assert.equal(addBank(b), b);                                            // 5º não entra
  assert.equal(usedScenes(b.banks[0]), 1);
  assert.equal(usedScenes(b.banks[3]), 0);
  assert.equal(renameBank(b, 1, '  Drops  ').banks[1].name, 'Drops');
  assert.equal(renameBank(b, 1, '').banks[1].name, 'Banco 2');
  assert.deepEqual([stepBank(b, 1).active, stepBank(b, -1).active, stepBank({ ...b, active: 0 }, -1).active], [0, 2, 3]); // dá a volta
  let r = removeBank({ ...b, active: 3 }, 1);                             // remove antes do ativo: ativo acompanha
  assert.deepEqual([r.active, r.banks.map((x) => x.name).join()], [2, 'A,Banco 3,Banco 4']);
  r = removeBank({ ...b, active: 3 }, 3);                                 // remove o ativo (último): vai para o vizinho
  assert.equal(r.active, 2);
  r = removeBank({ ...b, active: 0 }, 0);
  assert.deepEqual([r.active, r.banks[0].name], [0, 'Banco 2']);
  const one = validBanks({ banks: [{ name: 'só', scenes: eight() }] });
  assert.equal(removeBank(one, 0), one);                                  // nunca o último
}

// --- referências a banco depois de apagar (DK-132 / dívida 2 da DK-035) ---
{
  assert.equal(shiftAfterRemove(undefined, 1), undefined, 'sem banco (= banco aberto) continua sem banco');
  assert.equal(shiftAfterRemove(0, 1), 0, 'antes do apagado: igual');
  assert.equal(shiftAfterRemove(1, 1), null, 'o apagado: perde a referência');
  assert.equal(shiftAfterRemove(3, 1), 2, 'depois do apagado: desce 1');
  // aponta para o MESMO banco (pelo nome) antes e depois
  const b4 = validBanks({ banks: ['A', 'B', 'C', 'D'].map((name) => ({ name, scenes: eight() })) });
  const after = removeBank(b4, 1);
  for (const ref of [0, 2, 3]) assert.equal(after.banks[shiftAfterRemove(ref, 1)!].name, b4.banks[ref].name);
}

console.log('banks: ok');

// --- reorganizar (2026-12-19): troca dois pads do banco pedido, vazio também; o resto não muda ---
{
  const A = { name: 'A', look }, B = { name: 'B', look };
  const b = { active: 1, banks: [{ name: "X", scenes: eight("X") }, { name: "Y", scenes: [A, B, null, null, null, null, null, null] }] } as unknown as Banks;
  const s = swapScenes(b, 1, 0, 1);
  assert.deepEqual(s.banks[1].scenes.slice(0, 2), [B, A]);
  assert.equal(s.banks[0], b.banks[0]);                         // outro banco: o mesmo objeto
  assert.deepEqual(b.banks[1].scenes.slice(0, 2), [A, B]);      // pura: não mexe no original
  assert.deepEqual(swapScenes(b, 1, 1, 7).banks[1].scenes.slice(0, 2), [A, null]);
  assert.equal(swapScenes(b, 1, 7, 7).banks[1].scenes[7], b.banks[1].scenes[7]);
  for (const bad of [[9, 0, 1], [1, -1, 0], [1, 0, 8], [1, 0.5, 1]]) assert.equal(swapScenes(b, bad[0], bad[1], bad[2]), b);
  assert.deepEqual([0, 1, 2, 3].map((r) => swapIndex(r, 1, 3)), [0, 3, 2, 1]);
}
console.log('banks: reorganizar ok');
