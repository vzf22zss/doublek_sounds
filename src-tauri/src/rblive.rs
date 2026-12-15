//! Rekordbox ao vivo sem microfone: o DoubleK "escuta" a faixa do deck master sem ouvir som nenhum.
//!
//! O rkbx_link manda por OSC a faixa e a posição do master (`rekordbox::LiveClock`). Daqui, a faixa vira uma
//! fonte de amostras que anda na posição do Rekordbox e passa pelo mesmo `Analyzer` da entrada ao vivo, com a
//! grade fixa do próprio Rekordbox (PQTZ):
//! - **arquivo**: o áudio da música, achado pelo nome numa das pastas das músicas (decodificado, nunca tocado);
//! - **waveform**: sem o arquivo, um sinal de análise refeito da waveform de 3 bandas do Rekordbox (PWV7, 150/s):
//!   o grave vira senos de 55 e 150 Hz (bandas sub e bass do analisador), o médio um seno de 700 Hz e o agudo um
//!   ruído (bandas click e air). Com a grade fixa, a subida do sub no beat é o kick (`Analyzer`, `beat.fixed()`).
//!
//! Troca de master, cue, loop e salto mudam a posição: o cursor pula e a grade se realinha. Deck parado: silêncio
//! no ritmo do relógio (vale a regra "Na pausa"). Pitch: a posição anda mais rápido, e o BPM mostrado acompanha.

use crate::analysis::{Analyzer, BeatCmd, Params, HOP};
use crate::audio::Msg;
use crate::beat::Beat;
use crate::midi;
use crate::rekordbox::{self, LiveClock, Wave, WAVE_RATE};
use crate::track;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::mpsc::{self, Receiver};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// Taxa do sinal entregue ao analisador (a mesma em que ele foi calibrado com música).
pub const SR: u32 = 44100;
/// Salto maior que isso na posição (troca de master, cue, loop) realinha em vez de "tocar" o trecho do meio.
const JUMP: f64 = 0.25;
/// Kick na waveform: o pico do grave no beat ≥ 35 % do maior grave recente e subindo ≥ 15 % dele sobre o de antes.
const KICK_LEVEL: f32 = 0.35;
const KICK_RISE: f32 = 0.15;
/// Teto de entradas lidas em cada pasta das músicas (com subpastas).
const MAX_FILES: usize = 100_000;
/// Subpastas que nunca têm o set do DJ e podem ter milhões de arquivos (projetos, caches).
const SKIP: [&str; 6] = ["node_modules", "target", "appdata", "$recycle.bin", "windows", "program files"];

/// Ganhos do sinal refeito da waveform (os valores da PWV7 vão de 0 a ~127 por banda; ver `calibra_com_faixa_real`).
const G_LOW: f32 = 0.020;
const G_MID: f32 = 0.010;
const G_HIGH: f32 = 0.012;

// ---------- pastas das músicas ----------

/// Pastas padrão: Música, Downloads, Área de Trabalho e Documentos do usuário.
pub fn default_folders() -> Vec<PathBuf> {
    let Some(home) = std::env::var_os("USERPROFILE").map(PathBuf::from) else { return vec![] };
    ["Music", "Downloads", "Desktop", "Documents"].iter().map(|d| home.join(d)).filter(|p| p.is_dir()).collect()
}

/// Nome do arquivo (sem pasta, extensão nem caixa) → caminho, para os formatos que o app abre. Uma pasta por vez,
/// na ordem dada, em largura (as músicas costumam estar perto da raiz), com teto de entradas por pasta; pula pastas
/// ocultas, de sistema e de projetos (`SKIP`). Sem seguir links.
pub fn library(folders: &[PathBuf]) -> HashMap<String, PathBuf> {
    let mut map = HashMap::new();
    for root in folders {
        let mut queue = std::collections::VecDeque::from([root.clone()]);
        let mut seen = 0usize;
        'pasta: while let Some(d) = queue.pop_front() {
            for e in std::fs::read_dir(&d).into_iter().flatten().flatten() {
                seen += 1;
                if seen > MAX_FILES {
                    break 'pasta;
                }
                let Ok(ft) = e.file_type() else { continue };
                let (p, name) = (e.path(), e.file_name().to_string_lossy().to_lowercase());
                if ft.is_dir() {
                    if !name.starts_with('.') && !SKIP.contains(&name.as_str()) {
                        queue.push_back(p);
                    }
                } else if ft.is_file() && p.extension().and_then(|x| x.to_str()).is_some_and(|x| track::EXTS.contains(&x.to_lowercase().as_str())) {
                    map.entry(rekordbox::stem(&p.to_string_lossy())).or_insert(p);
                }
            }
        }
    }
    map
}

fn keys(title: &str, artist: &str) -> Vec<String> {
    let mut k = vec![rekordbox::fold(title)];
    if !artist.trim().is_empty() {
        k.push(rekordbox::fold(&format!("{artist} - {title}")));
    }
    k
}

// ---------- a faixa como fonte de amostras ----------

pub enum Audio {
    File(Vec<i16>), // mono, a `SR`
    Wave(Wave),     // 150 pontos/s
}

/// Uma faixa pronta para seguir: a grade (início, âncora, período — como `Beat::set_map`), os beats do Rekordbox
/// (s) e as amostras.
pub struct Src {
    pub name: String,
    pub grid: Vec<(f64, f64, f64)>,
    pub beats: Vec<f64>,
    pub audio: Audio,
}

/// Kick na waveform: no beat `b`, o "grave + metade do agudo" dos 33 ms seguintes sobe sobre o dos 53 ms anteriores,
/// relativo ao maior valor dos 2 s antes. O agudo entra pelo click do kick: na intro o kick costuma vir filtrado,
/// sem grave nenhum na waveform (nas 4 faixas reais, só o grave dava ~1 kick por compasso nas intros; com o agudo,
/// 2–4; no groove, 4 nos dois). Devolve a força (0,3–1) como o analisador.
fn wave_kick(w: &Wave, b: f64) -> Option<f32> {
    let i = (b * WAVE_RATE).round() as usize;
    let n = w.low.len().min(w.high.len());
    let v = |j: usize| w.low[j] as f32 + 0.5 * w.high[j] as f32;
    let max = |r: std::ops::Range<usize>| (r.start.min(n)..r.end.min(n)).map(v).fold(None, |m: Option<f32>, x| Some(m.map_or(x, |m| m.max(x))));
    let peak = max(i..i + 5)?;
    let pre = (i.saturating_sub(8).min(n)..i.min(n)).map(v).fold(f32::MAX, f32::min);
    let pre = if pre == f32::MAX { 0.0 } else { pre };
    let refl = max(i.saturating_sub(300)..i + 5).unwrap_or(1.0).max(1.0);
    (peak >= KICK_LEVEL * refl && peak - pre >= KICK_RISE * refl).then(|| (0.3 + 0.7 * (peak - pre) / refl).clamp(0.3, 1.0))
}

impl Src {
    /// Um HOP da faixa a partir de `c` (s) no analisador. Kick: na waveform, o beat da grade do Rekordbox com ataque
    /// no grave (o sinal refeito oscila a cada HOP, e a subida dele adiantava o kick em até 60 ms); no arquivo, o do
    /// analisador, como na entrada ao vivo.
    pub fn hop(&self, an: &mut Analyzer, p: &Params, c: f64, mono: &mut [f32; HOP], noise: &mut u32) -> Option<f32> {
        self.fill(c, mono, noise);
        let k = an.process(mono, p);
        match &self.audio {
            Audio::File(_) => k,
            Audio::Wave(w) => {
                let end = c + HOP as f64 / SR as f64;
                let from = self.beats.partition_point(|&b| b < c);
                self.beats[from..].iter().take_while(|&&b| b < end).find_map(|&b| wave_kick(w, b))
            }
        }
    }

    pub fn kind(&self) -> &'static str {
        match self.audio {
            Audio::File(_) => "arquivo",
            Audio::Wave(_) => "waveform do Rekordbox",
        }
    }

    /// Amostras do instante `t0` (s, na faixa) em diante.
    pub fn fill(&self, t0: f64, out: &mut [f32], noise: &mut u32) {
        let dt = 1.0 / SR as f64;
        match &self.audio {
            Audio::File(x) => {
                for (i, o) in out.iter_mut().enumerate() {
                    let k = ((t0 + i as f64 * dt) * SR as f64).round();
                    *o = if k >= 0.0 { x.get(k as usize).map_or(0.0, |&s| s as f32 / 32768.0) } else { 0.0 };
                }
            }
            Audio::Wave(w) => {
                let env = |b: &[u8], f: f64| {
                    if f < 0.0 {
                        return 0.0;
                    }
                    let (i, fr) = (f as usize, (f - f.floor()) as f32);
                    let a = b.get(i).copied().unwrap_or(0) as f32;
                    a + (b.get(i + 1).copied().unwrap_or(0) as f32 - a) * fr
                };
                for (i, o) in out.iter_mut().enumerate() {
                    let t = t0 + i as f64 * dt;
                    let f = t * WAVE_RATE;
                    let tau = std::f64::consts::TAU * t;
                    let low = env(&w.low, f) * G_LOW * ((tau * 55.0).sin() + 0.6 * (tau * 150.0).sin()) as f32;
                    let mid = env(&w.mid, f) * G_MID * (tau * 700.0).sin() as f32;
                    // xorshift: ruído determinístico para o agudo
                    *noise ^= *noise << 13;
                    *noise ^= *noise >> 17;
                    *noise ^= *noise << 5;
                    let hi = env(&w.high, f) * G_HIGH * (*noise as f32 / u32::MAX as f32 * 2.0 - 1.0);
                    *o = low + mid + hi;
                }
            }
        }
    }
}

/// Grade do PQTZ (instante e BPM de cada beat) → trechos de andamento constante.
pub fn grid_of(beats: &[(f64, f64)]) -> Vec<(f64, f64, f64)> {
    let mut segs: Vec<(f64, f64, f64)> = vec![];
    for &(t, bpm) in beats.iter().filter(|b| (20.0..=400.0).contains(&b.1)) {
        if segs.last().is_none_or(|s| (60.0 / s.2 - bpm).abs() > 0.005) {
            segs.push((t, t, 60.0 / bpm));
        }
    }
    segs
}

/// Prepara a faixa numa thread: primeiro a waveform (rápido), depois o arquivo, se achado (decodificar leva
/// alguns segundos). Cada versão pronta chega pelo canal; o seguidor troca para a melhor que tiver.
fn spawn_load(title: String, artist: String, root: Option<PathBuf>, lib: Arc<HashMap<String, PathBuf>>, lo: f32, hi: f32) -> Receiver<Result<Src, String>> {
    let (tx, rx) = mpsc::channel();
    std::thread::spawn(move || {
        let name = if artist.trim().is_empty() { title.clone() } else { format!("{artist} - {title}") };
        let file = keys(&title, &artist).iter().find_map(|k| lib.get(k).cloned());
        let anlz = root.as_deref().and_then(|r| rekordbox::dir_for_title(r, &title, &artist)).map(|d| rekordbox::read_live(&d));
        let mut grid = vec![];
        let mut sent = false;
        match anlz {
            Some(Ok(l)) => {
                grid = grid_of(&l.beats);
                sent = tx.send(Ok(Src { name: name.clone(), grid: grid.clone(), beats: l.beats.iter().map(|b| b.0).collect(), audio: Audio::Wave(l.wave) })).is_ok();
            }
            Some(Err(e)) if file.is_none() => {
                let _ = tx.send(Err(e));
            }
            None if file.is_none() => {
                let _ = tx.send(Err("não achei a análise do Rekordbox nem o arquivo nas pastas das músicas".into()));
            }
            _ => {}
        }
        let Some(path) = file else { return };
        match load_file(&path, grid, lo, hi) {
            Ok((grid, mono)) => {
                let _ = tx.send(Ok(Src { name, grid, beats: vec![], audio: Audio::File(mono) }));
            }
            Err(e) if !sent => {
                let _ = tx.send(Err(format!("{}: {e}", path.display())));
            }
            Err(_) => {} // fica a waveform
        }
    });
    rx
}

/// Arquivo → mono a `SR`; sem a grade do Rekordbox, a grade sai da análise do próprio arquivo.
/// Trechos da grade: (início, âncora, período), todos em segundos.
type Grid = Vec<(f64, f64, f64)>;

fn load_file(path: &Path, grid: Grid, lo: f32, hi: f32) -> Result<(Grid, Vec<i16>), String> {
    track::check_path(path)?;
    let (x, sr) = track::decode(path)?;
    let x = track::resample(x, sr, SR)?;
    let grid = if grid.is_empty() {
        track::analyze(&x, SR, lo, hi).tempo.iter().filter(|s| s.bpm > 0.0).map(|s| (s.t, s.anchor, 60.0 / s.bpm)).collect()
    } else {
        grid
    };
    Ok((grid, x.as_chunks::<2>().0.iter().map(|f| (0.5 * (f[0] + f[1])).clamp(-1.0, 1.0) * 32767.0).map(|s| s as i16).collect()))
}

/// A grade da faixa com o instante `p` da faixa caindo no tempo atual do analisador.
fn align(an: &mut Analyzer, s: &Src, p: f64) {
    let shift = an.time() - p;
    if s.grid.is_empty() {
        an.beat = Beat::default();
    } else {
        an.beat.set_map(s.grid.iter().map(|&(t, a, per)| (t + shift, a + shift, per)).collect());
    }
}

// ---------- o seguidor ----------

/// Roda até `stop`: segue o master do Rekordbox pelo `live` e manda quadros como a entrada ao vivo.
#[allow(clippy::too_many_arguments)]
pub fn follow(
    live: Arc<Mutex<LiveClock>>,
    folders: Vec<PathBuf>,
    params: Arc<Mutex<Params>>,
    cmds: Receiver<BeatCmd>,
    stop: Arc<AtomicBool>,
    mut emit: impl FnMut(Msg) -> bool,
) {
    let root = rekordbox::default_root();
    let folders = if folders.is_empty() { default_folders() } else { folders };
    let lib = Arc::new(library(&folders));
    let names = folders.iter().map(|f| f.display().to_string()).collect::<Vec<_>>().join(", ");
    if !emit(Msg::Status(format!("Rekordbox ao vivo: {} músicas em {names}; esperando o rkbx_link", lib.len()))) {
        return;
    }
    let mut an = Analyzer::new(SR as f32);
    let hop_dt = HOP as f64 / SR as f64;
    let mut cache: HashMap<String, Arc<Src>> = HashMap::new();
    let mut pending: HashMap<String, Receiver<Result<Src, String>>> = HashMap::new();
    let mut failed: HashMap<String, String> = HashMap::new();
    let mut cur: Option<Arc<Src>> = None;
    let mut cursor: Option<f64> = None;
    let mut said = String::new();
    let (mut mono, mut n, mut kick, mut noise) = ([0f32; HOP], 0u64, 0f32, 0x2545_f491u32);
    let mut wall = midi::now();

    while !stop.load(Relaxed) {
        while let Ok(c) = cmds.try_recv() {
            an.command(c);
        }
        let now = midi::now();
        let (pos, pitch, master, decks, clock) = {
            let l = live.lock().unwrap();
            (l.pos(now), l.pitch(), l.master(), l.decks(), l.state(now))
        };
        let key = |(t, a): &(String, String)| format!("{}\u{1}{}", rekordbox::fold(t), rekordbox::fold(a));
        let mkey = key(&master);

        // prepara as faixas dos decks e do master; solta as que saíram
        let (lo, hi) = {
            let p = params.lock().unwrap();
            (p.bpm_min, p.bpm_max)
        };
        let wanted: Vec<&(String, String)> = decks.iter().chain(std::iter::once(&master)).filter(|d| !d.0.trim().is_empty()).collect();
        for d in &wanted {
            let k = key(d);
            if !cache.contains_key(&k) && !pending.contains_key(&k) && !failed.contains_key(&k) {
                pending.insert(k, spawn_load(d.0.clone(), d.1.clone(), root.clone(), lib.clone(), lo, hi));
            }
        }
        pending.retain(|k, rx| loop {
            match rx.try_recv() {
                Ok(Ok(s)) => {
                    cache.insert(k.clone(), Arc::new(s));
                }
                Ok(Err(e)) => {
                    failed.insert(k.clone(), e);
                }
                Err(mpsc::TryRecvError::Empty) => break true,
                Err(mpsc::TryRecvError::Disconnected) => break false,
            }
        });
        let keep: Vec<String> = wanted.iter().map(|d| key(d)).collect();
        cache.retain(|k, _| keep.contains(k));
        failed.retain(|k, _| keep.contains(k));

        // a fonte do master (troca de faixa ou chegou o arquivo): realinha
        let src = cache.get(&mkey).cloned();
        if src.as_ref().map(Arc::as_ptr) != cur.as_ref().map(Arc::as_ptr) {
            cur = src;
            cursor = None;
        }
        let msg = match (&cur, failed.get(&mkey)) {
            _ if master.0.trim().is_empty() => "Rekordbox ao vivo: esperando o nome da faixa do master (troque o master uma vez se o rkbx_link já estava aberto)".to_string(),
            (Some(s), _) => format!("Rekordbox: {} · {}", s.name, s.kind()),
            (None, Some(e)) => format!("Rekordbox: {} · {e}", master.0),
            (None, None) => format!("Rekordbox: {} · preparando…", master.0),
        };
        if msg != said {
            if !emit(Msg::Status(msg.clone())) {
                return;
            }
            said = msg;
        }

        let p_an = Params { gate: Params::default().gate, ..*params.lock().unwrap() };
        let mut frame = |an: &mut Analyzer, k: Option<f32>, pos: f64, emit: &mut dyn FnMut(Msg) -> bool| -> bool {
            if let Some(k) = k {
                kick = kick.max(k);
            }
            n += 1;
            if n % 2 == 0 {
                let mut f = an.snapshot();
                f.kick = std::mem::take(&mut kick);
                f.pos = pos;
                // tocando: relógio do Rekordbox; parado: o do analisador (BPM do master enquanto fresco, senão o áudio)
                if pos >= 0.0 {
                    f.clock = "rekordbox";
                    f.bpm *= pitch as f32;
                }
                return emit(Msg::Frame(f));
            }
            true
        };
        match (&cur, pos) {
            (Some(s), Some(p)) => {
                an.ext = None;
                if cursor.is_none_or(|c| (p - c).abs() > JUMP) {
                    cursor = Some(p);
                    align(&mut an, s, p);
                }
                let mut c = cursor.unwrap();
                while c + hop_dt <= p {
                    let k = s.hop(&mut an, &p_an, c, &mut mono, &mut noise);
                    if !frame(&mut an, k, c, &mut emit) {
                        return;
                    }
                    c += hop_dt;
                }
                cursor = Some(c);
                wall = now;
            }
            _ => {
                // parado, sem faixa ou sem a análise: silêncio no ritmo do relógio; com o master tocando, a logo
                // segue pelo menos o BPM do Rekordbox
                cursor = None;
                an.ext = clock;
                let k = ((now - wall) / hop_dt).floor().max(0.0);
                if k > 50.0 {
                    wall = now;
                }
                mono.fill(0.0);
                for _ in 0..(k as usize).min(50) {
                    let kk = an.process(&mono, &p_an);
                    if !frame(&mut an, kk, -1.0, &mut emit) {
                        return;
                    }
                    wall += hop_dt;
                }
            }
        }
        std::thread::sleep(Duration::from_millis(4));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Segue a faixa de `from` a `to` s como o laço ao vivo (sem relógio): instantes dos kicks e, a cada quadro,
    /// (instante, grave tocando).
    fn run(s: &Src, from: f64, to: f64) -> (Vec<f64>, Vec<(f64, bool)>) {
        let mut an = Analyzer::new(SR as f32);
        align(&mut an, s, from);
        let p = Params::default();
        let (mut mono, mut noise, mut c) = ([0f32; HOP], 1u32, from);
        let (mut kicks, mut low) = (vec![], vec![]);
        while c < to {
            if s.hop(&mut an, &p, c, &mut mono, &mut noise).is_some() {
                kicks.push(c);
            }
            low.push((c, an.snapshot().low > 0.5));
            c += HOP as f64 / SR as f64;
        }
        (kicks, low)
    }

    /// Waveform sintética a 120 BPM: grave forte nos 60 ms depois de cada beat, médio constante, agudo no ataque.
    fn wave_120(secs: f64) -> Src {
        let n = (secs * WAVE_RATE) as usize;
        let (mut low, mut mid, mut high) = (vec![], vec![], vec![]);
        for i in 0..n {
            let x = (i as f64 / WAVE_RATE) % 0.5; // tempo desde o último beat
            low.push(if x < 0.06 { 120 } else { 15 });
            mid.push(40);
            high.push(if x < 0.02 { 110 } else { 20 });
        }
        Src { name: "t".into(), grid: vec![(0.0, 0.0, 0.5)], beats: (0..(secs * 2.0) as usize).map(|i| i as f64 * 0.5).collect(), audio: Audio::Wave(Wave { low, mid, high }) }
    }

    #[test]
    fn waveform_vira_kick_no_beat() {
        let s = wave_120(20.0);
        let (kicks, _) = run(&s, 0.0, 20.0);
        let on = kicks.iter().filter(|&&k| (k - (k / 0.5).round() * 0.5).abs() < 0.03).count();
        assert!(kicks.len() >= 36 && on * 10 >= kicks.len() * 9, "{} kicks, {on} no beat", kicks.len());
    }

    /// Salto (cue, loop, troca de master) com o analisador já rodando: a grade se realinha na posição nova.
    #[test]
    fn salto_realinha_a_grade() {
        let s = wave_120(60.0);
        let mut an = Analyzer::new(SR as f32);
        let (p, dt) = (Params::default(), HOP as f64 / SR as f64);
        let (mut mono, mut noise) = ([0f32; HOP], 1u32);
        let mut feed = |an: &mut Analyzer, from: f64, to: f64| {
            let mut c = from;
            while c < to {
                s.fill(c, &mut mono, &mut noise);
                an.process(&mono, &p);
                c += dt;
            }
            c
        };
        align(&mut an, &s, 0.0);
        feed(&mut an, 0.0, 5.0);
        align(&mut an, &s, 30.13);
        let c = feed(&mut an, 30.13, 33.0);
        let f = an.snapshot();
        let want = (c / 0.5).fract() as f32;
        assert!((f.beat_phase - want).abs() < 0.02, "fase {} (queria {want}) em {c}", f.beat_phase);
        assert!((f.bpm - 120.0).abs() < 0.01);
    }

    #[test]
    fn grade_do_pqtz_em_trechos() {
        let beats = [(0.1, 120.0), (0.6, 120.0), (1.1, 120.0), (1.5, 150.0), (1.9, 150.0), (2.3, 0.0)];
        assert_eq!(grid_of(&beats), vec![(0.1, 0.1, 0.5), (1.5, 1.5, 0.4)]);
    }

    /// Pastas das músicas: acha pelo nome em subpasta e pula node_modules e pastas ocultas.
    #[test]
    fn indice_das_pastas() {
        let root = std::env::temp_dir().join(format!("dk-musicas-{}", std::process::id()));
        for (d, f) in [("set/psy", "Mad Tribe - Fake Guru (Original).WAV"), ("node_modules/x", "Escondida.mp3"), (".cache", "Oculta.mp3"), ("", "nota.txt")] {
            std::fs::create_dir_all(root.join(d)).unwrap();
            std::fs::write(root.join(d).join(f), b"").unwrap();
        }
        let lib = library(std::slice::from_ref(&root));
        assert_eq!(lib.len(), 1, "{lib:?}");
        assert!(lib.get("mad tribe - fake guru (original)").is_some_and(|p| p.ends_with("Mad Tribe - Fake Guru (Original).WAV")));
        std::fs::remove_dir_all(&root).unwrap();
    }

    /// Calibração com as faixas reais desta máquina (ANLZ do Rekordbox + arquivo em Downloads\musicas):
    /// `cargo test --lib calibra_com_faixa_real -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn calibra_com_faixa_real() {
        let root = rekordbox::default_root().unwrap();
        let lib = library(&default_folders());
        for title in ["Aardvarkk - Peyote (GMS Remix)", "Involved Mind - Hitech Hero (Original Mix)", "Invasion_Abdução_Macedo_BR_&_InterVoid_Remix_Macedo_BR_&_InterVoid", "Mad Tribe - Fake Guru (Original)"] {
            let Some(dir) = rekordbox::dir_for_title(&root, title, "") else { println!("{title}: sem ANLZ"); continue };
            let l = rekordbox::read_live(&dir).unwrap();
            let grid = grid_of(&l.beats);
            let mx = |b: &[u8]| b.iter().copied().max().unwrap_or(0);
            println!("\n{title}: {} beats, grade {:?}, PWV7 máx grave {} médio {} agudo {}", l.beats.len(), &grid[..grid.len().min(2)], mx(&l.wave.low), mx(&l.wave.mid), mx(&l.wave.high));
            let dur = l.wave.low.len() as f64 / WAVE_RATE;
            let beats: Vec<f64> = l.beats.iter().map(|b| b.0).collect();
            let mut srcs = vec![Src { name: "wave".into(), grid: grid.clone(), beats: beats.clone(), audio: Audio::Wave(l.wave) }];
            if let Some(path) = lib.get(&rekordbox::fold(title)) {
                let (g, m) = load_file(path, grid.clone(), 135.0, 190.0).unwrap();
                srcs.push(Src { name: "arquivo".into(), grid: g, beats: vec![], audio: Audio::File(m) });
            }
            let mut lows = vec![];
            for s in &srcs {
                let (kicks, low) = run(s, 0.0, dur);
                // kicks por compasso em janelas de 8 compassos; e distância de cada kick ao beat mais próximo
                let per = grid[0].2;
                let bars = (dur / (4.0 * per)) as usize;
                let mut hist = vec![0usize; bars + 1];
                for &k in &kicks {
                    hist[((k / (4.0 * per)) as usize).min(bars)] += 1;
                }
                let off: Vec<f64> = kicks.iter().map(|&k| beats.iter().map(|&b| (k - b).abs()).fold(f64::MAX, f64::min)).collect();
                let near = off.iter().filter(|&&d| d < 0.03).count();
                let line: String = hist.chunks(8).map(|c| format!("{:.1} ", c.iter().sum::<usize>() as f64 / c.len() as f64)).collect();
                println!("  {:8} kicks {} ({} a <30 ms do beat), drop {:.0}% do tempo · kicks/compasso por 8 compassos: {line}", s.name, kicks.len(), near, 100.0 * low.iter().filter(|x| x.1).count() as f64 / low.len() as f64);
                lows.push(low);
            }
            if lows.len() == 2 {
                let same = lows[0].iter().zip(&lows[1]).filter(|(a, b)| a.1 == b.1).count();
                println!("  drop igual nas duas fontes em {:.0}% do tempo", 100.0 * same as f64 / lows[0].len() as f64);
            }
        }
    }
}
