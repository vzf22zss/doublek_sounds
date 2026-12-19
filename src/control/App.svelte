<script lang="ts">
  import { untrack } from 'svelte';
  import { invoke, Channel } from '@tauri-apps/api/core';
  import { emitTo, listen as onEvent } from '@tauri-apps/api/event';
  import Analyzer from './Analyzer.svelte';
  import Slider, { live } from './Slider.svelte';
  import PsyEffects from './PsyEffects.svelte';
  import Performance from './Performance.svelte';
  import Timeline from './Timeline.svelte';
  import RoteiroPanel from './RoteiroPanel.svelte';
  import { rt, toggleSound, attach as attachRoteiro, tick as roteiroTick, play as roteiroPlay, stop as roteiroStop, pause as roteiroPause, nudge as roteiroNudge, burst as roteiroBurst, ramp as roteiroRamp, cancelFx as roteiroCancelFx, rbAnlz, rbOsc, current as currentRoteiro } from './roteiro.svelte';
  import { rkbxState, type RkbxStatus } from '../lib/rekordbox';
  import { saveRoteiros } from '../lib/roteiro';
  import { midi, keyOf, bindArmed, clearArmed, keyLabel, learnable, type MidiMsg } from './midi.svelte';
  import { Renderer } from '../render/renderer';
  import { rbWave } from '../render/music';
  import { PAUSES, RANGES, VISUAL, loadVisual, saveVisual, type Pause } from '../lib/settings';
  import { SAFE_LOOK, strobeRate } from '../lib/safety';
  import { GATE_HIGH, noiseGate } from '../lib/preshow';
  import { createMusicState, type StateName } from '../lib/show-engine/state';
  import { plan, quantizeDelay } from '../lib/show-engine/rules';
  import { loadAutomation, saveAutomation } from '../lib/show-engine/config';
  import { shiftAfterRemove, swapIndex } from '../lib/banks';
  import { previewDue } from '../lib/preview';
  import AutomationPanel from './AutomationPanel.svelte';
  import FxEditor from './FxEditor.svelte';
  import { watchFxHealth } from './fxHealth';
  import RecordPanel from './RecordPanel.svelte';
  import DiarioResumo from './DiarioResumo.svelte';
  import PreShow, { preshowLast } from './PreShow.svelte';
  import { initRec, rec, recTelemetry, startRec, stopRec } from './rec.svelte';
  import { cropRect, type Size } from '../lib/recorder';
  import { busy as fxBusy, clear as clearFx, EMPTY as NO_FX, startBurst, startRamp, step as stepFx, type Running } from '../lib/roteiro-fx';
  import { createDispatcher, fromTarget, keyCommand, routePad, startMacro, type AutomationMode, type Handlers, type MacroId, type MacroRun, type ShowCommand, type Source } from '../lib/commands';
  import { applyLayerParam, LAYER_NAMES, sanitizeLayers, VIDEO_LAYER, type LayerId } from '../render/layers';
  import { applyOption } from '../lib/options';
  import { phoneVals, REMOTE_SCHEMA } from '../lib/remote-ui';
  import { encode as encodeQr } from 'uqr';
  import { addVideo, assetSync, imageColors, listVideos, preloadVideo, probeVideo, removeVideo, setAsset, updateVideo, videoColors, type VideoInfo } from '../lib/assets';
  import { preloadChoice } from '../lib/videoloop';
  import { load as storeLoad, plain, save as storeSave, shaped } from '../lib/store';
  import { getVersion } from '@tauri-apps/api/app';
  import { captureErrors, log, logEntries, NO_TELEMETRY, type Telemetry } from '../lib/telemetry';
  import { bugReport, diagJson, issueUrl } from '../lib/bugreport';
  import { checkFile, EXT, ext } from '../lib/limits';
  import { oscToCommand, type OscArg } from '../lib/osc';
  import type { AnalysisLogStatus, Frame, Msg, SpoutStatus } from '../lib/types';
  import { check, type Update } from '@tauri-apps/plugin-updater';
  import { relaunch } from '@tauri-apps/plugin-process';

  const DEFAULTS = { device: '', channel: 0, gain: 1, gate: 0.003, sens: 1.4, range: 'Psy', lock: false, needClick: true, monitor: 1, dropThr: 0.35, oscOn: false, oscPort: 9000, oscLan: false, rkbx: false, remoteOn: false, remotePort: 8008, remoteLan: false, musicDir: '', spoutName: 'DoubleK Visuals', recSize: 'NATIVO' as Size };
  const TABS = ['Áudio', 'Logo', 'Fundo', 'Efeitos', 'Saída', 'Roteiro'] as const;

  const load = () => storeLoad('doublek.settings', (r) => shaped(r, DEFAULTS), () => ({ ...DEFAULTS }));

  let s = $state(load());
  let vs = $state(loadVisual());
  let tab = $state<(typeof TABS)[number]>('Áudio');
  let devices = $state<string[]>([]);
  let monitors = $state<{ name: string; width: number; height: number }[]>([]);
  // resultado de "Abrir show" (DK-014): a janela recarrega depois de importar; a mensagem atravessa o reload
  let carried: string | null = null;
  try { carried = sessionStorage.getItem('doublek.status'); sessionStorage.removeItem('doublek.status'); } catch {}
  let status = $state(carried ?? 'Escolha a entrada de áudio e clique em Ouvir.');
  initRec((m) => (status = m)); // DK-072: eventos da gravação do telão
  // DK-073: recorte 9:16 desenhado por cima do PREVIEW (só aqui; o telão não muda), no aspecto do monitor do telão
  const crop916 = $derived.by(() => {
    if (rec.format !== 'VERTICAL') return null;
    const m = monitors[+s.monitor], W = m?.width || 1920, H = m?.height || 1080;
    const c = cropRect(W, H, 1080, 1920, rec);
    return { l: (c.sx / W) * 100, t: (c.sy / H) * 100, w: (c.sw / W) * 100, h: (c.sh / H) * 100 };
  });
  let frame = $state.raw<Frame | null>(null);
  let frameAt = 0;
  let kickAt = $state(-1e9);
  let beatNow = $state({ idx: 0, phase: 0 });
  let calUntil = $state(0);
  let calMax = 0;
  let fps = $state(0);
  let fpsAt = 0;
  // saúde do show (DK-003): o que o operador precisa ver sem abrir nada
  let tel = $state<Telemetry>(NO_TELEMETRY);
  let audioLost = $state(false); // o motor avisou que a entrada/saída caiu
  let audioOk = $state(false);   // frames chegando há menos de 1,5 s (recalculado a cada quadro)
  let uiGap = 0;                 // maior intervalo entre quadros da janela de controle no último segundo (ms)
  let uiGapMax = 0, uiGapAt = 0;
  captureErrors();
  let previewCanvas: HTMLCanvasElement;
  let preview: Renderer | null = null;
  let sync: ReturnType<typeof assetSync> | null = null;
  let perf: ReturnType<typeof Performance> = $state(null as any); // $state: o canvas de preview lê perf.getStaged()
  let previewMode = $state(false); // DK-043: pads, teclas 1–8 e MIDI c:<i> preparam no preview em vez de chamar
  let midiLit = $state(false);

  // ---------- atualização (Releases do GitHub) ----------
  // Só avisa ao abrir; instalar é sempre um clique, e nunca com o telão aberto (o app reinicia).
  let upd = $state.raw<Update | null>(null);
  let updPct = $state(-1);
  check().then((u) => (upd = u)).catch(() => {}); // sem internet ou sem release: segue a vida

  async function installUpdate() {
    if (!upd || fps) return;
    let total = 0, got = 0;
    updPct = 0;
    try {
      await upd.downloadAndInstall((e) => {
        if (e.event === 'Started') total = e.data.contentLength ?? 0;
        else if (e.event === 'Progress') { got += e.data.chunkLength; updPct = total ? Math.round((got / total) * 100) : 0; }
      });
      await relaunch();
    } catch (e) {
      updPct = -1;
      status = 'Não consegui atualizar: ' + e;
    }
  }

  // ajustes de áudio → motor (e salvos)
  $effect(() => {
    const v = $state.snapshot(s);
    storeSave('doublek.settings', v);
    const [bpmMin, bpmMax] = RANGES[v.range] ?? RANGES.Auto;
    invoke('set_params', {
      params: { gain: v.gain, gate: v.gate, sens: v.sens, bpmMin, bpmMax, lock: v.lock, needClick: v.needClick, dropThr: v.dropThr },
    });
  });

  // ajustes visuais → telão + preview (e salvos). Uma cópia do `vs` por mudança, dividida pelos dois efeitos e feita
  // com plain(): numa transição de cena, macro ou rampa o `vs` muda a cada quadro, e cada $state.snapshot custava ~2 ms
  const visual = $derived(plain(vs));
  $effect(() => {
    const v = visual;
    saveVisual(v);
    document.documentElement.style.setProperty('--accent', v.color);
    // texto em cima da cor de destaque: escuro se ela for clara (ex.: lima), branco se for escura
    const n = parseInt(v.color.slice(1), 16), lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    document.documentElement.style.setProperty('--accent-ink', lum > 160 ? '#111' : '#fff');
    emitTo('output', 'visual', v);
  });

  // PREVIEW (DK-043): com cena preparada, o canvas mostra o look dela sobre os ajustes de operação do `vs`
  // (blackout, recorte da logo, desempenho…); sem preparo, mostra o Program. O telão só recebe o `vs` acima.
  const staged = $derived(perf?.getStaged() ?? null);

  // D-19a: a vaga de pré-carga do telão (1 tocando + 1 pronto): o próximo vídeo do roteiro tocando; senão o da cena
  // preparada no PREVIEW, para o TAKE trocar sem engasgar. Só troca a vaga por outro vídeo, nunca a esvazia: o TAKE
  // limpa o preview antes de a cena entrar (ela espera o beat) e esvaziar ali soltava o vídeo que ia entrar.
  let lastPre = '';
  $effect(() => {
    const id = preloadChoice(rt.running ? rt.preVideo : null, staged?.look.bgVideo ?? '', vs.bgVideo);
    if (!id || id === lastPre) return;
    lastPre = id;
    preloadVideo(id);
    emitTo('output', 'preload', [id]);
  });
  onEvent('output-ready', () => { if (lastPre) emitTo('output', 'preload', [lastPre]); emitTo('output', 'rb-wave', rbAnlz()?.wave ?? null); }); // telão (re)aberto: a vaga de agora e a waveform
  // waveform do Rekordbox da faixa do roteiro: o PREVIEW e o telão misturam com o áudio (peso rbWeight, o áudio manda)
  $effect(() => {
    const w = rbAnlz()?.wave ?? null;
    preview?.setRbWave(rbWave(w)); // ainda null na 1ª rodada: o efeito do PREVIEW aplica ao criar
    emitTo('output', 'rb-wave', w);
  });
  $effect(() => {
    const v = visual, st = staged;
    const pv = st ? { ...v, ...plain(st.look) } as typeof v : v;
    preview?.setVisual({ ...pv, renderScale: 0.5 });
    sync?.(pv);
  });

  // preview: o mesmo renderer do telão, a 30 fps e meia resolução. Criado uma vez por canvas: o visual inicial é lido
  // com untrack (sem isso o efeito dependia do `vs` inteiro e recriava o renderer — 11 programas WebGL — a cada ajuste;
  // achado pelo smoke e2e da 0.3.10). Os ajustes seguintes chegam pelo efeito de cima (setVisual + sync).
  $effect(() => {
    const v0 = untrack(() => $state.snapshot(vs));
    preview = new Renderer(previewCanvas, { ...v0, renderScale: 0.5 });
    preview.setRbWave(rbWave(untrack(() => rbAnlz()?.wave ?? null)));
    sync = assetSync(preview, { beat: () => frame }); // a falha de vídeo quem avisa é o telão
    sync(v0, true);
    let raf = 0, last = -1e9;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!previewDue(now, last)) return; // ~30 fps em qualquer monitor (a 60 Hz, um rAF sim, um não)
      last = now;
      preview!.render(now);
      if (live.open) live.S = preview!.lastS; // régua aberta: nível ao vivo
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });

  function onFrame(f: Frame) {
    frame = f;
    frameAt = performance.now();
    preview?.setFrame(f);
    if (f.kick > 0) kickAt = frameAt;
    if (fxBusy(liveFx)) { const r = stepFx(liveFx, liveBeat()); liveFx = r.run; Object.assign(vs, r.set); }
    automate(f);
    if (calUntil) {
      if (frameAt < calUntil) calMax = Math.max(calMax, f.peak);
      else {
        calUntil = 0;
        const r = noiseGate(calMax);
        if ('gate' in r) s.gate = r.gate;
        status = 'gate' in r ? `Ruído calibrado: corte em ${s.gate}. Pode soltar o som.` : r.error;
      }
    }
  }

  // ---------- Intelligent Show (DK-032/033/034) ----------
  // O motor sempre estima o estado (o chip mostra); as regras só mandam comandos em Assistido/Automático, pela fonte
  // 'automation' (o dispatcher já descarta durante o override manual e não deixa trocar cena com o roteiro tocando).
  const music = createMusicState();
  let rulesCfg = $state(loadAutomation()); // mapa de automação editável na aba Efeitos (DK-035), salvo em doublek.automation
  $effect(() => saveAutomation($state.snapshot(rulesCfg)));
  let automationMode = $state<AutomationMode>('MANUAL');
  let show = $state({ state: 'UNKNOWN' as StateName, confidence: 0, staleGrid: false });
  let prevState: StateName = 'UNKNOWN';
  function automate(f: Frame) {
    const m = music.update(f);
    if (m.state !== show.state || m.staleGrid !== show.staleGrid || Math.abs(m.confidence - show.confidence) >= 0.05) show = { state: m.state, confidence: m.confidence, staleGrid: m.staleGrid };
    if (!m.dropEvent && m.state === prevState) return;
    const steps = plan(prevState, m, rulesCfg, { mode: automationMode, scriptOnly: !vs.react });
    prevState = m.state;
    for (const st of steps) {
      const d = quantizeDelay(st.quantize, f);
      if (d) setTimeout(() => dispatch(st.cmd, 'automation'), d);
      else dispatch(st.cmd, 'automation');
    }
  }

  // efeitos com duração e rampas fora do roteiro (automação, MIDI): mesmo módulo do roteiro, no relógio do beat ao vivo
  let liveFx: Running = NO_FX;
  const liveBeat = () => {
    const f = frame;
    return f?.bpm ? f.beat + f.beatPhase + ((performance.now() - frameAt) / 1000) * (f.bpm / 60) : performance.now() / 500; // sem BPM: 120
  };

  const ch = new Channel<Msg>();
  ch.onmessage = (m) => {
    if (m.t === 'frame') { audioLost = false; return onFrame(m.v); }
    status = carried ? `${m.v} · ${carried}` : m.v; // o 1º status do motor não apaga o resultado do "Abrir show"
    carried = null;
    const lost = /perdida|não encontrada|Nenhuma (entrada|saída)|não suportado/i.test(m.v);
    audioLost = lost;
    log(lost ? 'warn' : 'info', 'motor: ' + m.v);
    if (m.v === 'Fim da faixa') roteiroPause();
  };
  invoke('subscribe', { onMsg: ch });

  /** "Entrada" que não é microfone: segue o deck master do Rekordbox pelo rkbx_link (waveform do Rekordbox ou o
   * próprio arquivo da música, em silêncio). Precisa do OSC ligado no localhost. */
  const RB = '@rekordbox';
  const listen = async () => {
    if (s.device !== RB) return invoke('start_input', { device: s.device || null, channel: +s.channel });
    if (!osc.running) await oscToggle(true);
    return invoke('start_rekordbox', { folders: s.musicDir.split(';') });
  };
  const beat = (cmd: unknown) => invoke('beat', { cmd });

  // ---------- comandos (DK-042 / ADR 0003) ----------
  // Teclado, MIDI, botões e roteiro passam todos por `dispatch(cmd, fonte)`: validação, fontes de rede recusadas,
  // BLACKOUT/PÂNICO na frente, override manual (automação espera 8 s depois de o DJ mexer) e histórico no Diagnóstico.
  const handlers: Handlers = {
    TAP: () => beat('tap'),
    TEMPO_HALF: () => beat('half'),
    TEMPO_DOUBLE: () => beat('double'),
    NUDGE: (c) => beat({ nudge: c.ms / 1000 }),
    BLACKOUT: (c) => (vs.blackout = c.on ?? !vs.blackout),
    LOGO_ONLY: (c) => (vs.logoOnly = c.on ?? !vs.logoOnly),
    // PÂNICO: para o roteiro e as macros e volta a um visual calmo na hora; separado do BLACKOUT, que só apaga
    PANIC: () => {
      cancelRunning();
      roteiroStop();
      perf.clearPreview();
      Object.assign(vs, SAFE_LOOK, { blackout: false, logoOnly: false, react: true, safeFlash: true });
      status = 'PÂNICO: roteiro parado, strobe/flash/tremor/aberração/rastro e Psy Engine zerados.';
      log('warn', status);
    },
    SCENE_RECALL: (c) => {
      stopMacro();
      // DK-143: ponto do roteiro com banco abre o banco dele (o operador vê no pad o que está no telão)
      if (c.bank !== undefined && c.bank !== perf.activeBank()) {
        if (c.bank >= perf.bankNames().length) throw new Error(`não existe o banco ${c.bank + 1}`);
        perf.setBank(c.bank);
      }
      perf.recall(c.index, c.fade, c.now);
    },
    SCENE_SAVE: (c) => perf.saveScene(c.index),
    SCENE_PREVIEW: (c) => (status = perf.previewScene(c.bank, c.index)), // pad vazio lança: vira recusa com motivo
    SCENE_TAKE: (c) => {
      stopMacro();
      const t = perf.take(c.fade); // sem preview lança "nada em preview"
      status = `TAKE: cena ${t.index + 1} (${t.name}) ${t.fade ? `em ${t.fade} beat${t.fade > 1 ? 's' : ''}` : 'no corte'}.`;
    },
    PREVIEW_CLEAR: () => { perf.clearPreview(); status = 'Preview limpo.'; },
    PREVIEW_MODE: (c) => {
      previewMode = c.on ?? !previewMode;
      status = previewMode ? 'Modo preview: pad ou tecla 1–8 prepara a cena; T ou TAKE manda para o telão.' : 'Modo preview desligado: pads e teclas 1–8 chamam a cena direto.';
    },
    BANK_STEP: (c) => perf.stepBankBy(c.delta), // DK-041: os pads c:0..7 agem no banco ativo
    BANK_SET: (c) => perf.setBank(c.index),
    SET_PARAMETER: (c) => { const l = applyLayerParam(vs.layers, c.key, c.value); if (l) vs.layers = l; else (vs as any)[c.key] = c.value; }, // layers.<id>.(opacity|on) mexe na camada; o resto é chave solta do visual
    ROTEIRO_GO: () => (rt.running && rt.source !== 'dj' ? roteiroPause() : roteiroPlay()), // DJ: GO de novo = re-sincroniza
    ROTEIRO_STOP: () => roteiroStop(),
    ROTEIRO_NUDGE: (c) => roteiroNudge(c.beats),
    ROTEIRO_AB: () => toggleSound(),
    MACRO: (c) => runMacro(c.id),
    // DK-143: o roteiro desfaz o efeito e avança a rampa no tick; aqui só começa (e o histórico registra)
    // do roteiro: no tempo do roteiro; de outra fonte (automação, MIDI): no beat ao vivo
    FX_BURST: (c, src) => {
      if (src === 'roteiro') return roteiroBurst(c.fx, c.beats, c.div);
      const r = startBurst(liveFx, vs as any, c.fx, liveBeat(), c.beats, c.div);
      liveFx = r.run;
      Object.assign(vs, r.set);
    },
    VIDEO_SET: (c) => { if (c.id && !videoList.some((x) => x.id === c.id)) throw new Error(`vídeo ${c.id} não está na biblioteca`); vs.bgVideo = c.id; },
    SET_OPTION: (c) => applyOption(vs, s as unknown as Record<string, unknown>, c.key, c.value),
    OUTPUT_OPEN: () => void project(),
    OUTPUT_CLOSE: () => void invoke('close_output'),
    REC_START: () => void startRec(fps > 0, tel.p95, { w: (monitors[+s.monitor]?.width || 1920) * vs.renderScale, h: (monitors[+s.monitor]?.height || 1080) * vs.renderScale }, s.recSize),
    REC_STOP: () => stopRec(),
    PARAM_RAMP: (c, src) => {
      if (src === 'roteiro') return roteiroRamp(c.key, c.to, c.beats);
      liveFx = startRamp(liveFx, vs as any, c.key, c.to, liveBeat(), c.beats);
    },
    PAUSE_MODE: (c) => {
      const order = Object.keys(PAUSES) as Pause[];
      vs.pause = c.mode ?? order[(order.indexOf(vs.pause) + 1) % order.length];
      status = `Na pausa: ${PAUSES[vs.pause]}.`;
    },
    AUTOMATION_MODE: (c) => {
      const order = ['MANUAL', 'ASSIST', 'AUTO'] as const;
      automationMode = c.mode ?? order[(order.indexOf(automationMode) + 1) % order.length]; // sem modo = o próximo (tecla A, MIDI a:autoMode)
      const m = automationMode;
      status = m === 'MANUAL' ? 'Automação: Manual (só mostra o estado da música).'
        : m === 'ASSIST' ? 'Automação: Assistido (knobs, rampas e macros; nunca troca cena).'
        : 'Automação: Automático (também troca cena do mapa). Qualquer comando seu pausa a automação por 8 s.';
    },
  };
  const commands = createDispatcher(handlers, { roteiroRunning: () => rt.running });

  /** Tudo o que está "em andamento" (macro, efeitos com duração e rampas do roteiro). PÂNICO e RESET chamam isto. */
  // Banco apagado: pontos de roteiro e cenas do mapa que apontam por índice são remapeados (DK-132, dívida 2 da DK-035)
  const bankRefs = (i: number) =>
    rt.list.reduce((n, r) => n + r.cues.filter((c) => c.kind === 'scene' && c.bank === i).length, 0)
    + [rulesCfg.dropScene, rulesCfg.grooveScene].filter((s) => s?.bank === i).length;
  function bankRemoved(i: number) {
    let lost = 0, moved = 0;
    for (const r of rt.list) for (const c of r.cues) {
      const to = shiftAfterRemove(c.bank, i);
      if (to === null) { delete c.bank; lost++; } else if (to !== c.bank) { c.bank = to; moved++; }
    }
    for (const k of ['dropScene', 'grooveScene'] as const) {
      const s = rulesCfg[k];
      const to = shiftAfterRemove(s?.bank, i);
      if (to === null) { rulesCfg[k] = null; lost++; } else if (s && to !== undefined && to !== s.bank) { rulesCfg[k] = { ...s, bank: to }; moved++; }
    }
    if (lost || moved) status += ` ${lost ? `${lost} referência(s) ao banco apagado foram soltas` : ''}${lost && moved ? '; ' : ''}${moved ? `${moved} ajustada(s) para a nova numeração` : ''}.`;
  }

  // Pads trocados no banco aberto (Organizar cenas): pontos de roteiro e cenas do mapa seguem a cena, não o pad.
  // Ponto de roteiro sem banco usa o banco aberto, então também segue.
  function scenesMoved(bank: number, i: number, j: number) {
    for (const r of rt.list) for (const c of r.cues)
      if (c.kind === 'scene' && (c.bank ?? bank) === bank && c.scene !== undefined) c.scene = swapIndex(c.scene, i, j);
    for (const k of ['dropScene', 'grooveScene'] as const) {
      const s = rulesCfg[k];
      if (s?.bank === bank) rulesCfg[k] = { ...s, index: swapIndex(s.index, i, j) };
    }
  }

  function cancelRunning() {
    stopMacro();
    roteiroCancelFx();
    const r = clearFx(liveFx);
    liveFx = r.run;
    Object.assign(vs, r.set);
  }

  // knobs e sliders da tela escrevem no `vs` direto (bind), sem comando; contam como mexida manual para a automação
  $effect(() => {
    const manual = (e: Event) => {
      const el = e.target as Element | null;
      if (el?.closest?.('.knob, input, select, textarea') && !el.closest('[data-automation]')) commands.markManual(); // o seletor do modo não conta
    };
    const evs = ['input', 'pointerdown', 'wheel'] as const;
    evs.forEach((ev) => window.addEventListener(ev, manual, { capture: true, passive: true }));
    return () => evs.forEach((ev) => window.removeEventListener(ev, manual, { capture: true }));
  });
  /** Entrada única de comandos. Recusa de quem está operando vai para a linha de status; do roteiro e da rede, para o diário. */
  function dispatch(c: ShowCommand, source: Source) {
    const r = commands.dispatch(c, source);
    if (!r.ok) {
      if (source === 'roteiro' || source === 'automation' || source === 'osc' || source === 'remote') log('warn', `comando ${c.type} (${source}) recusado: ${r.reason}`);
      else status = 'Comando recusado: ' + r.reason;
    }
    return r;
  }
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) Object.assign(window as any, { __dispatch: dispatch, __commands: commands }); // testes no mock (só no `vite` de desenvolvimento)

  // ---------- macros: curvas puras em lib/commands; aqui só aplica a cada quadro, no tempo do BPM ----------
  let macroId = $state<MacroId | null>(null);
  let macroRun: MacroRun | null = null, macroT0 = 0, macroBpm = 120, macroRaf = 0;
  function stopMacro() {
    cancelAnimationFrame(macroRaf);
    macroRun = null;
    macroId = null;
  }
  function runMacro(id: MacroId) {
    if (id === 'RESET') { // = PÂNICO sem parar o roteiro: também desfaz os efeitos/rampas do roteiro em andamento
      cancelRunning();
      Object.assign(vs, SAFE_LOOK, { blackout: false, logoOnly: false, safeFlash: true });
      status = 'RESET: strobe/flash/tremor/aberração/rastro e Psy Engine zerados; o roteiro continua.';
      return;
    }
    stopMacro();
    macroRun = startMacro(id, $state.snapshot(vs) as unknown as Record<string, number>, vs.safeFlash);
    macroId = id;
    macroT0 = performance.now();
    macroBpm = frame?.bpm || 120; // sem BPM ao vivo: 120
    const step = () => {
      if (!macroRun) return;
      const r = macroRun.update(((performance.now() - macroT0) / 1000) * (macroBpm / 60));
      Object.assign(vs, r.set);
      if (r.done) stopMacro();
      else macroRaf = requestAnimationFrame(step);
    };
    step();
  }

  // ---------- roteiro ----------
  attachRoteiro({
    vs: () => vs,
    // cenas, efeitos, vídeo e knobs do roteiro passam pelo dispatcher (fonte 'roteiro'), DK-143
    cmd: (c) => void dispatch(c, 'roteiro'),
    status: (m) => (status = m),
    listen: () => listen(),
    range: () => RANGES[s.range] ?? RANGES.Auto,
    readRekordbox: () => void rkbxToggle(true),
  });
  $effect(() => saveRoteiros($state.snapshot(rt.list)));

  // ---------- MIDI ----------
  const lastVal = new Map<string, number>();

  function onMidi(m: MidiMsg) {
    const key = keyOf(m), prev = lastVal.get(key) ?? 0;
    lastVal.set(key, m.val);
    midi.activity = performance.now();
    if (midi.learning) {
      if (midi.armed && m.val > 0) {
        const t = bindArmed(key, m.device);
        status = `MIDI: ${keyLabel(key)} → ${t?.label}`;
      }
      return;
    }
    const t = midi.map[key];
    if (!t) return;
    // mapas salvos antes do dispatcher (a:<ação>, v:<ajuste>, c:<pad>) seguem valendo: fromTarget converte
    if (t.id.startsWith('v:')) {
      const c = m.kind === 'cc' ? fromTarget(t, m.val) : null;
      if (c) dispatch(c, 'midi');
      return;
    }
    // botões: nota = ao apertar; CC = quando passa de 63 (controladores mandam 127 ao apertar e 0 ao soltar)
    const press = m.kind === 'note' ? m.val > 0 : m.val > 63 && prev <= 63;
    const c = press ? fromTarget(t) : null;
    if (c) dispatch(routePad(c, previewMode), 'midi');
  }

  invoke<string[]>('midi_devices').then((d) => { midi.devices = d; });
  onEvent<string[]>('midi-devices', (e) => {
    midi.devices = e.payload;
    status = e.payload.length ? 'MIDI: ' + e.payload.join(' · ') : 'Nenhum controlador MIDI conectado.';
    log('info', status);
  });
  onEvent<MidiMsg>('midi', (e) => onMidi(e.payload));
  watchFxHealth((m) => { status = m; log('warn', m); }); // DK-123: telão desligou um efeito da comunidade

  let netLastErr = '', netLastErrAt = 0;
  /** Erro vindo da rede (OSC/celular) no diário. */
  function netErr(msg: string) {
    // ponytail: o mesmo erro repetido entra no diário no máximo 1× a cada 2 s (senão um cliente errado enche os 200)
    const now = performance.now();
    if (msg !== netLastErr || now - netLastErrAt > 2000) log('warn', msg);
    netLastErr = msg;
    netLastErrAt = now;
  }

  // ---------- OSC (DK-091/092): o servidor é do Rust; aqui liga/desliga, mapeia e libera a fonte 'osc' ----------
  type OscStatus = { running: boolean; bind: string; received: number; dropped: number; rejected: number };
  const OSC_OFF: OscStatus = { running: false, bind: '', received: 0, dropped: 0, rejected: 0 };
  let osc = $state<OscStatus>({ ...OSC_OFF });
  let oscErr = $state('');
  const oscRunning = $derived(osc.running);
  /** Falha ao consultar = trata como desligado (a fonte 'osc' volta a ser recusada). */
  async function oscRefresh() {
    try {
      const st = await invoke<OscStatus | null>('osc_status');
      if (!st) throw 'resposta vazia';
      osc = st;
    } catch (e) { osc = { ...OSC_OFF }; netErr(`OSC: status indisponível (${e})`); }
    if (s.rkbx) await rkbxRefresh();
    commands.setNetwork('osc', osc.running);
  }
  async function oscToggle(on: boolean) {
    oscErr = '';
    try {
      if (on && !(Number.isInteger(s.oscPort) && s.oscPort >= 1 && s.oscPort <= 65535)) throw 'Porta OSC de 1 a 65535';
      if (on) await invoke('osc_start', { bind: s.oscLan ? '0.0.0.0' : '127.0.0.1', port: s.oscPort });
      else await invoke('osc_stop');
    } catch (e) { oscErr = String(e); }
    await oscRefresh();
    s.oscOn = osc.running; // vale o que está ligado: dois pedidos juntos ao abrir (o seu e o da entrada Rekordbox) não desligam
    await rkbxSync(osc.running);
    log(oscErr ? 'warn' : 'info', oscErr ? 'OSC: ' + oscErr : osc.running ? `OSC ligado em ${osc.bind}` : 'OSC desligado');
  }
  // ---------- rkbx_link embutido: lê o deck master do Rekordbox e manda para o OSC acima, que liga antes dele ----------
  let rkbx = $state<RkbxStatus>({ state: 'off', version: '', lines: [] });
  let rkbxErr = $state('');
  const rkbxInfo = $derived(rkbxErr ? { text: rkbxErr, warn: true } : rkbxState(rkbx));
  async function rkbxRefresh() {
    try { rkbx = await invoke<RkbxStatus>('rkbx_status'); } catch (e) { rkbxErr = String(e); }
  }
  async function rkbxSync(oscUp: boolean) {
    rkbxErr = '';
    try { await (s.rkbx && oscUp ? invoke('rkbx_start', { port: s.oscPort }) : invoke('rkbx_stop')); } catch (e) { rkbxErr = String(e); }
    if (rkbxErr) log('warn', 'Rekordbox: ' + rkbxErr);
    await rkbxRefresh();
  }
  async function rkbxToggle(on: boolean) {
    if (on && s.rkbx && rkbx.state === 'running') return; // já está lendo
    s.rkbx = on;
    await (on && !osc.running ? oscToggle(true) : rkbxSync(osc.running));
  }

  // ao abrir (ou ao recarregar a janela com o servidor já rodando): adota o que está ligado; religa sozinho só no
  // localhost — abrir para a rede local sempre exige o clique
  oscRefresh().then(() => { if (!osc.running && s.oscOn) { if (s.oscLan) s.oscOn = false; else oscToggle(true); } });
  $effect(() => {
    if (!oscRunning) return;
    const id = setInterval(oscRefresh, 1000);
    return () => clearInterval(id);
  });
  onEvent<{ addr: string; args: OscArg[] }>('osc', (e) => {
    if (rbOsc(e.payload.addr, e.payload.args)) return; // rkbx_link: posição e faixa do deck master do Rekordbox
    const r = oscToCommand(e.payload.addr, e.payload.args);
    if ('cmd' in r) dispatch(r.cmd, 'osc');
    else netErr('OSC: ' + r.error);
  });

  // ---------- celular / remoto (DK-081): HTTP local no Rust, pareado por código; comandos no formato do OSC ----------
  type RemoteClient = { name: string; exp: number; online: boolean };
  type RemoteStatus = { running: boolean; bind: string; clients: number; list: RemoteClient[]; received: number; rejected: number };
  const REMOTE_OFF: RemoteStatus = { running: false, bind: '', clients: 0, list: [], received: 0, rejected: 0 };
  let remote = $state<RemoteStatus>({ ...REMOTE_OFF });
  let remoteErr = $state('');
  let pairCode = $state<{ code: string; url: string; until: number } | null>(null);
  const pairQr = $derived(pairCode ? encodeQr(`${pairCode.url}/#c=${pairCode.code}`, { border: 2 }).data : null);
  let remoteWarn = $state(false); // "alguém está controlando pelo celular", 3 s depois de cada comando
  let remoteWarnT = 0;
  const remoteRunning = $derived(remote.running);
  // pareamentos guardados (12 h): religar o serviço ou reiniciar o app não desconecta o celular. O Rust confere tudo
  // de novo no restore (token, nome, validade); fora do Show Pack e do relatório de bug.
  const loadPaired = () => storeLoad('doublek.remote', (r) => (Array.isArray(r) ? r : []), () => [] as unknown[]);
  let pairedJson = JSON.stringify(loadPaired());
  async function remoteRefresh() {
    try {
      const st = await invoke<RemoteStatus | null>('remote_status');
      if (!st) throw 'resposta vazia';
      remote = st;
      if (st.running) {
        const list = await invoke<unknown[] | null>('remote_clients');
        const j = JSON.stringify(list ?? []);
        if (list && j !== pairedJson) { pairedJson = j; storeSave('doublek.remote', list); }
      }
    } catch (e) { remote = { ...REMOTE_OFF }; netErr(`Celular: status indisponível (${e})`); }
    commands.setNetwork('remote', remote.running);
  }
  async function remoteToggle(on: boolean) {
    remoteErr = '';
    pairCode = null;
    try {
      if (on && !(Number.isInteger(s.remotePort) && s.remotePort >= 1 && s.remotePort <= 65535)) throw 'Porta de 1 a 65535';
      if (on) await invoke('remote_start', { bind: s.remoteLan ? '0.0.0.0' : '127.0.0.1', port: s.remotePort, clients: loadPaired() });
      else await invoke('remote_stop');
      s.remoteOn = on;
    } catch (e) { remoteErr = String(e); s.remoteOn = false; }
    await remoteRefresh();
    log(remoteErr ? 'warn' : 'info', remoteErr ? 'Celular: ' + remoteErr : remote.running ? `Celular: remoto ligado em ${remote.bind}` : 'Celular: remoto desligado');
  }
  async function showPairCode() {
    try {
      const p = await invoke<{ code: string; url: string; secs: number }>('remote_pair_code');
      pairCode = { code: p.code, url: p.url, until: Date.now() + p.secs * 1000 };
    } catch (e) { remoteErr = String(e); }
  }
  async function revokeAll() {
    await invoke('remote_revoke_all');
    status = 'Celular: todos desconectados.';
    log('info', status);
  }
  async function revokeOne(name: string) {
    await invoke('remote_revoke', { name });
    status = `Celular: ${name} desconectado.`;
    log('info', status);
  }
  const hhmm = (unix: number) => new Date(unix * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  /** Último comando do celular recusado: o celular mostra o motivo (ex.: desligar a segurança só no computador). */
  let phoneNotice = { t: 0, msg: '' };
  const layerName = (id: string) => LAYER_NAMES[id as LayerId] ?? (id === VIDEO_LAYER ? 'Vídeo' : id.replace(/^fx:/, ''));
  /** O que o celular vê (stream e GET /state); cena, banco e pads a partir de 1, como nos endereços. */
  function remoteState() {
    const c = perf?.current(), r = currentRoteiro();
    return {
      state: status, bpm: frame?.bpm ? +frame.bpm.toFixed(1) : null, beat: frame?.beat ?? 0, music: tempoState, drop: !!frame?.low,
      scene: c && c.scene >= 0 ? c.scene + 1 : null, bank: c ? c.bank + 1 : null, blackout: vs.blackout, logoOnly: vs.logoOnly, pause: vs.pause,
      sceneNames: perf?.sceneNames() ?? null, bankNames: perf?.bankNames() ?? null,
      previewMode, staged: staged?.name ?? null, macro: macroId, auto: automationMode,
      roteiro: r ? { name: r.name, running: rt.running } : null,
      output: fps > 0, rec: rec.s.phase,
      video: vs.bgVideo, videos: videoList.map((x) => ({ id: x.id, name: x.name })),
      layers: sanitizeLayers(vs.layers).map((l) => ({ id: l.id, name: layerName(l.id), on: l.enabled, op: +l.opacity.toFixed(2) })), solo: vs.layerSolo,
      vals: phoneVals(vs, s), notice: phoneNotice,
    };
  }
  let phoneJson = '';
  const pushPhone = () => {
    const st = remoteState(), j = JSON.stringify(st);
    if (j !== phoneJson) { phoneJson = j; invoke('remote_set_state', { state: st }); }
  };
  // ao abrir: adota o servidor que já está rodando; religa sozinho só no localhost (rede local exige o clique)
  remoteRefresh().then(() => { if (!remote.running && s.remoteOn) { if (s.remoteLan) s.remoteOn = false; else remoteToggle(true); } });
  $effect(() => {
    if (!remoteRunning) return;
    // servidor (re)ligado ou janela recarregada: esquema e estado de novo; o estado só sai quando muda (≤ 10×/s)
    invoke('remote_set_schema', { schema: REMOTE_SCHEMA });
    phoneJson = '';
    const tick = () => {
      remoteRefresh();
      if (pairCode && Date.now() > pairCode.until) pairCode = null;
    };
    untrack(() => { tick(); pushPhone(); }); // lê frame/vs/cenas: sem untrack o efeito dependia deles e reiniciava a cada quadro
    const ids = [setInterval(tick, 1000), setInterval(pushPhone, 100)];
    return () => ids.forEach(clearInterval);
  });
  onEvent<{ addr: string; args: OscArg[]; client: string }>('remote', (e) => {
    remoteWarn = true;
    clearTimeout(remoteWarnT);
    remoteWarnT = setTimeout(() => (remoteWarn = false), 3000) as unknown as number;
    const r = oscToCommand(e.payload.addr, e.payload.args);
    const res = 'cmd' in r ? dispatch(r.cmd, 'remote') : null;
    if (!res) netErr(`Celular (${e.payload.client}): ${(r as { error: string }).error}`);
    if (!res?.ok) phoneNotice = { t: Date.now(), msg: res ? (res as { reason: string }).reason : (r as { error: string }).error };
    pushPhone(); // o estado já sai com o efeito do comando (o celular não espera o próximo tique)
  });
  onEvent<string>('remote-paired', (e) => {
    pairCode = null; // o código é de uso único
    status = `Celular pareado: ${e.payload}.`;
    log('info', status);
    remoteRefresh();
  });
  onEvent('remote-revoked', () => remoteRefresh());

  function toggleLearn() {
    midi.learning = !midi.learning;
    midi.armed = null;
  }

  invoke<string[]>('list_inputs').then((d) => {
    devices = d;
    if (s.device === RB || (s.device && d.includes(s.device))) listen();
  });
  invoke<typeof monitors>('list_monitors').then((m) => {
    monitors = m;
    if (s.monitor >= m.length) s.monitor = m.length - 1;
  });
  onEvent<Telemetry>('telemetry', (e) => {
    tel = e.payload;
    recTelemetry(e.payload.p95); // DK-072: a gravação está pesando?
    fps = e.payload.fps;
    fpsAt = performance.now();
    if (e.payload.lost) log('warn', 'telão: sem contexto WebGL');
    else if (e.payload.p95 > 25 && fpsAt - lastPerfWarn > 30000) { // no máximo 1 aviso a cada 30 s, senão o diário vira só isso
      lastPerfWarn = fpsAt;
      log('warn', `telão: p95 ${e.payload.p95} ms, ${e.payload.drops} quadros perdidos`);
    }
  });
  let lastPerfWarn = -1e9;
  onEvent<{ level: 'warn' | 'error'; msg: string }>('output-log', (e) => { log(e.payload.level, e.payload.msg); if (e.payload.level === 'error') status = e.payload.msg; });

  let healthBtn: HTMLButtonElement, healthMenu: HTMLDivElement; // pílula de saúde → menu Diagnóstico / Relatar problema

  /** Windows 10/11 (o userAgent diz "NT 10.0" nos dois; o platformVersion ≥ 13 é o 11) e a placa pelo WebGL. */
  async function platform() {
    let windows = 'Windows ?', gpu = '?';
    try {
      const v = (await (navigator as any).userAgentData?.getHighEntropyValues(['platformVersion']))?.platformVersion as string | undefined;
      if (v) windows = `Windows ${+v.split('.')[0] >= 13 ? 11 : 10} (${v})`;
    } catch {}
    try {
      const g = document.createElement('canvas').getContext('webgl2'), d = g?.getExtension('WEBGL_debug_renderer_info');
      gpu = g ? String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : 'sem WebGL2';
      g?.getExtension('WEBGL_lose_context')?.loseContext(); // não segura um contexto a mais
    } catch {}
    return { windows, gpu };
  }

  /** JSON com versões, ajustes, estatísticas e os últimos eventos. Sem áudio, sem arquivos. */
  async function diagnostics() {
    const data = await collectDiag();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([diagJson(data)],{ type: 'application/json' }));
    a.download = `doublek-diagnostico-${data.when.slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    status = 'Diagnóstico salvo (sem áudio).';
    return data;
  }

  /** "Relatar problema" (DK-007): salva o Diagnóstico, copia um resumo anônimo e abre a issue no navegador. Nada vai pela rede daqui. */
  async function reportProblem() {
    const data = await diagnostics();
    const text = bugReport(data);
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch {
      const t = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(t); t.select();
      try { copied = document.execCommand('copy'); } catch {}
      t.remove();
    }
    try {
      await invoke('open_url', { url: issueUrl(data.app) });
      status = copied ? 'Resumo copiado e Diagnóstico salvo: cole (Ctrl+V) na issue que abriu e arraste o arquivo .json.' : 'Não consegui copiar o resumo: arraste o arquivo do Diagnóstico para a issue que abriu.';
    } catch (e) { status = 'Não consegui abrir o navegador: ' + e; }
  }

  async function collectDiag() {
    const mem = (performance as any).memory;
    return {
      app: await getVersion().catch(() => '?'), when: new Date().toISOString(), userAgent: navigator.userAgent, ...(await platform()),
      screen: { w: screen.width, h: screen.height, dpr: devicePixelRatio }, monitors,
      audio: { ...$state.snapshot(s), lost: audioLost, lastFrameAgeMs: frame ? Math.round(performance.now() - frameAt) : null, bpm: frame?.bpm, locked: frame?.locked },
      midi: { devices: $state.snapshot(midi.devices), mapped: Object.keys(midi.map).length },
      osc: $state.snapshot(osc),
      remote: $state.snapshot(remote),
      output: { ...$state.snapshot(tel), open: fps > 0 },
      control: { maxFrameGapMs: Math.round(uiGap), jsHeapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null },
      visual: $state.snapshot(vs), roteiro: rt.cur ? { name: rt.list.find((r) => r.id === rt.cur)?.name, running: rt.running, mode: rt.mode, source: rt.source } : null,
      commands: commands.history(),
      recording: { phase: rec.s.phase, id: rec.s.id, mime: rec.s.mime, ms: Math.round(rec.s.ms), bytes: rec.s.bytes, last: rec.s.path },
      show: { ...$state.snapshot(show), mode: automationMode, automation: $state.snapshot(rulesCfg), manualLeftMs: commands.manualLeft() },
      preshow: preshowLast(),
      log: logEntries(),
    };
  }

  async function project() {
    try { await invoke('open_output', { monitor: +s.monitor }); status = 'Projetando no ' + (monitors[s.monitor]?.name || 'monitor ' + (s.monitor + 1)); }
    catch (e) { status = 'Não consegui abrir a saída: ' + e; }
  }

  // Spout (DK-102): status 1×/s só com a aba Saída aberta
  let spout = $state<SpoutStatus | null>(null);
  $effect(() => {
    if (tab !== 'Saída') return;
    const tick = async () => { try { spout = await invoke<SpoutStatus>('spout_status'); } catch { spout = null; } };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  });
  async function spoutToggle() {
    try {
      if (spout?.running) { await invoke('spout_stop'); spout = await invoke<SpoutStatus>('spout_status'); }
      else spout = await invoke<SpoutStatus>('spout_start', { name: s.spoutName });
    } catch (e) { status = 'Spout: ' + e; }
  }

  // Diário de análise (DK-144): só números, sem áudio; M marca "drop aqui"
  let diario = $state<AnalysisLogStatus | null>(null);
  async function diarioToggle() {
    try {
      diario = await invoke<AnalysisLogStatus>(diario?.running ? 'analysis_log_stop' : 'analysis_log_start');
      status = diario.running ? 'Gravando a análise (sem áudio). M = marcar drop.' : `Análise salva em ${diario.path}`;
    } catch (e) { status = 'Diário: ' + e; }
  }

  function calibrate() {
    calMax = 0;
    calUntil = performance.now() + 2500;
    status = 'Calibrando… deixe em silêncio por 2 segundos.';
  }

  async function pick(kind: 'logo' | 'bg', file: File | undefined | null) {
    if (!file) return;
    const isVideo = kind === 'bg' && (file.type.startsWith('video/') || (EXT.video as readonly string[]).includes(ext(file.name)));
    const bad = checkFile(isVideo ? 'video' : 'image', file);
    if (bad) { status = `Não aceitei "${file.name}": ${bad}.`; log('warn', status); return; }
    if (isVideo) {
      status = 'Conferindo se o vídeo toca…';
      const why = await probeVideo(file); // DK-061: recusa na hora o que este Windows não decodifica
      if (why) { status = `Não aceitei: ${why}`; log('warn', status); return; }
      status = 'Guardando o vídeo…';
      vs.bgVideo = await addVideo(file);
      videoList = listVideos();
      status = `Vídeo "${file.name}" no fundo.`;
      setTimeout(() => autoColors('bg'), 800); // espera o primeiro quadro
      return;
    }
    await setAsset(kind, file);
    sync?.($state.snapshot(vs), true);
    emitTo('output', 'assets');
    if (kind === 'bg') autoColors('bg');
  }

  /** Brilho/ondas/flash/espectro + cores do fundo tirados da foto ou da logo (na logo, liga o degradê). */
  async function autoColors(kind: 'logo' | 'bg') {
    const c = kind === 'bg' && vs.bgVideo ? await videoColors(vs.bgVideo) : await imageColors(kind);
    if (!c) { status = kind === 'bg' ? 'Escolha uma foto ou vídeo de fundo primeiro.' : 'Não achei cores na logo.'; return; }
    Object.assign(vs, c, kind === 'logo' ? { bgGrad: true } : {});
    status = `Cores ${kind === 'bg' ? 'do fundo' : 'da logo'}: brilho ${c.color}, fundo ${c.bgc1} → ${c.bgc2}.`;
  }

  let videoList = $state(listVideos());
  const curVideo = $derived(videoList.find((x) => x.id === vs.bgVideo));
  /** Início/fim do loop e "reiniciar no compasso" do vídeo da tela (DK-062): grava e avisa preview e telão. */
  function editVideo(patch: Partial<Pick<VideoInfo, 'start' | 'end' | 'barRestart'>>) {
    updateVideo(vs.bgVideo, patch);
    videoList = listVideos();
    sync?.($state.snapshot(vs), true);
    emitTo('output', 'assets');
  }
  async function dropVideo(id: string) {
    if (vs.bgVideo === id) vs.bgVideo = '';
    await removeVideo(id);
    videoList = listVideos();
  }

  async function clearBg() {
    await setAsset('bg', null);
    sync?.($state.snapshot(vs), true);
    emitTo('output', 'assets');
  }

  // fase do beat extrapolada entre frames → bolinhas do compasso suaves; fps some se a saída fechar
  $effect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const nowMs = performance.now();
      if (fps && nowMs - fpsAt > 2500) { fps = 0; tel = NO_TELEMETRY; }
      audioOk = !!frame && !audioLost && nowMs - frameAt < 1500;
      // engasgo da própria janela de controle (event loop): maior intervalo por segundo
      if (uiGapAt) uiGapMax = Math.max(uiGapMax, nowMs - uiGapAt);
      uiGapAt = nowMs;
      if (nowMs - fpsAt > 1000 && uiGapMax) { uiGap = uiGapMax; uiGapMax = 0; }
      midiLit = performance.now() - midi.activity < 120;
      const f = frame;
      roteiroTick(f, frameAt);
      if (!f || !f.bpm) return;
      const x = f.beatPhase + ((performance.now() - frameAt) / 1000) * (f.bpm / 60);
      beatNow = { idx: (((f.beat + Math.floor(x)) % 4) + 4) % 4, phase: x - Math.floor(x) };
    };
    untrack(loop); // o 1º quadro lê frame/fps/…: rastreado, o efeito recriava o laço a cada quadro de áudio
    return () => cancelAnimationFrame(raf);
  });

  function onKey(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'SELECT' || (tag === 'INPUT' && (e.target as HTMLInputElement).type !== 'range' && (e.target as HTMLInputElement).type !== 'checkbox')) return;
    if (e.code === 'Escape' && midi.learning) { toggleLearn(); return; }
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.repeat) { fps ? invoke('close_output') : project(); return; } // janela, não comando de show
    if (e.code === 'KeyM' && diario?.running && !e.ctrlKey && !e.metaKey && !e.repeat) { invoke('analysis_mark', { label: 'drop' }); status = 'Marca "drop" gravada na análise.'; return; } // marca do diário, não comando de show
    if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') e.preventDefault();
    const c = keyCommand(e);
    if (c) dispatch(routePad(c, previewMode), 'keyboard'); // 1–8 no modo preview preparam, como o pad e o MIDI
  }

  function beatInfo() {
    const f = frame;
    if (!f?.bpm) return null;
    const x = f.beatPhase + ((performance.now() - frameAt) / 1000) * (f.bpm / 60);
    return { bpm: f.bpm, ph: x - Math.floor(x) };
  }

  const db = $derived(frame ? 20 * Math.log10(Math.max(frame.peak, 1e-5)) : -90);
  const clip = $derived(!!frame && frame.peak > 0.97);
  // "firme" = a grade explica os kicks (antes "travado", que parecia o BPM preso; preso é o selo BPM FIXO)
  const tempoState = $derived(!frame?.bpm ? 'procurando' : frame.holding ? 'segurando (sem kick)' : frame.locked ? 'firme' : 'ajustando');
  // kicks regulares fora da faixa escolhida: sugere Auto
  const offRange = $derived(frame && !frame.locked && frame.offRange && s.range !== 'Auto' ? Math.round(frame.offRange) : 0);
  const f2 = (v: number) => v.toFixed(2);
  const pct = (v: number) => Math.round(v * 100) + '%';
</script>

<svelte:window
  onkeydown={onKey}
  ondragover={(e) => e.preventDefault()}
  ondrop={(e) => { e.preventDefault(); pick('bg', e.dataTransfer?.files[0]); }}
/>

<main>
  <header class="panel bar">
    <div class="brand">DOUBLEK</div>

    <div class="group">
      <select bind:value={s.device} title="Entrada de áudio" onchange={(e) => { if (e.currentTarget.value === RB) rkbxToggle(true); }}>
        <option value="">Entrada padrão do Windows</option>
        <option value={RB}>Rekordbox ao vivo (sem microfone)</option>
        {#each devices as d}<option value={d}>{d}</option>{/each}
      </select>
      <select bind:value={s.channel} title="Canal">
        <option value={0}>L+R</option>
        {#each [1, 2, 3, 4, 5, 6, 7, 8] as c}<option value={c}>Canal {c}</option>{/each}
      </select>
      <button class="primary" onclick={listen}>Ouvir</button>
    </div>

    <div class="meter" class:clip title="Nível de entrada">
      <div class="fill" style:transform="scaleX({Math.max(0, (db + 60) / 60)})"></div>
      <span>{clip ? 'CLIP' : db > -60 ? db.toFixed(0) + ' dB' : '—'}</span>
    </div>

    <div class="tempo">
      <div class="bpm" class:locked={frame?.locked}>{frame?.bpm ? frame.bpm.toFixed(1) : '---.-'}</div>
      <div class="tstate">
        <span title={frame?.clock === 'midi' ? 'Andamento do MIDI Clock; volta para o áudio 2 s depois do último pulso' : frame?.clock === 'rekordbox' ? 'Andamento do deck master do Rekordbox (rkbx_link); volta para o áudio quando o deck para' : undefined}>BPM · {frame?.clock === 'midi' ? 'MIDI CLK' : frame?.clock === 'rekordbox' ? 'REKORDBOX' : tempoState}</span>
        <div class="dots">
          {#each [0, 1, 2, 3] as i}
            <i class:on={frame?.bpm && beatNow.idx === i} style:opacity={frame?.bpm && beatNow.idx === i ? 1 - beatNow.phase * 0.7 : 1}></i>
          {/each}
          <span class="dropPill" class:on={!!frame?.low} title="Acende quando há grave (drop). Efeitos com o chip drop só aparecem com ela acesa.">DROP</span>
          {#if s.lock}<button class="dropPill fixPill" onclick={() => (s.lock = false)} title="Travar BPM está ligado (aba Áudio): o número não muda, só a fase acompanha os kicks. Clique para soltar.">BPM FIXO</button>{/if}
        </div>
      </div>
    </div>
    {#if offRange}
      <button class="rangeHint" onclick={() => (s.range = 'Auto')} title="Os kicks estão regulares num andamento fora da faixa escolhida na aba Áudio, então o BPM não firma. Clique para usar a faixa Auto ({RANGES.Auto.join('–')}).">A música parece estar a {offRange} BPM, fora da faixa {s.range}; usar Auto?</button>
    {/if}

    <div class="group">
      <button onclick={() => dispatch({ type: 'TAP' }, 'ui')} title="Espaço" use:learnable={{ id: 'a:tap', label: 'TAP' }}>TAP</button>
      <button onclick={() => dispatch({ type: 'TEMPO_HALF' }, 'ui')} title="Metade do BPM" aria-label="Metade do BPM" use:learnable={{ id: 'a:half', label: '½ BPM' }}>½</button>
      <button onclick={() => dispatch({ type: 'TEMPO_DOUBLE' }, 'ui')} title="Dobro do BPM" aria-label="Dobro do BPM" use:learnable={{ id: 'a:double', label: '×2 BPM' }}>×2</button>
      <button onclick={() => dispatch({ type: 'NUDGE', ms: -5 }, 'ui')} title="Adiantar 5 ms (←)" aria-label="Adiantar a fase 5 ms" use:learnable={{ id: 'a:nudge-', label: 'Adiantar fase' }}>◀</button>
      <button onclick={() => dispatch({ type: 'NUDGE', ms: 5 }, 'ui')} title="Atrasar 5 ms (→)" aria-label="Atrasar a fase 5 ms" use:learnable={{ id: 'a:nudge+', label: 'Atrasar fase' }}>▶</button>
    </div>

    <div class="group">
      <div class="health" title="Saúde do show: áudio · BPM · MIDI · telão. Clique para salvar um diagnóstico ou relatar um problema.">
        <button bind:this={healthBtn} popovertarget="healthMenu" aria-label="Saúde do show: diagnóstico e relatar problema">
          <i title="Áudio" class:ok={audioOk} class:bad={audioLost}></i>
          <i title="BPM" class:ok={frame?.locked} class:warn={!!frame?.bpm && !frame.locked}></i>
          <i title="MIDI" class:ok={midi.devices.length > 0}></i>
          <i title="Telão" class:ok={fps > 0 && tel.p95 < 25 && !tel.lost} class:warn={fps > 0 && tel.p95 >= 25} class:bad={tel.lost}></i>
          <b>{fps || '—'}</b>
        </button>
        <!-- menu nativo (popover): fecha com Esc ou clique fora; não ocupa largura no cabeçalho de 1280 px -->
        <div id="healthMenu" popover class="healthMenu" bind:this={healthMenu}
          ontoggle={(e) => { if ((e as ToggleEvent).newState === 'open') { const r = healthBtn.getBoundingClientRect(); healthMenu.style.top = r.bottom + 4 + 'px'; healthMenu.style.left = r.left + 'px'; } }}>
          <button onclick={() => { healthMenu.hidePopover(); diagnostics(); }} title="JSON com versões, ajustes e os últimos eventos; sem áudio">Salvar diagnóstico</button>
          <button onclick={() => { healthMenu.hidePopover(); reportProblem(); }} title="Salva o Diagnóstico, copia um resumo sem nomes de arquivo nem do usuário e abre a página de bug no GitHub (nada é enviado sozinho)">Relatar problema</button>
        </div>
      </div>
      <button class="midiBtn" class:on={midi.learning} onclick={toggleLearn} title="MIDI learn: mapear controles do controlador">
        <i class:lit={midiLit}></i>MIDI
      </button>
      <button class="panic" onclick={() => dispatch({ type: 'PANIC' }, 'ui')} title="P: para o roteiro e zera strobe, flash, tremor, aberração e rastro (não apaga o telão)" use:learnable={{ id: 'a:panic', label: 'PÂNICO' }}>PÂNICO</button>
      <button class="black" class:on={vs.blackout} onclick={() => dispatch({ type: 'BLACKOUT' }, 'ui')} title="B" use:learnable={{ id: 'a:blackout', label: 'BLACKOUT' }}>BLACKOUT</button>
    </div>
  </header>

  {#if midi.learning}
    <div class="learnBar">
      <b>MIDI learn</b>
      <span>{midi.armed ? `“${midi.armed.label}” armado — mexa no knob ou aperte o pad do controlador` : 'Clique num controle da tela: knob, slider, cena, TAP, BLACKOUT…'}</span>
      <small>{midi.devices.length ? midi.devices.join(' · ') : 'nenhum controlador MIDI encontrado'}</small>
      {#if midi.armed}<button onclick={clearArmed}>Apagar mapeamento</button>{/if}
      <button class="primary" onclick={toggleLearn}>Concluir</button>
    </div>
  {/if}

  <section class="left">
    <div class="panel previewBox">
      <canvas bind:this={previewCanvas}></canvas>
      {#if crop916}<div class="crop916" style:left="{crop916.l}%" style:top="{crop916.t}%" style:width="{crop916.w}%" style:height="{crop916.h}%" title="Recorte do vídeo vertical 9:16"><b>9:16</b></div>{/if}
      <span class="tag" class:stagedTag={!!staged}>{staged ? `PREVIEW: ${staged.name} — T para TAKE` : 'PREVIEW'}</span>
      {#if vs.blackout}<span class="tag blackTag">BLACKOUT</span>{/if}
    </div>
    <div class="panel analyzer">
      {#if tab === 'Roteiro'}
        <Timeline sceneNames={(bank?: number) => perf?.sceneNames(bank) ?? []} />
      {:else}
        <Analyzer {frame} {kickAt} />
      {/if}
    </div>
  </section>

  <aside class="panel side">
    <nav class="tabs">
      {#each TABS as t}<button class:on={tab === t} onclick={() => (tab = t)}>{t}</button>{/each}
    </nav>

    <div class="tabBody">
      {#if tab === 'Áudio'}
        <h2>Rekordbox ao vivo</h2>
        <label class="check">
          <input type="checkbox" checked={s.rkbx} onchange={(e) => rkbxToggle(e.currentTarget.checked)} />
          <span>Ler o Rekordbox <small>faixa, posição e BPM do deck master, com o Rekordbox neste computador</small></span>
        </label>
        {#if s.rkbx}<div class="sub"><p class="keys rkbx" class:warnTxt={rkbxInfo.warn}>{rkbxInfo.text}</p></div>{/if}
        {#if s.device === RB}
          <div class="sub">
          <p class="keys">Sem microfone: o DoubleK segue o deck master, lê a waveform que o Rekordbox analisou e, se achar o arquivo da música, analisa o próprio arquivo em silêncio.</p>
          <label class="field">Pastas das músicas <input bind:value={s.musicDir} placeholder="Música, Downloads, Área de Trabalho, Documentos" onchange={listen} /></label>
          <p class="keys">Opcional. Várias pastas: separe com ;. Vazio = as pastas comuns do Windows.</p>
          </div>
        {/if}
        <p class="keys">Usa o rkbx_link, de grufkork (GPL-3.0, github.com/grufkork/rkbx_link), que já vem com o DoubleK.</p>
        <h2>Entrada</h2>
        <Slider label="Ganho" bind:value={s.gain} min={0.25} max={40} step={0.25} def={1} fmt={(v) => v.toFixed(2) + '×'} />
        <Slider label="Corte de ruído" bind:value={s.gate} min={0} max={0.2} step={0.001} def={0.003} fmt={(v) => v.toFixed(3)} />
        {#if s.gate > GATE_HIGH}
          <p class="keys">⚠ Corte alto: ele pode estar cortando a música (Sub, Bass, Mid, Hats e a pílula DROP ficam em 0). Duplo clique no fader volta ao padrão (0,003).</p>
        {/if}
        <button class="wide" onclick={calibrate} disabled={!!calUntil}>
          {calUntil ? 'Calibrando…' : 'Calibrar ruído (2 s de silêncio)'}
        </button>

        <h2>Detecção de kick</h2>
        <Slider label="Sensibilidade" bind:value={s.sens} min={0.5} max={3} step={0.05} def={1.4} fmt={(v) => v.toFixed(2) + '×'} />
        <label class="check">
          <input type="checkbox" bind:checked={s.needClick} />
          <span>Exigir o "click" do kick <small>ignora o baixo rolante; desligue se usar microfone longe da caixa</small></span>
        </label>

        <h2>Andamento</h2>
        <div class="seg">
          {#each Object.entries(RANGES) as [name, [lo, hi]]}
            <button class:on={s.range === name} onclick={() => (s.range = name)}>{name}<small>{lo}–{hi}</small></button>
          {/each}
        </div>
        <label class="check">
          <input type="checkbox" bind:checked={s.lock} />
          <span>Travar BPM <small>só a fase se ajusta aos kicks</small></span>
        </label>
        <h2>Drop (grave)</h2>
        <Slider label="Limiar do grave" bind:value={s.dropThr} min={0.1} max={0.8} step={0.01} def={0.35} fmt={pct} />
        <Slider label="Entrada/saída do drop" bind:value={vs.dropFade} learn="dropFade" min={0.25} max={8} step={0.25} def={VISUAL.dropFade} fmt={(v) => v + ' beat' + (v === 1 ? '' : 's')} />
        <p class="keys">Efeitos com o chip <b>drop</b> ligado somem no breakdown sem grave e entram quando o grave volta. A pílula DROP no topo acende quando o app ouve grave; se ela apaga com o grave tocando, baixe o limiar.</p>
        <h2>Gravar análise (calibração)</h2>
        <button class="wide" onclick={diarioToggle}>{diario?.running ? 'Parar gravação da análise' : 'Gravar análise (sem áudio)'}</button>
        <p class="keys">Grava só números (BPM, grave, kicks), nunca o som, para ajustar a detecção com a sua música. Com a gravação ligada, aperte <b>M</b> no instante de cada drop.{diario?.lastError ? ' ⚠ ' + diario.lastError : ''}</p>
        {#if diario && !diario.running && diario.path}<DiarioResumo path={diario.path} />{/if}
        <p class="keys shortcuts">Espaço = tap · ← → = fase · 1–8 = cenas · B = blackout · L = só logo · F = telão</p>

      {:else if tab === 'Logo'}
        <div class="files">
          <label class="btn">Escolher logo<input type="file" accept="image/*" onchange={(e) => pick('logo', e.currentTarget.files?.[0])} /></label>
          <button onclick={() => autoColors('logo')} title="Analisa a logo e ajusta brilho, ondas, flash, espectro e o degradê do fundo">Cores da logo</button>
          <label class="color">Cor do brilho <input type="color" bind:value={vs.color} /></label>
        </div>
        <label class="check">
          <input type="checkbox" bind:checked={vs.hideLogo} />
          <span>Esconder a logo <small>só o fundo, a foto ou o vídeo, com os efeitos; vale por cena</small></span>
        </label>
        <Slider label="Tamanho" bind:value={vs.size} learn="size" min={10} max={150} step={1} def={VISUAL.size} fmt={(v) => v + '%'} />
        <Slider label="Pulso" bind:value={vs.amount} learn="amount" bind:mod={vs.mod.amount} bind:range={vs.range.amount} min={0} max={1.5} step={0.01} def={VISUAL.amount} fmt={f2} />
        <Slider label="Brilho (glow)" bind:value={vs.glow} learn="glow" bind:mod={vs.mod.glow} bind:range={vs.range.glow} min={0} max={1} step={0.01} def={VISUAL.glow} fmt={f2} />
        <Slider label="Aberração cromática" bind:value={vs.chroma} learn="chroma" bind:mod={vs.mod.chroma} bind:range={vs.range.chroma} bind:drop={vs.drop.chroma} min={0} max={40} step={0.5} def={VISUAL.chroma} fmt={(v) => v + ' px'} />
        <label class="check">
          <input type="checkbox" bind:checked={vs.rmWhite} />
          <span>Remover fundo branco da logo</span>
        </label>
        {#if vs.rmWhite}
          <div class="sub"><Slider label="Tolerância do branco" bind:value={vs.white} learn="white" min={200} max={254} step={1} def={VISUAL.white} /></div>
        {/if}
        <label class="check">
          <input type="checkbox" bind:checked={vs.rmBlack} />
          <span>Remover fundo preto da logo</span>
        </label>
        {#if vs.rmBlack}
          <div class="sub"><Slider label="Tolerância do preto" bind:value={vs.black} learn="black" min={0} max={100} step={1} def={VISUAL.black} /></div>
        {/if}
        <h2>Reação</h2>
        <p class="keys">O seletor ao lado de cada efeito escolhe o que no som o move: Auto (kick, ou a onda sem kick), Kick, Sub, Bass, Mid, Hats, Beat, Compasso ou LFO.</p>
        <Slider label="Duração do pulso" bind:value={vs.rel} learn="rel" min={0.03} max={0.5} step={0.01} def={VISUAL.rel} fmt={(v) => v.toFixed(2) + ' s'} />
        <Slider label="Seguir a música sem kick" bind:value={vs.wave} learn="wave" min={0} max={1} step={0.01} def={VISUAL.wave} fmt={f2} />
        <div class="files">
          <span>Na pausa</span>
          <select bind:value={vs.pause} aria-label="Na pausa" use:learnable={{ id: 'a:pauseMode', label: 'Na pausa (próximo)' }}>
            {#each Object.entries(PAUSES) as [k, name]}<option value={k}>{name}</option>{/each}
          </select>
        </div>
        {#if vs.pause !== 'beat'}
          <div class="sub"><Slider label="Sensibilidade do silêncio" bind:value={vs.pauseThr} learn="pauseThr" min={0} max={0.3} step={0.01} def={VISUAL.pauseThr} fmt={pct} /></div>
        {/if}
        {#if rbAnlz()?.wave}
          <Slider label="Peso da waveform do Rekordbox" bind:value={vs.rbWeight} learn="rbWeight" min={0} max={0.5} step={0.01} def={VISUAL.rbWeight} fmt={pct} />
          <p class="keys">Com a faixa do Rekordbox tocando pelo app, a logo também segue a waveform de lá (grave, médio, agudo). O áudio real manda: no máximo metade, e silêncio no som continua silêncio.</p>
        {/if}
        <p class="keys">Pausa = sem kick e com o som abaixo da sensibilidade. Parar: a logo fica parada. Respirar: a logo respira devagar, sem pulso nem anéis. Seguir o beat: continua pulsando no beat previsto, como antes. Sem kick mas com música (breakdown), a logo segue a onda.</p>

      {:else if tab === 'Fundo'}
        <div class="files">
          <label class="btn">Foto de fundo<input type="file" accept="image/*" onchange={(e) => pick('bg', e.currentTarget.files?.[0])} /></label>
          <button onclick={clearBg}>Remover foto</button>
          <button onclick={() => autoColors('bg')} title="Brilho e cores do fundo tirados da foto ou do vídeo (já acontece ao escolher)">Cores do fundo</button>
        </div>
        <h2>Vídeo em loop</h2>
        <div class="files">
          <label class="btn">Adicionar vídeo<input type="file" accept="video/*" onchange={(e) => pick('bg', e.currentTarget.files?.[0])} /></label>
          <button class:on={!vs.bgVideo} onclick={() => (vs.bgVideo = '')}>Sem vídeo</button>
        </div>
        {#if videoList.length}
          <div class="vids">
            {#each videoList as x (x.id)}
              <div class="vid" class:on={vs.bgVideo === x.id}>
                <button onclick={() => (vs.bgVideo = x.id)} title={x.name}>{x.name}</button>
                <button class="x" onclick={() => dropVideo(x.id)} title="Remover da biblioteca" aria-label="Remover {x.name} da biblioteca">×</button>
              </div>
            {/each}
          </div>
        {/if}
        {#if vs.bgVideo}
          <div class="sub">
            {#if curVideo}
            <div class="loop">
              <label>Início <input type="number" min="0" step="0.1" value={curVideo.start ?? 0} aria-label="Início do loop"
                onchange={(e) => editVideo({ start: Math.max(0, +e.currentTarget.value || 0) })} /> s</label>
              <label>Fim <input type="number" min="0" step="0.1" value={curVideo.end ?? 0} aria-label="Fim do loop"
                onchange={(e) => editVideo({ end: Math.max(0, +e.currentTarget.value || 0) })} /> s</label>
              <small>fim 0 = até o fim do arquivo</small>
            </div>
            <label class="check">
              <input type="checkbox" checked={!!curVideo.barRestart} aria-label="Reiniciar no compasso"
                onchange={(e) => editVideo({ barRestart: e.currentTarget.checked })} />
              <span>Reiniciar no compasso <small>ao entrar na tela (cena ou roteiro), volta ao início no próximo 1º tempo; sem BPM travado, na hora</small></span>
            </label>
            {/if}
            <Slider label="Velocidade do vídeo" bind:value={vs.videoSpeed} learn="videoSpeed" min={0.25} max={2} step={0.05} def={1} fmt={(v) => v.toFixed(2) + '×'} />
          </div>
        {/if}
        <h2>Cores e ajuste</h2>
        <div class="files">
          <label class="color">Cor 1 <input type="color" bind:value={vs.bgc1} /></label>
          <label class="color">Cor 2 <input type="color" bind:value={vs.bgc2} /></label>
          <label class="check inline"><input type="checkbox" bind:checked={vs.bgGrad} /> Degradê</label>
        </div>
        {#if vs.bgGrad}
          <div class="sub"><Slider label="Ângulo do degradê" bind:value={vs.bgAngle} learn="bgAngle" min={0} max={360} step={1} def={VISUAL.bgAngle} fmt={(v) => v + '°'} /></div>
        {/if}
        <div class="seg two">
          <button class:on={vs.bgFit === 'cover'} onclick={() => (vs.bgFit = 'cover')}>Preencher</button>
          <button class:on={vs.bgFit === 'contain'} onclick={() => (vs.bgFit = 'contain')}>Caber inteira</button>
        </div>
        <Slider label="Opacidade da foto/vídeo" bind:value={vs.bgOpacity} learn="bgOpacity" bind:drop={vs.drop.bgMedia} min={0} max={1} step={0.01} def={1} fmt={pct} />
        <Slider label="Desfoque da foto/vídeo" bind:value={vs.bgBlur} learn="bgBlur" min={0} max={40} step={1} def={0} fmt={(v) => v + ' px'} />
        <Slider label="Brilho da foto/vídeo" bind:value={vs.bgDim} learn="bgDim" min={0} max={150} step={1} def={100} fmt={(v) => v + '%'} />
        <Slider label="Girar matiz" bind:value={vs.bgHue} learn="bgHue" min={-180} max={180} step={1} def={0} fmt={(v) => v + '°/s'} />
        <Slider label="Zoom do fundo" bind:value={vs.bgPulse} learn="bgPulse" bind:mod={vs.mod.bgPulse} bind:range={vs.range.bgPulse} bind:drop={vs.drop.bgPulse} min={0} max={0.4} step={0.01} def={VISUAL.bgPulse} fmt={f2} />
        <Slider label="Brilho do fundo" bind:value={vs.bgFlash} learn="bgFlash" bind:mod={vs.mod.bgFlash} bind:range={vs.range.bgFlash} bind:drop={vs.drop.bgFlash} min={0} max={1} step={0.01} def={VISUAL.bgFlash} fmt={f2} />

      {:else if tab === 'Efeitos'}
        <AutomationPanel bind:cfg={rulesCfg} bankNames={() => perf?.bankNames() ?? []} sceneNames={(b: number) => perf?.sceneNames(b) ?? []} />
        <FxEditor getFrame={() => frame} onstatus={(m) => (status = m)} safe={vs.fxSafe} onsafe={(on, open) => { vs.fxSafe = on; if (open) project(); }} />
        <PsyEffects bind:vs />
        <h2>Flash, anéis e espectro</h2>
        <Slider label="Flash" bind:value={vs.fxFlash} learn="fxFlash" bind:mod={vs.mod.fxFlash} bind:range={vs.range.fxFlash} bind:drop={vs.drop.fxFlash} min={0} max={1} step={0.01} def={VISUAL.fxFlash} fmt={f2} />
        <Slider label="Anéis a cada kick" bind:value={vs.fxRings} learn="fxRings" bind:drop={vs.drop.fxRings} min={0} max={1} step={0.01} def={VISUAL.fxRings} fmt={f2} />
        <Slider label="Espectro em barras" bind:value={vs.fxBars} learn="fxBars" bind:drop={vs.drop.fxBars} min={0} max={1} step={0.01} def={0} fmt={f2} />
        <Slider label="Espectro radial na logo" bind:value={vs.fxRadial} learn="fxRadial" bind:drop={vs.drop.fxRadial} min={0} max={1} step={0.01} def={0} fmt={f2} />
        <h2>Rastro / túnel</h2>
        <Slider label="Rastro" bind:value={vs.trail} learn="trail" bind:drop={vs.drop.trail} min={0} max={1} step={0.01} def={0} fmt={f2} />
        <Slider label="Zoom do rastro" bind:value={vs.trailZoom} learn="trailZoom" bind:mod={vs.mod.trailZoom} bind:range={vs.range.trailZoom} min={-1} max={1} step={0.01} def={VISUAL.trailZoom} fmt={f2} />
        <Slider label="Giro do rastro" bind:value={vs.trailRot} learn="trailRot" min={-1} max={1} step={0.01} def={0} fmt={f2} />
        <h2>Strobe</h2>
        {#if vs.safeFlash}
          <p class="keys">Limite de flashes ligado (aba Saída): 1/{vs.strobeDiv} a {frame?.bpm ? frame.bpm.toFixed(0) : '—'} BPM dá {frame?.bpm ? strobeRate(frame.bpm, vs.strobeDiv, true).toFixed(1) : '—'} flashes/s (teto 3).</p>
        {:else}
          <p class="keys warnTxt">⚠ Limite de flashes desligado: 1/{vs.strobeDiv} a {frame?.bpm ? frame.bpm.toFixed(0) : '—'} BPM = {frame?.bpm ? strobeRate(frame.bpm, vs.strobeDiv, false).toFixed(1) : '—'} flashes/s.</p>
        {/if}
        <Slider label="Intensidade" bind:value={vs.strobe} learn="strobe" bind:drop={vs.drop.strobe} min={0} max={1} step={0.01} def={0} fmt={f2} />
        <div class="seg four">
          {#each [[1, '1/1'], [2, '1/2'], [4, '1/4']] as [d, l]}
            <button class:on={vs.strobeDiv === d} onclick={() => (vs.strobeDiv = d as number)}>{l}</button>
          {/each}
        </div>
        <h2>Tela</h2>
        <Slider label="Vinheta" bind:value={vs.fxVig} learn="fxVig" min={0} max={1} step={0.01} def={VISUAL.fxVig} fmt={f2} />
        <Slider label="Linhas de TV" bind:value={vs.fxScan} learn="fxScan" min={0} max={1} step={0.01} def={0} fmt={f2} />
        <Slider label="Granulado" bind:value={vs.fxGrain} learn="fxGrain" min={0} max={1} step={0.01} def={0} fmt={f2} />
        <Slider label="Tremor" bind:value={vs.fxShake} learn="fxShake" bind:mod={vs.mod.fxShake} bind:range={vs.range.fxShake} bind:drop={vs.drop.fxShake} min={0} max={30} step={1} def={0} fmt={(v) => v + ' px'} />

      {:else if tab === 'Roteiro'}
        <RoteiroPanel sceneNames={(bank?: number) => perf?.sceneNames(bank) ?? []} bankNames={() => perf?.bankNames() ?? []} />
      {:else}
        <PreShow {frame} gate={s.gate} {tel} monitor={+s.monitor} safeFlash={vs.safeFlash} fxSafe={vs.fxSafe} update={upd?.version ?? null} net={{ osc: osc.running, oscLan: s.oscLan, remote: remote.running, remoteLan: s.remoteLan, spout: !!spout?.running }} />
        <h2>Telão</h2>
        <select class="wide" bind:value={s.monitor}>
          {#each monitors as m, i}<option value={i}>{i + 1}. {m.name || 'Monitor'} — {m.width}×{m.height}</option>{/each}
        </select>
        <div class="files">
          <button class="primary" onclick={(e) => { if (e.shiftKey) vs.fxSafe = true; project(); }} title="Shift + clique: abre em modo seguro (sem efeitos da comunidade)">Projetar</button>
          <button onclick={() => invoke('close_output')}>Fechar telão</button>
        </div>
        <p class="keys">No telão: Esc fecha.</p>
        <h2>Spout (Resolume)</h2>
        <div class="files">
          <input class="wide" bind:value={s.spoutName} maxlength="200" disabled={spout?.running} aria-label="Nome do sender Spout" />
          <button class:primary={!spout?.running} onclick={spoutToggle}>{spout?.running ? 'Desligar' : 'Ligar'}</button>
        </div>
        <p class="keys">{spout?.running ? `Enviando "${spout.name}" ${spout.width}×${spout.height} · ${spout.fps.toFixed(0)} fps · ${spout.frames} quadros` : spout?.lastError ? '⚠ ' + spout.lastError : 'Desligado. Projete o telão e ligue para o Resolume receber como fonte Spout.'}</p>
        <p class="keys">A janela do telão não pode ficar minimizada: o Spout copia o que ela mostra.</p>
        <RecordPanel outputOpen={fps > 0} p95={tel.p95} src={{ w: (monitors[+s.monitor]?.width || 1920) * vs.renderScale, h: (monitors[+s.monitor]?.height || 1080) * vs.renderScale }} bind:size={s.recSize} />
        <h2>Sincronia</h2>
        <label class="check">
          <input type="checkbox" bind:checked={vs.predict} />
          <span>Pulsar pelo relógio do beat <small>com o BPM travado, o pulso é previsto e pode ser adiantado</small></span>
        </label>
        <Slider label="Offset visual" bind:value={vs.offset} learn="offset" min={-150} max={50} step={1} def={VISUAL.offset} fmt={(v) => v + ' ms'} />
        <p class="keys">Negativo = adianta o pulso para compensar o atraso do projetor. Ajuste até o pulso cair junto com o kick que você ouve.</p>
        <h2>Segurança visual</h2>
        <label class="check">
          <input type="checkbox" bind:checked={vs.safeFlash} />
          <span>Limitar flashes a 3 por segundo <small>strobe pula pulsos e o flash de tela fica em no máximo 50%. Referência: WCAG 2.3.1. Recomendado ligado.</small></span>
        </label>
        <p class="keys">Luz piscando rápido pode causar mal-estar e, em pessoas sensíveis, crises de epilepsia fotossensível. Avise na entrada quando usar strobe. <b>P</b> = PÂNICO (zera os efeitos agressivos e para o roteiro); <b>B</b> = BLACKOUT.</p>
        <h2>Desempenho</h2>
        <Slider label="Resolução de render" bind:value={vs.renderScale} learn="renderScale" min={0.4} max={1} step={0.05} def={1} fmt={pct} />
        <p class="keys">Abaixe se o telão cair de 60 fps.</p>
        <h2>OSC (rede)</h2>
        <div class="files">
          <label class="field">Porta <input type="number" min="1" max="65535" bind:value={s.oscPort} disabled={osc.running} /></label>
          <label class="check inline"><input type="checkbox" bind:checked={s.oscLan} disabled={osc.running} /> Abrir para a rede local</label>
        </div>
        {#if s.oscLan}
          <p class="keys warnTxt">⚠ Sem autenticação: qualquer um na rede controla o show. Use só em rede confiável (o Windows pode pedir para liberar no firewall).</p>
        {/if}
        <button class="wide" class:primary={!osc.running} onclick={() => oscToggle(!osc.running)}>
          {osc.running ? `Desligar OSC (${osc.bind})` : 'Ligar OSC'}
        </button>
        {#if oscErr}<p class="keys warnTxt">{oscErr}</p>{/if}
        {#if osc.running}
          <div class="sub"><p class="keys">Recebidas {osc.received} · descartadas {osc.dropped} · recusadas {osc.rejected}</p></div>
        {/if}
        <p class="keys">TouchOSC e afins: endereços <b>/doublek/v1/…</b> (cena, banco, blackout, tap, parameter…), lista em docs/OSC.md.</p>
        <h2>Celular (rede)</h2>
        <div class="files">
          <label class="field">Porta <input type="number" min="1" max="65535" bind:value={s.remotePort} disabled={remote.running} /></label>
          <label class="check inline"><input type="checkbox" bind:checked={s.remoteLan} disabled={remote.running} /> Abrir para a rede local</label>
        </div>
        {#if s.remoteLan}
          <p class="keys warnTxt">⚠ Rede local sem criptografia: quem estiver na mesma rede pode ver o tráfego. Só controla o show quem digitar o código; use rede confiável (o Windows pode pedir para liberar no firewall).</p>
        {/if}
        <button class="wide" class:primary={!remote.running} onclick={() => remoteToggle(!remote.running)}>
          {remote.running ? `Desligar celular (${remote.bind})` : 'Ligar celular'}
        </button>
        {#if remoteErr}<p class="keys warnTxt">{remoteErr}</p>{/if}
        {#if remote.running}
          <div class="sub">
          <div class="files">
            <button onclick={showPairCode}>Mostrar código</button>
            <button onclick={revokeAll} disabled={!remote.clients}>Desconectar todos</button>
          </div>
          {#if pairCode}
            <div class="pairBox">
              {#if pairQr}
                <svg class="qr" viewBox="0 0 {pairQr.length} {pairQr.length}" shape-rendering="crispEdges" role="img" aria-label="QR code para parear o celular">
                  <rect width={pairQr.length} height={pairQr.length} fill="#fff" />
                  {#each pairQr as row, y}{#each row as on, x}{#if on}<rect {x} {y} width="1" height="1" fill="#000" />{/if}{/each}{/each}
                </svg>
              {/if}
              <div>
                <div class="pair">{pairCode.code}</div>
                <p class="keys">Aponte a câmera do celular para o QR (pareia sozinho) ou abra <b>{pairCode.url}</b> e digite o código. Vale por 2 min e para um celular só; o pareamento dura 12 h.</p>
              </div>
            </div>
          {/if}
          {#each remote.list as c (c.name)}
            <div class="phone">
              <span class="dot" class:on={c.online} title={c.online ? 'conectado agora' : 'sem falar com o app agora'}></span>
              <span>{c.name} <small>até {hhmm(c.exp)}</small></span>
              <button onclick={() => revokeOne(c.name)}>Desconectar</button>
            </div>
          {/each}
          <p class="keys">{remote.clients} {remote.clients === 1 ? 'cliente pareado' : 'clientes pareados'} · comandos {remote.received} · recusados {remote.rejected}</p>
          </div>
        {/if}
      {/if}
    </div>
  </aside>

  <Performance bind:this={perf} bind:vs {beatInfo} onstatus={(m) => (status = m)} cmd={(c) => dispatch(c, 'ui')} macro={macroId} {previewMode} {show} {automationMode} {bankRefs} onbankremoved={bankRemoved} onscenesmoved={scenesMoved} />

  <footer class="status">
    <span>{status}</span>
    {#if rec.s.phase !== 'idle'}<span class="recDot" title="Gravando a saída do telão (aba Saída)">●</span>{/if}
    {#if remoteWarn}<span class="remoteWarn">⚠ alguém está controlando pelo celular</span>{/if}
    {#if upd}
      <button class="upd" onclick={installUpdate} disabled={fps > 0 || updPct >= 0}
        title={fps ? 'Feche o telão para atualizar (o app reinicia)' : upd.body || 'Baixa, instala e reinicia o app'}>
        {updPct >= 0 ? `Baixando ${updPct}%` : `Nova versão ${upd.version} — atualizar`}
      </button>
    {/if}
  </footer>
</main>

<style>
  main {
    height: 100vh;
    display: grid;
    /* painel lateral: 320 px até 2000 px de largura; em monitor grande (1440p) cresce até 420 em vez de sobrar tudo para o analisador */
    grid-template-columns: 1fr clamp(320px, 16vw, 420px);
    grid-template-rows: auto 1fr auto auto;
    gap: 12px;
    padding: 12px;
  }
  .bar { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; padding: 10px 14px; flex-wrap: wrap; anchor-name: --bar; }
  .panic { font-weight: 700; letter-spacing: .04em; font-size: 11px; padding: 7px 8px; color: #ffb84d; border-color: rgba(255,184,77,.45); }
  .panic:hover { background: rgba(255,184,77,.15); }
  .crop916 { position: absolute; border: 2px solid #22d3ee; box-shadow: 0 0 0 9999px rgba(0, 0, 0, .45); pointer-events: none; border-radius: 4px; }
  .crop916 b { position: absolute; bottom: 6px; left: 50%; transform: translateX(-50%); font-size: 10px; color: #22d3ee; letter-spacing: .1em; }
  .recDot { color: #ff3b3b; font-size: 11px; animation: recblink 1s steps(2, start) infinite; }
  @keyframes recblink { to { visibility: hidden; } }
  .stagedTag { color: #062a30; background: #22d3ee; padding: 2px 8px; border-radius: 6px; font-weight: 800; letter-spacing: .06em; }
  .blackTag { left: auto; right: 12px; color: #fff; background: var(--clip); padding: 2px 8px; border-radius: 6px; font-weight: 800; }
  .warnTxt { color: #ffb84d; }
  .brand { font-weight: 800; letter-spacing: 0.12em; font-size: 14px; }
  .group { display: flex; gap: 6px; align-items: center; }
  .group > button { padding: 7px 10px; }
  /* entrada de áudio: 112 px no notebook; com folga no cabeçalho (≥ 1612 px) mostra mais do nome do dispositivo */
  .group select:first-child { max-width: clamp(112px, 100vw - 1500px, 240px); }
  .black { padding: 7px 9px; }
  .primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink, #fff); font-weight: 600; }
  .black { font-weight: 700; letter-spacing: .06em; }
  .black.on { background: var(--clip); border-color: var(--clip); }
  .health button { display: flex; align-items: center; gap: 4px; padding: 4px 7px; font-size: 10px; color: var(--muted); min-width: 0; }
  .health i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.15); transition: background .2s; flex: none; }
  .health b { margin-left: 2px; min-width: 14px; text-align: right; }
  .health i.ok { background: var(--ok); box-shadow: 0 0 5px var(--ok); }
  .health i.warn { background: #ffb84d; box-shadow: 0 0 5px #ffb84d; }
  .health i.bad { background: var(--clip); box-shadow: 0 0 6px var(--clip); animation: armed .7s ease-in-out infinite alternate; }
  .health b { font-weight: 600; letter-spacing: .04em; }
  .healthMenu { position: fixed; inset: auto; margin: 0; padding: 4px; display: none; flex-direction: column; gap: 4px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; color: var(--text); }
  .healthMenu:popover-open { display: flex; }
  .healthMenu button { font-size: 12px; text-align: left; white-space: nowrap; }
  .midiBtn { display: flex; align-items: center; gap: 6px; font-weight: 600; }
  .midiBtn i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255,255,255,.15); transition: background 60ms; }
  .midiBtn i.lit { background: var(--ok); box-shadow: 0 0 6px var(--ok); }
  .learnBar {
    /* logo abaixo do cabeçalho; em janela estreita ele quebra em 2 linhas e um top fixo cobria PÂNICO/BLACKOUT */
    position: fixed; top: 76px; top: calc(anchor(--bar bottom) + 8px); left: 50%; translate: -50% 0; z-index: 20;
    display: flex; align-items: center; gap: 12px; padding: 10px 14px; max-width: calc(100vw - 32px);
    background: rgba(20, 16, 36, .92); border: 1px solid var(--accent); border-radius: var(--radius);
    box-shadow: 0 10px 40px rgba(0,0,0,.5); backdrop-filter: blur(20px);
  }
  .learnBar small { color: var(--muted); }

  .meter { position: relative; width: 92px; height: 26px; border-radius: 8px; background: rgba(255,255,255,.06); overflow: hidden; }
  /* nível por transform (não width): muda ~94×/s e width refazia estilo, layout e pintura a cada quadro */
  .meter .fill { position: absolute; inset: 0; transform-origin: left; background: linear-gradient(90deg, var(--ok), #c6f24e); transition: transform 60ms linear; }
  .meter.clip .fill { background: var(--clip); }
  .meter span { position: relative; display: block; text-align: center; line-height: 26px; font-size: 12px; font-weight: 600; text-shadow: 0 1px 2px #000; }

  .dropPill { font-size: 9px; font-weight: 800; letter-spacing: .1em; padding: 0 5px; line-height: 12px; margin-left: 4px; border-radius: 6px; color: var(--muted); border: 1px solid var(--line); transition: all .15s; }
  .dropPill.on { color: #111; background: var(--kick); border-color: var(--kick); box-shadow: 0 0 12px var(--kick); }
  .fixPill { cursor: pointer; color: #111; background: #ffb84d; border-color: #ffb84d; }
  .rangeHint { font-size: 11px; max-width: 220px; padding: 3px 8px; line-height: 1.25; text-align: left; color: #111; background: #ffb84d; border-color: #ffb84d; }
  .tempo { display: flex; align-items: center; gap: 10px; margin-left: auto; }
  .bpm { font-size: 30px; font-weight: 700; line-height: 1; color: var(--muted); transition: color .2s; min-width: 84px; text-align: right; }
  .bpm.locked { color: var(--text); text-shadow: 0 0 18px rgba(124,92,255,.6); }
  .tstate { display: flex; flex-direction: column; gap: 5px; font-size: 11px; color: var(--muted); }
  .dots { display: flex; gap: 6px; }
  .dots i { width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,.1); }
  .dots i.on { background: var(--kick); box-shadow: 0 0 10px var(--kick); }
  .dots i:first-child { border: 1px solid rgba(255,255,255,.3); }

  .left { display: grid; grid-template-rows: auto 1fr; gap: 12px; min-height: 0; container-type: size; }
  /* altura: 42vh, mas nunca mais do que sobra na coluna acima do analisador (gap 12 + mínimo 160); senão ele cobre o preview em telas baixas */
  .previewBox { --h: min(42vh, 100cqh - 172px); position: relative; aspect-ratio: 16 / 9; max-height: var(--h); overflow: hidden; justify-self: center; width: 100%; max-width: calc(var(--h) * 16 / 9); }
  .previewBox canvas { width: 100%; height: 100%; display: block; border-radius: var(--radius); }
  .tag { position: absolute; top: 10px; left: 12px; font-size: 10px; letter-spacing: .14em; color: rgba(255,255,255,.55); }
  .analyzer { padding: 12px; min-height: 160px; }

  .side { display: flex; flex-direction: column; min-height: 0; }
  .tabs { display: flex; gap: 2px; padding: 8px; border-bottom: 1px solid var(--line); }
  .tabs button { flex: 1; padding: 6px 0; font-size: 11.5px; background: transparent; border-color: transparent; color: var(--muted); }
  .tabs button.on { background: rgba(255,255,255,.08); color: var(--text); border-color: var(--line); }
  .tabBody { padding: 4px 16px 16px; overflow: auto; }
  .wide { width: 100%; margin-top: 6px; }
  .wide:disabled { opacity: .6; cursor: default; }
  .check { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0 4px; cursor: pointer; }
  .check.inline { margin: 0; align-items: center; gap: 6px; }
  .check input { accent-color: var(--accent); margin-top: 3px; }
  .check small, .seg small { display: block; color: var(--muted); font-size: 11px; }
  .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 8px; }
  .seg.four { grid-template-columns: repeat(3, 1fr); }
  .seg button { text-align: left; }
  .seg.two button, .seg.four button { text-align: center; }
  .files { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 12px; }
  .btn { background: rgba(255,255,255,.06); border: 1px solid var(--line); border-radius: 10px; padding: 7px 12px; cursor: pointer; }
  .btn:hover { background: rgba(255,255,255,.1); }
  .btn input { display: none; }
  .color { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
  .field { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
  .field input { width: 76px; }
  .color input { width: 34px; height: 26px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: none; cursor: pointer; }
  .vids { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
  .vid { display: flex; gap: 4px; }
  .loop { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 10px; font-size: 12px; color: var(--muted); }
  .loop input { width: 64px; padding: 3px 6px; margin: 0 2px; }
  .loop small { flex-basis: 100%; font-size: 11px; }
  .vid button:first-child { flex: 1; text-align: left; padding: 5px 10px; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vid.on button:first-child { background: var(--accent); border-color: var(--accent); color: var(--accent-ink, #fff); }
  .vid .x { padding: 5px 9px; }
  .keys { color: var(--muted); font-size: 11px; margin-top: 12px; }
  .status { grid-column: 1 / -1; color: var(--muted); font-size: 12px; padding: 0 4px; display: flex; align-items: center; gap: 12px; }
  .pairBox { display: flex; gap: 12px; align-items: center; margin-top: 8px; }
  .qr { width: 132px; height: 132px; flex: none; border-radius: 6px; }
  .phone { display: grid; grid-template-columns: 10px 1fr auto; gap: 8px; align-items: center; margin-top: 6px; font-size: 12px; }
  .phone small { color: var(--muted); }
  .phone .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
  .phone .dot.on { background: #39d98a; }
  .remoteWarn { color: #ffb84d; font-weight: 700; white-space: nowrap; }
  .pair { font-size: 34px; font-weight: 800; letter-spacing: .25em; text-align: center; margin-top: 10px; font-variant-numeric: tabular-nums; }
  .upd { margin-left: auto; padding: 2px 10px; font-size: 11px; font-weight: 600; background: var(--accent); border-color: var(--accent); color: var(--accent-ink, #fff); }
  .upd:disabled { opacity: .55; cursor: default; }
</style>
