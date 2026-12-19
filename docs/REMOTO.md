# Controle pelo celular — serviço remoto local (DK-081/082 e app completo)

Controle do show pelo celular ou tablet no Wi-Fi do palco: o app serve uma página própria (sem instalar nada no celular), pareada por QR code ou código, que manda os mesmos comandos do OSC. Dá para mexer em **todos os efeitos**, no Psy Engine, nas camadas, nas cenas e bancos, no áudio, na sincronia, no telão e na gravação.

## Usar no celular

1. No app: **Saída → Celular (rede)**, marque **Abrir para a rede local**, **Ligar celular** e **Mostrar código**.
2. No celular (mesmo Wi-Fi): **aponte a câmera para o QR code** — abre o endereço e pareia sozinho. Sem câmera: abra o endereço mostrado (`http://<IP>:8008`) e digite os 6 dígitos (pareia sozinho no 6º). Código errado ou vencido avisa na hora; 5 erros bloqueiam por 1 min (com contagem; um código novo no app libera).
3. **O pareamento vale 12 h** (uma noite de show): fechar a aba, travar a tela, desligar e religar o serviço ou reiniciar o app **não desconecta** — o celular volta sozinho. Depois de 12 h, ou se o app desconectar o celular, a tela volta para o código. Em **Mais → Este celular** aparece até que horas vale e o botão **Esquecer este celular**.
4. Para ficar com cara de app: no Safari (iPhone) **Compartilhar → Adicionar à Tela de Início** abre em tela cheia, com o ícone do DoubleK. No Chrome (Android), **Adicionar à tela inicial** cria um atalho (app instalável de verdade e tela sempre acesa precisariam de HTTPS, que a rede local não tem).

### As abas

Topo fixo: BPM com o **LED do beat** (pisca a cada tempo), estado da batida (*procurando*, *ajustando*, **firme**, *segurando (sem kick)*), pílula **DROP** e a **bolinha da conexão** (verde = recebendo do app). Embaixo, sempre à vista, o **PÂNICO** e as abas.

| Aba | O que tem |
|---|---|
| **Show** | bancos; **Preview** (modo preview: o pad prepara), **TAKE** e **Limpar**; os 8 pads com os nomes das cenas (aceso = no telão; contorno laranja = preparada). **Segure um pad** para salvar o visual atual nele (pede confirmação). **BLACKOUT**, **Só logo**, **Na pausa** (parar/respirar/beat), macros Build-up/Drop/Caos/Reset, **rajadas de 4 beats** (strobe, flash, blackout, só logo), **TAP**, fase ◀ ▶ (5 ms) e **BPM ½ / ×2** |
| **Efeitos** | tudo da aba Efeitos, Logo e Fundo do app, por seções que recolhem com um toque no título: Logo, Flash/anéis/espectro, Strobe (com 1/1, 1/2, 1/4), Rastro, **Psy Engine** (liga/desliga, cada módulo num cartão com os ajustes dele, qualidade e ajuste automático), Fundo (cores, degradê, preencher/caber, foto/vídeo), Tela e Reação. Cada efeito que reage ao som tem o **chip da fonte** (Auto, Kick, Sub, Bass, Mid, Hats, Beat, Compasso, LFO) e o chip **só no drop**. Ajustes que só valem com o efeito ligado (Fatias do caleidoscópio, Ângulo do degradê…) aparecem só com ele |
| **Camadas** | liga/desliga, opacidade e **S** (solo) de cada camada, na ordem do app |
| **Áudio** | Ganho, Corte de ruído, Sensibilidade do kick, Exigir o "click", **Gênero** (faixa de BPM), Travar BPM e Limiar do grave |
| **Mais** | **Projetar / Fechar telão**, **Gravar** a saída do telão, **Roteiro** (GO, STOP, A/B, ±beat, ±compasso), **Automação** (Manual/Assistido/Automático), **Vídeo de fundo** da biblioteca, **Sincronia** (pulsar pelo relógio do beat, **Offset visual** — dá para calibrar andando pela pista), Reagir ao som e **Segurança** |

- **Segurança só liga pelo celular:** *Limitar flashes a 3 por segundo* e *Modo seguro* podem ser ligados pelo celular; ligados, o botão trava ("desligar só no computador"). Mesmo um comando mandado na mão é recusado pelo app.
- Faders: o último valor vence; no máximo 25 envios/s somando todos (o app aceita 40). Durante 1,5 s depois do toque o celular não deixa o estado do app "puxar" o controle de volta.
- Comando recusado pelo app (ex.: TAKE sem nada preparado, solo de camada que sumiu) aparece como aviso laranja no celular por 3,5 s.
- **Sem conexão:** faixa vermelha **"Sem conexão com o app"** e controles apagados quando o app fica 3 s sem mandar nada (ele manda sinal a cada 2 s); o celular tenta de novo sozinho (0,5 s → até 5 s entre tentativas) e na hora em que a tela volta a ficar visível. Aberto em duas abas, a mais nova assume; a outra mostra "aberto em outra aba — toque para usar este".
- Deitado, o PÂNICO fica ao lado das abas numa linha só, os pads em 8 colunas e as seções de Efeitos em duas colunas.

![Celular em pé](img/celular-retrato.png) ![Aba Efeitos](img/celular-efeitos.png) ![Celular deitado](img/celular-paisagem.png)

A página tem ~36 KB (HTML, `/app.js`, `/app.css`, embutidos no app), funciona sem internet e não usa nada de fora.

## Ligar na tela

Aba **Saída** → **Celular (rede)**:

1. **Porta** (padrão 8008) e, se o celular for usar o Wi-Fi, **Abrir para a rede local** (aviso: rede local sem criptografia). Os dois ficam travados com o serviço ligado.
2. **Ligar celular**. Erro (porta em uso, porta reservada) aparece abaixo do botão.
3. **Mostrar código**: **QR code**, os 6 dígitos e o endereço (`http://<IP deste computador>:8008` com rede local; `http://127.0.0.1:8008` só na própria máquina). O código vale **2 minutos** e **um celular só**; para outro, mostre outro código. Até **8 celulares** ao mesmo tempo.
4. A lista mostra cada celular com a bolinha verde (falando com o app agora), **até que horas vale** e **Desconectar** (só ele). **Desconectar todos** derruba todos. A cada comando vindo do celular, o rodapé mostra em laranja **"alguém está controlando pelo celular"** por 3 s.

Porta, rede local e ligado/desligado ficam em `doublek.settings`; ao abrir o app, religa sozinho só se estava ligado e em `127.0.0.1`. Os pareamentos ficam em `doublek.remote` (token, nome, validade) e voltam a valer ao religar até vencer; não entram no Show Pack nem no relatório de bug.

## Protocolo

| Rota | Autenticação | Corpo / resposta |
|---|---|---|
| `GET /` · `/app.js` · `/app.css` · `/icon.png` · `/manifest.webmanifest` | — | a tela do celular, embutida no app (sem servir arquivos do disco) |
| `POST /pair` | — | `{"code":"123456"}` → `{"token":"<64 hex>","client":"celular 1 (IP)","exp":<hora Unix>}` |
| `GET /events?t=<token>` | token na query (o `EventSource` não manda cabeçalho) ou `Authorization` | **Server-Sent Events**: `schema` (como montar as abas; na conexão e quando muda), `state` (o estado, quando muda), `ping` (a cada 2 s sem novidade), `bye` (`"desconectado pelo app"`, `"pareamento venceu (12 h)…"`, `"serviço desligado no app"`, `"outra conexão deste celular assumiu"`) e fecha. Um stream por celular: o novo derruba o anterior |
| `POST /cmd` | `Authorization: Bearer <token>` | `{"addr":"/doublek/v1/blackout","args":[{"t":"T","v":true}]}` → `{"ok":true}` |
| `GET /state` | `Authorization: Bearer <token>` | o mesmo estado do stream (o celular usa quando o stream cai, para saber se é 401 ou falta de rede) |

**Estado** (`state`): `state` (linha de status), `bpm`, `beat` (índice; o LED pisca quando muda), `music`, `drop`, `scene`/`bank` (a partir de 1), `sceneNames`, `bankNames`, `blackout`, `logoOnly`, `pause`, `previewMode`, `staged` (nome da cena preparada), `macro`, `auto`, `roteiro` (`{name, running}`), `output` (telão aberto), `rec` (fase da gravação), `video`, `videos` (`[{id,name}]`), `layers` (`[{id,name,on,op}]`), `solo`, `vals` (valor de cada chave do esquema: `amount`, `mod.kaleido`, `drop.strobe`, `audio.sens`…) e `notice` (`{t,msg}`: último comando do celular recusado). A janela de controle monta o estado a cada 100 ms e só manda quando muda.

**Esquema** (`schema`): `src/lib/remote-ui.ts` (`REMOTE_SCHEMA`): abas `fx`, `audio`, `more` → seções → controles `p` (fader do visual, manda `/parameter` 0–1), `n` (fader de opção, manda `/option` com o valor real), `o` (liga/desliga), `sel` (escolha), `color`, com `mod`/`drop` (chips), `parent` (só aparece com o efeito ligado), `only` (segurança: só liga). Efeito novo no app = uma linha no esquema; o `npm run check` (`remote-ui.check.ts`) falha se um fader do OSC ou uma opção ficar fora do celular.

- `/cmd` usa **exatamente o formato e os endereços do OSC** ([docs/OSC.md](OSC.md)): o app passa por `oscToCommand` e pelo dispatcher com a fonte `remote`, que só é aceita com o serviço ligado. `200` significa "chegou", não "executou": a recusa vai para o diário (Diagnóstico) e volta para o celular em `notice`.
- Erros: `400` pedido/corpo inválido · `401` sem token, token errado/desconectado/vencido ou código errado/vencido · `403` Host que não é IP, Origin de outro site ou já há 8 celulares · `404` · `405` método errado (inclui `OPTIONS`) · `408` tempo esgotado · `413` corpo > 4 KB · `429` limite de taxa ou pareamento bloqueado · `431` cabeçalho > 8 KB · `501` `Transfer-Encoding`. Corpo de erro: `{"error":"<motivo em português>"}`.
- Uma resposta por conexão (`Connection: close`), HTTP/1.1 só com `Content-Length`; o stream de eventos é a única conexão que fica aberta.

## Segurança

- **Desligado por padrão** e em `127.0.0.1`; rede local só com a opção marcada.
- **Sem pareamento, sem acesso:** `/cmd`, `/state` e `/events` exigem o token; o token (32 bytes do gerador do sistema, `BCryptGenRandom`) é comparado em tempo constante e **vale 12 h**. Ele fica guardado no app (`doublek.remote`, para sobreviver a reiniciar) e no celular (`localStorage`). **Desconectar** (um) e **Desconectar todos** derrubam na hora, inclusive o stream aberto.
- **Código:** 6 dígitos, 2 min, uso único; **5 erros bloqueiam o pareamento por 1 minuto** (mostrar um código novo no app zera o bloqueio). Na pior das hipóteses, ~10 palpites por código em 10⁶.
- **Segurança visual pela rede:** celular e OSC só **ligam** o limite de flashes e o modo seguro; desligar é recusado pelo dispatcher (`desligar a segurança só no computador`). Telão e gravação só por quem opera (tela, celular, OSC), nunca pelo roteiro nem pela automação.
- **Limites:** 40 pedidos/s por token (`429`), até 8 celulares, corpo ≤ 4 KB, cabeçalho ≤ 8 KB, até 32 conexões simultâneas, **2 s para o pedido inteiro** (não por leitura: quem manda 1 byte/s é cortado) e, lotado, quem chega espera na fila do sistema em vez de ser derrubado; o comando só aceita o formato `{addr, args}` (até 16 argumentos de tipo OSC) — nada de arquivo, caminho ou execução. O stream que não consegue escrever por 3 s (celular sumiu) é fechado.
- **Navegador de outro site:** sem `Access-Control-Allow-*` (nada de CORS aberto), `OPTIONS` = 405, `Origin` diferente do próprio endereço = 403, `Host` precisa ser IP ou `localhost` (barra DNS rebinding). Cabeçalhos `no-store`, `nosniff`, `X-Frame-Options: DENY` e CSP estrita (`default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; manifest-src 'self'`…, nada inline). A página do celular só escreve dados do app como texto (nomes de cena, vídeo e camada não viram HTML). O código do QR vai no `#` do endereço (não sai na rede) e o celular apaga do endereço logo depois de parear.
- **LAN sem TLS:** na rede local o tráfego é HTTP puro. Quem estiver na mesma rede e capturar pacotes pode ver o código no momento do pareamento e o token depois — e então mandar comandos **por até 12 h**. Mitigações: o código expira em 2 min e é de uso único; **Desconectar** / **Desconectar todos** derrubam o token na hora; o pareamento vence sozinho. Use só rede confiável (roteador do palco, sem Wi-Fi aberto ao público).
- **Firewall do Windows:** na primeira vez que o serviço abre para a rede local, o Windows pode pedir "Permitir acesso"; sem liberar (rede privada), o celular não conecta.
- Se a rede cair, o show segue: o servidor roda em threads próprias, não toca a thread de áudio nem o BLACKOUT, e todos os comandos locais continuam funcionando.

## O que foi testado (app do celular)

| Teste | Onde | Resultado |
|---|---|---|
| Stream: `schema` + `state` na conexão, `state` só quando muda, `ping`, `bye` ao desconectar | `remote::tests::stream_empurra_esquema_estado_e_bye` | ok |
| Stream novo do mesmo celular derruba o velho; token vencido (12 h) sai com `bye` | `remote::tests::stream_novo_derruba_o_velho_e_vencido_sai` | ok |
| Pareamentos guardados voltam ao religar (vencidos, repetidos e inválidos descartados; teto de 8) | `remote::tests::pareamento_guardado_volta_depois_de_religar` | ok |
| 9º celular recusado (`403`); `/icon.png` e manifesto; página ≤ 64 KB | `remote::tests::limite_de_celulares_icone_e_manifesto` | ok |
| Stream em TCP real (cabeçalho SSE, `retry`, eventos chegando) | `remote::tests::stream_em_tcp_real` | ok |
| `SET_OPTION` por tipo, segurança só liga pela rede, telão/gravação recusados do roteiro e da automação | `npm run check` (`commands.check.ts`) | ok |
| Endereços novos do OSC (`/option`, `/layer`, `/fx`, `/output`, `/rec`, `/save`…) | `npm run check` (`osc.check.ts`: 73 válidos, 63 recusas) | ok |
| Todo fader do OSC e toda opção aparecem no celular (ou estão na lista de fora); esquema ≤ 12 KB | `npm run check` (`remote-ui.check.ts`: 97 controles, 148 chaves, 9,3 KB; teto 12 KB desde a 0.3.22) | ok |
| Exe real, Edge headless no papel do celular (390×844): QR (`#c=`) pareia sozinho e limpa o endereço; código errado; pads com os nomes das cenas; ícone e manifesto; BLACKOUT, Na pausa, toque duplo; **pad aceso no celular em ≤ 300 ms** (5 toques: 0–40 ms); fader arrastado rápido termina no valor final; Caleidoscópio liga e mostra os ajustes dele; fonte (Bass), "só no drop" e Degradê chegam no app; dois faders juntos sem `429`; gênero Hi-tech; celular não desliga o limite de flashes (botão travado, app recusa, aviso); 360×640 e 640×360 em todas as abas sem rolagem lateral, toques ≥ 44 px e PÂNICO à vista; serviço desligado → faixa "sem conexão" sem perder o pareamento; religou → volta sozinho; janela do app recarregada; aba fechada e aberta de novo entra direto; sem rede → faixa e controles travados; rede voltou; Desconectar um celular → volta ao pareamento; consoles sem erro de CSP | `node scripts/e2e/smoke.mjs --only=celular` | 27 OK |

**Corrigido nesta rodada (achado pelo e2e):** mexer no fader de um efeito do Psy Engine só mostrava os ajustes dele (Fatias, Giro…) quando o app mandasse estado novo; agora aparecem na hora. Um toque que não chega (rede caiu) já acende a faixa "sem conexão" e reconecta, sem esperar os 3 s do vigia.

**Comportamento do app, não do celular:** durante uma troca de cena com transição (padrão 4 beats), o fim da transição grava os valores da cena — um fader mexido no meio dela volta. Vale igual para a tela do PC.

## O que foi testado (DK-083)

Segurança, tempo-limite e perda de rede, para o celular e o OSC.

| Teste | Onde | Resultado |
|---|---|---|
| Fuzz do parser HTTP + rotas: 10 mil pedidos (modelos válidos de `/`, `/app.js`, `/pair`, `/cmd`, `/state` mutados — troca, insere, apaga, corta — e lixo puro) | `remote::tests::fuzz_http_10_mil` | sem pânico; nenhum pedido > 50 ms; > 1000 chegam às rotas |
| Fuzz do parser OSC: 10 mil pacotes (mensagens, blob, bundle aninhado mutados e lixo puro) | `osc::tests::fuzz_10_mil` | sem pânico; nenhum > 50 ms |
| Slowloris: 32 conexões mandando 1 byte/s; uma 33ª pareia | `remote::tests::slowloris_nao_trava_o_pareamento` + exe real | pareia em < 3 s (exe: 1,9 s); `stop` < 500 ms com elas abertas |
| 100 clientes que somem no meio do corpo | `remote::tests::cliente_some_no_meio_do_pedido` | o próximo pedido é atendido em < 1 s |
| Token depois de desligar e religar o serviço | `remote::tests::token_morre_no_stop_start` + exe real | `401` |
| "A rede cai" com o show rodando: telão aberto, OSC e celular ligados, celular pareado, 32 conexões lentas + 1 cortada; o app fecha os dois servidores | exe real (WebView2 isolado) | `remote_stop` 113 ms, `osc_stop` 159 ms, janela sem travar; cliente passa a receber "conexão recusada"; teclado (B) e MIDI (nota mapeada) ligam/desligam o BLACKOUT; telão segue no mesmo fps; console sem erros |

**Corrigido nesta rodada:** antes, o tempo-limite era de 3 s *por leitura* (1 byte/s nunca estourava: uma conexão podia ficar presa por horas) e, com 32 conexões ocupadas, a 33ª era derrubada na hora — 32 conexões lentas bloqueavam o pareamento, e 100 clientes que caíam juntos faziam o próximo pedido ser recusado. Os dois testes acima falhavam com o código antigo e passam com o novo (prazo total de 2 s por pedido, fila do sistema quando lotado, e a drenagem final também com prazo).

A perda de rede foi simulada fechando os servidores pelo app; desligar o adaptador de rede não foi testado.

## Verificado / pendente

- Tudo das duas tabelas acima, em `127.0.0.1` com o Edge headless fazendo o papel do celular.
- **Celular de verdade no Wi-Fi: funcionou** no teste do mantenedor (2026-12-18, LAN `0.0.0.0`; modelo e navegador não anotados).
- **NÃO VERIFICADO:** os dois sistemas (Safari/iOS e Chrome/Android), prompt do firewall em outro PC, "Adicionar à tela inicial" (no Android, sem HTTPS, vira atalho e não app instalado), IP mostrado em máquina com várias placas de rede (usa a rota padrão), queda do Wi-Fi de verdade (o vigia de 3 s; no teste a rede foi cortada pelo navegador), bateria e tela apagando no meio do set.
- Fora deste lote: app instalável de verdade e tela sempre acesa (exigem HTTPS); keep-alive HTTP (entra se o Wi-Fi real mostrar atraso nos comandos).

### Roteiro curto de teste com o celular de verdade

1. No PC: **Saída → Celular**, marque **Aceitar da rede local**, **Ligar**. Se o Windows perguntar, **Permitir** em rede privada.
2. No celular, no mesmo Wi-Fi: leia o **QR code** com a câmera. Deve abrir direto no controle (sem digitar código).
3. Toque em 3 pads e no BLACKOUT: o telão responde na hora e o pad acende no celular.
4. Aba **Efeitos**: arraste o Pulso e ligue o Caleidoscópio — o telão acompanha; aparecem Fatias/Giro/Zoom.
5. Desligue o Wi-Fi do celular por 10 s: aparece "sem conexão" e os botões travam; religue: volta sozinho.
6. Feche o navegador do celular e abra o endereço de novo: entra direto. Reinicie o app no PC e **Ligar**: o celular volta sozinho.
7. No PC, **Desconectar** ao lado do celular: o celular volta à tela de código.
8. Anote modelo do celular, navegador e o que falhou (iOS Safari e Android Chrome, se der).
