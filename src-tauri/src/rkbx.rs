//! rkbx_link embutido (`rkbx/` nos recursos do app; GPL-3.0, github.com/grufkork/rkbx_link): o programa que lê o deck
//! master na memória do Rekordbox e manda OSC. Aqui só o processo: escolhe a versão do Rekordbox, escreve o `config`
//! numa pasta nossa, abre escondido, guarda as últimas linhas e garante que ele morre com o app.

use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};

const KEEP: usize = 20; // linhas do rkbx_link que o status mostra (um erro de leitura usa 8)

/// `config` do rkbx_link: só OSC, só o deck master, para a porta do servidor do app. Porta de origem 0 = qualquer livre.
/// ponytail: 2 decks fixos (com deck a mais que os do Rekordbox ele falha); virar ajuste quando alguém usar 4.
pub fn config_text(version: &str, port: u16) -> String {
    format!(
        "# Gerado pelo DoubleK Visuals a cada início: mudanças aqui se perdem.
app.licensekey evaluation
app.auto_update false
app.debug false
keeper.rekordbox_version {version}
keeper.update_rate 120
keeper.slow_update_every_nth 10
keeper.delay_compensation 0
keeper.keep_warm true
keeper.decks 2
link.enabled false
display.enabled false
file.enabled false
setlist.enabled false
sacn.enabled false
osc.enabled true
osc.source 127.0.0.1:0
osc.destination 127.0.0.1:{port}
osc.send_every_nth 2
osc.phrase_output_format int
osc.trigger_autorelease false
osc.msg.master/time true
osc.msg.master/phrase false
osc.msg.n/time false
osc.msg.n/phrase false
osc.msg.master/beat/subdiv
osc.msg.master/beat/trigger
osc.msg.n/beat/subdiv
osc.msg.n/beat/trigger
"
    )
}

/// "6.8.8" → [6, 8, 8]; None = não é versão.
fn ver(s: &str) -> Option<Vec<u32>> {
    let v: Vec<u32> = s.split('.').map(|p| p.parse().ok()).collect::<Option<_>>()?;
    (v.len() >= 3).then_some(v)
}

/// Versões do arquivo `offsets`: a linha que é só uma versão abre cada bloco.
pub fn supported(offsets: &str) -> Vec<String> {
    offsets.lines().map(str::trim).filter(|l| ver(l).is_some()).map(String::from).collect()
}

/// Versões do Rekordbox instaladas: pastas `rekordbox X.Y.Z` (6 em `Pioneer`, 7 em `rekordbox`).
/// ponytail: só a pasta padrão de programas; ler o registro quando alguém instalar em outro disco.
pub fn installed(programs: &Path) -> Vec<String> {
    ["Pioneer", "rekordbox"]
        .iter()
        .filter_map(|d| std::fs::read_dir(programs.join(d)).ok())
        .flat_map(|d| d.flatten())
        .filter_map(|e| e.file_name().to_str()?.strip_prefix("rekordbox ").filter(|v| ver(v).is_some()).map(String::from))
        .collect()
}

/// A maior versão instalada que o rkbx_link sabe ler, ou o erro para o DJ.
pub fn pick_version(installed: &[String], supported: &[String]) -> Result<String, String> {
    if let Some(v) = installed.iter().filter(|v| supported.contains(v)).max_by_key(|v| ver(v)) {
        return Ok(v.clone());
    }
    let ok = supported.join(" e ");
    Err(if installed.is_empty() {
        format!("Não achei o Rekordbox instalado neste computador (versões aceitas: {ok})")
    } else {
        format!("O Rekordbox {} não é aceito pelo leitor embutido (versões aceitas: {ok})", installed.join(", "))
    })
}

/// Linha da saída do rkbx_link sem as cores ANSI; None = vazia, abertura do programa ou o "..." de cada tentativa.
pub fn clean(line: &str) -> Option<String> {
    let mut out = String::new();
    let mut it = line.chars();
    while let Some(c) = it.next() {
        if c == '\x1b' {
            it.by_ref().find(|c| c.is_ascii_alphabetic());
        } else if !c.is_control() {
            out.push(c);
        }
    }
    let t = out.trim();
    (t.starts_with('[') && !t.ends_with("]  ...")).then(|| t.to_string())
}

/// Já há um rkbx_link aberto fora do app? (dois juntos mandariam tudo em dobro)
pub fn already_open() -> bool {
    let mut c = Command::new("tasklist");
    c.args(["/FI", "IMAGENAME eq rkbx_link.exe", "/NH", "/FO", "CSV"]);
    hidden(&mut c).output().is_ok_and(|o| String::from_utf8_lossy(&o.stdout).contains("rkbx_link.exe"))
}

fn hidden(c: &mut Command) -> &mut Command {
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(c, 0x0800_0000); // CREATE_NO_WINDOW
    c
}

pub struct Reader {
    child: Child,
    lines: Arc<Mutex<VecDeque<String>>>,
    pub version: String,
    #[cfg(windows)]
    _job: std::os::windows::io::OwnedHandle, // fecha junto com o app, até se ele cair: o Windows mata o processo
}

impl Reader {
    /// Prepara `dir` (config + data/offsets) e abre o `rkbx_link.exe` de `res` nela.
    pub fn start(res: &Path, dir: &Path, programs: &Path, port: u16) -> Result<Reader, String> {
        let offsets = std::fs::read_to_string(res.join("offsets")).map_err(|e| format!("Faltam arquivos do leitor do Rekordbox: reinstale o DoubleK ({e})"))?;
        let version = pick_version(&installed(programs), &supported(&offsets))?;
        std::fs::create_dir_all(dir.join("data"))
            .and_then(|_| std::fs::write(dir.join("data").join("offsets"), &offsets))
            .and_then(|_| std::fs::write(dir.join("config"), config_text(&version, port)))
            .map_err(|e| format!("Não deu para preparar a pasta do leitor do Rekordbox: {e}"))?;
        Self::spawn(Command::new(res.join("rkbx_link.exe")).current_dir(dir), version)
    }

    fn spawn(cmd: &mut Command, version: String) -> Result<Reader, String> {
        // stdin fechado: nos erros ele pede Enter, e assim sai em vez de ficar parado
        let mut child = hidden(cmd)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|e| format!("Não deu para abrir o leitor do Rekordbox (o antivírus bloqueou?): {e}"))?;
        #[cfg(windows)]
        let job = match kill_with_app(&child) {
            Ok(j) => j,
            Err(e) => {
                let _ = child.kill();
                return Err(format!("Não deu para abrir o leitor do Rekordbox: {e}"));
            }
        };
        let lines = Arc::new(Mutex::new(VecDeque::new()));
        let (out, keep) = (child.stdout.take().unwrap(), lines.clone());
        std::thread::spawn(move || drain(out, &keep)); // sem ler a saída, o cano enche e ele trava
        Ok(Reader {
            child,
            lines,
            version,
            #[cfg(windows)]
            _job: job,
        })
    }

    pub fn running(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }

    pub fn lines(&self) -> Vec<String> {
        self.lines.lock().unwrap().iter().cloned().collect()
    }

    pub fn stop(mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn drain(out: impl Read, keep: &Mutex<VecDeque<String>>) {
    for raw in BufReader::new(out).split(b'\n') {
        let Ok(raw) = raw else { return };
        if let Some(l) = clean(&String::from_utf8_lossy(&raw)) {
            let mut k = keep.lock().unwrap();
            if k.len() == KEEP {
                k.pop_front();
            }
            k.push_back(l);
        }
    }
}

/// Job Object que mata o processo quando o último handle fecha: vale para fechar o app, cair e atualizar.
#[cfg(windows)]
fn kill_with_app(child: &Child) -> windows::core::Result<std::os::windows::io::OwnedHandle> {
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
    use windows::Win32::{Foundation::HANDLE, System::JobObjects::*};
    unsafe {
        let job = CreateJobObjectW(None, None)?;
        let own = OwnedHandle::from_raw_handle(job.0);
        let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        SetInformationJobObject(job, JobObjectExtendedLimitInformation, &info as *const _ as *const _, std::mem::size_of_val(&info) as u32)?;
        AssignProcessToJobObject(job, HANDLE(child.as_raw_handle()))?;
        Ok(own)
    }
}

/// Pasta de programas de 64 bits do Windows.
pub fn programs_dir() -> PathBuf {
    std::env::var_os("ProgramW6432").map_or_else(|| PathBuf::from(r"C:\Program Files"), PathBuf::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn v(s: &[&str]) -> Vec<String> {
        s.iter().map(|x| x.to_string()).collect()
    }

    #[test]
    fn offsets_embutidos_cobrem_7_2_2_e_6_8_8() {
        assert_eq!(supported(include_str!("../rkbx/offsets")), v(&["7.2.2", "6.8.8"]));
    }

    #[test]
    fn escolhe_a_versao_do_rekordbox() {
        let ok = v(&["7.2.2", "6.8.8"]);
        assert_eq!(pick_version(&v(&["6.8.8"]), &ok).unwrap(), "6.8.8");
        assert_eq!(pick_version(&v(&["7.2.2"]), &ok).unwrap(), "7.2.2");
        assert_eq!(pick_version(&v(&["6.8.8", "7.2.2", "7.10.0"]), &ok).unwrap(), "7.2.2");
        assert_eq!(pick_version(&v(&["7.2.2", "7.10.0"]), &v(&["7.2.2", "7.10.0"])).unwrap(), "7.10.0", "compara número, não texto");
        let e = pick_version(&v(&["7.3.0"]), &ok).unwrap_err();
        assert!(e.contains("7.3.0") && e.contains("7.2.2 e 6.8.8"), "{e}");
        assert!(pick_version(&[], &ok).unwrap_err().contains("Não achei"));
    }

    #[test]
    fn acha_as_pastas_do_rekordbox_6_e_7() {
        let d = std::env::temp_dir().join(format!("dk-rkbx-{}", std::process::id()));
        for p in ["Pioneer/rekordbox 6.8.8", "Pioneer/rekordbox agent", "rekordbox/rekordbox 7.2.2"] {
            std::fs::create_dir_all(d.join(p)).unwrap();
        }
        let got = installed(&d);
        std::fs::remove_dir_all(&d).unwrap();
        assert_eq!(got, v(&["6.8.8", "7.2.2"]));
        assert!(installed(&d).is_empty(), "pasta que não existe");
    }

    #[test]
    fn config_aponta_para_a_porta_do_app() {
        let c = config_text("6.8.8", 9123);
        for l in ["keeper.rekordbox_version 6.8.8", "osc.destination 127.0.0.1:9123", "osc.msg.master/time true", "osc.msg.master/phrase false", "app.auto_update false", "link.enabled false"] {
            assert!(c.lines().any(|x| x == l), "{l}");
        }
    }

    #[test]
    fn limpa_as_linhas_de_verdade_do_rkbx_link() {
        assert_eq!(clean("\x1b[0m\x1b[32m[BeatKeeper]  Connected to Rekordbox!").as_deref(), Some("[BeatKeeper]  Connected to Rekordbox!"));
        for l in ["", "=====", "\x1b[0m\x1b[37m[BeatKeeper]  ...", "Press Enter to exit...", "\x1b[0m", "\x1b"] {
            assert_eq!(clean(l), None, "{l:?}");
        }
    }

    /// O leitor morre quando o dono dos handles some (app fechado, caído ou atualizado), sem ninguém chamar `stop`.
    #[cfg(windows)]
    #[test]
    fn processo_morre_quando_o_job_fecha() {
        let mut r = Reader::spawn(Command::new("ping").args(["-n", "60", "127.0.0.1"]), "x".into()).unwrap();
        assert!(r.running());
        let Reader { mut child, _job, .. } = r;
        drop(_job);
        let t = std::time::Instant::now();
        while child.try_wait().unwrap().is_none() {
            assert!(t.elapsed().as_secs() < 5, "continuou vivo");
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
    }

    /// Com o Rekordbox aberto neste computador: abre o embutido de verdade, conecta e recebe o OSC dele.
    /// `cargo test --lib rkbx_de_verdade -- --ignored --nocapture`
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn rkbx_de_verdade() {
        let udp = std::net::UdpSocket::bind("127.0.0.1:0").unwrap();
        udp.set_read_timeout(Some(std::time::Duration::from_secs(15))).unwrap();
        let dir = std::env::temp_dir().join(format!("dk-rkbx-real-{}", std::process::id()));
        let res = Path::new(env!("CARGO_MANIFEST_DIR")).join("rkbx");
        let mut r = Reader::start(&res, &dir, &programs_dir(), udp.local_addr().unwrap().port()).unwrap();
        let mut buf = [0; 1500];
        let got = udp.recv(&mut buf);
        println!("{} · {:#?}", r.version, r.lines());
        let msgs = crate::osc::parse(&buf[..got.expect("nenhum OSC em 15 s")]).unwrap();
        println!("{msgs:?}");
        assert!(r.running() && r.lines().iter().any(|l| l.contains("Connected to Rekordbox!")));
        r.stop();
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn guarda_as_ultimas_linhas_e_percebe_que_saiu() {
        let mut r = Reader::spawn(Command::new("cmd").args(["/c", "for /L %i in (1,1,30) do @echo [App]  linha %i"]), "x".into()).unwrap();
        let t = std::time::Instant::now();
        while (r.running() || r.lines().last().map(String::as_str) != Some("[App]  linha 30")) && t.elapsed().as_secs() < 5 {
            std::thread::sleep(std::time::Duration::from_millis(20));
        }
        assert!(!r.running());
        assert_eq!(r.lines().len(), KEEP);
        assert_eq!(r.lines()[0], "[App]  linha 11");
    }
}
