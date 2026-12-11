// npm run check — lógica musical do renderer (DK-021): envelopes, fase, fontes, drop, strobe e blackout.
import assert from 'node:assert/strict';
import { BURST_HZ, BURST_MS, burst, burstState, mixWave, mod, music, musicFrame, musicState, rbWave, RB_MAX, type MusicUniforms } from './music.ts';
import { VISUAL, type Visual } from '../lib/settings.ts';
import { SAFE_STROBE_MAX, MAX_FLASH_HZ } from '../lib/safety.ts';
import type { Frame } from '../lib/types.ts';

const V = (o: Partial<Visual> = {}): Visual => ({ ...structuredClone(VISUAL), ...o });
const F = (o: Partial<Frame> = {}): Frame => ({
  peak: 0, rms: 0, bands: [0.5, 0.6, 0.4, 0.3, 0.2], levels: [0.5, 0.6, 0.4, 0.3, 0.2], kick: 0, bpm: 0, locked: false, holding: false,
  beatPhase: 0, beat: 0, flux: 0, thr: 0, spectrum: Array(64).fill(0.5), low: 1, pos: -1, ...o,
});
/** Frame de antes da Onda 10 (sem `levels`): o pulso tem a força da detecção, sem o volume do kick. */
const OLD = (o: Partial<Frame> = {}): Frame => ({ ...F(o), levels: undefined as unknown as number[] });
const close = (a: number, b: number, msg: string, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} ≠ ${b}`);
/** Frame de um andamento fixo, coerente com o instante `t`. */
const at = (t: number, bpm: number, o: Partial<Frame> = {}) => {
  const x = (t * bpm) / 60000;
  return F({ bpm, locked: true, beatPhase: x - Math.floor(x), beat: Math.floor(x), ...o });
};

// sem frame: a logo respira devagar
{
  const st = musicState(), v = V();
  for (const t of [1000, 1500, 2300]) {
    const u = music(st, v, t);
    assert.ok(u.stale);
    close(u.p, 0.12 * (0.5 + 0.5 * Math.sin((t / 1000) * 1.6)), 'respira');
  }
}

// kick (sem andamento travado) dispara na hora e decai com `rel`; o anel dura 900 ms
{
  const st = musicState(), v = V({ rel: 0.12 });
  music(st, v, 1000);
  musicFrame(st, OLD({ kick: 0.9 }), v, 1000);
  assert.equal(st.kickEnv, 0.9);
  assert.equal(st.rings.length, 1);
  let t = 1000;
  while (t < 1600) music(st, v, (t += 16));
  close(st.kickEnv, 0.9 * Math.exp(-(t - 1000) / 1000 / 0.12), 'decai com rel');
  const slow = musicState(), vs = V({ rel: 0.4 });
  music(slow, vs, 1000); musicFrame(slow, OLD({ kick: 0.9 }), vs, 1000); music(slow, vs, 1300);
  music(st, v, 1950);
  assert.equal(st.rings.length, 0, 'anel some depois de 900 ms');
  assert.ok(slow.kickEnv > 0.9 * Math.exp(-0.3 / 0.12), 'rel maior decai mais devagar');
}

// "só roteiro" (react:false): sem fontes de áudio nem espectro; beat, compasso e LFO continuam
{
  const st = musicState();
  let t = 1000;
  for (; t < 1400; t += 16) { musicFrame(st, at(t, 148), V(), t); music(st, V(), t); }
  assert.ok(st.spec[10] > 0.4, 'espectro encheu ao vivo');
  const v = V({ react: false });
  const seen = { beat: 0, bar: 0 };
  let u = music(st, v, t);
  const rings = st.rings.length, t0 = t;
  for (const end = t + 2000; t < end; t += 16) {
    musicFrame(st, at(t, 148, { kick: 0.9 }), v, t);
    u = music(st, v, t);
    for (const k of ['sub', 'bass', 'mid', 'hats'] as const) assert.equal(u.S[k], 0, k);
    assert.ok(st.rings.length <= rings, 'nenhum kick novo');
    if (t - t0 > 1000) assert.ok(u.S.kick < 1e-3, 'o kick que já vinha só decai');
    assert.equal(u.p, 0);
    assert.ok(u.S.lfo >= 0 && u.S.lfo <= 1);
    seen.beat = Math.max(seen.beat, u.S.beat); seen.bar = Math.max(seen.bar, u.S.bar);
  }
  assert.ok(seen.beat > 0.9 && seen.bar > 0.7, 'beat e compasso seguem');
  assert.ok(st.spec.every((s) => s < 1e-6), 'espectro zerado');
  assert.equal(u.drop, 1, 'sem som, "só no drop" fica ligado');
}

// L (só logo): fx 0 e nada de strobe
{
  const st = musicState(), v = V({ logoOnly: true, strobe: 0.5 });
  musicFrame(st, at(1000, 148, { kick: 0.9 }), v, 1000);
  const u = music(st, v, 1000);
  assert.equal(u.fx, 0);
  assert.equal(u.strobe, 0);
}

// "só no drop": dropEnv segue `low` com constante de tempo dropFade × beat / 3
for (const dropFade of [1, 4]) {
  const st = musicState(), v = V({ dropFade }), bpm = 148;
  st.lastT = 1000; // relógio parte daqui (o 1º quadro não conta 0,1 s)
  musicFrame(st, at(1000, bpm, { low: 0 }), v, 1000);
  let t = 1000;
  while (t < 2000) music(st, v, (t += 1000 / 60));
  const tau = Math.max(0.02, (dropFade * 60000) / bpm / 3000);
  close(st.dropEnv, Math.exp(-(t - 1000) / 1000 / tau), `dropEnv dropFade=${dropFade}`);
}

// strobe: com safeFlash nunca passa de 3 flashes/s (220 BPM, 1/1 = 3,67 Hz); sem ele, passa
for (const safeFlash of [true, false]) {
  const st = musicState(), v = V({ strobe: 1, strobeDiv: 1, safeFlash }), bpm = 220;
  let flashes = 0, prev = 0, peak = 0, beat = -1;
  for (let t = 0; t <= 10000; t++) {
    if (t % 10 === 0) { const f = at(t, bpm); musicFrame(st, { ...f, kick: f.beat > beat ? 0.9 : 0 }, v, t); beat = f.beat; } // kick em cada beat (Onda 10: sem kick é pausa)
    const s = music(st, v, t).strobe;
    if (s > 0 && prev === 0) flashes++;
    prev = s; peak = Math.max(peak, s);
  }
  if (safeFlash) {
    assert.ok(flashes <= MAX_FLASH_HZ * 10 && flashes >= 15, `safeFlash: ${flashes} flashes em 10 s`);
    assert.ok(peak <= SAFE_STROBE_MAX + 1e-9, 'intensidade limitada');
  } else assert.ok(flashes > 33, `sem limite: ${flashes} flashes em 10 s`);
}

// blackout: ~63 % em 80 ms, total em seguida
{
  const st = musicState(), v = V({ blackout: true });
  st.lastT = 1000;
  for (let t = 1016; t <= 1080; t += 16) music(st, v, t);
  close(st.black, 1 - Math.exp(-1), 'black em 80 ms');
  for (let t = 1096; t <= 1500; t += 16) music(st, v, t);
  assert.ok(st.black > 0.99);
}

// andamento travado + predict: o pulso sai do wrap da fase (com offset), não do kick detectado
{
  // 'beat' = o comportamento de antes da Onda 10 (no padrão, o 1º kick depois da pausa dispara na hora: ver abaixo)
  const st = musicState(), v = V({ predict: true, offset: -40, pause: 'beat' }), bpm = 120;
  music(st, v, 1000);
  musicFrame(st, OLD({ bpm, locked: true, beatPhase: 0.5, kick: 0.9 }), v, 1000);
  assert.equal(st.rings.length, 1, 'kick sem pulso recente (contratempo) dispara mesmo com o previsto');
  for (let t = 1001; t <= 1300; t++) music(st, v, t);
  assert.equal(st.rings.length, 2, 'um disparo no wrap');
  assert.equal(st.rings[1].t, 1210, 'wrap: 0,5 beat a 120 BPM = 250 ms, adiantado 40 ms');
  assert.equal(st.rings[1].s, 0.9, 'com a força do último kick');
  musicFrame(st, OLD({ bpm, locked: true, beatPhase: 0.1, kick: 0.9 }), v, 1300);
  assert.equal(st.rings.length, 2, 'o kick que chega logo depois do pulso previsto não dispara de novo');
  const nop = musicState(), vn = V({ predict: false });
  musicFrame(nop, F({ bpm, locked: true, kick: 0.9 }), vn, 1000);
  assert.equal(nop.rings.length, 1, 'sem predict: dispara no kick');
}

// Onda 10 — pausa na música tocada pelo app: a grade é fixa (nunca `holding`) e os kicks somem. Antes, o pulso e os
// anéis seguiam cada beat previsto com a força do último kick durante o silêncio inteiro.
for (const pause of ['beat', 'breathe', 'stop'] as const) {
  const st = musicState(), v = V({ predict: true, pause }), bpm = 148;
  const lvMusic = [0.9, 0.9, 0.6, 0.5, 0.4], lvQuiet = [0.01, 0.01, 0.02, 0.01, 0.01];
  let t = 1000, beat = -1, u = music(st, v, t);
  const run = (end: number, kicks: boolean, levels: number[]) => {
    for (; t < end; t += 16) {
      // bands: régua de 4 s já "acostumada" ao chiado; no silêncio o grave some (`low` 0), como no motor
      const f = at(t, bpm, { pos: 30, levels, low: levels === lvQuiet ? 0 : 1, bands: [1, 1, 1, 1, 1] });
      musicFrame(st, { ...f, kick: kicks && f.beat > beat ? 0.9 : 0 }, v, t);
      beat = f.beat;
      u = music(st, v, t);
    }
  };
  run(5000, true, lvMusic);
  const t0 = t, ringsAt = st.rings.length;
  let rings = 0, maxP = 0, minP = 1, lastRing = st.rings.at(-1)?.t ?? 0;
  for (const end = t + 5000; t < end;) {
    run(t + 16, false, lvQuiet);
    if (st.rings.length && st.rings.at(-1)!.t > lastRing) { rings++; lastRing = st.rings.at(-1)!.t; }
    if (t - t0 > 1500) { maxP = Math.max(maxP, u.p); minP = Math.min(minP, u.p); }
  }
  if (pause === 'beat') assert.ok(rings >= 10, `beat: segue disparando na pausa (${rings} anéis)`);
  else {
    assert.ok(rings <= 2, `${pause}: ${rings} anéis na pausa`); // só os 2 beats previstos antes de 2,5 beats sem kick
    assert.ok(ringsAt >= 0 && st.rings.length === 0, `${pause}: anel vivo na pausa`);
    if (pause === 'breathe') assert.ok(maxP <= 0.121 && maxP - minP > 0.05, `respira devagar e baixo: ${minP.toFixed(3)}–${maxP.toFixed(3)}`);
    else assert.ok(maxP < 0.01, `stop: pulso ${maxP}`);
    assert.ok(u.S.beat < 0.01 && u.S.kick < 0.01, `${pause}: fontes do beat paradas`);
  }
  // o kick volta: dispara na hora (não espera o próximo beat previsto). Em 'beat', como antes: no beat previsto
  if (pause === 'beat') continue;
  const f = at(t, bpm, { pos: 30, levels: lvMusic, kick: 0.9 });
  musicFrame(st, f, v, t);
  assert.equal(st.rings.at(-1)?.t, t, `${pause}: o kick que volta dispara na hora`);
  let back = 0; // a subida passa pelo ataque de 40 ms do `presence`, como na volta do kick ao vivo
  for (let d = 16; d <= 100; d += 16) back = Math.max(back, music(st, v, t + d).p);
  assert.ok(back > 0.35, `${pause}: o pulso volta na hora (${back.toFixed(2)})`);
}

// Revisão 0.3.11: build-up alto sem kick na música do app (grade fixa) não apaga o strobe; o silêncio apaga
for (const loud of [true, false]) {
  const st = musicState(), v = V({ predict: true, pause: 'breathe', strobe: 1, safeFlash: false }), bpm = 148;
  const levels = loud ? [0.8, 0.8, 0.8, 0.8, 0.8] : [0.01, 0.01, 0.01, 0.01, 0.01];
  let t = 1000, max = 0;
  for (; t < 5000; t += 16) {
    musicFrame(st, at(t, bpm, { pos: 30, levels, low: 0 }), v, t); // build-up: riser sem kick nem grave
    const u = music(st, v, t);
    if (t > 3000) max = Math.max(max, u.strobe);
  }
  if (loud) assert.ok(max > 0.5, `build-up sem kick: strobe ${max.toFixed(2)}`);
  else assert.ok(max < 0.01, `silêncio: strobe ${max.toFixed(2)}`);
}

// Revisão 0.3.11: régua no Pulso não muda o "respirar" do silêncio (nem para, nem bate cheio)
for (const range of [[0.2, 1], [0, 0.1]] as [number, number][]) {
  const st = musicState(), v = V({ pause: 'breathe', range: { amount: range } }), bpm = 148;
  let t = 1000, max = 0, min = 1;
  for (; t < 7000; t += 16) {
    musicFrame(st, at(t, bpm, { pos: 30, levels: [0.01, 0.01, 0.01, 0.01, 0.01], low: 0 }), v, t);
    const u = music(st, v, t);
    if (t > 4000) { const a = mod(u, v, 'amount'); max = Math.max(max, a); min = Math.min(min, a); }
  }
  assert.ok(max <= 0.125 && max - min > 0.05, `régua ${range}: respira ${min.toFixed(3)}–${max.toFixed(3)}`);
}

// Breakdown sem kick mas com música (pad) não é silêncio: nada de disparo previsto, a logo segue a onda pelos levels
{
  const st = musicState(), v = V({ predict: true, pause: 'breathe', wave: 0.8 }), bpm = 148;
  let t = 1000, beat = -1, u = music(st, v, t);
  for (; t < 4000; t += 16) {
    const f = at(t, bpm);
    musicFrame(st, { ...f, kick: f.beat > beat ? 0.9 : 0 }, v, t);
    beat = f.beat; u = music(st, v, t);
  }
  const n = st.rings.length, pad = [0.1, 0.1, 0.7, 0.2, 0.1];
  for (const end = t + 4000; t < end; t += 16) { musicFrame(st, at(t, bpm, { levels: pad, low: 0 }), v, t); u = music(st, v, t); } // pad: sem grave
  assert.ok(st.rings.length === 0 && n > 0, 'breakdown: sem anéis');
  close(u.p, (0.1 * 0.6 + 0.7 * 0.4) * 0.8, 'breakdown: a logo segue a onda dos levels', 0.02);
  close(u.S.mid, 0.7, 'fonte Mid = levels');
}

// Entrada ao vivo sem kick: `bands` (régua de 4 s) sobe com o chiado; com `levels` a logo respira, não dá zoom
for (const pause of ['breathe', 'stop'] as const) {
  const st = musicState(), v = V({ pause, wave: 0.8 });
  let t = 1000, u = music(st, v, t);
  for (; t < 6000; t += 16) { musicFrame(st, F({ bands: [1, 1, 1, 1, 1], levels: [0.02, 0.02, 0.02, 0.02, 0.02] }), v, t); u = music(st, v, t); }
  assert.ok(u.p <= 0.121, `ao vivo, ${pause}: pulso ${u.p.toFixed(2)} no chiado`);
  assert.ok(u.S.sub < 0.05 && u.S.hats < 0.05, 'fontes no chiado ficam baixas');
}

// Frame antigo (sem levels): fontes e onda caem em `bands`
{
  const st = musicState(), v = V();
  const { levels: _, ...old } = F({ bands: [0.3, 0.4, 0.5, 0.6, 0.7] });
  musicFrame(st, old as Frame, v, 1000);
  const u = music(st, v, 1000);
  assert.equal(u.S.sub, 0.3); assert.equal(u.S.hats, 0.6);
}

// glitch: nunca mais de 3 rajadas em qualquer janela de 1 s, cada uma ≤ 120 ms; sem safeFlash, até o dobro
for (const safe of [true, false]) {
  const b = burstState(), starts: number[] = [];
  let on = 0, longest = 0;
  for (let t = 0; t <= 10000; t++) {
    const src = Math.floor(t / 50) % 2 ? 0 : 0.9; // fonte batendo a 10 Hz: bem acima do teto
    const n = b.n, e = burst(b, t, src, safe);
    if (b.n > n) starts.push(t);
    on = e > 0 ? on + 1 : 0;
    longest = Math.max(longest, on);
  }
  const cap = BURST_HZ * (safe ? 1 : 2);
  for (const s of starts) assert.ok(starts.filter((x) => x >= s && x < s + 1000).length <= cap, `${safe}: mais de ${cap} rajadas/s a partir de ${s}`);
  assert.ok(starts.length >= cap * 10 * 0.75, `${safe}: rajadas demais cortadas (${starts.length})`);
  assert.ok(longest <= BURST_MS, `rajada de ${longest} ms`);
}
{
  const b = burstState();
  for (let t = 0; t < 2000; t++) burst(b, t, 0.3, true); // fonte abaixo do limiar: nada
  assert.equal(b.n, 0);
  for (let t = 2000; t < 4000; t++) burst(b, t, 0.9, true); // fonte parada no alto: uma rajada só
  assert.equal(b.n, 1);
}

// régua (onda 10): 0 abaixo do mínimo, proporcional até 1 no máximo, 1 acima; sem régua a fonte passa direto
{
  const u = (bass: number, o: Partial<MusicUniforms> = {}) =>
    ({ stale: false, p: 0.3, S: { auto: 1.3, bass }, ...o }) as unknown as MusicUniforms;
  const v = V({ mod: { ...VISUAL.mod, glow: 'bass' }, range: { glow: [0.2, 0.6] } });
  close(mod(u(0.1), v, 'glow'), 0, 'abaixo do mínimo');
  close(mod(u(0.2), v, 'glow'), 0, 'no mínimo');
  close(mod(u(0.4), v, 'glow'), 0.5, 'no meio da faixa');
  close(mod(u(0.6), v, 'glow'), 1, 'no máximo');
  close(mod(u(0.9), v, 'glow'), 1, 'acima do máximo');
  close(mod(u(0.4), V({ mod: { ...VISUAL.mod, glow: 'bass' } }), 'glow'), 0.4, 'sem régua');
  close(mod(u(0.4), v, 'amount'), 1.3, 'régua de outro alvo não interfere');
  close(mod(u(0.4, { stale: true }), v, 'glow'), 0.3, 'sem sinal: respira, sem régua');
}

console.log('music: ok');

// Calibração com chapati.mp3 (psy a 145): o pulso previsto segue o padrão do kick, não toda a grade
{
  const bpm = 145, P = 60000 / bpm;
  /** Toca `secs` de grade travada; `kick(n)` diz se o beat n tem kick detectado; devolve os beats que dispararam. */
  const play = (v: Visual, kick: (n: number) => boolean, low = 1, secs = 12, sub = 0.9) => {
    const st = musicState(); const fired = new Set<number>(); let t = 1000, last = -1, lt = st.lastTrig, u = music(st, v, t);
    for (; t < 1000 + secs * 1000; t += 16) {
      const f = at(t, bpm, { levels: [sub, 0.6, 0.5, 0.4, 0.3], low });
      musicFrame(st, { ...f, kick: f.beat > last && kick(f.beat) ? 0.6 : 0 }, v, t);
      last = f.beat;
      u = music(st, v, t);
      if (st.lastTrig !== lt) { lt = st.lastTrig; fired.add(Math.round((t + 60) / P)); }
    }
    return { fired: [...fired].filter((n) => n > (1000 + 6000) / P), u, st };
  };
  // kick a cada 2 beats: antes pulsava em todo beat (metade sem kick)
  const half = play(V(), (n) => n % 2 === 0).fired;
  assert.ok(half.length > 5 && half.every((n) => n % 2 === 0), `meio tempo: pulsos ${half}`);
  // 'seguir o beat': todo beat, como antes
  const all = play(V({ pause: 'beat' }), (n) => n % 2 === 0).fired;
  assert.ok(all.some((n) => n % 2 === 1), 'seguir o beat pulsa em todo beat');
  // o detector perde 5 kicks seguidos (2 s) com o grave tocando, como em 64,7–66,7 s do chapati: não é pausa
  const gap = (n: number) => n >= 20 && n < 25;
  const lossy = play(V(), (n) => !gap(n)).fired;
  assert.ok([20, 21, 22, 23, 24].every((n) => lossy.includes(n)), `kicks perdidos sob o grave: pulsos ${lossy}`);
  // ... e sem grave é pausa de verdade (Onda 10): não segue a grade
  assert.ok(play(V(), (n) => n < 10, 0).fired.length === 0, 'sem kick nem grave: pausa');
  // a altura do pulso é o volume do kick (sub), não a certeza da detecção
  const loud = play(V(), () => true, 1, 12, 0.9).st, soft = play(V(), () => true, 1, 12, 0.3).st;
  assert.ok(loud.kickLvl > 0.85 && soft.kickLvl < 0.35, `volume do kick: ${loud.kickLvl} × ${soft.kickLvl}`);
  // régua no Kick: kick fraco abaixo do mínimo não mexe; forte mexe
  const v = V({ mod: { ...VISUAL.mod, amount: 'kick' }, range: { amount: [0.5, 1] } });
  const peak = (sub: number) => { const st = musicState(); let t = 1000, mx = 0, last = -1;
    for (; t < 8000; t += 16) { const f = at(t, bpm, { levels: [sub, 0.6, 0.5, 0.4, 0.3] }); musicFrame(st, { ...f, kick: f.beat > last ? 0.6 : 0 }, v, t); last = f.beat; const u = music(st, v, t); if (t > 4000) mx = Math.max(mx, mod(u, v, 'amount')); }
    return mx; };
  assert.ok(peak(0.3) < 0.01 && peak(0.95) > 0.8, `régua no Kick: fraco ${peak(0.3)}, forte ${peak(0.95)}`);
}

// Calibração geral (chapati.mp3): no breakdown sem kick o detector às vezes aceita "kick" no ruído do pad (sub ~0,02). Sem
// grave não é kick: o pulso não aparece e a logo segue a onda (pausa + presence), em vez de ficar parada em "tem kick"
{
  const bpm = 145, v = V(), st = musicState();
  let t = 1000, last = -1, maxP = 0, u = music(st, v, t);
  const pad = [0.02, 0.05, 0.6, 0.2, 0.1];
  for (; t < 9000; t += 16) {
    const f = at(t, bpm, { levels: pad, low: 0 });
    musicFrame(st, { ...f, kick: f.beat > last ? 0.7 : 0 }, v, t); // "kick" em todo beat, sem grave
    last = f.beat;
    u = music(st, v, t);
    if (t > 4000) maxP = Math.max(maxP, u.kick);
  }
  assert.ok(maxP < 0.06, `kick sem grave pulsou: ${maxP.toFixed(3)}`);
  assert.ok(u.presence < 0.1, `kick sem grave segurou o "tem kick": presence ${u.presence.toFixed(2)}`);
  close(u.p, (0.05 * 0.6 + 0.6 * 0.4) * v.wave, 'segue a onda do pad', 0.02);
}

// waveform do Rekordbox (fase 3b): mistura com o áudio, o áudio manda
{
  const w = rbWave({ low: [0, 200, 100], mid: [0, 100, 50], high: [0, 50, 25] })!;
  close(w.low[1], 1, 'normaliza pelo pico da faixa');
  const lv = [0.4, 0.4, 0.4, 0.4, 0.4];
  assert.equal(mixWave(lv, w, 0.03, 0, 0.08), lv, 'peso 0 = só o áudio');
  assert.deepEqual(mixWave(lv, w, 0.03, 0.25, 0.08).map((x) => +x.toFixed(4)), [0.55, 0.55, 0.425, 0.3625, 0.3625], 'grave→sub/bass, médio→mid, agudo→click/air');
  assert.deepEqual(mixWave(lv, w, 0.03, 9, 0.08), mixWave(lv, w, 0.03, RB_MAX, 0.08), 'peso acima de 0,5 vale 0,5');
  const quiet = [0.02, 0.01, 0.03, 0.01, 0];
  assert.equal(mixWave(quiet, w, 0.03, 0.5, 0.08), quiet, 'silêncio no áudio continua silêncio');
  assert.equal(mixWave(lv, w, 9, 0.5, 0.08), lv, 'fora da waveform: só o áudio');
  assert.equal(mixWave(lv, w, -1, 0.5, 0.08), lv);
  assert.equal(rbWave(null), null);
  assert.equal(rbWave({ low: [], mid: [], high: [] }), null);

  // no music(): só com a faixa tocando pelo app (pos ≥ 0); ao vivo (pos −1) ou sem waveform, igual a antes
  const sub = (pos: number, wave: boolean, weight = 0.3) => {
    const st = musicState(), v = V({ rbWeight: weight });
    if (wave) st.rbWave = w;
    musicFrame(st, F({ pos, levels: [0.4, 0.4, 0.4, 0.4, 0.4] }), v, 1000);
    return music(st, v, 1000).S.sub;
  };
  close(sub(0.03, false), 0.4, 'sem waveform');
  close(sub(-1, true), 0.4, 'entrada ao vivo: sem posição na faixa');
  close(sub(0.03, true, 0), 0.4, 'peso 0');
  close(sub(0.03, true), 0.7 * 0.4 + 0.3 * 1, 'app tocando: o sub segue a waveform');
}
