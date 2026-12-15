// Espelho de `Frame` / `Msg` em src-tauri/src/analysis.rs e audio.rs
export type Frame = {
  peak: number;
  rms: number;
  bands: [number, number, number, number, number]; // sub, bass, mid, click, air
  levels: number[]; // as mesmas 5 bandas ÷ pico de ~1 min; 0 abaixo do gate (Onda 10). Frame antigo: ausente
  kick: number;
  bpm: number;
  locked: boolean;
  holding: boolean;
  beatPhase: number;
  beat: number;
  flux: number;
  thr: number;
  spectrum: number[];
  low: number; // 1 = grave tocando (drop), 0 = breakdown sem grave
  pos: number; // posição na faixa tocada pelo app (s); -1 = entrada ao vivo
  // indicadores de energia musical (DK-031); opcionais até todo consumidor atualizar
  energy?: number; // (rms + médio + agudo)/3 absoluto, suavizado em ~1 compasso
  contrast?: number; // energia dos últimos 4 compassos ÷ 4 anteriores (1 = estável; > 1 subindo)
  stability?: number; // 0..1: confiança no relógio do beat (jitter × tempo desde a trava)
  kickRate?: number; // kicks por compasso nos últimos 8 beats (0 no breakdown, ~4 no groove)
  clock?: 'audio' | 'midi' | 'rekordbox'; // quem manda no relógio do beat (DK-112; rekordbox = rkbx_link); opcional até todo consumidor atualizar
  offRange?: number; // kicks regulares fora da faixa de BPM escolhida: o BPM deles (0 = não)
};

// Saída Spout (DK-102): resposta de spout_start / spout_status
export type SpoutStatus = {
  running: boolean;
  name: string;
  width: number;
  height: number;
  fps: number;
  frames: number;
  lastError: string | null;
};

export type Msg = { t: 'frame'; v: Frame } | { t: 'status'; v: string };

// Diário de análise (DK-144): resposta de analysis_log_start / _stop / _status
export type AnalysisLogStatus = {
  running: boolean;
  path: string;
  lines: number;
  bytes: number;
  dropped: number;
  lastError: string | null;
};
