// node src/lib/rekordbox.check.ts — coleção XML do Rekordbox → grade e pontos do roteiro.
import assert from 'node:assert/strict';
import { cuesOf, gridOf, locationToPath, matchLive, mergeRbCues, parseCollection, phraseCues, rkbxMsg, rkbxState, roteiroOf, search, unescape, type RbTrack } from './rekordbox.ts';
import { beatAt, cueLabel, sanitizeRoteiro, timeAt } from './roteiro.ts';

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0">
  <PRODUCT Name="rekordbox" Version="7.0.0" Company="AlphaTheta"/>
  <COLLECTION Entries="3">
    <TRACK TrackID="11" Name="Peyote &amp; Cia" Artist="Ação &gt; Reação" Kind="MP3 File" TotalTime="420" AverageBpm="148.00" Tonality="Am"
      Location="file://localhost/C:/Users/dj/M%C3%BAsicas/psy%20set/peyote.mp3">
      <TEMPO Inizio="0.120" Bpm="148.00" Metro="4/4" Battito="1"/>
      <POSITION_MARK Name="" Type="0" Start="0.120" Num="-1" Red="40" Green="226" Blue="20"/>
      <POSITION_MARK Name="Drop" Type="0" Start="64.990" Num="0"/>
      <POSITION_MARK Name="" Type="0" Start="64.987" Num="-1"/>
      <POSITION_MARK Name="" Type="4" Start="130.000" End="136.486" Num="-1"/>
    </TRACK>
    <TRACK TrackID="12" Name="Muda" Artist="X" TotalTime="300" AverageBpm="141.00" Location="file://localhost/C:/m/muda.wav">
      <TEMPO Inizio="0.500" Bpm="140.00" Metro="4/4" Battito="3"/>
      <TEMPO Inizio="60.500" Bpm="140.00" Metro="4/4" Battito="3"/>
      <TEMPO Inizio="120.500" Bpm="150.00" Metro="4/4" Battito="3"/>
    </TRACK>
    <TRACK TrackID="13" Name="Sem grade" Artist="" Location="file://localhost/Users/dj/a%25b.flac"/>
    <TRACK TrackID="14" Name="Sem arquivo"/>
  </COLLECTION>
  <PLAYLISTS>
    <NODE Type="0" Name="ROOT" Count="2">
      <NODE Type="0" Name="Sets" Count="1">
        <NODE Name="Psy" Type="1" KeyType="0" Entries="2">
          <TRACK Key="12"/>
          <TRACK Key="11"/>
        </NODE>
      </NODE>
      <NODE Name="Vazia" Type="1" KeyType="0" Entries="0"/>
      <NODE Name="Por caminho" Type="1" KeyType="1" Entries="1">
        <TRACK Key="file://localhost/C:/m/muda.wav"/>
      </NODE>
    </NODE>
  </PLAYLISTS>
</DJ_PLAYLISTS>`;

// ---------- leitura ----------
assert.equal(unescape('a &amp; b &#233; &#x1F3B5; &bogus;'), 'a & b é 🎵 &bogus;');
assert.equal(locationToPath('file://localhost/C:/Users/dj/M%C3%BAsicas/psy%20set/peyote.mp3'), 'C:\\Users\\dj\\Músicas\\psy set\\peyote.mp3');
assert.equal(locationToPath('file://localhost/Users/dj/a%25b.flac'), '/Users/dj/a%b.flac');
assert.equal(locationToPath('file://localhost/C:/bad%E0.mp3'), 'C:\\bad%E0.mp3', '% inválido: fica como veio, sem lançar');
assert.throws(() => parseCollection('<html></html>'), /Rekordbox/);

const c = parseCollection(XML);
assert.equal(c.tracks.length, 3, 'faixa sem Location fica de fora');
const [peyote, muda, semGrade] = c.tracks;
assert.equal(peyote.name, 'Peyote & Cia');
assert.equal(peyote.artist, 'Ação > Reação');
assert.equal(peyote.key, 'Am');
assert.equal(peyote.marks.length, 4);
assert.equal(muda.tempo.length, 3);
assert.deepEqual(semGrade.tempo, []);
assert.deepEqual(c.playlists, [
  { name: 'Sets / Psy', ids: ['12', '11'] },
  { name: 'Vazia', ids: [] },
  { name: 'Por caminho', ids: ['12'] },
]);
assert.deepEqual(search(c, 'acao peyote').map((t) => t.id), ['11'], 'busca sem acento, por artista + título');
assert.deepEqual(search(c, '', 0).map((t) => t.id), ['12', '11'], 'filtro por playlist, na ordem dela');

// ---------- grade ----------
assert.equal(gridOf(semGrade), null);
const g = gridOf(peyote)!;
assert.deepEqual(g, { bpm: 148, anchor: 0.12, barShift: 0 });

// grade que começa tarde: o beat 0 do roteiro é o 1º beat a partir do início do arquivo (como o track.rs)
const late: RbTrack = { ...peyote, tempo: [{ t: 10.12, bpm: 120, beat: 1 }] };
const gl = gridOf(late)!;
near(gl.anchor, 0.12);
assert.equal(gl.barShift, 20 % 4, '20 beats antes do marcador com Battito 1: compasso começa no beat 0');
assert.equal(gridOf({ ...late, tempo: [{ t: 10.62, bpm: 120, beat: 2 }] })!.barShift, (21 + 3) % 4);

// Battito: 1 = compasso começa no beat 0; 3 → o 1 da contagem cai 2 beats depois
for (const [battito, shift] of [[1, 0], [2, 3], [3, 2], [4, 1]]) assert.equal(gridOf({ ...peyote, tempo: [{ t: 0.12, bpm: 148, beat: battito }] })!.barShift, shift);

// andamento que muda: trechos de mesmo BPM viram um só; índice de beat contínuo na troca
const gm = gridOf(muda)!;
assert.equal(gm.tempo!.length, 2);
assert.equal(gm.tempo![0].t, 0, 'o 1º trecho começa no início do arquivo (validTempo)');
assert.equal(gm.tempo![1].t, 120.5);
const rm = roteiroOf(muda, 'abc.wav');
assert.equal(rm.rb, 'C:\\m\\muda.wav');
near(beatAt(rm, 0.5), 1, 1e-9); // 0,5 s a 140 BPM: cabe 1 beat antes do marcador (beat 0 em 0,071 s)
near(beatAt(rm, 120.5), 281, 1e-9); // + 120 s a 140 BPM = 280 beats
near(beatAt(rm, 120.5 + 0.4), 282, 1e-9); // a 150 BPM, 1 beat = 0,4 s
near(timeAt(rm, 291), 124.5, 1e-9);
assert.equal(gm.barShift, 3, 'Battito 3 no beat 1: o 1 da contagem cai no beat 3');
assert.ok(sanitizeRoteiro(JSON.parse(JSON.stringify(rm)), true)!.tempo, 'mapa passa no validTempo');

// grade dinâmica fina demais (> 500 trechos): BPM médio, sem mapa
let tw = 0.1;
const wobble: RbTrack = { ...peyote, tempo: Array.from({ length: 600 }, (_, i) => { const bpm = i % 2 ? 140 : 141, m = { t: tw, bpm, beat: 1 }; tw += 60 / bpm; return m; }) };
const gw = gridOf(wobble)!;
assert.equal(gw.tempo, undefined);
assert.ok(gw.bpm > 140 && gw.bpm < 141, String(gw.bpm));

// ---------- roteiro + cues ----------
const r = roteiroOf(peyote, 'ff.mp3');
assert.equal(r.name, 'Ação > Reação - Peyote & Cia');
assert.equal(r.trackName, 'peyote.mp3');
assert.equal(r.bpm, 148);
const cues = cuesOf(peyote, r);
assert.deepEqual(cues.map((x) => [x.beat, x.scene, x.label, x.src]), [
  [0, 0, 'Memory', 'rb'],
  [160, 0, 'Drop', 'rb'],  // hot cue A ganha do memory cue no mesmo beat; 64,99 s ≈ beat 160 a 148 BPM
  [320, 0, 'Loop', 'rb'],
]);
assert.equal(cueLabel(cues[1], [{ name: 'Drop forte' }], []), 'Drop · Drop forte');
assert.deepEqual(cuesOf(peyote, { ...r, bpm: 0 }), [], 'sem grade não dá para pôr cue em beat');

// re-importar: troca só os pontos do Rekordbox
r.cues = [...cues, { id: 'meu', beat: 32, kind: 'fx' }];
const again = mergeRbCues(r.cues, cuesOf(peyote, r));
assert.equal(again.length, 4);
assert.ok(again.some((x) => x.id === 'meu'));

// o roteiro guardado mantém rb, label e src
const back = sanitizeRoteiro(JSON.parse(JSON.stringify({ ...r, cues: again })), true)!;
assert.equal(back.rb, r.rb);
assert.equal(back.cues.filter((x) => x.src === 'rb').length, 3);
assert.equal(back.cues.find((x) => x.beat === 160)!.label, 'Drop');
assert.equal(back.cues.find((x) => x.id === 'meu')!.src, undefined);

// ---------- frases → pontos ----------
const rf = roteiroOf(peyote, 'ff.mp3'); // 148 BPM, beat 0 em 0,12 s
rf.cues = [{ id: 'meu', beat: 64, kind: 'fx' }];
const ph = [
  { t: 0.12, end: 26.06, group: 'intro', label: 'Intro 1' },
  { t: 26.06, end: 52.0, group: 'up', label: 'Up 2' },        // beat 64: já tem ponto do DJ → fica de fora
  { t: 52.0, end: 103.9, group: 'chorus', label: 'Chorus 1' },
] as const;
const pc = phraseCues([...ph], rf);
assert.deepEqual(pc.map((x) => [x.beat, x.scene, x.label, x.src]), [[0, 0, 'Intro 1', 'rb'], [128, 2, 'Chorus 1', 'rb']]);
rf.cues.push(...pc);
assert.deepEqual(phraseCues([...ph], rf), [], 'clicar de novo não duplica');
assert.deepEqual(phraseCues([...ph], { ...rf, bpm: 0 }), []);

// ---------- ao vivo (rkbx_link) ----------
assert.deepEqual(rkbxMsg('/master/time', [{ t: 'f', v: 61.5 }]), { time: 61.5 });
assert.deepEqual(rkbxMsg('/time/master', [{ t: 'i', v: 3 }]), { time: 3 }, 'forma alternativa do endereço');
assert.deepEqual(rkbxMsg('/master/track/title', [{ t: 's', v: 'Peyote & Cia' }]), { title: 'Peyote & Cia' });
assert.deepEqual(rkbxMsg('/master/track/artist', [{ t: 's', v: 'Ação' }]), { artist: 'Ação' });
for (const [a, args] of [['/master/time', [{ t: 'f', v: -1 }]], ['/master/time', [{ t: 's', v: '1' }]], ['/master/time', []], ['/1/time', [{ t: 'f', v: 1 }]], ['/master/track/album', [{ t: 's', v: 'x' }]], ['/master/track/title', [{ t: 'i', v: 1 }]], ['/doublek/v1/tap', []]] as const)
  assert.equal(rkbxMsg(a, args as never), null, `${a} não é do master`);

const rp = roteiroOf(peyote, 'a.mp3'), rmu = roteiroOf(muda, 'b.wav'), solto = { ...roteiroOf(muda, 'c.wav'), rb: undefined, name: 'X - Muda' };
const list = [solto, rp, rmu];
assert.equal(matchLive(list, 'Peyote & Cia', 'Ação > Reação', c), rp, 'pela coleção');
assert.equal(matchLive(list, 'peyote & cia', '', c), rp, 'sem artista, sem caixa');
assert.equal(matchLive(list, 'Muda', 'X', null), rmu, 'sem a coleção: pelo nome padrão; roteiro sem rb não conta');
assert.equal(matchLive(list, 'Muda', 'Outro', c), null);
assert.equal(matchLive(list, '', 'X', c), null);

// ---------- estado do rkbx_link embutido (linhas reais do 1.2.0) ----------
const rk = (lines: string[], state = 'running') => rkbxState({ state, version: '6.8.8', lines } as never);
const abriu = ['[App]  Targeting Rekordbox version: 6.8.8', '[BeatKeeper]  Looking for Rekordbox...'];
const ligado = [...abriu, '[BeatKeeper]  Connected to Rekordbox!', '[OSC]  Sending 127.0.0.1:56364 -> 127.0.0.1:9000'];
assert.match(rk(abriu).text, /^Abrindo/);
assert.match(rk([...abriu, '[BeatKeeper]  Rekordbox process not found!']).text, /^Esperando o Rekordbox/);
assert.deepEqual(rk(ligado), { text: 'Conectado ao Rekordbox 6.8.8.', warn: false }, 'linha que não interessa depois não esconde o estado');
const caiu = [...ligado, '[BeatKeeper]  Read memory failed: x', '[BeatKeeper]      Try the following:', '[BeatKeeper]  Connection to Rekordbox lost', '[BeatKeeper]  Reconnecting in 3s...'];
assert.match(rk(caiu).text, /fechou ou parou/);
assert.match(rk([...caiu, '[BeatKeeper]  Connected to Rekordbox!']).text, /^Conectado/, 'reconectou');
assert.match(rk([...abriu, '[BeatKeeper]  Read memory failed: x', '[BeatKeeper]      - Update the offsets and program']).text, /carregue uma faixa.*6\.8\.8/);
assert.match(rk(['[App]  Offsets for Rekordbox version 7.3.0 not available'], 'exited').text, /7\.3\.0 not available/);
assert.ok(rk([], 'exited').warn && rk([], 'off').warn && !rk([], 'external').warn);

console.log('rekordbox: ok');
