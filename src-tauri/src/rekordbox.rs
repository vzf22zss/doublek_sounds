//! Arquivos de análise do Rekordbox (ANLZ0000.DAT/.EXT/.2EX): waveform de 3 bandas e frases da faixa.
//! Formato: análise da Deep Symmetry, https://djl-analysis.deepsymmetry.org/rekordbox-export-analysis/anlz.html
//! (tudo big-endian; arquivo "PMAI" + tags `fourcc, len_header, len_tag`). Sem dependência nova; parser estrito:
//! tag cortada ou grande demais = erro, nunca pânico. Os arquivos ficam em
//! `%APPDATA%\Pioneer\rekordbox\share\PIONEER\USBANLZ\<xxx>\<uuid>\`; a pasta de cada música é achada pelo `PPTH`
//! (caminho do áudio) do `.DAT`.

use crate::midi::ExtClock;
use crate::osc::OscMsg;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Waveform de 3 bandas (PWV7, 150 pontos/s) reamostrada para a base da timeline (`track::WAVE_DT` = 20 ms).
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Wave {
    pub low: Vec<u8>,
    pub mid: Vec<u8>,
    pub high: Vec<u8>,
}

/// Frase (PSSI) em segundos, pela grade (PQTZ) do próprio Rekordbox. `group` = intro, up, down, chorus, verse,
/// bridge ou outro (cor e cena padrão); `label` = o nome que o Rekordbox mostra ("Up 2", "Verse 1"...).
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Phrase {
    pub t: f64,
    pub end: f64,
    pub group: &'static str,
    pub label: String,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Anlz {
    pub wave: Option<Wave>,
    pub phrases: Vec<Phrase>,
}

const MAX_FILE: u64 = 64 << 20;

fn u16be(b: &[u8], at: usize) -> Result<u16, String> {
    b.get(at..at + 2).map(|x| u16::from_be_bytes([x[0], x[1]])).ok_or_else(|| "ANLZ: tag cortada".into())
}
fn u32be(b: &[u8], at: usize) -> Result<u32, String> {
    b.get(at..at + 4).map(|x| u32::from_be_bytes([x[0], x[1], x[2], x[3]])).ok_or_else(|| "ANLZ: tag cortada".into())
}

/// Arquivo ANLZ → tags `(fourcc, tag inteira)`, na ordem.
pub fn tags(b: &[u8]) -> Result<Vec<([u8; 4], &[u8])>, String> {
    if b.get(..4) != Some(b"PMAI") {
        return Err("ANLZ: não é um arquivo de análise do Rekordbox".into());
    }
    let mut at = u32be(b, 4)? as usize;
    let mut out = vec![];
    while at + 12 <= b.len() {
        let len = u32be(b, at + 8)? as usize;
        let tag = at.checked_add(len).filter(|&e| len >= 12 && e <= b.len()).map(|e| &b[at..e]).ok_or("ANLZ: tag cortada")?;
        out.push(([tag[0], tag[1], tag[2], tag[3]], tag));
        at += len;
    }
    Ok(out)
}

fn find<'a>(ts: &[([u8; 4], &'a [u8])], code: &[u8; 4]) -> Option<&'a [u8]> {
    ts.iter().find(|(c, _)| c == code).map(|(_, t)| *t)
}

/// PPTH: caminho do áudio em UTF-16BE a partir de 0x10, terminado em NUL.
fn ppth(tag: &[u8]) -> Result<String, String> {
    let body = tag.get(0x10..).ok_or("ANLZ: PPTH cortado")?;
    let units: Vec<u16> = body.chunks_exact(2).map(|c| u16::from_be_bytes([c[0], c[1]])).take_while(|&u| u != 0).collect();
    String::from_utf16(&units).map_err(|_| "ANLZ: PPTH não é texto".into())
}

/// PQTZ: instante (s) de cada beat da grade; o beat n (1-based) do Rekordbox é `beats[n - 1]`.
fn pqtz(tag: &[u8]) -> Result<Vec<f64>, String> {
    let n = u32be(tag, 0x14)? as usize;
    (0..n).map(|i| Ok(u32be(tag, 0x18 + i * 8 + 4)? as f64 / 1000.0)).collect()
}

/// PWV7: entradas de 3 bytes (médio, agudo, grave) a 150/s → máximo de cada bloco de 3 (= 20 ms).
fn pwv7(tag: &[u8]) -> Result<Wave, String> {
    let (w, n) = (u32be(tag, 0x0C)? as usize, u32be(tag, 0x10)? as usize);
    if w != 3 {
        return Err(format!("ANLZ: PWV7 com entradas de {w} bytes"));
    }
    let data = n.checked_mul(3).and_then(|l| tag.get(0x18..0x18 + l)).ok_or("ANLZ: PWV7 cortado")?;
    let mut wv = Wave::default();
    for blk in data.chunks(9) {
        let max = |k: usize| blk.chunks_exact(3).map(|e| e[k]).max().unwrap_or(0);
        wv.mid.push(max(0));
        wv.high.push(max(1));
        wv.low.push(max(2));
    }
    Ok(wv)
}

const MASK: [u8; 19] = [0xCB, 0xE1, 0xEE, 0xFA, 0xE5, 0xEE, 0xAD, 0xEE, 0xE9, 0xD2, 0xE9, 0xEB, 0xE1, 0xE9, 0xF3, 0xE8, 0xE9, 0xF4, 0xE1];

/// Nome e grupo da frase pelo humor (1 = high, 2 = mid, 3 = low) e o tipo. Tabela da Deep Symmetry.
fn phrase_name(mood: u16, kind: u16, k1: u8, k2: u8, k3: u8) -> Option<(&'static str, String)> {
    let v = |n: u16| format!("Verse {n}");
    Some(match (mood, kind) {
        (1, 1) => ("intro", format!("Intro {}", if k1 == 1 { 1 } else { 2 })),
        (1, 2) => ("up", format!("Up {}", if k2 == 1 { 3 } else if k3 == 1 { 2 } else { 1 })),
        (1, 3) => ("down", "Down".into()),
        (1, 5) => ("chorus", format!("Chorus {}", if k1 == 1 { 1 } else { 2 })),
        (1, 6) => ("outro", format!("Outro {}", if k1 == 1 { 1 } else { 2 })),
        (2 | 3, 1) => ("intro", "Intro".into()),
        (2, 2..=7) => ("verse", v(kind - 1)),
        (3, 2..=4) => ("verse", v(1)),
        (3, 5..=7) => ("verse", v(2)),
        (2 | 3, 8) => ("bridge", "Bridge".into()),
        (2 | 3, 9) => ("chorus", "Chorus".into()),
        (2 | 3, 10) => ("outro", "Outro".into()),
        _ => return None,
    })
}

/// PSSI → frases em segundos. O Rekordbox 6+ mascara tudo depois de `len_entries` (0x12…) com XOR
/// `MASK[i % 19] + len_entries`; o Rekordbox antigo não. Vale a leitura cujas entradas fazem sentido
/// (humor 1–3, índices 1, 2, 3… e beats crescentes dentro da grade).
fn pssi(tag: &[u8], beats: &[f64]) -> Result<Vec<Phrase>, String> {
    let n = u16be(tag, 0x10)? as usize;
    if tag.len() < 0x20 + n * 24 {
        return Err("ANLZ: PSSI cortado".into());
    }
    let mut unmasked = tag.to_vec();
    for (i, b) in unmasked[0x12..].iter_mut().enumerate() {
        *b ^= MASK[i % MASK.len()].wrapping_add(n as u8);
    }
    let beat_t = |b: u16| beats.get((b as usize).wrapping_sub(1)).copied();
    let read = |t: &[u8]| -> Option<Vec<Phrase>> {
        let mood = u16be(t, 0x12).ok()?;
        let end = beat_t(u16be(t, 0x1A).ok()?);
        let mut out: Vec<Phrase> = vec![];
        for i in 0..n {
            let e = &t[0x20 + i * 24..0x20 + (i + 1) * 24];
            if u16be(e, 0).ok()? as usize != i + 1 {
                return None;
            }
            let start = beat_t(u16be(e, 2).ok()?)?;
            let (group, label) = phrase_name(mood, u16be(e, 4).ok()?, e[7], e[9], e[0x13])?;
            if let Some(p) = out.last_mut() {
                if start <= p.t {
                    return None;
                }
                p.end = start;
            }
            out.push(Phrase { t: start, end: start, group, label });
        }
        if let Some(p) = out.last_mut() {
            p.end = end.filter(|&e| e > p.t).unwrap_or(*beats.last().unwrap_or(&p.t));
        }
        Some(out)
    };
    read(&unmasked).or_else(|| read(tag)).ok_or_else(|| "ANLZ: PSSI ilegível".into())
}

/// A pasta de análise de uma faixa: `.DAT` (grade e caminho), `.EXT` e `.2EX` (frases e waveform; a doc da Deep
/// Symmetry cita o PWV7 nos dois, então procura em ambos).
pub fn read_dir(dir: &Path) -> Result<Anlz, String> {
    let rd = |ext: &str| -> Result<Option<Vec<u8>>, String> {
        let p = dir.join(format!("ANLZ0000.{ext}"));
        match std::fs::metadata(&p) {
            Ok(m) if m.len() > MAX_FILE => Err(format!("ANLZ grande demais: {}", p.display())),
            Ok(_) => std::fs::read(&p).map(Some).map_err(|e| e.to_string()),
            Err(_) => Ok(None),
        }
    };
    let dat = rd("DAT")?.ok_or("ANLZ: falta o .DAT")?;
    let beats = find(&tags(&dat)?, b"PQTZ").map(pqtz).transpose()?.unwrap_or_default();
    let mut a = Anlz::default();
    for ext in ["EXT", "2EX"] {
        let Some(b) = rd(ext)? else { continue };
        let ts = tags(&b)?;
        if a.wave.is_none() {
            a.wave = find(&ts, b"PWV7").map(pwv7).transpose()?;
        }
        if a.phrases.is_empty() && !beats.is_empty() {
            if let Some(t) = find(&ts, b"PSSI") {
                a.phrases = pssi(t, &beats)?;
            }
        }
    }
    Ok(a)
}

/// Caminho comparável: barras normais, sem caixa (o Windows não diferencia).
fn norm(p: &str) -> String {
    p.replace('\\', "/").to_lowercase()
}

/// caminho do áudio → pasta da análise. Montado na 1ª busca e refeito se a faixa não estiver nele
/// (análise nova no Rekordbox depois de abrir o app).
static INDEX: Mutex<Option<(PathBuf, HashMap<String, PathBuf>)>> = Mutex::new(None);

fn build_index(root: &Path) -> HashMap<String, PathBuf> {
    let mut map = HashMap::new();
    let subdirs = |d: &Path| std::fs::read_dir(d).into_iter().flatten().flatten().filter(|e| e.path().is_dir()).map(|e| e.path()).collect::<Vec<_>>();
    for a in subdirs(root) {
        for dir in subdirs(&a) {
            let Ok(b) = std::fs::read(dir.join("ANLZ0000.DAT")) else { continue };
            if let Some(path) = tags(&b).ok().and_then(|ts| find(&ts, b"PPTH").and_then(|t| ppth(t).ok())) {
                map.insert(norm(&path), dir);
            }
        }
    }
    map
}

/// Pasta USBANLZ da biblioteca do Rekordbox no Windows.
pub fn default_root() -> Option<PathBuf> {
    Some(PathBuf::from(std::env::var_os("APPDATA")?).join(r"Pioneer\rekordbox\share\PIONEER\USBANLZ"))
}

/// Waveform e frases da faixa cujo áudio está em `audio`. `None` = o Rekordbox não analisou esta faixa.
pub fn for_track(root: &Path, audio: &str) -> Result<Option<Anlz>, String> {
    let key = norm(audio);
    let mut idx = INDEX.lock().unwrap();
    let fresh = |idx: &mut Option<(PathBuf, HashMap<String, PathBuf>)>| *idx = Some((root.to_path_buf(), build_index(root)));
    if idx.as_ref().is_none_or(|(r, m)| r != root || !m.contains_key(&key)) {
        fresh(&mut idx);
    }
    match idx.as_ref().and_then(|(_, m)| m.get(&key)) {
        Some(dir) => read_dir(dir).map(Some),
        None => Ok(None),
    }
}

// ---------- ao vivo: o relógio do deck master pelo rkbx_link (OSC) ----------

/// Sem a posição do master andar por isso (deck parado, rkbx_link fechado), o áudio volta a mandar no beat.
pub const LIVE_QUIET: f64 = 0.5;

/// Relógio do deck master pelo que o rkbx_link manda por OSC: andamento de `/master/bpm/current` e, se o config
/// dele tiver `osc.msg.master/beat/subdiv 4`, fase e compasso de `/master/beat/subdiv/4` (0–1 a cada 4 beats).
/// Vale enquanto a posição anda; sem a fase, os kicks do áudio acertam a fase (como o MIDI Clock sem Start).
/// Não precisa da música no app nem de roteiro. O rkbx_link só manda o BPM quando ele muda: sem ter recebido
/// nenhum, o áudio continua mandando.
#[derive(Default)]
pub struct LiveClock {
    bpm: f64,
    moved: Option<f64>,      // último instante em que chegou posição (o rkbx_link só manda quando ela muda)
    bar: Option<(f64, f64)>, // último subdiv/4: instante e valor
    bars: i64,               // voltas do subdiv/4, para o índice do beat seguir contínuo
}

fn num(m: &OscMsg) -> Option<f64> {
    m.args.first().filter(|a| a.t == "f" || a.t == "i").and_then(|a| a.v.as_f64()).filter(|x| x.is_finite())
}

/// Endereços do rkbx_link (README dele, "All OSC messages"): `/[deck]/(time|bpm|beat|track|phrase)/...` com
/// `[deck]` = master ou o número do deck, e as formas `/time/[deck]` e `/phrase/[deck]/...`.
fn is_rkbx(addr: &str) -> bool {
    let mut p = addr.split('/').skip(1);
    let (Some(a), Some(b)) = (p.next(), p.next()) else { return false };
    let deck = |s: &str| s == "master" || (s.len() == 1 && s.as_bytes()[0].is_ascii_digit());
    (deck(a) && matches!(b, "time" | "bpm" | "beat" | "track" | "phrase")) || (matches!(a, "time" | "phrase") && deck(b))
}

impl LiveClock {
    /// Mensagem OSC no instante `t` (`midi::now`). `true` = a UI precisa dela: a posição e a faixa do master (o
    /// roteiro segue a posição; o nome abre o roteiro da faixa). O resto do rkbx_link (BPM, beat, frases, outros
    /// decks, álbum) para aqui, para não virar aviso "OSC: endereço fora do protocolo" no diário; o que não é dele
    /// segue para a UI.
    pub fn osc(&mut self, t: f64, m: &OscMsg) -> bool {
        match m.addr.as_str() {
            "/master/time" | "/time/master" => {
                if num(m).is_some_and(|x| x >= 0.0) {
                    self.moved = Some(t);
                }
                true
            }
            "/master/track/title" | "/master/track/artist" => true,
            "/master/bpm/current" => {
                if let Some(b) = num(m).filter(|b| (20.0..=400.0).contains(b)) {
                    self.bpm = b;
                }
                false
            }
            "/master/beat/subdiv/4" => {
                if let Some(v) = num(m).filter(|v| (0.0..=1.0).contains(v)) {
                    if self.bar.is_some_and(|(_, p)| v < p - 0.5) {
                        self.bars += 1;
                    }
                    self.bar = Some((t, v));
                    self.moved = Some(t);
                }
                false
            }
            a => !is_rkbx(a),
        }
    }

    /// `None` = o áudio manda: sem BPM ainda, ou a posição parou de andar há mais de `LIVE_QUIET`.
    pub fn state(&self, t: f64) -> Option<ExtClock> {
        let fresh = |at: f64| t - at <= LIVE_QUIET;
        if self.bpm <= 0.0 || !self.moved.is_some_and(fresh) {
            return None;
        }
        let period = 60.0 / self.bpm;
        let beat = self.bar.filter(|&(at, _)| fresh(at)).map(|(at, v)| {
            let pos = (v * 4.0).min(4.0 - 1e-9);
            let k = pos.floor();
            (at - (pos - k) * period, self.bars * 4 + k as i64)
        });
        Some(ExtClock { period, beat, src: "rekordbox" })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::osc::Arg;
    use serde_json::json;

    fn msg(addr: &str, t: &'static str, v: serde_json::Value) -> OscMsg {
        OscMsg { addr: addr.into(), args: vec![Arg { t, v }] }
    }

    /// A UI recebe só posição e faixa do master (e o que não é do rkbx_link); o resto do rkbx_link para no relógio
    /// (antes subia e virava aviso no diário).
    #[test]
    fn rkbx_so_o_que_a_ui_usa_sobe() {
        let mut c = LiveClock::default();
        for a in ["/master/time", "/time/master", "/master/track/title", "/master/track/artist", "/doublek/v1/tap", "/1/fader1", "/1/bpmx"] {
            assert!(c.osc(0.0, &msg(a, "f", json!(1.0))), "{a} devia ir para a UI");
        }
        for a in [
            "/master/bpm/current", "/master/bpm/original", "/master/track/album", "/master/beat/subdiv/4", "/master/beat/trigger/1",
            "/0/bpm/current", "/1/track/title", "/1/track/album", "/3/time", "/time/1", "/phrase/master/current", "/master/phrase/next",
        ] {
            assert!(!c.osc(0.0, &msg(a, "f", json!(1.0))), "{a} é do rkbx_link e a UI não usa");
        }
    }

    /// BPM do Rekordbox manda enquanto a posição anda; parou (deck em pausa) → o áudio volta. Com o subdiv/4, a fase
    /// e o compasso também são os do Rekordbox, e o índice do beat segue contínuo na volta do compasso.
    #[test]
    fn relogio_do_master() {
        let mut c = LiveClock::default();
        c.osc(10.0, &msg("/master/time", "f", json!(73.0)));
        assert_eq!(c.state(10.0), None, "sem BPM recebido o áudio manda");
        c.osc(10.0, &msg("/master/bpm/current", "f", json!(120.0)));
        assert_eq!(c.state(10.1), Some(ExtClock { period: 0.5, beat: None, src: "rekordbox" }));
        assert_eq!(c.state(10.6), None, "posição parada há 0,6 s: deck em pausa");
        c.osc(10.0, &msg("/master/bpm/current", "f", json!(0.0)));
        c.osc(11.0, &msg("/master/time", "f", json!(74.0)));
        assert_eq!(c.state(11.0).map(|e| e.period), Some(0.5), "BPM 0 não troca o andamento");

        c.osc(12.0, &msg("/master/beat/subdiv/4", "f", json!(0.3))); // 1,2 beat no compasso
        let e = c.state(12.0).unwrap();
        let (a, k) = e.beat.unwrap();
        assert!((a - 11.9).abs() < 1e-9 && k == 1, "{a} {k}");
        c.osc(12.4, &msg("/master/beat/subdiv/4", "f", json!(0.98)));
        c.osc(12.45, &msg("/master/beat/subdiv/4", "f", json!(0.02))); // volta do compasso
        let (a, k) = c.state(12.45).unwrap().beat.unwrap();
        assert!((a - (12.45 - 0.08 * 0.5)).abs() < 1e-9 && k == 4, "{a} {k}");
        c.osc(12.45, &msg("/master/beat/subdiv/4", "s", json!("x")));
        assert!(c.state(13.0).is_none(), "subdiv parado também para o relógio");
    }

    fn tag(code: &[u8; 4], hdr: usize, body: &[u8]) -> Vec<u8> {
        let mut t = code.to_vec();
        t.extend((hdr as u32).to_be_bytes());
        t.extend(((12 + body.len()) as u32).to_be_bytes());
        t.extend(body);
        t
    }
    fn file(tags: &[Vec<u8>]) -> Vec<u8> {
        let mut b = b"PMAI".to_vec();
        b.extend(0x1Cu32.to_be_bytes());
        let len = 0x1C + tags.iter().map(Vec::len).sum::<usize>();
        b.extend((len as u32).to_be_bytes());
        b.resize(0x1C, 0);
        tags.iter().for_each(|t| b.extend(t));
        b
    }
    fn ppth_tag(p: &str) -> Vec<u8> {
        let s: Vec<u8> = p.encode_utf16().chain([0]).flat_map(u16::to_be_bytes).collect();
        let mut body = (s.len() as u32).to_be_bytes().to_vec();
        body.extend(s);
        tag(b"PPTH", 0x10, &body)
    }
    /// grade de `n` beats a 120 BPM a partir de 0,1 s
    fn pqtz_tag(n: u32) -> Vec<u8> {
        let mut body = vec![0; 8];
        body.extend(n.to_be_bytes());
        for i in 0..n {
            body.extend(((i % 4 + 1) as u16).to_be_bytes());
            body.extend(12000u16.to_be_bytes());
            body.extend((100 + i * 500).to_be_bytes());
        }
        tag(b"PQTZ", 0x18, &body)
    }
    /// PSSI com `(beat, kind, k1)` no humor `mood`; `mask` = como o Rekordbox 6+ grava
    fn pssi_tag(mood: u16, end: u16, ps: &[(u16, u16, u8)], mask: bool) -> Vec<u8> {
        let n = ps.len();
        let mut t = b"PSSI".to_vec();
        t.extend(0x20u32.to_be_bytes());
        t.extend(((0x20 + n * 24) as u32).to_be_bytes());
        t.extend(24u32.to_be_bytes());
        t.extend((n as u16).to_be_bytes());
        t.extend(mood.to_be_bytes());
        t.extend([0; 6]);
        t.extend(end.to_be_bytes());
        t.extend([0, 0, 1, 0]);
        for (i, &(beat, kind, k1)) in ps.iter().enumerate() {
            let mut e = [0u8; 24];
            e[0..2].copy_from_slice(&((i + 1) as u16).to_be_bytes());
            e[2..4].copy_from_slice(&beat.to_be_bytes());
            e[4..6].copy_from_slice(&kind.to_be_bytes());
            e[7] = k1;
            t.extend(e);
        }
        if mask {
            for (i, b) in t[0x12..].iter_mut().enumerate() {
                *b ^= MASK[i % 19].wrapping_add(n as u8);
            }
        }
        t
    }

    #[test]
    fn tags_e_ppth_com_acento() {
        let b = file(&[ppth_tag("C:/Músicas/psy set/peyote.mp3"), pqtz_tag(4)]);
        let ts = tags(&b).unwrap();
        assert_eq!(ts.len(), 2);
        assert_eq!(ppth(find(&ts, b"PPTH").unwrap()).unwrap(), "C:/Músicas/psy set/peyote.mp3");
        assert_eq!(pqtz(find(&ts, b"PQTZ").unwrap()).unwrap(), vec![0.1, 0.6, 1.1, 1.6]);
    }

    #[test]
    fn arquivo_ruim_da_erro_sem_panico() {
        assert!(tags(b"RIFF....").is_err());
        let mut b = file(&[pqtz_tag(4)]);
        b.truncate(b.len() - 3);
        assert!(tags(&b).unwrap_err().contains("cortada"));
        // len_tag menor que o cabeçalho: não anda para trás nem fica em laço
        let mut b = file(&[pqtz_tag(1)]);
        b[0x1C + 8..0x1C + 12].copy_from_slice(&4u32.to_be_bytes());
        assert!(tags(&b).is_err());
        // PQTZ dizendo ter mais beats do que traz
        let mut t = pqtz_tag(2);
        t[0x14..0x18].copy_from_slice(&9u32.to_be_bytes());
        assert!(pqtz(&t).is_err());
        let mut w = tag(b"PWV7", 0x18, &[0, 0, 0, 3, 0, 0, 0, 10, 0, 0, 0, 0, 1, 2, 3]);
        assert!(pwv7(&w).unwrap_err().contains("cortado"));
        w[0x0F] = 2;
        assert!(pwv7(&w).unwrap_err().contains("2 bytes"));
    }

    #[test]
    fn pwv7_reamostra_para_20_ms_por_banda() {
        // 7 entradas (médio, agudo, grave) a 150/s → 3 blocos de 20 ms (o último incompleto), máximo de cada
        let mut body = vec![0, 0, 0, 3, 0, 0, 0, 7, 0, 0x96, 0, 0];
        for e in [[1, 9, 50], [4, 2, 60], [2, 3, 40], [8, 0, 1], [0, 0, 0], [0, 5, 0], [3, 3, 3]] {
            body.extend(e);
        }
        let w = pwv7(&tag(b"PWV7", 0x18, &body)).unwrap();
        assert_eq!(w, Wave { mid: vec![4, 8, 3], high: vec![9, 5, 3], low: vec![60, 1, 3] });
    }

    #[test]
    fn pssi_com_e_sem_mascara() {
        let beats: Vec<f64> = (0..200).map(|i| 0.1 + i as f64 * 0.5).collect();
        let ps = [(1, 1, 1), (33, 2, 0), (65, 5, 1), (129, 3, 0), (161, 6, 0)];
        for mask in [false, true] {
            let got = pssi(&pssi_tag(1, 193, &ps, mask), &beats).unwrap();
            let names: Vec<_> = got.iter().map(|p| (p.group, p.label.as_str(), p.t, p.end)).collect();
            assert_eq!(
                names,
                vec![
                    ("intro", "Intro 1", 0.1, 16.1),
                    ("up", "Up 1", 16.1, 32.1),
                    ("chorus", "Chorus 1", 32.1, 64.1),
                    ("down", "Down", 64.1, 80.1),
                    ("outro", "Outro 2", 80.1, 96.1),
                ],
                "mask={mask}"
            );
        }
        // humor mid: Verse n e Bridge
        let mid = pssi(&pssi_tag(2, 0, &[(1, 1, 0), (17, 3, 0), (33, 8, 0)], true), &beats).unwrap();
        assert_eq!(mid.iter().map(|p| p.label.as_str()).collect::<Vec<_>>(), ["Intro", "Verse 2", "Bridge"]);
        assert_eq!(mid[2].end, *beats.last().unwrap(), "end_beat 0: a última frase vai até o fim da grade");
        // beat fora da grade ou fora de ordem: ilegível, nunca pânico
        assert!(pssi(&pssi_tag(1, 0, &[(1, 1, 0), (900, 2, 0)], true), &beats).is_err());
        assert!(pssi(&pssi_tag(1, 0, &[(40, 1, 0), (20, 2, 0)], false), &beats).is_err());
        let mut cut = pssi_tag(1, 0, &ps, true);
        cut.truncate(0x30);
        assert!(pssi(&cut, &beats).is_err());
    }

    #[test]
    fn acha_a_pasta_pelo_caminho_do_audio() {
        let root = std::env::temp_dir().join(format!("dk-usbanlz-{}", std::process::id()));
        let dir = root.join("P016").join("0000875E");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::create_dir_all(root.join("P01A").join("vazia")).unwrap();
        std::fs::write(dir.join("ANLZ0000.DAT"), file(&[ppth_tag("C:/Users/dj/Músicas/Peyote.mp3"), pqtz_tag(200)])).unwrap();
        let mut wv = vec![0, 0, 0, 3, 0, 0, 0, 3, 0, 0x96, 0, 0];
        wv.extend([10, 20, 30, 11, 21, 31, 12, 22, 32]);
        std::fs::write(dir.join("ANLZ0000.EXT"), file(&[pssi_tag(1, 65, &[(1, 1, 1), (33, 5, 1)], true)])).unwrap();
        std::fs::write(dir.join("ANLZ0000.2EX"), file(&[tag(b"PWV7", 0x18, &wv)])).unwrap();

        // o XML traz o caminho com barra invertida e outra caixa
        let a = for_track(&root, r"c:\users\DJ\Músicas\Peyote.mp3").unwrap().unwrap();
        assert_eq!(a.wave.unwrap(), Wave { mid: vec![12], high: vec![22], low: vec![32] });
        assert_eq!(a.phrases.iter().map(|p| p.label.as_str()).collect::<Vec<_>>(), ["Intro 1", "Chorus 1"]);
        assert_eq!(for_track(&root, r"C:\outra.mp3").unwrap(), None);
        std::fs::remove_dir_all(&root).unwrap();
    }
}
