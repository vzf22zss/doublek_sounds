//! Controle remoto local (DK-081): servidor HTTP/1.1 mínimo, só com a std, base para o celular (DK-082).
//! Desligado por padrão; 127.0.0.1 a menos que o operador abra para a rede. Pareamento: o app mostra um código de
//! 6 dígitos (2 min); `POST /pair` troca o código por um token que vale 12 h. A janela de controle guarda os tokens e
//! devolve com `restore` ao religar: reiniciar o app não desconecta o celular. Comandos no mesmo formato do OSC,
//! `{ addr, args }`: o mapa é o `oscToCommand` do front. O estado chega ao celular empurrado por `GET /events` (SSE).

use serde_json::{json, Value};
use std::borrow::Cow;
use std::io::{Read, Write};
use std::net::{IpAddr, SocketAddr, TcpListener, TcpStream, UdpSocket};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, AtomicUsize, Ordering::Relaxed};
use std::sync::{mpsc, Arc, Condvar, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

pub const DEFAULT_PORT: u16 = 8008;
pub const MAX_BODY: usize = 4096;
const MAX_HEAD: usize = 8192;
/// Pedidos por segundo por token (sem polling desde o SSE: sobra para faders).
pub const MAX_PER_SEC: u32 = 40;
pub const CODE_SECS: u64 = 120;
/// Quanto vale um pareamento (uma noite de show).
pub const TOKEN_SECS: u64 = 12 * 3600;
/// Celulares pareados ao mesmo tempo.
pub const MAX_CLIENTS: usize = 8;
const MAX_FAILS: u32 = 5;
const BLOCK: Duration = Duration::from_secs(60);
const MAX_CONNS: usize = 32;
/// Prazo do pedido INTEIRO (cabeçalho + corpo), não de cada leitura: quem manda 1 byte por segundo (slowloris)
/// não segura uma conexão por mais que isso.
const REQ_DEADLINE: Duration = Duration::from_secs(2);
/// Sem novidade, o stream manda `ping` neste intervalo: o celular sabe que a conexão está viva.
const PING: Duration = Duration::from_secs(2);
// tela do celular (DK-082): HTML + JS + CSS embutidos no exe, servidos como arquivos separados para a CSP ficar
// estrita (nada inline); sem framework, funciona offline
const PAGE: &str = include_str!("remote.html");
const JS: &str = include_str!("remote.js");
const CSS: &str = include_str!("remote.css");
const ICON: &[u8] = include_bytes!("../icons/128x128@2x.png");
const MANIFEST: &str = r##"{"name":"DoubleK remoto","short_name":"DoubleK","start_url":"/","display":"standalone","orientation":"any","background_color":"#0b0b10","theme_color":"#0b0b10","icons":[{"src":"/icon.png","sizes":"256x256","type":"image/png"}]}"##;

#[derive(Debug)]
pub struct Req {
    pub method: String,
    pub path: String,
    pub query: String,
    pub headers: Vec<(String, String)>, // nomes em minúsculas
    pub body: Vec<u8>,
}

impl Req {
    fn header(&self, k: &str) -> Option<&str> {
        self.headers.iter().find(|(n, _)| n == k).map(|(_, v)| v.as_str())
    }
    /// Token do `Authorization: Bearer` ou do `?t=` (o EventSource não manda cabeçalho).
    fn token(&self) -> Option<&str> {
        self.header("authorization").and_then(|h| h.strip_prefix("Bearer ")).or_else(|| self.query.split('&').find_map(|p| p.strip_prefix("t=")))
    }
}

fn find(b: &[u8], pat: &[u8]) -> Option<usize> {
    b.windows(pat.len()).position(|w| w == pat)
}

/// Lê um pedido HTTP/1.x: cabeçalho até 8 KB, corpo até 4 KB por Content-Length (sem chunked).
/// Erro = (status HTTP, motivo). Genérico em `Read` para testar sem rede.
pub fn read_request(r: &mut impl Read) -> Result<Req, (u16, &'static str)> {
    let (mut buf, mut chunk) = (Vec::with_capacity(1024), [0u8; 1024]);
    let head_end = loop {
        if let Some(i) = find(&buf, b"\r\n\r\n") {
            break i;
        }
        if buf.len() > MAX_HEAD {
            return Err((431, "cabeçalho grande demais"));
        }
        let n = r.read(&mut chunk).map_err(|_| (408, "pedido incompleto (tempo esgotado)"))?;
        if n == 0 {
            return Err((400, "pedido cortado"));
        }
        buf.extend_from_slice(&chunk[..n]);
    };
    if head_end > MAX_HEAD {
        return Err((431, "cabeçalho grande demais"));
    }
    let head = std::str::from_utf8(&buf[..head_end]).map_err(|_| (400, "cabeçalho não é texto"))?;
    let mut lines = head.split("\r\n");
    let mut first = lines.next().unwrap_or("").split(' ');
    let (method, target) = match (first.next(), first.next(), first.next(), first.next()) {
        (Some(m), Some(p), Some(v), None) if !m.is_empty() && p.starts_with('/') && v.starts_with("HTTP/1.") => (m, p),
        _ => return Err((400, "linha de pedido inválida")),
    };
    let mut headers = vec![];
    for l in lines {
        let (k, v) = l.split_once(':').ok_or((400, "cabeçalho sem dois-pontos"))?;
        headers.push((k.trim().to_ascii_lowercase(), v.trim().to_string()));
    }
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let mut req = Req { method: method.into(), path: path.into(), query: query.into(), headers, body: vec![] };
    if req.header("transfer-encoding").is_some() {
        return Err((501, "Transfer-Encoding não suportado: mande Content-Length"));
    }
    let len = match req.header("content-length") {
        None => 0,
        Some(v) => v.parse::<usize>().map_err(|_| (400, "Content-Length inválido"))?,
    };
    if len > MAX_BODY {
        return Err((413, "corpo grande demais (máximo 4 KB)"));
    }
    let mut body = buf[head_end + 4..].to_vec();
    while body.len() < len {
        let n = r.read(&mut chunk).map_err(|_| (408, "pedido incompleto (tempo esgotado)"))?;
        if n == 0 {
            return Err((400, "corpo cortado"));
        }
        body.extend_from_slice(&chunk[..n]);
    }
    body.truncate(len);
    req.body = body;
    Ok(req)
}

pub struct Resp {
    pub status: u16,
    pub ctype: &'static str,
    pub body: Cow<'static, [u8]>,
}

impl Resp {
    fn json(status: u16, v: Value) -> Resp {
        Resp { status, ctype: "application/json", body: v.to_string().into_bytes().into() }
    }
    fn err(status: u16, msg: &str) -> Resp {
        Resp::json(status, json!({ "error": msg }))
    }
    fn file(ctype: &'static str, body: &'static [u8]) -> Resp {
        Resp { status: 200, ctype, body: body.into() }
    }
    pub fn text(&self) -> &str {
        std::str::from_utf8(&self.body).unwrap_or("")
    }
    fn bytes(&self) -> Vec<u8> {
        let reason = match self.status {
            200 => "OK", 400 => "Bad Request", 401 => "Unauthorized", 403 => "Forbidden", 404 => "Not Found",
            405 => "Method Not Allowed", 408 => "Request Timeout", 413 => "Payload Too Large", 429 => "Too Many Requests",
            431 => "Request Header Fields Too Large", 501 => "Not Implemented", _ => "Error",
        };
        let charset = if self.ctype.starts_with("image/") { "" } else { "; charset=utf-8" };
        // sem Access-Control-Allow-*: navegador de outra origem não lê nada e não passa do preflight (OPTIONS = 405)
        let mut out = format!(
            "HTTP/1.1 {} {reason}\r\nContent-Type: {}{charset}\r\nContent-Length: {}\r\nConnection: close\r\n\
             Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\n\
             Content-Security-Policy: {CSP}\r\n\r\n",
            self.status, self.ctype, self.body.len()
        )
        .into_bytes();
        out.extend_from_slice(&self.body);
        out
    }
}

/// Só arquivos deste servidor, nada inline, sem frames, sem formulário para fora.
const CSP: &str = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/// O que a conexão faz: responde uma vez, ou vira stream de eventos do cliente (`gen` = qual stream dele vale).
pub enum Reply {
    Resp(Resp),
    Stream { token: String, gen: u64 },
}

/// O que a janela de controle precisa saber. `Cmd` = `{ addr, args, client }`.
pub enum Event {
    Cmd(Value),
    Paired(String),
    Revoked,
}

#[derive(Default)]
struct Pairing {
    code: Option<(String, Instant)>,
    fails: u32,
    blocked_until: Option<Instant>,
}

struct Client {
    token: String,
    name: String,
    exp: u64, // hora Unix (s) em que o pareamento vence
    window: Instant,
    count: u32,
    gen: u64,      // stream atual; um novo derruba o anterior
    seen: Instant, // último pedido ou evento entregue
}

/// Estado e esquema da tela do celular, com versões: cada stream manda o que mudou desde a última vez.
#[derive(Default)]
struct Feed {
    state: Value,
    schema: Value,
    sv: u64,
    kv: u64,
}

/// Estado do servidor (pareamento, tokens, estado do show) e as rotas. Sem rede: os testes chamam `handle` direto.
pub struct Shared {
    pair: Mutex<Pairing>,
    clients: Mutex<Vec<Client>>,
    feed: Mutex<Feed>,
    changed: Condvar, // estado/esquema novo, revogação ou stop: acorda os streams
    stopped: AtomicBool,
    pub received: AtomicU64,
    pub rejected: AtomicU64,
    next: AtomicU32,
    on_event: Box<dyn Fn(Event) + Send + Sync>,
}

/// Bytes do gerador do sistema (BCryptGenRandom no Windows; /dev/urandom fora dele).
fn random(buf: &mut [u8]) {
    #[cfg(windows)]
    {
        #[link(name = "bcrypt")]
        extern "system" {
            fn BCryptGenRandom(alg: *mut std::ffi::c_void, buf: *mut u8, len: u32, flags: u32) -> i32;
        }
        const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 2;
        // SAFETY: buffer válido de `len` bytes; sem handle de algoritmo com a flag do RNG do sistema
        let st = unsafe { BCryptGenRandom(std::ptr::null_mut(), buf.as_mut_ptr(), buf.len() as u32, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
        assert!(st == 0, "BCryptGenRandom falhou ({st})");
    }
    #[cfg(not(windows))]
    std::fs::File::open("/dev/urandom").and_then(|mut f| f.read_exact(buf)).expect("/dev/urandom");
}

/// Comparação em tempo constante (código e token).
fn same(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0, |x, (p, q)| x | (p ^ q)) == 0
}

fn now_unix() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

/// Host precisa ser um IP (ou localhost): página de outro domínio apontado para cá (DNS rebinding) é recusada.
fn host_ok(h: &str) -> bool {
    let name = if let Some(rest) = h.strip_prefix('[') { rest.split(']').next().unwrap_or("") } else { h.rsplit_once(':').map_or(h, |(n, _)| n) };
    name == "localhost" || name.parse::<IpAddr>().is_ok()
}

/// Host e Origin de quem pede (vale para todas as rotas).
fn guard(req: &Req) -> Result<(), Resp> {
    let host = req.header("host").unwrap_or("");
    if !host_ok(host) {
        return Err(Resp::err(403, "Host inválido: use o IP do computador"));
    }
    if req.header("origin").is_some_and(|o| o != format!("http://{host}")) {
        return Err(Resp::err(403, "origem não permitida"));
    }
    Ok(())
}

impl Shared {
    pub fn new(on_event: impl Fn(Event) + Send + Sync + 'static) -> Shared {
        Shared {
            pair: Mutex::default(),
            clients: Mutex::default(),
            feed: Mutex::new(Feed { state: json!({}), schema: json!({}), ..Default::default() }),
            changed: Condvar::new(),
            stopped: AtomicBool::new(false),
            received: AtomicU64::new(0),
            rejected: AtomicU64::new(0),
            next: AtomicU32::new(1),
            on_event: Box::new(on_event),
        }
    }

    /// Código novo de 6 dígitos, válido por 2 min e de uso único. Gerar de novo zera as tentativas e o bloqueio.
    pub fn pair_code(&self) -> String {
        let mut b = [0u8; 4];
        random(&mut b);
        let code = format!("{:06}", u32::from_le_bytes(b) % 1_000_000);
        *self.pair.lock().unwrap() = Pairing { code: Some((code.clone(), Instant::now())), ..Default::default() };
        code
    }

    /// Desconecta todos os clientes (os tokens deixam de valer na hora; os streams recebem `bye`).
    pub fn revoke_all(&self) {
        self.clients.lock().unwrap().clear();
        self.changed.notify_all();
        (self.on_event)(Event::Revoked);
    }

    /// Desconecta um cliente pelo nome. false = não existe.
    pub fn revoke(&self, name: &str) -> bool {
        let mut cs = self.clients.lock().unwrap();
        let n = cs.len();
        cs.retain(|c| c.name != name);
        let gone = cs.len() < n;
        drop(cs);
        if gone {
            self.changed.notify_all();
            (self.on_event)(Event::Revoked);
        }
        gone
    }

    /// Clientes válidos (os vencidos saem aqui).
    fn live(&self) -> std::sync::MutexGuard<'_, Vec<Client>> {
        let mut cs = self.clients.lock().unwrap();
        let now = now_unix();
        cs.retain(|c| c.exp > now);
        cs
    }

    pub fn clients(&self) -> usize {
        self.live().len()
    }

    /// Para a tela do app: nome, vencimento (hora Unix) e se falou com o servidor nos últimos 5 s. Sem token.
    pub fn list(&self) -> Vec<Value> {
        self.live().iter().map(|c| json!({ "name": c.name, "exp": c.exp, "online": c.seen.elapsed() < Duration::from_secs(5) })).collect()
    }

    /// Para a janela de controle guardar e devolver em `restore` (reiniciar o app não desconecta ninguém).
    pub fn tokens(&self) -> Value {
        Value::Array(self.live().iter().map(|c| json!({ "token": c.token, "name": c.name, "exp": c.exp })).collect())
    }

    /// Recoloca pareamentos guardados: só token de 64 hex, nome curto, não vencido, sem repetir, até MAX_CLIENTS.
    pub fn restore(&self, saved: &Value) {
        let now = now_unix();
        let mut cs = self.live();
        for v in saved.as_array().into_iter().flatten() {
            let (Some(token), Some(name), Some(exp)) = (v["token"].as_str(), v["name"].as_str(), v["exp"].as_u64()) else { continue };
            let ok = token.len() == 64 && token.bytes().all(|b| b.is_ascii_hexdigit()) && name.len() <= 64 && exp > now && exp <= now + TOKEN_SECS;
            if !ok || cs.len() >= MAX_CLIENTS || cs.iter().any(|c| c.token == token || c.name == name) {
                continue;
            }
            // "celular N (IP)": o próximo número continua depois dos restaurados (nomes não repetem)
            if let Some(n) = name.strip_prefix("celular ").and_then(|r| r.split(' ').next()).and_then(|n| n.parse::<u32>().ok()) {
                self.next.fetch_max(n.saturating_add(1), Relaxed);
            }
            cs.push(Client { token: token.into(), name: name.into(), exp, window: Instant::now(), count: 0, gen: 0, seen: Instant::now().checked_sub(Duration::from_secs(60)).unwrap_or_else(Instant::now) });
        }
    }

    /// O que `GET /state` devolve e o stream empurra; a janela de controle manda quando muda.
    pub fn set_state(&self, v: Value) {
        let mut f = self.feed.lock().unwrap();
        if f.state != v {
            (f.state, f.sv) = (v, f.sv + 1);
            self.changed.notify_all();
        }
    }

    /// Como a tela do celular se monta (abas, seções, controles); vem do front, uma vez.
    pub fn set_schema(&self, v: Value) {
        let mut f = self.feed.lock().unwrap();
        if f.schema != v {
            (f.schema, f.kv) = (v, f.kv + 1);
            self.changed.notify_all();
        }
    }

    pub fn handle(&self, req: &Req, peer: IpAddr) -> Resp {
        let r = self.route(req, peer);
        if r.status >= 400 {
            self.rejected.fetch_add(1, Relaxed);
        }
        r
    }

    /// Como `handle`, mas `GET /events` com token válido vira stream.
    pub fn reply(&self, req: &Req, peer: IpAddr) -> Reply {
        if !(req.method == "GET" && req.path == "/events") {
            return Reply::Resp(self.handle(req, peer));
        }
        if let Err(r) = guard(req).and_then(|_| self.auth(req)) {
            self.rejected.fetch_add(1, Relaxed);
            return Reply::Resp(r);
        }
        let token = req.token().unwrap_or("").to_string();
        let gen = {
            let mut cs = self.clients.lock().unwrap();
            let Some(c) = cs.iter_mut().find(|c| same(&c.token, &token)) else { return Reply::Resp(Resp::err(401, "desconectado pelo app")) };
            c.gen += 1;
            c.gen
        };
        self.changed.notify_all(); // o stream anterior deste cliente sai já
        Reply::Stream { token, gen }
    }

    fn route(&self, req: &Req, peer: IpAddr) -> Resp {
        if let Err(r) = guard(req) {
            return r;
        }
        match (req.method.as_str(), req.path.as_str()) {
            ("GET", "/") => Resp::file("text/html", PAGE.as_bytes()),
            ("GET", "/app.js") => Resp::file("text/javascript", JS.as_bytes()),
            ("GET", "/app.css") => Resp::file("text/css", CSS.as_bytes()),
            ("GET", "/icon.png") => Resp::file("image/png", ICON),
            ("GET", "/manifest.webmanifest") => Resp::file("application/manifest+json", MANIFEST.as_bytes()),
            ("POST", "/pair") => self.pair(req, peer),
            ("POST", "/cmd") => match self.auth(req) {
                Ok(client) => self.cmd(req, client),
                Err(r) => r,
            },
            ("GET", "/state") => match self.auth(req) {
                Ok(_) => Resp::json(200, self.feed.lock().unwrap().state.clone()),
                Err(r) => r,
            },
            ("GET", "/events") => Resp::err(400, "abra com EventSource"), // o stream sai em `reply`
            (_, "/" | "/app.js" | "/app.css" | "/icon.png" | "/manifest.webmanifest" | "/pair" | "/cmd" | "/state" | "/events") => Resp::err(405, "método não permitido"),
            _ => Resp::err(404, "não encontrado"),
        }
    }

    fn pair(&self, req: &Req, peer: IpAddr) -> Resp {
        let code = serde_json::from_slice::<Value>(&req.body).ok().and_then(|v| match v.get("code")? {
            Value::String(s) => Some(s.clone()),
            Value::Number(n) => n.as_u64().map(|n| format!("{n:06}")),
            _ => None,
        });
        let Some(code) = code else { return Resp::err(400, "mande {\"code\":\"123456\"}") };
        if self.clients() >= MAX_CLIENTS {
            return Resp::err(403, "já há 8 celulares pareados: desconecte um no app");
        }
        let now = Instant::now();
        {
            let mut p = self.pair.lock().unwrap();
            if p.blocked_until.is_some_and(|t| now < t) {
                return Resp::err(429, "muitas tentativas: espere 1 minuto");
            }
            let ok = matches!(&p.code, Some((c, at)) if now.duration_since(*at).as_secs() < CODE_SECS && same(c, &code));
            if !ok {
                p.fails += 1;
                if p.fails >= MAX_FAILS {
                    (p.fails, p.blocked_until) = (0, Some(now + BLOCK));
                    return Resp::err(429, "muitas tentativas: espere 1 minuto");
                }
                return Resp::err(401, "código errado ou vencido");
            }
            *p = Pairing::default(); // uso único
        }
        let mut t = [0u8; 32];
        random(&mut t);
        let token: String = t.iter().map(|b| format!("{b:02x}")).collect();
        let name = format!("celular {} ({peer})", self.next.fetch_add(1, Relaxed));
        let exp = now_unix() + TOKEN_SECS;
        self.clients.lock().unwrap().push(Client { token: token.clone(), name: name.clone(), exp, window: now, count: 0, gen: 0, seen: now });
        (self.on_event)(Event::Paired(name.clone()));
        Resp::json(200, json!({ "token": token, "client": name, "exp": exp }))
    }

    /// Token válido e não vencido + limite de taxa por token → nome do cliente.
    fn auth(&self, req: &Req) -> Result<String, Resp> {
        let t = req.token().ok_or_else(|| Resp::err(401, "sem token: pareie primeiro"))?;
        let mut cs = self.clients.lock().unwrap();
        let i = cs.iter().position(|c| same(&c.token, t)).ok_or_else(|| Resp::err(401, "token inválido ou desconectado"))?;
        if cs[i].exp <= now_unix() {
            cs.remove(i);
            return Err(Resp::err(401, "pareamento venceu (12 h): pareie de novo"));
        }
        let c = &mut cs[i];
        if c.window.elapsed() >= Duration::from_secs(1) {
            (c.window, c.count) = (Instant::now(), 0);
        }
        if c.count >= MAX_PER_SEC {
            return Err(Resp::err(429, "devagar: mais de 40 pedidos por segundo"));
        }
        c.count += 1;
        c.seen = Instant::now();
        Ok(c.name.clone())
    }

    /// O stream (`token`, `gen`) ainda vale? Err = motivo do `bye`.
    fn stream_ok(&self, token: &str, gen: u64) -> Result<(), &'static str> {
        if self.stopped.load(Relaxed) {
            return Err("serviço desligado no app");
        }
        let mut cs = self.clients.lock().unwrap();
        let c = cs.iter_mut().find(|c| same(&c.token, token)).ok_or("desconectado pelo app")?;
        if c.exp <= now_unix() {
            return Err("pareamento venceu (12 h): pareie de novo");
        }
        if c.gen != gen {
            return Err("outra conexão deste celular assumiu");
        }
        c.seen = Instant::now();
        Ok(())
    }

    /// Só a forma (endereço texto, até 16 argumentos `{t,v}` de tipo OSC); o resto quem confere é o `oscToCommand`.
    fn cmd(&self, req: &Req, client: String) -> Resp {
        let v: Value = match serde_json::from_slice(&req.body) {
            Ok(v) => v,
            Err(_) => return Resp::err(400, "corpo precisa ser JSON {addr, args}"),
        };
        let addr = v.get("addr").and_then(Value::as_str).filter(|a| a.starts_with('/') && a.len() <= 256);
        let args = v.get("args").cloned().unwrap_or(json!([]));
        let args_ok = args.as_array().is_some_and(|a| {
            a.len() <= 16 && a.iter().all(|x| x.get("t").and_then(Value::as_str).is_some_and(|t| matches!(t, "i" | "f" | "s" | "b" | "T" | "F")))
        });
        let Some(addr) = addr.filter(|_| args_ok) else { return Resp::err(400, "addr precisa começar com / e args ser lista de {t, v}") };
        self.received.fetch_add(1, Relaxed);
        (self.on_event)(Event::Cmd(json!({ "addr": addr, "args": args, "client": client })));
        Resp::json(200, json!({ "ok": true }))
    }
}

/// Eventos para o celular até o stream deixar de valer (revogado, vencido, outro stream do mesmo token, stop) ou a
/// escrita falhar (celular sumiu: o prazo de escrita é 3 s). Genérico em `Write` para testar sem rede.
pub fn stream(w: &mut impl Write, sh: &Shared, token: &str, gen: u64) {
    let head = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nConnection: close\r\nCache-Control: no-store\r\n\
         X-Content-Type-Options: nosniff\r\nContent-Security-Policy: {CSP}\r\n\r\nretry: 1000\n\n"
    );
    if w.write_all(head.as_bytes()).and_then(|_| w.flush()).is_err() {
        return;
    }
    let (mut sv, mut kv) = (u64::MAX, u64::MAX); // o 1º envio leva esquema e estado
    loop {
        if let Err(why) = sh.stream_ok(token, gen) {
            let _ = w.write_all(format!("event: bye\ndata: {}\n\n", json!(why)).as_bytes()).and_then(|_| w.flush());
            return;
        }
        let msg = {
            let mut f = sh.feed.lock().unwrap();
            let mut timed_out = false;
            if f.sv == sv && f.kv == kv {
                let (g, t) = sh.changed.wait_timeout(f, PING).unwrap();
                (f, timed_out) = (g, t.timed_out());
            }
            let mut out = String::new();
            if f.kv != kv {
                kv = f.kv;
                out += &format!("event: schema\ndata: {}\n\n", f.schema);
            }
            if f.sv != sv {
                sv = f.sv;
                out += &format!("event: state\ndata: {}\n\n", f.state);
            }
            if out.is_empty() && timed_out {
                out += "event: ping\ndata: {}\n\n";
            }
            out
        };
        // acordou sem novidade (revogação, stop, stream novo): volta ao topo e confere antes de escrever
        if !msg.is_empty() && w.write_all(msg.as_bytes()).and_then(|_| w.flush()).is_err() {
            return;
        }
    }
}

pub struct Server {
    pub addr: SocketAddr,
    pub shared: Arc<Shared>,
    stop: Arc<AtomicBool>,
    closed: mpsc::Receiver<()>, // a thread avisa depois de soltar a porta
}

impl Server {
    /// Para de aceitar e solta a porta (até ~50 ms). Os streams recebem `bye` e saem; as conexões em curso
    /// terminam sozinhas no prazo delas.
    /// No Windows a saída de uma thread disputa uma trava do sistema com as threads que nascem e morrem ao lado; com a
    /// CPU cheia, esperar o `join` chegou a levar segundos. Por isso o `stop` espera só o aviso de "porta fechada".
    pub fn stop(self) {
        self.stop.store(true, Relaxed);
        self.shared.stopped.store(true, Relaxed);
        self.shared.changed.notify_all();
        let _ = self.closed.recv(); // Err = a thread caiu antes de avisar: a porta também já foi solta
    }
}

/// Leitor com prazo total: cada `read` espera só o que sobra do prazo.
struct Deadline<'a> {
    s: &'a TcpStream,
    until: Instant,
}

impl Read for Deadline<'_> {
    fn read(&mut self, b: &mut [u8]) -> std::io::Result<usize> {
        let left = self.until.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Err(std::io::ErrorKind::TimedOut.into());
        }
        self.s.set_read_timeout(Some(left))?;
        (&*self.s).read(b)
    }
}

fn serve_conn(mut s: TcpStream, peer: SocketAddr, sh: &Shared) {
    let _ = s.set_nonblocking(false);
    let _ = s.set_write_timeout(Some(Duration::from_secs(3)));
    let reply = match read_request(&mut Deadline { s: &s, until: Instant::now() + REQ_DEADLINE }) {
        Ok(req) => sh.reply(&req, peer.ip()),
        Err((status, msg)) => {
            sh.rejected.fetch_add(1, Relaxed);
            Reply::Resp(Resp::err(status, msg))
        }
    };
    let resp = match reply {
        Reply::Resp(r) => r,
        Reply::Stream { token, gen } => {
            let _ = s.set_nodelay(true);
            stream(&mut s, sh, &token, gen);
            let _ = s.shutdown(std::net::Shutdown::Both);
            return;
        }
    };
    let _ = s.write_all(&resp.bytes());
    // fecha devagar: lê o que sobrou (ex.: corpo de um 413) para o Windows não mandar RST e engolir a resposta
    let _ = s.shutdown(std::net::Shutdown::Write);
    let drain = Deadline { s: &s, until: Instant::now() + Duration::from_millis(300) }; // com prazo: nada de segurar aqui
    let _ = std::io::copy(&mut drain.take(64 * 1024), &mut std::io::sink());
}

/// Abre a porta já (mesmas mensagens do OSC) e atende numa thread própria; cada conexão numa thread curta
/// (até 32 ao mesmo tempo, 2 s para o pedido inteiro), uma resposta por conexão — menos o stream de eventos, que
/// fica aberto (um por celular).
pub fn serve(bind: SocketAddr, on_event: impl Fn(Event) + Send + Sync + 'static) -> Result<Server, String> {
    let l = TcpListener::bind(bind).map_err(|e| crate::osc::bind_error(bind, e))?;
    l.set_nonblocking(true).map_err(|e| e.to_string())?;
    let addr = l.local_addr().map_err(|e| e.to_string())?;
    let (shared, stop) = (Arc::new(Shared::new(on_event)), Arc::new(AtomicBool::new(false)));
    let (sh, sp, conns) = (shared.clone(), stop.clone(), Arc::new(AtomicUsize::new(0)));
    let (done, closed) = mpsc::channel();
    std::thread::spawn(move || {
        while !sp.load(Relaxed) {
            if conns.load(Relaxed) >= MAX_CONNS {
                // lotado: não aceita. Quem chega espera na fila do sistema, na ordem, e entra quando uma vaga abre
                // (no máximo REQ_DEADLINE) — em vez de ser derrubado enquanto conexões lentas ocupam tudo
                std::thread::sleep(Duration::from_millis(10));
                continue;
            }
            match l.accept() {
                Ok((s, peer)) => {
                    conns.fetch_add(1, Relaxed);
                    let (sh, conns) = (sh.clone(), conns.clone());
                    std::thread::spawn(move || {
                        serve_conn(s, peer, &sh);
                        conns.fetch_sub(1, Relaxed);
                    });
                }
                Err(_) => std::thread::sleep(Duration::from_millis(20)), // WouldBlock: ninguém conectando
            }
        }
        drop(l);
        let _ = done.send(());
    });
    Ok(Server { addr, shared, stop, closed })
}

/// IP desta máquina na rede local (para mostrar `http://IP:porta`). UDP `connect` não manda nada pela rede.
pub fn lan_ip() -> Option<IpAddr> {
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("8.8.8.8:80").ok()?;
    s.local_addr().ok().map(|a| a.ip()).filter(|ip| !ip.is_unspecified())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;

    /// Leitor que entrega 1 byte por vez (pedido picado pela rede).
    struct Drip<'a>(&'a [u8]);
    impl Read for Drip<'_> {
        fn read(&mut self, b: &mut [u8]) -> std::io::Result<usize> {
            let n = self.0.len().min(1).min(b.len());
            b[..n].copy_from_slice(&self.0[..n]);
            self.0 = &self.0[n..];
            Ok(n)
        }
    }
    fn rq(s: &str) -> Result<Req, (u16, &'static str)> {
        read_request(&mut s.as_bytes())
    }
    fn req(method: &str, path: &str, token: Option<&str>, body: &str) -> Req {
        let mut headers = vec![("host".to_string(), "127.0.0.1:8008".to_string())];
        if let Some(t) = token {
            headers.push(("authorization".into(), format!("Bearer {t}")));
        }
        Req { method: method.into(), path: path.into(), query: String::new(), headers, body: body.into() }
    }
    fn shared() -> (Shared, mpsc::Receiver<String>) {
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let sh = Shared::new(move |e| {
            let s = match e { Event::Cmd(v) => v.to_string(), Event::Paired(c) => format!("paired {c}"), Event::Revoked => "revoked".into() };
            let _ = tx.lock().unwrap().send(s);
        });
        (sh, rx)
    }
    const IP: IpAddr = IpAddr::V4(std::net::Ipv4Addr::LOCALHOST);
    fn pair(sh: &Shared) -> String {
        let code = sh.pair_code();
        let r = sh.handle(&req("POST", "/pair", None, &format!(r#"{{"code":"{code}"}}"#)), IP);
        assert_eq!(r.status, 200, "{}", r.text());
        serde_json::from_str::<Value>(r.text()).unwrap()["token"].as_str().unwrap().to_string()
    }

    #[test]
    fn le_pedido_http() {
        let r = rq("GET /state?x=1 HTTP/1.1\r\nHost: 127.0.0.1:8008\r\nAuthorization: Bearer abc\r\n\r\n").unwrap();
        assert_eq!((r.method.as_str(), r.path.as_str(), r.header("authorization"), r.body.len()), ("GET", "/state", Some("Bearer abc"), 0));
        let raw = "POST /cmd HTTP/1.1\r\nHOST: x\r\nContent-Length: 11\r\n\r\n{\"a\":12345}sobra";
        let r = read_request(&mut Drip(raw.as_bytes())).unwrap();
        assert_eq!((r.header("host"), r.body.as_slice()), (Some("x"), &b"{\"a\":12345}"[..]));
    }

    #[test]
    fn recusa_pedidos_ruins() {
        assert_eq!(rq("GET / HTTP/1.1\r\nHost: x\r\n").unwrap_err().0, 400); // cabeçalho cortado
        assert_eq!(rq("").unwrap_err().0, 400);
        assert_eq!(rq("POST /cmd HTTP/1.1\r\nContent-Length: 10\r\n\r\nabc").unwrap_err().0, 400); // corpo cortado
        assert_eq!(rq("GET / HTTP/2\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("GET\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("GET relativo HTTP/1.1\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("GET / HTTP/1.1 extra\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("GET / HTTP/1.1\r\nsem-dois-pontos\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("POST / HTTP/1.1\r\nContent-Length: -1\r\n\r\n").unwrap_err().0, 400);
        assert_eq!(rq("POST / HTTP/1.1\r\nContent-Length: 4097\r\n\r\n").unwrap_err().0, 413);
        assert_eq!(rq("POST / HTTP/1.1\r\nTransfer-Encoding: chunked\r\n\r\n").unwrap_err().0, 501);
        assert_eq!(rq(&format!("GET / HTTP/1.1\r\nX: {}\r\n\r\n", "a".repeat(9000))).unwrap_err().0, 431);
        assert_eq!(read_request(&mut [0xffu8, 0xfe, b'\r', b'\n', b'\r', b'\n'].as_slice()).unwrap_err().0, 400);
    }

    #[test]
    fn rotas_metodos_e_origem() {
        let (sh, _rx) = shared();
        let r = sh.handle(&req("GET", "/", None, ""), IP);
        assert!(r.status == 200 && r.ctype == "text/html" && r.text().contains(r#"src="/app.js""#) && r.text().contains(r#"href="/app.css""#));
        let js = sh.handle(&req("GET", "/app.js", None, ""), IP);
        assert!(js.status == 200 && js.ctype == "text/javascript" && js.text().contains("/doublek/v1/"));
        let css = sh.handle(&req("GET", "/app.css", None, ""), IP);
        assert!(css.status == 200 && css.ctype == "text/css");
        assert!(PAGE.len() + JS.len() + CSS.len() <= 64 * 1024, "tela do celular passou de 64 KB");
        assert!(!PAGE.contains("<script>") && !PAGE.contains("<style") && !PAGE.contains(" style=") && !PAGE.contains(" onclick"), "nada inline (CSP)");
        let raw = String::from_utf8(js.bytes()).unwrap();
        assert!(raw.contains("Content-Type: text/javascript; charset=utf-8") && raw.contains("script-src 'self'") && !raw.contains("unsafe-inline"));
        for p in ["/app.js.map", "/remote.rs", "/icon.png/x", "/../Cargo.toml", "/app.css/x", "/favicon.ico"] {
            assert_eq!(sh.handle(&req("GET", p, None, ""), IP).status, 404, "{p}");
        }
        assert_eq!(sh.handle(&req("POST", "/app.js", None, ""), IP).status, 405);
        assert_eq!(sh.handle(&req("PUT", "/", None, ""), IP).status, 405);
        assert_eq!(sh.handle(&req("GET", "/cmd", None, ""), IP).status, 405);
        assert_eq!(sh.handle(&req("OPTIONS", "/cmd", None, ""), IP).status, 405); // preflight de outra origem morre aqui
        assert_eq!(sh.handle(&req("GET", "/etc/passwd", None, ""), IP).status, 404);
        let mut r = req("GET", "/", None, "");
        r.headers[0].1 = "evil.example:8008".into();
        assert_eq!(sh.handle(&r, IP).status, 403); // DNS rebinding
        for h in ["localhost:8008", "192.168.0.10:8008", "[::1]:8008", "10.0.0.2"] {
            r.headers[0].1 = h.into();
            assert_eq!(sh.handle(&r, IP).status, 200, "{h}");
        }
        r.headers[0].1 = "127.0.0.1:8008".into();
        r.headers.push(("origin".into(), "http://evil.example".into()));
        assert_eq!(sh.handle(&r, IP).status, 403);
        r.headers.last_mut().unwrap().1 = "http://127.0.0.1:8008".into();
        assert_eq!(sh.handle(&r, IP).status, 200);
        assert!(String::from_utf8(Resp::err(401, "x").bytes()).unwrap().starts_with("HTTP/1.1 401 Unauthorized\r\n"));
        assert!(!String::from_utf8(Resp::err(200, "x").bytes()).unwrap().contains("Access-Control"));
    }

    #[test]
    fn pareamento_token_e_comando() {
        let (sh, rx) = shared();
        assert_eq!(sh.handle(&req("POST", "/cmd", None, r#"{"addr":"/doublek/v1/tap"}"#), IP).status, 401);
        assert_eq!(sh.handle(&req("POST", "/cmd", Some("ff"), r#"{"addr":"/doublek/v1/tap"}"#), IP).status, 401);
        assert_eq!(sh.handle(&req("GET", "/state", Some("ff"), ""), IP).status, 401);
        assert_eq!(sh.handle(&req("POST", "/pair", None, r#"{"code":"000000"}"#), IP).status, 401, "sem código gerado");
        let t = pair(&sh);
        assert_eq!(t.len(), 64);
        assert!(rx.try_recv().unwrap().starts_with("paired celular 1 (127.0.0.1)"));
        assert_eq!(sh.clients(), 1);
        let r = sh.handle(&req("POST", "/cmd", Some(&t), r#"{"addr":"/doublek/v1/blackout","args":[{"t":"T","v":true}]}"#), IP);
        assert_eq!(r.status, 200);
        let ev: Value = serde_json::from_str(&rx.try_recv().unwrap()).unwrap();
        assert_eq!(ev, json!({ "addr": "/doublek/v1/blackout", "args": [{ "t": "T", "v": true }], "client": "celular 1 (127.0.0.1)" }));
        for bad in ["nada", "{}", r#"{"addr":"tap"}"#, r#"{"addr":"/x","args":"T"}"#, r#"{"addr":"/x","args":[{"t":"d"}]}"#, r#"{"addr":"/x","args":[1]}"#] {
            assert_eq!(sh.handle(&req("POST", "/cmd", Some(&t), bad), IP).status, 400, "{bad}");
        }
        sh.set_state(json!({ "bpm": 145.0, "blackout": true }));
        let r = sh.handle(&req("GET", "/state", Some(&t), ""), IP);
        assert_eq!((r.status, serde_json::from_str::<Value>(r.text()).unwrap()), (200, json!({ "bpm": 145.0, "blackout": true })));
        assert_eq!(sh.received.load(Relaxed), 1);
        // código é de uso único; outro celular precisa de código novo
        let t2 = pair(&sh);
        assert_ne!(t, t2);
        assert_eq!(sh.clients(), 2);
        sh.revoke_all();
        assert_eq!(sh.clients(), 0);
        assert_eq!(sh.handle(&req("GET", "/state", Some(&t), ""), IP).status, 401);
        assert!(rx.try_iter().any(|e| e == "revoked"));
    }

    #[test]
    fn codigo_bloqueia_vence_e_limita_taxa() {
        let (sh, _rx) = shared();
        let code = sh.pair_code();
        let wrong = format!(r#"{{"code":"{:06}"}}"#, (code.parse::<u32>().unwrap() + 1) % 1_000_000);
        for _ in 0..MAX_FAILS - 1 {
            assert_eq!(sh.handle(&req("POST", "/pair", None, &wrong), IP).status, 401);
        }
        assert_eq!(sh.handle(&req("POST", "/pair", None, &wrong), IP).status, 429); // 5ª: bloqueia
        let right = format!(r#"{{"code":"{code}"}}"#);
        assert_eq!(sh.handle(&req("POST", "/pair", None, &right), IP).status, 429, "bloqueado mesmo com o código certo");
        assert_eq!(sh.handle(&req("POST", "/pair", None, "{}"), IP).status, 400);
        // código vencido (2 min)
        let code = sh.pair_code();
        if let Some(old) = Instant::now().checked_sub(Duration::from_secs(CODE_SECS + 1)) {
            sh.pair.lock().unwrap().code.as_mut().unwrap().1 = old;
            assert_eq!(sh.handle(&req("POST", "/pair", None, &format!(r#"{{"code":"{code}"}}"#)), IP).status, 401);
        }
        // código como número, com zero à esquerda preservado
        let code = sh.pair_code();
        let n: u32 = code.parse().unwrap();
        assert_eq!(sh.handle(&req("POST", "/pair", None, &format!(r#"{{"code":{n}}}"#)), IP).status, 200);
        // 40 pedidos/s por token
        let t = pair(&sh);
        for _ in 0..MAX_PER_SEC {
            assert_eq!(sh.handle(&req("GET", "/state", Some(&t), ""), IP).status, 200);
        }
        assert_eq!(sh.handle(&req("GET", "/state", Some(&t), ""), IP).status, 429);
        assert!(sh.rejected.load(Relaxed) >= 8);
    }

    #[test]
    fn servidor_real_em_tcp() {
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let srv = serve("127.0.0.1:0".parse().unwrap(), move |e| {
            if let Event::Cmd(v) = e {
                let _ = tx.lock().unwrap().send(v);
            }
        })
        .unwrap();
        let addr = srv.addr;
        let http = |raw: String| {
            let mut s = TcpStream::connect(addr).unwrap();
            s.write_all(raw.as_bytes()).unwrap();
            let mut out = vec![];
            let _ = s.read_to_end(&mut out); // 413 pode fechar antes de ler o corpo inteiro
            String::from_utf8_lossy(&out).into_owned()
        };
        let post = |path: &str, auth: &str, body: &str| {
            http(format!("POST {path} HTTP/1.1\r\nHost: {addr}\r\n{auth}Content-Length: {}\r\n\r\n{body}", body.len()))
        };
        assert!(http(format!("GET / HTTP/1.1\r\nHost: {addr}\r\n\r\n")).starts_with("HTTP/1.1 200 OK"));
        assert!(http(format!("GET /app.js HTTP/1.1\r\nHost: {addr}\r\n\r\n")).contains("Content-Type: text/javascript"));
        assert!(post("/cmd", "", "{}").starts_with("HTTP/1.1 401"));
        let code = srv.shared.pair_code();
        let r = post("/pair", "", &format!(r#"{{"code":"{code}"}}"#));
        let token = serde_json::from_str::<Value>(r.split("\r\n\r\n").nth(1).unwrap()).unwrap()["token"].as_str().unwrap().to_string();
        let r = post("/cmd", &format!("Authorization: Bearer {token}\r\n"), r#"{"addr":"/doublek/v1/blackout"}"#);
        assert!(r.starts_with("HTTP/1.1 200 OK"), "{r}");
        let ev = rx.recv_timeout(Duration::from_secs(2)).unwrap();
        assert_eq!(ev["addr"], "/doublek/v1/blackout");
        assert!(post("/cmd", "", &"x".repeat(5000)).starts_with("HTTP/1.1 413"));
        assert!(serve(addr, |_| {}).err().expect("porta ocupada").contains("em uso"));
        srv.stop();
        serve(addr, |_| {}).expect("porta livre depois do stop").stop();
    }

    /// xorshift determinístico para o fuzz (sem dependência).
    fn rng(seed: u32) -> impl FnMut() -> u32 {
        let mut x = seed;
        move || {
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            x
        }
    }

    /// DK-083: 10 mil pedidos — modelos válidos mutados (troca, insere, apaga, corta) e lixo puro — passam por
    /// `read_request` e, quando lidos, pelas rotas. Sem pânico e nenhum acima de 50 ms.
    #[test]
    fn fuzz_http_10_mil() {
        let sh = Shared::new(|_| {});
        let token = pair(&sh);
        let post = |path: &str, extra: &str, body: &str| format!("POST {path} HTTP/1.1\r\nHost: 127.0.0.1:8008\r\n{extra}Content-Length: {}\r\n\r\n{body}", body.len());
        let models = [
            "GET / HTTP/1.1\r\nHost: 127.0.0.1:8008\r\n\r\n".to_string(),
            "GET /app.js HTTP/1.1\r\nHost: 127.0.0.1:8008\r\n\r\n".to_string(),
            post("/pair", "", r#"{"code":"123456"}"#),
            post("/cmd", &format!("Authorization: Bearer {token}\r\n"), r#"{"addr":"/doublek/v1/blackout","args":[{"t":"T","v":true}]}"#),
            format!("GET /state HTTP/1.1\r\nHost: 127.0.0.1:8008\r\nAuthorization: Bearer {token}\r\nOrigin: http://127.0.0.1:8008\r\n\r\n"),
            format!("GET /events?t={token} HTTP/1.1\r\nHost: 127.0.0.1:8008\r\n\r\n"),
        ];
        let mut r = rng(0x9E37_79B9);
        let (mut worst, mut read_ok) = (Duration::ZERO, 0);
        for i in 0..10_000 {
            let mut b: Vec<u8> = if i % 10 == 9 { (0..r() % 600).map(|_| r() as u8).collect() } else { models[i % models.len()].as_bytes().to_vec() };
            for _ in 0..1 + r() % 6 {
                if b.is_empty() {
                    break;
                }
                let p = r() as usize % b.len();
                match r() % 4 {
                    0 => b[p] = r() as u8,
                    1 => b.insert(p, r() as u8),
                    2 => drop(b.remove(p)),
                    _ => b.truncate(p),
                }
            }
            let run = || {
                let t = Instant::now();
                let ok = read_request(&mut b.as_slice()).map(|req| drop(sh.reply(&req, IP))).is_ok();
                (ok, t.elapsed())
            };
            let (ok, mut dt) = run();
            read_ok += ok as u32;
            // com a CPU disputada, uma preempção pega qualquer chamada: o que passou de 50 ms roda de novo e vale o
            // menor tempo (um pedido lento de verdade continua lento nas 3 vezes)
            for _ in 0..3 {
                if dt < Duration::from_millis(50) {
                    break;
                }
                dt = dt.min(run().1);
            }
            worst = worst.max(dt);
        }
        assert!(worst < Duration::from_millis(50), "pior caso {worst:?}");
        assert!(read_ok > 1000, "o fuzz precisa chegar nas rotas também ({read_ok} pedidos lidos)");
    }

    /// DK-083: 32 conexões mandando 1 byte por segundo não impedem uma 33ª legítima de parear (ela espera uma vaga,
    /// até REQ_DEADLINE); o stop continua rápido com conexões lentas abertas.
    #[test]
    fn slowloris_nao_trava_o_pareamento() {
        let srv = serve("127.0.0.1:0".parse().unwrap(), |_| {}).unwrap();
        let addr = srv.addr;
        for _ in 0..MAX_CONNS {
            std::thread::spawn(move || {
                let Ok(mut s) = TcpStream::connect(addr) else { return };
                for c in b"GET / HTTP/1.1\r\nHost: x\r\nX: " {
                    if s.write_all(&[*c]).is_err() {
                        return; // o servidor cortou: era o que devia acontecer
                    }
                    std::thread::sleep(Duration::from_secs(1));
                }
            });
        }
        std::thread::sleep(Duration::from_millis(300)); // as 32 lentas já ocupam todas as vagas
        let code = srv.shared.pair_code();
        let body = format!(r#"{{"code":"{code}"}}"#);
        let t = Instant::now();
        let mut s = TcpStream::connect(addr).unwrap();
        s.set_read_timeout(Some(Duration::from_secs(15))).unwrap();
        s.write_all(format!("POST /pair HTTP/1.1\r\nHost: {addr}\r\nContent-Length: {}\r\n\r\n{body}", body.len()).as_bytes()).unwrap();
        let mut out = vec![];
        let _ = s.read_to_end(&mut out);
        let dt = t.elapsed();
        assert!(out.starts_with(b"HTTP/1.1 200 OK"), "{}", String::from_utf8_lossy(&out));
        // ~2 s por projeto (a vaga abre quando as lentas estouram o prazo) + agendamento com a CPU cheia (até 5,5 s
        // medidos com 12 laços de CPU ao lado). Regressão real: prazo por leitura em vez de total = 14 s presas.
        assert!(dt < Duration::from_secs(8), "pareou em {dt:?}");
        // as 32 de cima já foram cortadas no prazo: abre lentas novas para o stop ter conexões vivas na frente
        let slow: Vec<_> = (0..4).filter_map(|_| TcpStream::connect(addr).ok()).inspect(|mut s| drop(s.write_all(b"G"))).collect();
        std::thread::sleep(Duration::from_millis(300));
        let t = Instant::now();
        srv.stop();
        // sem esperar conexão: ~20 ms (até 250 ms com a CPU cheia). Esperar as lentas daria ≥ 1,7 s (prazo de 2 s)
        assert!(t.elapsed() < Duration::from_secs(1), "stop demorou {:?} com conexões lentas abertas", t.elapsed());
        drop(slow);
    }

    /// DK-083: clientes que somem no meio do pedido (rede caiu) não deixam o servidor preso.
    #[test]
    fn cliente_some_no_meio_do_pedido() {
        let srv = serve("127.0.0.1:0".parse().unwrap(), |_| {}).unwrap();
        let addr = srv.addr;
        for _ in 0..100 {
            let mut s = TcpStream::connect(addr).unwrap();
            let _ = s.write_all(b"POST /cmd HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\n\r\n{\"ad");
        } // cada `s` cai aqui: conexão fechada no meio do corpo
        let t = Instant::now();
        let mut s = TcpStream::connect(addr).unwrap();
        s.write_all(format!("GET / HTTP/1.1\r\nHost: {addr}\r\n\r\n").as_bytes()).unwrap();
        let mut out = vec![];
        let _ = s.read_to_end(&mut out);
        // 100 conexões mortas passam em ondas de 32 vagas; se ficassem presas até o prazo, esta seria a 4ª onda (≥ 6 s).
        // Saudável: < 1 s parado, mais com a CPU cheia (criar 100 threads disputa a mesma trava do sistema).
        assert!(out.starts_with(b"HTTP/1.1 200 OK") && t.elapsed() < REQ_DEADLINE * 2, "{:?}", t.elapsed());
        srv.stop();
    }

    /// DK-083: o token não sobrevive a desligar e religar o serviço.
    #[test]
    fn token_morre_no_stop_start() {
        let srv = serve("127.0.0.1:0".parse().unwrap(), |_| {}).unwrap();
        let addr = srv.addr;
        let token = pair(&srv.shared);
        let get = |t: &str| {
            let mut s = TcpStream::connect(addr).unwrap();
            s.write_all(format!("GET /state HTTP/1.1\r\nHost: {addr}\r\nAuthorization: Bearer {t}\r\n\r\n").as_bytes()).unwrap();
            let mut o = vec![];
            let _ = s.read_to_end(&mut o);
            String::from_utf8_lossy(&o).into_owned()
        };
        assert!(get(&token).starts_with("HTTP/1.1 200"));
        srv.stop();
        let srv = serve(addr, |_| {}).unwrap();
        assert!(get(&token).starts_with("HTTP/1.1 401"), "token velho depois de religar");
        srv.stop();
    }

    /// Escritor que guarda tudo (o stream sem rede).
    #[derive(Clone, Default)]
    struct Sink(Arc<Mutex<Vec<u8>>>);
    impl Write for Sink {
        fn write(&mut self, b: &[u8]) -> std::io::Result<usize> {
            self.0.lock().unwrap().extend_from_slice(b);
            Ok(b.len())
        }
        fn flush(&mut self) -> std::io::Result<()> {
            Ok(())
        }
    }
    impl Sink {
        fn text(&self) -> String {
            String::from_utf8_lossy(&self.0.lock().unwrap()).into_owned()
        }
    }
    fn until(mut f: impl FnMut() -> bool) -> bool {
        let t = Instant::now();
        while t.elapsed() < Duration::from_secs(3) {
            if f() {
                return true;
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        false
    }
    fn events(sh: &Shared, t: &str) -> Reply {
        let mut r = req("GET", "/events", None, "");
        r.query = format!("x=1&t={t}");
        sh.reply(&r, IP)
    }

    #[test]
    fn stream_empurra_esquema_estado_e_bye() {
        let (sh, _rx) = shared();
        let sh = Arc::new(sh);
        let t = pair(&sh);
        sh.set_schema(json!({ "tabs": ["Show"] }));
        sh.set_state(json!({ "bpm": 140.0 }));
        let Reply::Stream { token, gen } = events(&sh, &t) else { panic!("devia virar stream") };
        let out = Sink::default();
        let th = {
            let (sh, mut out) = (sh.clone(), out.clone());
            std::thread::spawn(move || stream(&mut out, &sh, &token, gen))
        };
        assert!(until(|| out.text().contains(r#"event: state"#)), "{}", out.text());
        let s = out.text();
        assert!(s.starts_with("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream") && s.contains(r#"event: schema
data: {"tabs":["Show"]}"#) && s.contains(r#"data: {"bpm":140.0}"#), "{s}");
        sh.set_state(json!({ "bpm": 140.0 })); // igual: nada novo
        sh.set_state(json!({ "bpm": 141.0 }));
        assert!(until(|| out.text().contains(r#"{"bpm":141.0}"#)));
        assert_eq!(out.text().matches("event: state").count(), 2, "estado repetido não sai de novo");
        assert!(until(|| out.text().contains("event: ping")), "ping sem novidade");
        sh.revoke_all();
        th.join().unwrap();
        assert!(out.text().ends_with("event: bye\ndata: \"desconectado pelo app\"\n\n"), "{}", out.text());
    }

    #[test]
    fn stream_novo_derruba_o_velho_e_vencido_sai() {
        let (sh, _rx) = shared();
        let t = pair(&sh);
        let Reply::Stream { gen: g1, .. } = events(&sh, &t) else { panic!() };
        let Reply::Stream { gen: g2, .. } = events(&sh, &t) else { panic!() };
        let mut old = Sink::default();
        stream(&mut old, &sh, &t, g1); // sai na hora
        assert!(old.text().contains("outra conexão deste celular assumiu"));
        assert!(sh.stream_ok(&t, g2).is_ok());
        assert!(matches!(events(&sh, "ff"), Reply::Resp(r) if r.status == 401));
        let mut o = req("GET", "/events", Some(&t), "");
        o.headers.push(("origin".into(), "http://evil.example".into()));
        assert!(matches!(sh.reply(&o, IP), Reply::Resp(r) if r.status == 403));
        // 12 h depois
        sh.clients.lock().unwrap()[0].exp = now_unix() - 1;
        assert_eq!(sh.stream_ok(&t, g2), Err("pareamento venceu (12 h): pareie de novo"));
        let r = sh.handle(&req("GET", "/state", Some(&t), ""), IP);
        assert!(r.status == 401 && r.text().contains("venceu"), "{}", r.text());
        assert_eq!(sh.clients(), 0, "vencido sai da lista");
    }

    #[test]
    fn pareamento_guardado_volta_depois_de_religar() {
        let (sh, _rx) = shared();
        let t = pair(&sh);
        let _t2 = pair(&sh);
        let saved = sh.tokens();
        let exp = saved[0]["exp"].as_u64().unwrap();
        assert!(exp > now_unix() + TOKEN_SECS - 10 && exp <= now_unix() + TOKEN_SECS);
        assert!(sh.list().iter().all(|c| c.get("token").is_none() && c["online"] == true), "lista da tela não leva token");
        // "religou": Shared novo com o que foi guardado + lixo
        let (sh2, _rx2) = shared();
        let mut lixo = saved.as_array().unwrap().clone();
        lixo.push(json!({ "token": "a".repeat(64), "name": "velho", "exp": now_unix() - 5 }));
        lixo.push(json!({ "token": "zz", "name": "curto", "exp": now_unix() + 60 }));
        lixo.push(json!({ "token": "b".repeat(64), "name": "longe", "exp": now_unix() + TOKEN_SECS + 3600 }));
        lixo.push(saved[0].clone()); // repetido
        lixo.push(json!("nada"));
        sh2.restore(&Value::Array(lixo));
        assert_eq!(sh2.clients(), 2);
        assert_eq!(sh2.handle(&req("GET", "/state", Some(&t), ""), IP).status, 200);
        assert!(sh2.list().iter().all(|c| c["online"] == false || c["name"] == saved[0]["name"]));
        let t3 = pair(&sh2);
        assert!(sh2.tokens().as_array().unwrap().iter().any(|c| c["token"] == t3.as_str() && c["name"].as_str().unwrap().starts_with("celular 3 ")), "numeração continua");
        // desconectar um só
        assert!(sh2.revoke(saved[0]["name"].as_str().unwrap()));
        assert!(!sh2.revoke("ninguém"));
        assert_eq!(sh2.handle(&req("GET", "/state", Some(&t), ""), IP).status, 401);
        assert_eq!(sh2.clients(), 2);
    }

    #[test]
    fn limite_de_celulares_icone_e_manifesto() {
        let (sh, _rx) = shared();
        for _ in 0..MAX_CLIENTS {
            pair(&sh);
        }
        let code = sh.pair_code();
        let r = sh.handle(&req("POST", "/pair", None, &format!(r#"{{"code":"{code}"}}"#)), IP);
        assert!(r.status == 403 && r.text().contains("8 celulares"), "{}", r.text());
        let i = sh.handle(&req("GET", "/icon.png", None, ""), IP);
        assert!(i.status == 200 && i.body.starts_with(b"\x89PNG") && !String::from_utf8_lossy(&i.bytes()).contains("image/png; charset"));
        let m = sh.handle(&req("GET", "/manifest.webmanifest", None, ""), IP);
        let mv: Value = serde_json::from_str(m.text()).unwrap();
        assert_eq!((m.status, mv["display"].as_str(), mv["icons"][0]["src"].as_str()), (200, Some("standalone"), Some("/icon.png")));
        assert!(PAGE.contains(r#"href="/manifest.webmanifest""#));
        assert!(String::from_utf8(m.bytes()).unwrap().contains("manifest-src 'self'"));
    }

    /// Celular de verdade em TCP: stream aberto recebe o estado novo na hora; `stop` manda `bye` e fecha.
    #[test]
    fn stream_em_tcp_real() {
        let srv = serve("127.0.0.1:0".parse().unwrap(), |_| {}).unwrap();
        let addr = srv.addr;
        let t = pair(&srv.shared);
        srv.shared.set_state(json!({ "n": 1 }));
        let mut s = TcpStream::connect(addr).unwrap();
        s.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        s.write_all(format!("GET /events?t={t} HTTP/1.1\r\nHost: {addr}\r\nAccept: text/event-stream\r\n\r\n").as_bytes()).unwrap();
        let mut got = String::new();
        let mut read_until = |s: &mut TcpStream, pat: &str| {
            let mut b = [0u8; 4096];
            while !got.contains(pat) {
                let n = s.read(&mut b).unwrap_or(0);
                if n == 0 {
                    break;
                }
                got += &String::from_utf8_lossy(&b[..n]);
            }
            got.contains(pat)
        };
        assert!(read_until(&mut s, r#"{"n":1}"#));
        let t0 = Instant::now();
        srv.shared.set_state(json!({ "n": 2 }));
        assert!(read_until(&mut s, r#"{"n":2}"#));
        assert!(t0.elapsed() < Duration::from_millis(500), "estado levou {:?}", t0.elapsed());
        let t0 = Instant::now();
        srv.stop();
        assert!(read_until(&mut s, "event: bye"), "{got}");
        assert!(t0.elapsed() < Duration::from_secs(1));
    }
}
