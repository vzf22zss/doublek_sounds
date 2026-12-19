<script lang="ts">
  // Psy Engine (DK-022/023/024): seis módulos visuais. Intensidade 0 = módulo desligado, sem custo.
  // O custo medido e os avisos do ajuste automático chegam do telão pelos eventos 'psy-costs' e 'psy-budget'.
  import { listen } from '@tauri-apps/api/event';
  import Slider from './Slider.svelte';
  import { VISUAL, type Visual } from '../lib/settings';
  import type { BudgetInfo, Cost } from '../render/renderer';
  import { addFxLayer, addVideoLayer, BLEND_NAMES, BLENDS, isFxLayer, LAYER_NAMES, layerInUse, MAX_FX, placeLayer, removeExtraLayer, sanitizeLayers, setLayer, VIDEO_LAYER, type Blend, type LayerId } from '../render/layers';
  import { load } from '../lib/store';
  import { validFxList, type FxEntry } from '../lib/shaders/manifest';
  import { FX_LIST_EVENT } from './fxHealth';
  import { learnable } from './midi.svelte';

  let { vs = $bindable() }: { vs: Visual } = $props();
  const f2 = (v: number) => v.toFixed(2);
  const int = (v: number) => String(Math.round(v));

  let costs = $state<Record<string, Cost>>({});
  let budget = $state<BudgetInfo | null>(null);
  $effect(() => {
    const un = [
      listen<Cost[]>('psy-costs', (e) => (costs = Object.fromEntries(e.payload.map((c) => [c.id, c])))),
      listen<BudgetInfo>('psy-budget', (e) => (budget = e.payload)),
    ];
    return () => un.forEach((p) => p.then((f) => f()).catch(() => {}));
  });
  // camadas (DK-051): sempre a lista validada; cada mudança grava uma lista nova no visual
  const layers = $derived(sanitizeLayers(vs.layers));
  // lista enxuta (2026-12-19): só os efeitos em uso (intensidade > 0) e o solo; "Mostrar todas" abre a lista inteira.
  // ▲▼ e arrastar trocam com a vizinha VISÍVEL (placeLayer na posição dela na lista inteira).
  let showAll = $state(false);
  const shown = $derived(showAll ? layers : layers.filter((l) => layerInUse(l, vs) || vs.layerSolo === l.id));
  const at = (id: string) => layers.findIndex((x) => x.id === id);

  // DK-123: efeitos da comunidade instalados (lista do editor) que podem virar camada
  const readFx = () => load('doublek.fx', validFxList, () => [] as FxEntry[]);
  let fxList = $state(readFx());
  const refreshFx = () => (fxList = readFx());
  $effect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === 'doublek.fx') refreshFx(); };
    addEventListener(FX_LIST_EVENT, refreshFx);
    addEventListener('storage', onStorage);
    return () => { removeEventListener(FX_LIST_EVENT, refreshFx); removeEventListener('storage', onStorage); };
  });
  const fxOf = (id: string) => fxList.find((e) => `fx:${e.manifest.id}` === id);
  const fxCount = $derived(layers.filter((l) => l.type === 'fx').length);
  const fxAvail = $derived(fxList.filter((e) => e.health.status === 'ok' && !layers.some((l) => l.id === `fx:${e.manifest.id}`)));
  const hasVideoLayer = $derived(layers.some((l) => l.id === VIDEO_LAYER));
  const name = (id: string) => {
    if (id === VIDEO_LAYER) return 'Vídeo';
    if (!isFxLayer(id)) return LAYER_NAMES[id as LayerId] ?? id;
    const e = fxOf(id);
    return e ? `${e.manifest.name}${e.health.status !== 'ok' ? ` (${e.health.status})` : ''}` : `${id.slice(3)} (não instalado)`;
  };

  // arrastar (DK-053) com eventos de ponteiro: o drag-and-drop do HTML5 não chega no WebView2 enquanto o Tauri
  // estiver com o arrastar de arquivos ligado (padrão no Windows). A linha muda de lugar enquanto você arrasta.
  let dragging = $state<string | null>(null);
  let list = $state<HTMLDivElement>();
  function dragMove(e: PointerEvent) {
    if (!dragging || !list) return;
    const rows = [...list.querySelectorAll<HTMLElement>('.layer')];
    const k = rows.findIndex((r) => e.clientY < r.getBoundingClientRect().bottom);
    const next = placeLayer(vs.layers, dragging, at(shown[k < 0 ? shown.length - 1 : k].id));
    if (next.some((l, i) => l.id !== layers[i].id)) vs.layers = next;
  }

  /** "GPU 0,42 ms" com timer de GPU; senão só o CPU, que não mostra o peso real do shader. */
  const ms = (id: string) => {
    const c = costs[id];
    if (!c) return '';
    const f = (x: number) => x.toFixed(2).replace('.', ',');
    return c.gpuMs !== null ? `GPU ${f(c.gpuMs)} ms` : `CPU ${f(c.cpuMs)} ms · sem timer de GPU`;
  };
</script>

<h2>Psy Engine</h2>
<button class="power" class:on={!vs.psySafe} onclick={() => (vs.psySafe = !vs.psySafe)}
  title="Desligado: os seis módulos param de desenhar na hora, sem mexer nos valores nem nas cenas">
  Psy Engine: {vs.psySafe ? 'desligado' : 'ligado'}
</button>
{#if vs.psySafe}<p class="keys">Os valores abaixo ficam guardados; voltam a valer quando você religar.</p>{/if}

<div class="mods" class:off={vs.psySafe}>
<div class="psy" class:on={vs.kaleido > 0}>
  <Slider label="Caleidoscópio" bind:value={vs.kaleido} learn="kaleido" bind:mod={vs.mod.kaleido} bind:range={vs.range.kaleido} bind:drop={vs.drop.kaleido} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.kaleido > 0}
    <div class="sub">
      {#if ms('kaleido')}<small class="cost">{ms('kaleido')}</small>{/if}
      <Slider label="Fatias" bind:value={vs.kaleidoN} learn="kaleidoN" min={3} max={12} step={1} def={VISUAL.kaleidoN} fmt={int} />
      <Slider label="Giro" bind:value={vs.kaleidoSpin} learn="kaleidoSpin" min={-1} max={1} step={0.01} def={VISUAL.kaleidoSpin} fmt={f2} />
      <Slider label="Zoom" bind:value={vs.kaleidoZoom} learn="kaleidoZoom" min={0.5} max={2} step={0.01} def={VISUAL.kaleidoZoom} fmt={f2} />
      <label class="check">
        <input type="checkbox" bind:checked={vs.kaleidoMirror} />
        <span>Espelhar as fatias <small>sem emenda entre uma fatia e outra</small></span>
      </label>
      <p class="keys">O caleidoscópio dobra o quadro inteiro, com a logo junto. A fonte escolhida empurra o giro.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.tunnel > 0}>
  <Slider label="Túnel fractal" bind:value={vs.tunnel} learn="tunnel" bind:mod={vs.mod.tunnel} bind:range={vs.range.tunnel} bind:drop={vs.drop.tunnel} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.tunnel > 0}
    <div class="sub">
      {#if ms('tunnel')}<small class="cost">{ms('tunnel')}</small>{/if}
      <Slider label="Velocidade" bind:value={vs.tunnelSpeed} learn="tunnelSpeed" min={0} max={2} step={0.01} def={VISUAL.tunnelSpeed} fmt={f2} />
      <Slider label="Densidade" bind:value={vs.tunnelDensity} learn="tunnelDensity" min={0} max={1} step={0.01} def={VISUAL.tunnelDensity} fmt={f2} />
      <p class="keys">Passa por baixo da logo e dos anéis. A fonte escolhida acelera o túnel.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.mandala > 0}>
  <Slider label="Mandala" bind:value={vs.mandala} learn="mandala" bind:mod={vs.mod.mandala} bind:range={vs.range.mandala} bind:drop={vs.drop.mandala} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.mandala > 0}
    <div class="sub">
      {#if ms('mandala')}<small class="cost">{ms('mandala')}</small>{/if}
      <Slider label="Pétalas" bind:value={vs.mandalaPetals} learn="mandalaPetals" min={4} max={16} step={2} def={VISUAL.mandalaPetals} fmt={int} />
      <p class="keys">Anéis em volta da logo que abrem a cada compasso. A fonte escolhida acende o brilho.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.particles > 0}>
  <Slider label="Partículas" bind:value={vs.particles} learn="particles" bind:mod={vs.mod.particles} bind:range={vs.range.particles} bind:drop={vs.drop.particles} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.particles > 0}
    <div class="sub">
      {#if ms('particles')}<small class="cost">{ms('particles')}</small>{/if}
      <Slider label="Quantidade" bind:value={vs.particlesDensity} learn="particlesDensity" min={0} max={1} step={0.01} def={VISUAL.particlesDensity} fmt={f2} />
      <Slider label="Direção" bind:value={vs.particlesDir} learn="particlesDir" min={0} max={360} step={1} def={VISUAL.particlesDir} fmt={(v) => Math.round(v) + '°'} />
      <Slider label="Turbulência" bind:value={vs.particlesTurb} learn="particlesTurb" min={0} max={1} step={0.01} def={VISUAL.particlesTurb} fmt={f2} />
      <p class="keys">Passam por baixo da logo. A fonte escolhida dá o empurrão e o brilho. 90° = sobem.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.organic > 0}>
  <Slider label="Orgânico" bind:value={vs.organic} learn="organic" bind:mod={vs.mod.organic} bind:range={vs.range.organic} bind:drop={vs.drop.organic} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.organic > 0}
    <div class="sub">
      {#if ms('organic')}<small class="cost">{ms('organic')}</small>{/if}
      <Slider label="Escala" bind:value={vs.organicScale} learn="organicScale" min={0.3} max={3} step={0.01} def={VISUAL.organicScale} fmt={f2} />
      <p class="keys">Textura viva com as cores do fundo; gira com a Matiz do fundo. A fonte escolhida acende a cor.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.glitch > 0}>
  <Slider label="Glitch" bind:value={vs.glitch} learn="glitch" bind:mod={vs.mod.glitch} bind:range={vs.range.glitch} bind:drop={vs.drop.glitch} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.glitch > 0}
    <div class="sub">
      {#if ms('glitch')}<small class="cost">{ms('glitch')}</small>{/if}
      <p class="keys">Rajadas de 120 ms quando a fonte bate: no máximo {vs.safeFlash ? 3 : 6} por segundo{vs.safeFlash ? '' : ' (limite de flashes desligado)'}.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.lasers > 0}>
  <Slider label="Lasers" bind:value={vs.lasers} learn="lasers" bind:mod={vs.mod.lasers} bind:range={vs.range.lasers} bind:drop={vs.drop.lasers} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.lasers > 0}
    <div class="sub">
      {#if ms('lasers')}<small class="cost">{ms('lasers')}</small>{/if}
      <Slider label="Feixes" bind:value={vs.lasersN} learn="lasersN" min={2} max={12} step={1} def={VISUAL.lasersN} fmt={int} />
      <Slider label="Varredura" bind:value={vs.lasersSweep} learn="lasersSweep" min={0} max={1} step={0.01} def={VISUAL.lasersSweep} fmt={f2} />
      <p class="keys">Feixes na cor da logo saindo de trás dela; varrem para lá e para cá a cada compasso. A fonte escolhida acende os feixes.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.echo > 0}>
  <Slider label="Eco da logo" bind:value={vs.echo} learn="echo" bind:mod={vs.mod.echo} bind:range={vs.range.echo} bind:drop={vs.drop.echo} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.echo > 0}
    <div class="sub">
      {#if ms('echo')}<small class="cost">{ms('echo')}</small>{/if}
      <Slider label="Cópias" bind:value={vs.echoCopies} learn="echoCopies" min={2} max={6} step={1} def={VISUAL.echoCopies} fmt={int} />
      <Slider label="Abertura" bind:value={vs.echoSpread} learn="echoSpread" min={0} max={1} step={0.01} def={VISUAL.echoSpread} fmt={f2} />
      <p class="keys">Cópias da logo maiores e mais apagadas atrás dela, com a cor girando. A fonte escolhida empurra as cópias para fora. Na qualidade Baixa, no máximo 3 cópias.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.fractal > 0}>
  <Slider label="Fractal" bind:value={vs.fractal} learn="fractal" bind:mod={vs.mod.fractal} bind:range={vs.range.fractal} bind:drop={vs.drop.fractal} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.fractal > 0}
    <div class="sub">
      {#if ms('fractal')}<small class="cost">{ms('fractal')}</small>{/if}
      <Slider label="Velocidade" bind:value={vs.fractalSpeed} learn="fractalSpeed" min={0} max={2} step={0.01} def={VISUAL.fractalSpeed} fmt={f2} />
      <Slider label="Forma" bind:value={vs.fractalShape} learn="fractalShape" min={0} max={1} step={0.01} def={VISUAL.fractalShape} fmt={f2} />
      <p class="keys">Fractal de Julia mudando de forma devagar, com as cores do fundo e da logo. Passa por baixo da logo. A fonte escolhida dá o zoom. É o módulo mais pesado: na qualidade Alta, confira o custo.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.stars > 0}>
  <Slider label="Hiperespaço" bind:value={vs.stars} learn="stars" bind:mod={vs.mod.stars} bind:range={vs.range.stars} bind:drop={vs.drop.stars} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.stars > 0}
    <div class="sub">
      {#if ms('stars')}<small class="cost">{ms('stars')}</small>{/if}
      <Slider label="Velocidade" bind:value={vs.starsSpeed} learn="starsSpeed" min={0} max={2} step={0.01} def={VISUAL.starsSpeed} fmt={f2} />
      <Slider label="Quantidade" bind:value={vs.starsDensity} learn="starsDensity" min={0} max={1} step={0.01} def={VISUAL.starsDensity} fmt={f2} />
      <p class="keys">Estrelas saindo do centro por baixo da logo. A fonte escolhida acelera e estica os traços: com "só no drop", o drop vira salto para o hiperespaço.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.rays > 0}>
  <Slider label="Raios de luz" bind:value={vs.rays} learn="rays" bind:mod={vs.mod.rays} bind:range={vs.range.rays} bind:drop={vs.drop.rays} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.rays > 0}
    <div class="sub">
      {#if ms('rays')}<small class="cost">{ms('rays')}</small>{/if}
      <Slider label="Comprimento" bind:value={vs.raysLength} learn="raysLength" min={0} max={1} step={0.01} def={VISUAL.raysLength} fmt={f2} />
      <p class="keys">Luz saindo de trás da logo, no formato dela. A fonte escolhida acende e estica os raios. Com "Esconder a logo" não aparece.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.moire > 0}>
  <Slider label="Moiré" bind:value={vs.moire} learn="moire" bind:mod={vs.mod.moire} bind:range={vs.range.moire} bind:drop={vs.drop.moire} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.moire > 0}
    <div class="sub">
      {#if ms('moire')}<small class="cost">{ms('moire')}</small>{/if}
      <Slider label="Densidade" bind:value={vs.moireLines} learn="moireLines" min={0} max={1} step={0.01} def={VISUAL.moireLines} fmt={f2} />
      <Slider label="Giro" bind:value={vs.moireSpin} learn="moireSpin" min={-1} max={1} step={0.01} def={VISUAL.moireSpin} fmt={f2} />
      <p class="keys">Anéis que se cruzam e criam ondas de interferência, por baixo da logo. A fonte escolhida acelera o giro. {vs.safeFlash ? 'Com o limite de flashes, contraste e densidade ficam pela metade: listras fortes incomodam quem é fotossensível.' : '⚠ Limite de flashes desligado: listras de contraste cheio podem incomodar quem é fotossensível.'}</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.invert > 0}>
  <Slider label="Negativo" bind:value={vs.invert} learn="invert" bind:mod={vs.mod.invert} bind:range={vs.range.invert} bind:drop={vs.drop.invert} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.invert > 0}
    <div class="sub">
      {#if ms('invert')}<small class="cost">{ms('invert')}</small>{/if}
      <Slider label="Girar paleta" bind:value={vs.invertHue} learn="invertHue" min={-90} max={90} step={1} def={VISUAL.invertHue} fmt={(v) => Math.round(v) + '°/beat'} />
      <p class="keys">Inverte as cores numa rajada curta quando a fonte bate: no máximo {vs.safeFlash ? 3 : 6} por segundo{vs.safeFlash ? ', com intensidade até 50%' : ' (limite de flashes desligado)'}. Girar paleta muda as cores do quadro todo a cada beat.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.mosaic > 0}>
  <Slider label="Mosaico" bind:value={vs.mosaic} learn="mosaic" bind:mod={vs.mod.mosaic} bind:range={vs.range.mosaic} bind:drop={vs.drop.mosaic} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.mosaic > 0}
    <div class="sub">
      {#if ms('mosaic')}<small class="cost">{ms('mosaic')}</small>{/if}
      <Slider label="Tamanho do bloco" bind:value={vs.mosaicSize} learn="mosaicSize" min={0} max={1} step={0.01} def={VISUAL.mosaicSize} fmt={f2} />
      <p class="keys">O quadro quebra em blocos quando a fonte bate e volta liso aos poucos.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.scope > 0}>
  <Slider label="Osciloscópio" bind:value={vs.scope} learn="scope" bind:mod={vs.mod.scope} bind:range={vs.range.scope} bind:drop={vs.drop.scope} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.scope > 0}
    <div class="sub">
      {#if ms('scope')}<small class="cost">{ms('scope')}</small>{/if}
      <Slider label="Altura" bind:value={vs.scopeHeight} learn="scopeHeight" min={0} max={1} step={0.01} def={VISUAL.scopeHeight} fmt={f2} />
      <Slider label="Espessura" bind:value={vs.scopeWidth} learn="scopeWidth" min={0} max={1} step={0.01} def={VISUAL.scopeWidth} fmt={f2} />
      <p class="keys">Linha de neon atravessando a tela, ondulando com o espectro da música (graves no meio). Passa por trás da logo. A fonte escolhida acende a linha.</p>
    </div>
  {/if}
</div>

<div class="psy" class:on={vs.tilt > 0}>
  <Slider label="Inclinação 3D" bind:value={vs.tilt} learn="tilt" bind:mod={vs.mod.tilt} bind:range={vs.range.tilt} bind:drop={vs.drop.tilt} min={0} max={1} step={0.01} def={0} fmt={f2} />
  {#if vs.tilt > 0}
    <div class="sub">
      {#if ms('tilt')}<small class="cost">{ms('tilt')}</small>{/if}
      <Slider label="Inclinação" bind:value={vs.tiltAngle} learn="tiltAngle" min={0} max={1} step={0.01} def={VISUAL.tiltAngle} fmt={f2} />
      <Slider label="Balanço" bind:value={vs.tiltSway} learn="tiltSway" min={0} max={1} step={0.01} def={VISUAL.tiltSway} fmt={f2} />
      <p class="keys">A imagem inteira vira uma tela inclinada em 3D, balançando a cada compasso; o kick empurra. Fora da tela, a borda é espelhada.</p>
    </div>
  {/if}
</div>
</div>

<span class="lbl">Qualidade do Psy Engine</span>
<div class="seg">
  {#each ['Baixa', 'Média', 'Alta'] as l, i}
    <button class:on={Math.round(vs.psyQuality) === i} onclick={() => (vs.psyQuality = i)}>{l}</button>
  {/each}
</div>
<label class="check">
  <input type="checkbox" bind:checked={vs.psyAuto} />
  <span>Ajuste automático <small>se o telão engasgar, baixa a qualidade e depois desliga o módulo mais pesado; religa aos poucos</small></span>
</label>
{#if vs.psyAuto}
  <div class="sub"><Slider label="Teto do quadro (p95)" bind:value={vs.psyBudgetMs} learn="psyBudgetMs" min={12} max={40} step={1} def={VISUAL.psyBudgetMs} fmt={(v) => v + ' ms'} /></div>
{/if}
{#if budget}<p class="keys" class:warn={budget.action === 'down'}>{budget.msg}</p>{/if}

<h2>Camadas</h2>
<label class="check"><input type="checkbox" bind:checked={showAll} /><span>Mostrar todas <small>({layers.length}; desmarcado = só os efeitos ligados)</small></span></label>
{#if !shown.length}<p class="keys">Nenhum efeito ligado. Suba um efeito acima ou marque "Mostrar todas".</p>{/if}
<div class="layers" bind:this={list}>
  {#each shown as l, i (l.id)}
    <div class="layer" class:off={!l.enabled} class:hidden={!!vs.layerSolo && vs.layerSolo !== l.id} class:dragging={dragging === l.id}>
      <input type="checkbox" checked={l.enabled} title="Liga/desliga a camada (mute)" aria-label="Ligar {name(l.id)}"
        use:learnable={{ id: `l:${l.id}:on`, label: `Liga ${name(l.id)}` }}
        onchange={(e) => (vs.layers = setLayer(vs.layers, l.id, { enabled: e.currentTarget.checked }))} />
      <span class="name" title="Arraste para mudar a ordem" role="button" tabindex="-1" aria-label="Arrastar {name(l.id)}"
        onpointerdown={(e) => { dragging = l.id; e.currentTarget.setPointerCapture(e.pointerId); }}
        onpointermove={dragMove} onpointerup={() => (dragging = null)} onpointercancel={() => (dragging = null)}>{name(l.id)}</span>
      <button class="solo" class:on={vs.layerSolo === l.id} title="Solo: só esta camada desenha (as outras guardam o liga/desliga)"
        aria-label="Solo {name(l.id)}" onclick={() => (vs.layerSolo = vs.layerSolo === l.id ? '' : l.id)}>S</button>
      <select value={l.blend} title="Como esta camada se mistura com a de baixo" aria-label="Mistura {name(l.id)}"
        onchange={(e) => (vs.layers = setLayer(vs.layers, l.id, { blend: e.currentTarget.value as Blend }))}>
        {#each BLENDS as b}<option value={b}>{BLEND_NAMES[b]}</option>{/each}
      </select>
      <input class="op" type="range" min="0" max="1" step="0.05" value={l.opacity} title="Opacidade {Math.round(l.opacity * 100)}%"
        use:learnable={{ id: `v:layers.${l.id}.opacity`, label: `Opacidade ${name(l.id)}`, min: 0, max: 1, step: 0.01 }}
        aria-label="Opacidade {name(l.id)}" oninput={(e) => (vs.layers = setLayer(vs.layers, l.id, { opacity: +e.currentTarget.value }))} />
      <button class="mv" disabled={i === 0} title="Subir (desenha antes)" aria-label="Subir {name(l.id)}"
        onclick={() => (vs.layers = placeLayer(vs.layers, l.id, at(shown[i - 1].id)))}>▲</button>
      <button class="mv" disabled={i === shown.length - 1} title="Descer (desenha depois)" aria-label="Descer {name(l.id)}"
        onclick={() => (vs.layers = placeLayer(vs.layers, l.id, at(shown[i + 1].id)))}>▼</button>
      {#if l.type === 'fx' || l.type === 'video'}
        <button class="mv" title={l.type === 'video' ? 'Tirar a camada: o vídeo volta para o fundo, atrás da logo' : 'Tirar o efeito das camadas'} aria-label="Tirar {name(l.id)}"
          onclick={() => { vs.layers = removeExtraLayer(vs.layers, l.id); if (vs.layerSolo === l.id) vs.layerSolo = ''; }}>×</button>
      {:else}<span></span>{/if}
    </div>
  {/each}
</div>
{#if fxCount < MAX_FX || !hasVideoLayer}
  <select class="addfx" value="" aria-label="Adicionar camada" onpointerdown={refreshFx} onfocus={refreshFx}
    onchange={(e) => {
      const id = e.currentTarget.value; e.currentTarget.value = '';
      if (id === VIDEO_LAYER) vs.layers = addVideoLayer(vs.layers);
      else if (id) vs.layers = addFxLayer(vs.layers, id);
    }}>
    <option value="">+ Adicionar camada…</option>
    {#if !hasVideoLayer}<option value={VIDEO_LAYER}>Vídeo do fundo como camada (sai de trás da logo)</option>{/if}
    {#if fxCount < MAX_FX}{#each fxAvail as e}<option value={e.manifest.id}>Efeito da comunidade: {e.manifest.name} ({fxCount}/{MAX_FX})</option>{/each}{/if}
  </select>
{/if}
{#if hasVideoLayer}<p class="keys">Camada Vídeo: o vídeo deixa o fundo e desenha nesta posição, por cima da logo. Use Tela ou Somar (ou opacidade menor) para a logo aparecer; desligada = sem vídeo. Tire a camada para voltar ao fundo.</p>{/if}
{#if vs.fxSafe && fxCount}<p class="keys warn">Modo seguro ligado: os efeitos da comunidade não carregam no telão (desligue no editor de efeitos).</p>{/if}
{#if vs.layerSolo}<p class="keys warn">Solo ligado: só {name(vs.layerSolo)} desenha. Clique no S de novo para voltar.</p>{/if}
<p class="keys">De cima para baixo = ordem em que desenham; arraste pelo nome ou use ▲▼. O fundo e a logo vêm sempre antes; vinheta, strobe e blackout sempre por último. Normal a 100% não custa nada a mais; os outros modos gastam 1 passe. Com o MIDI ligado, clique no liga/desliga ou na opacidade para mapear.</p>

<style>
  .power { width: 100%; margin-top: 6px; }
  /* um cartão por módulo: o nome do módulo manda, os ajustes dele ficam dentro; ligado = borda acesa */
  .mods.off { opacity: .55; }
  .psy { margin-top: 8px; padding: 0 7px 2px; border: 1px solid var(--line); border-radius: 10px; transition: border-color .15s, background .15s; }
  .psy.on { border-color: rgba(124, 92, 255, .45); background: rgba(124, 92, 255, .06); }
  .psy > :global(.row > .top > span:first-child) { color: var(--text); font-weight: 600; }
  .psy .sub { margin-bottom: 8px; }
  .check { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0 4px; cursor: pointer; }
  .check input { accent-color: var(--accent); margin-top: 3px; }
  .check small { display: block; color: var(--muted); font-size: 11px; }
  .keys { color: var(--muted); font-size: 11px; margin-top: 8px; }
  .keys.warn { color: var(--kick); }
  .cost { display: block; color: var(--muted); font-size: 10px; text-align: right; margin-top: 2px; }
  .lbl { display: block; margin-top: 12px; color: var(--muted); font-size: 12px; }
  .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
  .seg button { text-align: center; }
  .layers { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
  .layer { display: grid; grid-template-columns: 14px 66px 20px 1fr 36px 18px 18px 14px; gap: 4px; align-items: center; font-size: 12px; border-radius: 6px; }
  .addfx { width: 100%; margin-top: 6px; font-size: 11px; }
  .layer .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: grab; touch-action: none; user-select: none; }
  .layer.dragging { background: rgba(124, 92, 255, .18); }
  .layer.dragging .name { cursor: grabbing; }
  .layer.off .name { color: var(--muted); text-decoration: line-through; }
  .layer.hidden { opacity: .45; }
  .solo { padding: 1px 0; font-size: 10px; font-weight: 700; }
  .solo.on { background: var(--kick); border-color: var(--kick); color: #111; }
  .layer input[type='checkbox'] { accent-color: var(--accent); }
  .layer select { font-size: 11px; padding: 1px 3px; width: 100%; min-width: 0; }
  .layer .op { width: 36px; }
  .mv { padding: 1px 0; font-size: 10px; }
  .mv:disabled { opacity: .3; }
</style>
