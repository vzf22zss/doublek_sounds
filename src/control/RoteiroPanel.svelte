<script lang="ts">
  // Aba Roteiro: escolher/criar roteiro, grade (BPM, 1º tempo), quem toca, modo e o ponto selecionado.
  import { invoke } from '@tauri-apps/api/core';
  import { rt, current, selectedCue, create, open, remove, load, replaceTrack, exportFile, importFile, addCue, deleteCue, setMode, rb, rbCollection, rbTrackOf, openRekordbox, createFromRekordbox, pullRekordbox, rbAnlz, addPhraseCues, followRekordbox } from './roteiro.svelte';
  import { search } from '../lib/rekordbox';
  import { barLabel, bpmLabel, FX_NAMES, KIND_NAMES, KNOBS, newCue, nudgeGrid, type CueKind } from '../lib/roteiro';
  import { listVideos } from '../lib/assets';

  let { sceneNames, bankNames }: { sceneNames: (bank?: number) => string[]; bankNames: () => string[] } = $props();

  let outputs = $state<string[]>([]);
  invoke<string[]>('list_outputs').then((o) => (outputs = o)).catch(() => {});

  const r = $derived(current());
  const cue = $derived(selectedCue());
  const videos = $derived(listVideos());

  // coleção do Rekordbox: busca por artista/título dentro da playlist escolhida (-1 = coleção inteira)
  let q = $state(''), pl = $state(-1);
  const found = $derived.by(() => { const c = rbCollection(); return c ? search(c, q, pl, 100) : []; });
  const XML_TIP = 'No Rekordbox: Arquivo → Exportar coleção em formato xml. Escolha esse arquivo aqui: a música vem com a grade (BPM, 1º tempo) e os cues de lá';

  function setKind(k: CueKind) {
    const c = cue;
    if (!c || c.kind === k) return;
    Object.assign(c, { ...newCue(k, c.beat), id: c.id });
    rt.kind = k;
  }
</script>

<div class="rp">
  {#if rt.busy}<p class="busy">{rt.busy}</p>{/if}

  <div class="row">
    <select bind:value={() => rt.cur, (id) => open(id)} title="Roteiro">
      <option value="" disabled>— escolha um roteiro —</option>
      {#each rt.list as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
    </select>
    <label class="btn primary" title="Escolha a música (mp3, wav, flac, m4a…): ela é analisada e vira um roteiro novo">Nova música<input type="file" accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) create(f); }} /></label>
    {#if rbCollection()}
      <button class:on={rb.show} onclick={() => (rb.show = !rb.show)} title={`Coleção ${rb.file}`}>Rekordbox</button>
    {:else}
      <label class="btn" title={XML_TIP}>Rekordbox…<input type="file" accept=".xml,text/xml,application/xml" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) openRekordbox(f); }} /></label>
    {/if}
  </div>

  {#if rb.show && rbCollection()}
    <div class="rbx">
      <div class="row">
        <input class="q" placeholder="Buscar (artista, título)" bind:value={q} />
        <select bind:value={pl} title="Playlist do Rekordbox">
          <option value={-1}>Coleção inteira ({rbCollection()!.tracks.length})</option>
          {#each rbCollection()!.playlists as p, i}<option value={i}>{p.name} ({p.ids.length})</option>{/each}
        </select>
      </div>
      <ul>
        {#each found as t}
          <li><button onclick={() => createFromRekordbox(t)} disabled={!!rt.busy} title={t.location}>
            <span>{t.artist ? `${t.artist} - ` : ''}{t.name}</span>
            <small>{t.tempo.length ? `${t.bpm.toFixed(2)} BPM` : 'sem grade'}{t.key ? ` · ${t.key}` : ''}{t.marks.length ? ` · ${t.marks.length} cues` : ''}</small>
          </button></li>
        {:else}<li class="keys">Nada encontrado.</li>{/each}
      </ul>
      <label class="btn" title={XML_TIP}>Outro XML<input type="file" accept=".xml,text/xml,application/xml" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) openRekordbox(f); }} /></label>
    </div>
  {/if}

  {#if r}
    <input class="name" bind:value={r.name} maxlength="40" title="Nome do roteiro" />
    <p class="track">{r.trackName}{rt.info ? ` · ${Math.floor(rt.info.duration / 60)}:${String(Math.floor(rt.info.duration % 60)).padStart(2, '0')}` : ''}</p>

    <h2>Grade</h2>
    <div class="grid2">
      <label title={r.tempo ? 'Digitar um BPM troca o mapa da análise por este BPM fixo' : undefined}>BPM <input type="number" step="0.01" min="60" max="240" bind:value={r.bpm} oninput={() => delete r.tempo} /></label>
      <div class="pair" title="Em qual beat começa o compasso (o 1 da contagem)">
        <span>1º tempo</span>
        <button onclick={() => (r.barShift = (r.barShift + 3) % 4)}>−</button>
        <button onclick={() => (r.barShift = (r.barShift + 1) % 4)}>+</button>
      </div>
      <div class="pair" title="Arrasta a grade inteira 5 ms para alinhar com o kick">
        <span>Alinhar</span>
        <button onclick={() => nudgeGrid(r, -0.005)}>−5ms</button>
        <button onclick={() => nudgeGrid(r, 0.005)}>+5ms</button>
      </div>
      <button onclick={() => { r.bpm = 0; load(r); }} title="Refaz a análise do BPM com a faixa de andamento da aba Áudio">Analisar de novo</button>
      {#if r.rb}<button onclick={pullRekordbox} disabled={!rbTrackOf(r)} title={rbTrackOf(r) ? 'Volta a grade para a do Rekordbox e atualiza os pontos que vieram dos cues dele (os seus ficam)' : 'Abra a coleção do Rekordbox (botão Rekordbox…) que tem esta música'}>Puxar do Rekordbox</button>{/if}
      {#if rbAnlz()?.phrases.length}<button onclick={addPhraseCues} title="Um ponto de cena no começo de cada frase do Rekordbox (Intro → cena 1, Up → 2, Chorus → 3, Down → 4), só onde ainda não há ponto">Pontos nas frases ({rbAnlz()!.phrases.length})</button>{/if}
    </div>
    {#if r.rb}<p class="keys">{rbAnlz()?.wave ? 'Waveform e frases do Rekordbox na timeline.' : 'Sem a análise do Rekordbox neste computador: a timeline usa a waveform do app.'}</p>{/if}
    {#if r.tempo}<p class="keys" title="A análise achou trechos com andamentos diferentes; a timeline e o app seguem cada um">Andamento muda na música: {bpmLabel(r)} ({r.tempo.length} trechos)</p>{/if}

    <h2>Quem toca a música</h2>
    <div class="seg three">
      <button class:on={rt.source === 'app'} onclick={() => (rt.source = 'app')} disabled={rt.running}>O app<small>toca o arquivo</small></button>
      <button class:on={rt.source === 'dj'} onclick={() => (rt.source = 'dj')} disabled={rt.running}>O DJ (GO)<small>segue o BPM ao vivo</small></button>
      <button class:on={rt.source === 'rb'} onclick={followRekordbox} disabled={rt.running} title="O Rekordbox toca: o roteiro segue a posição do deck master e troca sozinho com a faixa. Liga o leitor do Rekordbox (aba Áudio).">Rekordbox<small>deck master</small></button>
    </div>
    <div class="sub">
    {#if rt.source === 'rb'}<p class="keys">{rt.rbLive ? `No master: ${rt.rbLive}` : 'Esperando o deck master: dê play no Rekordbox. O estado do leitor está na aba Áudio.'}</p>{/if}
    {#if rt.source === 'app'}
      <select class="wide" bind:value={() => rt.output, (o) => { rt.output = o; if (r) load(r); }} title="Saída de áudio do app" disabled={rt.running}>
        <option value="">Saída padrão do Windows</option>
        {#each outputs as o}<option value={o}>{o}</option>{/each}
      </select>
    {:else}
      <div class="pair go">
        <span>GO no compasso <b>{barLabel(r, r.goBeat)}</b></span>
        <button onclick={() => (r.goBeat = Math.max(0, Math.round(rt.cursor)))} title="O GO passa a ser no cursor">usar cursor</button>
      </div>
      <p class="keys">Aperte GO (G ou pad MIDI) no beat em que a música estiver no compasso do GO. Errou? « ‹ › » corrigem 1 compasso / 1 beat.</p>
    {/if}
    </div>

    <h2>Modo</h2>
    <div class="seg three">
      <button class:on={rt.mode === 'live'} onclick={() => setMode('live')}>Roteiro + ao vivo<small>pontos + reage ao som</small></button>
      <button class:on={rt.mode === 'only'} onclick={() => setMode('only')}>Só roteiro<small>muda só nos pontos</small></button>
      <button class:on={rt.mode === 'sound'} onclick={() => setMode('sound')}>Só o som<small>sem os pontos</small></button>
    </div>
    <p class="keys">Dá para trocar com a música tocando: aperte <b>R</b> (ou o botão A/B na timeline) e compare na hora como fica <b>com o roteiro</b> e como fica <b>só reagindo ao som</b>.</p>

    <h2>Pontos</h2>
    <div class="row">
      <select bind:value={rt.kind} title="Tipo do próximo ponto">
        {#each Object.entries(KIND_NAMES) as [k, n]}<option value={k}>{n}</option>{/each}
      </select>
      <button onclick={() => addCue(Math.max(0, Math.round(rt.cursor)))}>+ no cursor</button>
    </div>
    <p class="keys">Na timeline: duplo clique cria um ponto (Shift = no compasso), arrastar move, Delete apaga.</p>

    {#if cue}
      <div class="cue">
        <div class="seg four">
          {#each Object.entries(KIND_NAMES) as [k, n]}<button class:on={cue.kind === k} onclick={() => setKind(k as CueKind)}>{n}</button>{/each}
        </div>
        <p class="at">Compasso <b>{barLabel(r, cue.beat)}</b> (beat {cue.beat})</p>
        <div class="sub">
        {#if cue.kind === 'scene'}
          <select class="wide" bind:value={cue.bank} title="De que banco é a cena. 'Banco aberto' = o que estiver aberto na hora do ponto">
            <option value={undefined}>Banco aberto na hora</option>
            {#each bankNames() as n, i}<option value={i}>Banco {i + 1}: {n}</option>{/each}
          </select>
          <select class="wide" bind:value={cue.scene}>
            {#each sceneNames(cue.bank) as n, i}<option value={i}>{i + 1}. {n}</option>{/each}
          </select>
          <label class="num">Crossfade <input type="number" min="0" max="32" step="1" bind:value={cue.fade} /> beats</label>
        {:else if cue.kind === 'fx'}
          <select class="wide" bind:value={cue.fx}>
            {#each Object.entries(FX_NAMES) as [k, n]}<option value={k}>{n}</option>{/each}
          </select>
          {#if cue.fx !== 'flash'}<label class="num">Duração <input type="number" min="1" max="64" step="1" bind:value={cue.beats} /> beats</label>{/if}
          {#if cue.fx === 'strobe'}
            <div class="seg four">
              {#each [1, 2, 4] as d}<button class:on={cue.div === d} onclick={() => (cue.div = d)}>1/{d}</button>{/each}
            </div>
          {/if}
        {:else if cue.kind === 'video'}
          <select class="wide" bind:value={cue.video}>
            <option value="">Sem vídeo (foto/cor)</option>
            {#each videos as v}<option value={v.id}>{v.name}</option>{/each}
          </select>
          {#if !videos.length}<p class="keys">Adicione vídeos na aba Fundo.</p>{/if}
        {:else}
          <select class="wide" bind:value={cue.key}>
            {#each Object.entries(KNOBS) as [k, [n]]}<option value={k}>{n}</option>{/each}
          </select>
          {#if cue.key && KNOBS[cue.key]}
            <label class="num">Até <input type="range" min={KNOBS[cue.key][1]} max={KNOBS[cue.key][2]} step={(KNOBS[cue.key][2] - KNOBS[cue.key][1]) / 100} bind:value={cue.to} /> <b>{(+(cue.to ?? 0)).toFixed(2)}</b></label>
          {/if}
          <label class="num">Em <input type="number" min="0" max="64" step="1" bind:value={cue.ramp} /> beats</label>
        {/if}
        </div>
        <button class="del" onclick={() => deleteCue()}>Apagar ponto</button>
      </div>
    {/if}

    <h2>Arquivo</h2>
    <div class="row">
      <button onclick={exportFile} title="Salva o roteiro (sem a música) num arquivo">Exportar</button>
      <label class="btn">Importar<input type="file" accept=".json,application/json" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) importFile(f); }} /></label>
      <label class="btn" title="Troca a música mantendo os pontos (ex.: roteiro importado)">Trocar música<input type="file" accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg" onchange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) replaceTrack(f); }} /></label>
      <button class="del" onclick={() => confirm(`Apagar o roteiro "${r.name}"?`) && remove(r.id)}>Apagar</button>
    </div>
  {:else}
    {#if rt.rbLive}<p class="keys"><b>Rekordbox ao vivo</b> · No master: {rt.rbLive}. A logo já segue o BPM do Rekordbox e reage ao som; não precisa subir a música. Roteiro só se quiser pontos de cena nesta faixa.</p>{/if}
    <p class="keys">Suba uma música para criar um roteiro: o app acha o BPM e mostra a música na timeline, onde você marca os pontos (trocar cena, strobe, vídeo, knob…).</p>
  {/if}
  <p class="keys shortcuts">G = tocar/GO · Shift+G = parar · , . = ±1 beat · ; ' = ±1 compasso</p>
</div>

<style>
  .rp { display: flex; flex-direction: column; gap: 6px; padding-top: 10px; }
  .busy { color: var(--accent); font-size: 12px; }
  .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .row select { flex: 1; min-width: 0; }
  .name { background: rgba(255,255,255,.05); border: 1px solid var(--line); border-radius: 8px; padding: 5px 8px; color: var(--text); font-weight: 600; }
  .track { font-size: 11px; color: var(--muted); }
  h2 { margin: 12px 0 0; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 12px; color: var(--muted); }
  .grid2 input { width: 70px; margin-left: 4px; }
  .pair { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
  .pair span { margin-right: auto; }
  .pair button, .grid2 button, .row button, .btn { padding: 4px 8px; font-size: 12px; }
  .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .seg.four { grid-template-columns: repeat(4, 1fr); }
  .seg.three { grid-template-columns: repeat(3, 1fr); }
  .seg.three button { padding: 5px 6px; }
  .seg button { text-align: left; font-size: 12px; }
  .seg.four button { text-align: center; padding: 4px 0; }
  .seg small { display: block; color: var(--muted); font-size: 10px; }
  .seg button.on small { color: inherit; opacity: .8; }
  .wide { width: 100%; }
  .keys { color: var(--muted); font-size: 11px; }
  .cue { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--line); border-radius: 10px; background: rgba(255,255,255,.03); }
  .at { font-size: 12px; color: var(--muted); }
  .cue .sub, .rp > .sub { display: flex; flex-direction: column; gap: 6px; margin: 0; }
  .at b { color: var(--text); }
  .num { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
  .num input[type='number'] { width: 60px; }
  .num input[type='range'] { flex: 1; }
  .go b { color: #3ee08f; }
  .btn { background: rgba(255,255,255,.06); border: 1px solid var(--line); border-radius: 10px; cursor: pointer; color: var(--text); }
  .btn.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink, #fff); font-weight: 600; }
  .btn input { display: none; }
  .del { color: var(--clip); }
  .rbx { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px solid var(--line); border-radius: 10px; background: rgba(255,255,255,.03); }
  .rbx .q { flex: 1; min-width: 0; background: rgba(255,255,255,.05); border: 1px solid var(--line); border-radius: 6px; color: var(--text); padding: 4px 6px; }
  .rbx select { max-width: 45%; }
  .rbx ul { list-style: none; margin: 0; padding: 0; max-height: 240px; overflow-y: auto; }
  .rbx li button { width: 100%; text-align: left; display: flex; flex-direction: column; padding: 4px 6px; font-size: 12px; background: none; border: 0; border-radius: 6px; }
  .rbx li button:hover:not(:disabled) { background: rgba(255,255,255,.06); }
  .rbx li small { color: var(--muted); font-size: 10px; }
  input[type='number'] { background: rgba(255,255,255,.05); border: 1px solid var(--line); border-radius: 6px; color: var(--text); padding: 2px 4px; }
</style>
