// npm run check — esquema da tela do celular: todo fader do OSC e toda opção aparecem no celular (efeito novo não
// fica de fora), cada controle manda um comando que o dispatcher aceita, e o esquema cabe num evento pequeno.
import assert from 'node:assert/strict';
import { VISUAL } from './settings.ts';
import { validate } from './commands.ts';
import { OPTIONS } from './options.ts';
import { OSC_PARAMS, oscToCommand } from './osc.ts';
import { PHONE_EXTRA, phoneVals, REMOTE_SCHEMA, schemaKeys } from './remote-ui.ts';

const keys = schemaKeys();
for (const k of Object.keys(OSC_PARAMS)) assert.ok(keys.includes(k), `fader ${k} no celular`);
for (const k of Object.keys(OPTIONS)) assert.ok(keys.includes(k) || PHONE_EXTRA.includes(k), `opção ${k} no celular`);
assert.equal(new Set(keys).size, keys.length);

const P = '/doublek/v1/';
let n = 0;
for (const sec of [...REMOTE_SCHEMA.fx, ...REMOTE_SCHEMA.audio, ...REMOTE_SCHEMA.more]) for (const c of sec.items) {
  n++;
  if (c.parent) assert.ok(keys.includes(c.parent), `${c.key}: parent ${c.parent}`);
  // o que o celular manda para cada tipo de controle
  const sent: [string, any[]][] = c.k === 'p' ? [[`parameter/${c.key}`, [{ t: 'f', v: 0 }]], [`parameter/${c.key}`, [{ t: 'f', v: 1 }]]]
    : c.k === 'n' ? [[`option/${c.key}`, [{ t: 'f', v: c.lo }]], [`option/${c.key}`, [{ t: 'f', v: c.hi }]]]
    : c.k === 'o' ? [[`option/${c.key}`, [{ t: 'T', v: true }]]]
    : c.k === 'color' ? [[`option/${c.key}`, [{ t: 's', v: '#123abc' }]]]
    : c.opts!.map(([v]) => [`option/${c.key}`, [typeof v === 'string' ? { t: 's', v } : { t: 'i', v }]]);
  if (c.mod) sent.push([`option/mod.${c.key}`, [{ t: 's', v: 'kick' }]]);
  if (c.drop) sent.push([`option/drop.${c.drop}`, [{ t: 'T', v: true }]]);
  for (const [a, args] of sent) {
    const r = oscToCommand(P + a, args);
    assert.ok('cmd' in r && validate(r.cmd) === null, `${a}: ${'error' in r ? r.error : validate((r as any).cmd)}`);
  }
}
// valores: cada chave tem valor (nada undefined) e o estado não carrega o visual inteiro
const vals = phoneVals(structuredClone(VISUAL), { sens: 1.4, gain: 1, gate: 0.003, dropThr: 0.35, range: 'Psy', lock: false, needClick: true });
for (const k of keys) assert.notEqual(vals[k], undefined, `valor de ${k}`);
assert.equal(vals['mod.kaleido'], 'lfo');
assert.equal(vals['audio.range'], 'Psy');
const size = JSON.stringify(REMOTE_SCHEMA).length;
// teto de bom senso para o celular, não do transporte (o esquema vai pela IPC e numa linha de SSE, sem limite):
// 8 KB até a 0.3.21; 12 KB com os efeitos novos das ondas B e C (docs/PLANO-EFEITOS-NOVOS.md)
assert.ok(size <= 12 * 1024, `esquema com ${size} bytes`);
console.log(`remote-ui: ok (${n} controles, ${keys.length} chaves, esquema ${(size / 1024).toFixed(1)} KB)`);
