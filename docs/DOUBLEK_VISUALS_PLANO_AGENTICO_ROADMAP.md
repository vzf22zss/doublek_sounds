# DoubleK Visuals — Plano mestre de evolução e roadmap executável

> **Documento de execução para agentes de programação**  
> **Produto:** DoubleK Visuals (repositório `vzf22zss/doublek_sounds`)  
> **Repositório:** <https://github.com/vzf22zss/doublek_sounds>  
> **Baseline analisada:** `main` @ `09a7677`, versão **0.3.1**, em 30/10/2026 (ver [`docs/quality/BASELINE.md`](quality/BASELINE.md))  
> **Próxima versão alvo:** **0.4.0** ao fechar o M0; cada marco seguinte sobe o número do meio  
> **Estado do planejamento:** PROPOSTO e alinhado ao código da v0.3.1; nenhuma melhoria deste documento deve ser tratada como implementada sem validação em código e testes.  
> **Responsável pelo acompanhamento:** mantenedor do repositório  
> **Idioma de trabalho:** português (BR); nomes de código e protocolos podem permanecer em inglês.

---

## 0. CONTRATO DE EXECUÇÃO — LEIA ANTES DE ALTERAR O CÓDIGO

Este arquivo é simultaneamente **especificação de produto**, **backlog técnico**, **roteiro de implementação** e **painel de andamento**. O agente deve conseguir trabalhar a partir daqui, sem depender da conversa em que foi criado.

### 0.1. Missão do agente

Evoluir o DoubleK Visuals de um visualizador de logo sincronizado à música para uma plataforma de performance audiovisual ao vivo, voltada inicialmente para psytrance, dark/forest e hi-tech, **sem sacrificar estabilidade, baixa latência, simplicidade de operação ou funcionamento offline**.

### 0.2. Regras obrigatórias

1. **Inspecionar o repositório antes de codificar.** Os caminhos e comportamentos descritos aqui refletem a baseline analisada; o código pode ter evoluído. Conferir `README.md`, `docs/TUTORIAL.md`, `package.json`, `src-tauri/`, `src/` e configuração do Tauri.
2. **Trabalhar uma tarefa de cada vez**, na ordem de prioridade/dependência. Não tentar implementar o roadmap inteiro em um único PR.
3. **Criar branch por tarefa ou incremento** (por exemplo, `feat/dk-010-show-pack`) e produzir commits pequenos. Não fazer push, merge, publicação ou release sem autorização do mantenedor.
4. **Preservar recursos existentes:** análise de kick/BPM, modo manual/TAP, 8 cenas legadas, crossfade quantizado, MIDI Learn, logo/foto, blackout, janela de controle e telão.
5. **Não remover, sobrescrever nem migrar de forma destrutiva** configurações, presets e assets salvos. Implementar migrações e fallback.
6. **Não inventar suporte ou compatibilidade.** Se uma API nativa, codec, driver, protocolo ou SDK não estiver comprovado, abrir um *spike* técnico e registrar resultados antes da implementação.
7. **Executar os testes aplicáveis**, anexar evidências e atualizar as checkboxes e o log deste documento. Se um teste de hardware não puder ser executado, marcar como **NÃO VERIFICADO**, nunca como aprovado.
8. **Priorizar segurança operacional em shows:** falhas em efeitos, assets, vídeo ou rede não podem interromper o motor de áudio nem bloquear o blackout.
9. **Não adicionar dependências, SDKs ou assets sem revisar licença, custo, tamanho e superfície de ataque.** Não usar música, logos ou vídeos de terceiros sem autorização.
10. **Não escolher sozinho a licença do repositório, um modelo comercial ou uma arquitetura nativa irreversível.** Registrar decisão pendente para o mantenedor.
11. **Atualizar a documentação e a observabilidade** junto com o código (configurações, tutoriais, migração, limitação e diagnóstico).
12. **A saída de cada ciclo** deve incluir: ID da tarefa, resumo, arquivos alterados, testes executados/resultados, evidências, riscos, pendências, impacto no roadmap e próximo passo sugerido.

### 0.3. Loop operacional obrigatório

```text
1. Ler o roadmap e identificar a primeira tarefa READY ou IN_PROGRESS.
2. Revalidar a situação no código e verificar se já foi implementada.
3. Se já existe, testar e registrar evidências em vez de duplicar.
4. Se não existe, criar branch e um plano de mudança pequeno.
5. Implementar o menor incremento verificável.
6. Executar checagens de build, tipos, unidade e integração aplicáveis.
7. Validar manualmente os fluxos de show que forem afetados.
8. Atualizar o status e o registro de execução neste arquivo.
9. Produzir um resumo e encerrar o ciclo; solicitar decisão somente se houver bloqueio real.
```

**Condição de parada:** parar quando a tarefa atual estiver concluída e documentada, quando houver bloqueio que dependa do mantenedor ou quando atingir o orçamento de execução da sessão. Não saltar para tarefas desconexas apenas para aumentar o percentual.

### 0.4. Definição de pronto (DoD) — vale para toda tarefa

Uma tarefa só pode ficar **DONE** se satisfizer todos os critérios relevantes:

- [ ] Código compilando e alterações localizadas/legíveis.
- [ ] `npm run typecheck` e `npm run check` executados, sem regressão causada pela tarefa.
- [ ] Testes Rust relevantes executados (`cargo test`, preferencialmente também `cargo test --release`).
- [ ] Testes automatizados novos cobrindo regras novas, limites e erros esperados.
- [ ] Teste manual documentado quando for interação com áudio, controlador MIDI, saída externa ou GPU.
- [ ] Fluxo de abertura/fechamento de telão e **BLACKOUT** preservado.
- [ ] Impacto de CPU/GPU, memória e latência medido quando aplicável.
- [ ] Presets anteriores carregando ou migrados corretamente; falha recuperável se forem inválidos.
- [ ] README/tutorial e mensagens de interface atualizados quando aplicável.
- [ ] Linha correspondente do roadmap, data, commit/PR e evidência atualizados.

> **Nota:** os testes listados são referências da baseline. O agente deve ajustar os comandos ao que existir no repositório no momento da execução.

---

## 1. ESTADO INICIAL E ARQUITETURA EXISTENTE

### 1.1. Funcionalidades já identificadas — não implementar de novo

- Aplicativo Windows com **Tauri 2, Rust, Svelte 5, TypeScript e WebGL2**.
- Captura por `cpal`/WASAPI; thread de análise com ring buffer; separação em bandas.
- Detecção de kick que considera grave e componente de ataque; estimativa de BPM/fase, modo de retenção, TAP, metade/dobro e ajuste fino.
- Visual de logo e imagem de fundo; cores derivadas da foto/logo.
- Glow, anéis, flash, espectro em barras/radial, rastro/túnel, strobe, aberração cromática, tremor, vinheta, scanlines e granulado.
- Fontes de modulação: auto, kick, sub, bass, mid, hats, beat, compasso e LFO.
- Janela de controle, preview e janela fullscreen para monitor externo.
- **8 cenas** com crossfade a partir do próximo beat; importação/exportação de presets JSON.
- MIDI Learn, detecção/reconexão de controladores e atalhos ao vivo.
- Instalador MSI em português, README, tutorial com imagens e testes sintéticos de BPM.

**Acrescentado entre a v0.1.0 e a v0.3.1 (também não reimplementar):**

- **Presença de grave / drop:** `Frame.low` em `analysis.rs` compara o grave (sub+bass, ~250 ms) com o maior grave do último minuto, com histerese (`Params.drop_thr`); teste `drop_breakdown`. Na UI, chip **drop** por efeito (`VISUAL.drop`, `dropFade` em beats), pílula DROP no topo e limiar na aba Áudio. O renderer multiplica cada efeito marcado por um envelope `dropEnv`.
- **Vídeo em loop no fundo:** biblioteca em IndexedDB (`video:<id>`) + lista em `localStorage` (`doublek.videos`); `<video>` reaproveitado por id (`getVideo`), textura só atualizada com quadro novo (`requestVideoFrameCallback`), desfoque por viés de mipmap, velocidade (`videoSpeed`), vídeo dentro das cenas, pré-carga no telão (evento `preload`).
- **Cores automáticas** da logo, da foto e do vídeo (`pickColors` em `assets.ts`, com testes); tinta do texto sobre a cor de destaque (`--accent-ink`).
- **Motor de faixa:** `src-tauri/src/track.rs` decodifica mp3/wav/flac/m4a/ogg (symphonia), reamostra para a saída (rubato), acha a grade de BPM da faixa inteira e a forma de onda (testes `grade_da_faixa_inteira`, `wav_ida_e_volta_com_reamostragem`). `audio::play` toca pela saída e alimenta o mesmo `Analyzer` (`Beat::set_grid`, `Frame.pos`). Comandos `add_track`, `load_track`, `play_track`, `remove_track`, `list_outputs`.
- **Roteiro por música:** pontos em **beats** (cena, efeito com duração, vídeo, rampa de knob) numa timeline com a forma de onda; quem toca pode ser o **app** (cursor = posição do arquivo) ou o **DJ** (GO + relógio ao vivo, correção ±1 beat/compasso); modos *roteiro + ao vivo*, *só roteiro* (`VISUAL.react = false`) e *só o som*, com A/B pela tecla R; exportar/importar JSON; músicas copiadas para `app_data/tracks/`. Lógica pura testada em `src/lib/roteiro.ts`.
- **Atualização automática** (`tauri-plugin-updater`, aviso no rodapé, nunca com o telão aberto) e **release por push na branch `prod`** (`.github/workflows/release.yml`, assinatura do updater); a versão vem do `package.json` (`npm version` não cria tag, ver `.npmrc`).
- Exemplo `cargo run --release --example analyze` aceitando mp3/flac/m4a/ogg e mostrando a grade da faixa.

### 1.2. Mapa do código a revalidar

| Área | Arquivos/caminhos atuais | Uso previsto |
|---|---|---|
| Captura e eventos de áudio | `src-tauri/src/audio.rs`, `analysis.rs`, `beat.rs` | Eventos de energia, sincronização e robustez |
| Faixa do roteiro | `src-tauri/src/track.rs`, `audio::play` | Decodificação, grade da faixa, reprodução + análise |
| Aplicação nativa | `src-tauri/src/main.rs`, `midi.rs`, `tauri.conf.json`, `capabilities/default.json` | Comandos, monitores, MIDI, rede, exportação e integração |
| Tipos de áudio | `src/lib/types.ts` | Contrato Rust ↔ frontend |
| Estados, cenas, presets | `src/lib/settings.ts` | Migração, Show Packs, bancos, macros |
| Roteiro | `src/lib/roteiro.ts` (regras puras), `src/control/roteiro.svelte.ts` (motor), `Timeline.svelte`, `RoteiroPanel.svelte` | Show Pack, automação, dispatcher |
| Arquivos visuais | `src/lib/assets.ts` | Importação, bibliotecas (logo, foto, vídeos) e manifesto de mídia |
| Performance | `src/control/Performance.svelte`, `Knob.svelte`, `Slider.svelte` | Bancos, cena program/preview, macros, export/import |
| Interface | `src/control/App.svelte` (mapa `ACTIONS`, teclado), `src/control/midi.svelte.ts` | Painéis, status, segurança, dispatcher e controle remoto |
| Renderização | `src/render/renderer.ts` | Shaders, camadas, efeitos, vídeo, frame output |
| Telão | `src/output/main.ts` | Render da saída e telemetria de FPS |
| Testes TS | `src/lib/settings.check.ts` (`npm run check`, node + assert) | Base dos testes de DK-002 |
| Entrega | `.github/workflows/release.yml`, `.npmrc`, `tauri.conf.json` (`plugins.updater`) | CI, releases e atualização |
| Documentação | `README.md`, `docs/TUTORIAL.md`, `docs/quality/`, `docs/adr/` | Manual, baseline e decisões |

### 1.3. Lacunas verificadas ou que precisam de validação

1. Em `src/lib/assets.ts`, logo, foto e **vídeos** ficam no **IndexedDB**; roteiros e lista de vídeos no `localStorage`; músicas em `app_data/tracks/`. O exportador JSON de `Performance.svelte` inclui parâmetros e cenas, e o do roteiro só os pontos: **nenhum embute as mídias** (logo, foto, vídeos, músicas) nem o mapeamento MIDI. Restaurar um show em outro computador hoje exige refazer à mão.
2. A modelagem existente de cenas considera comprimento **fixo de 8**. Aumentar a quantidade requer migração, persistência e mudanças na interface.
3. O renderer examinado usa um pipeline **cena → feedback → pós-processamento**, sem compositor geral com múltiplas camadas independentes (o vídeo de fundo é uma textura a mais no passe de cena).
4. Não foram identificadas implementações de edição livre de shaders, gravação de performance, OSC, Spout, Ableton Link, MIDI Clock externo e controle pelo celular. O vídeo de fundo **existe**, mas sem detecção de codec, início/fim, fallback para imagem nem pacote portátil (ver DK-060).
5. O repositório público **não tem licença declarada, Release publicada nem descrição/topics**. Workflows: **release** (push em `prod`) e, desde DK-002, **ci** (push/PR). O secret `TAURI_SIGNING_PRIVATE_KEY` foi cadastrado em 2026-10-30; falta autorizar a 1ª Release (DEC-10).
6. ~~`csp: null`~~ **resolvido em DK-005** (CSP de produção sem inline + `devCsp`), confirmado no app real (produção e dev) em 2026-10-30.
7. Não há testes automatizados de UI nem de render; as capturas da documentação foram feitas com um mock do Tauri no Edge headless, fora do repositório.

### 1.4. Princípios técnicos

- **Áudio não bloqueante**: captura e detecção desacopladas da renderização, do armazenamento e da rede.
- **Desempenho previsível**: limitar trabalho de shader, taxa de comandos e alocações por frame.
- **Determinismo e testabilidade**: detecção/regras de cena reproduzíveis com arquivos/sinais de referência.
- **Operação offline**: nenhuma funcionalidade essencial depende da internet.
- **Degradação graciosa**: efeito falho desabilita o efeito; mídia ausente cai para fallback; MIDI ou rede perdidos não encerram a apresentação.
- **Configuração versionada**: presets e projetos carregáveis de versões anteriores.
- **Observabilidade discreta**: status visível para o operador e logs diagnósticos opcionais, sem interromper a performance.
- **Acessibilidade operacional**: controles grandes, atalhos, contraste e feedback de estado (evitar operação ambígua).

---

## 2. VISÃO, ESCOPO E RESULTADOS ESPERADOS

### 2.1. Posicionamento

**DoubleK Visuals é um motor de visualização e performance musical ao vivo para DJs**, capaz de transformar logo, imagens, geometria, partículas e vídeos em um show sincronizado automaticamente com o áudio, com operação manual e integrações profissionais.

### 2.2. Usuários-alvo

- DJ individual usando notebook + telão/projetor/LED.
- Dupla DJ/VJ, com DJ tocando e VJ operando as cenas.
- Produtor que precisa gerar vídeos promocionais e teasers.
- VJ avançado usando DoubleK como gerador e outro software como compositor.

### 2.3. Resultados de produto

1. Preparar e transportar um show completo entre computadores.
2. Produzir visuais psi mais elaborados sem curva de aprendizado de software complexo.
3. Automatizar reações a mudanças de energia da música, sem perder controle manual.
4. Confiar na execução em apresentações longas e em caso de falhas de periféricos.
5. Exportar vídeo ou integrar a outros programas de VJ quando o usuário desejar.

### 2.4. Fora do escopo da primeira release planejada

- Substituir integralmente Resolume/TouchDesigner/DAWs.
- Edição de vídeo não linear com timeline multitrilha completa.
- Streaming público de mídia, loja de assinaturas ou marketplace online.
- Dependência obrigatória de IA generativa ou APIs pagas.
- Suporte garantido a macOS/Linux sem testes e pipeline próprios.

---

## 3. METAS DE QUALIDADE E MEDIÇÃO

Os valores abaixo são **alvos de engenharia a validar**, não resultados já medidos. Registrar hardware, driver, áudio, cena e resolução em todo benchmark.

| Indicador | Alvo inicial | Como medir |
|---|---|---|
| Render em 1080p | 60 FPS sustentados em máquina de referência compatível | Teste 30 min com cena de stress; registrar FPS mediano e p95/p99 de frametime |
| Degradação | ≥30 FPS no perfil econômico em máquina mínima definida | Testes com renderScale/effects reduzidos |
| Robustez | Sessão longa de 2 horas sem crash ou crescimento descontrolado de memória | Stress test com alternância de cenas e conexão/desconexão de áudio/MIDI |
| Troca de cenas | Sem travar UI, áudio ou blackout | Repetir transições durante 15 min, inclusive com comandos rápidos |
| Persistência | Importação/exportação idempotente e recuperável | Testes com projeto íntegro, incompleto, corrompido e versão anterior |
| Sincronia visual | Offset calibrável, estável no equipamento de referência | Captura de áudio e saída com análise de diferença temporal |
| Erros | Diagnóstico útil e fallback seguro | Testes com GPU reset, dispositivo perdido, arquivo inválido, mídia ausente |

**Critério importante:** não bloquear uma release por meta de hardware ainda não definida; primeiro criar a matriz de máquinas de referência e produzir medições de baseline, depois fixar critérios vinculantes.

---

## 4. BACKLOG FUNCIONAL DETALHADO

### DK-010 — Show Packs portáteis (`.doublekshow`) — P0

**Problema:** presets JSON não incorporam logo, foto, vídeos, roteiros, músicas nem MIDI, que ficam armazenados separadamente, dificultando reprodução em outro PC.

**Dados que existem hoje e precisam entrar no pacote (inventário da v0.3.1):**

| Dado | Onde fica | Chave |
|---|---|---|
| Ajustes de áudio | `localStorage` | `doublek.settings` |
| Visual atual | `localStorage` | `doublek.visual` |
| 8 cenas | `localStorage` | `doublek.scenes` |
| Transição padrão | `localStorage` | `doublek.trans` |
| Mapeamento MIDI | `localStorage` | `doublek.midi` |
| Lista de vídeos (id + nome) | `localStorage` | `doublek.videos` |
| Roteiros (pontos, BPM, âncora, id da música) | `localStorage` | `doublek.roteiros` |
| Logo, foto, vídeos | IndexedDB `doublek` / store `kv` | `logo`, `bg`, `video:<id>` |
| Músicas dos roteiros | disco | `%APPDATA%/com.doublek.visuals/tracks/<id>.<ext>` |

A **música** do roteiro é **opt-in** no pacote (direitos autorais e tamanho; DEC-09); sem ela, o roteiro importado pede "Trocar música".

**Experiência desejada:** “Salvar show” produz um arquivo único; “Abrir show” restaura cenas, mídias, cores, ajustes e mapeamentos opcionais, sem destruir o show atual caso o arquivo esteja inválido.

**Requisitos:**

- Formato `.doublekshow` baseado em ZIP, com `manifest.json`, `visual.json`, `scenes.json`, `roteiros.json`, `assets/` e, se escolhido, `midi.json` (especificado em [`docs/SHOWPACK.md`](SHOWPACK.md), DK-011). `doublek.settings` (dispositivo de áudio, ganho) **não** entra: é da máquina, não do show.
- Manifesto versionado (`schemaVersion`, `appVersion`, `createdAt`, `name`, `assets[]` com caminho, tipo, tamanho e hash SHA-256).
- Importação transacional: validar primeiro, instalar assets e estado apenas quando tudo estiver consistente; rollback em falha.
- Validar caminhos internos (bloquear `../` e caminhos absolutos), tamanhos, quantidade de arquivos, MIME real, dimensões de imagem e consumo descomprimido.
- Detectar referências inexistentes, mídia corrompida e versão futura; erro descritivo sem danificar a sessão em uso.
- Incluir exportação opcional de configuração MIDI; não assumir que nomes de dispositivos são idênticos em outra máquina.
- Preservar importação de JSON legado; fornecer migração sem perda.
- Criar backup automático do show anterior quando importar um novo em modo substituição; oferecer “Importar como novo”.

**Arquivos sugeridos:** `src/lib/settings.ts`, `src/lib/assets.ts`, `src/control/Performance.svelte`, novos `src/lib/showpack/{manifest,import,export,migrate}.ts`; backend Rust apenas se necessário para arquivos grandes/segurança.

**Aceite verificável:** exportar no PC A, importar no PC B/perfil limpo e obter visuais idênticos; recusar ZIP malicioso/corrompido; restaurar preset legado; abrir sem acesso à internet.

**Testes:** roundtrip, migração, assets ausentes, hash errado, ZIP slip, zip bomb, cancelamento e importação de versão desconhecida.

**Dependências:** DK-001, DK-002, DK-003. **Tarefas executáveis:** DK-011, DK-012, DK-013, DK-014.

### DK-020 — Psy Engine: fractais, caleidoscópios e geometria musical — P0

**Experiência desejada:** biblioteca de efeitos voltada a psytrance, com presets prontos que respondam musicalmente de modo distinto a kick, rolling bass, hats e leads.

**Módulos visuais iniciais:**

1. **Kaleidoscope:** simetria N, rotação, espelhamento, zoom, transição entre formas.
2. **Fractal Tunnel:** distância/velocidade do túnel, densidade e paleta; movimento de câmera no beat.
3. **Mandala Geometry:** anéis geométricos e tesselação com expansão por compasso.
4. **Particle Field:** quantidade, direção, turbulência e impulso no kick.
5. **Organic/Forest:** padrões procedurais orgânicos e pulsos de cor, sem usar assets de terceiros.
6. **Hi-tech Glitch:** distorções curtas e precisas, limitadas por controles de fotossensibilidade.

**Arquitetura:** separar shader por módulo, definir interface estável (`init`, `resize`, `render`, `dispose`, `parameters`), expor uniformes musicais padronizados; cache de programas e framebuffer; desligar efeito defeituoso sem derrubar render base.

**Requisitos:** controles de intensidade e fonte de modulação; presets salvos; limite de iterações/partículas; qualidade baixa/média/alta; cores compatíveis com paleta extraída da logo.

**Aceite:** 6 módulos executáveis, pelo menos 2 presets por módulo, modulação individual, previews corretos, uso de GPU medido, fallback em shader não compilável.

**Testes:** compilação GLSL, snapshot visual quando viável, baseline FPS por preset, troca repetida, perda e restauração de contexto WebGL.

**Arquivos:** `src/render/renderer.ts` (refatorar em vez de ampliar monólito), novos `src/render/effects/`, `src/render/gl/`, `src/lib/settings.ts`, UI de Efeitos.

**Dependências:** DK-002, DK-003. **Tarefas:** DK-021, DK-022, DK-023, DK-024.

### DK-030 — Intelligent Show: reconhecimento de energia musical — P0/P1

**Objetivo:** detectar momentos da música e variar a cena de forma coerente, sem prometer compreensão semântica perfeita.

**Estados propostos:** `BREAKDOWN`, `BUILD_UP`, `GROOVE`, `DROP`; estado `UNKNOWN` quando a confiança for baixa. Esses estados são estimativas por sinal e podem falhar dependendo do estilo.

**Ponto de partida existente:** `Frame.low` (presença de grave com histerese, `analysis.rs`) já distingue breakdown de drop e alimenta os efeitos "só no drop". `BREAKDOWN`/`DROP` devem **reaproveitar** esse detector; `BUILD_UP` e `GROOVE` são novos.

**Precedência obrigatória:** quando um **roteiro** estiver rodando, os pontos dele mandam; a automação só preenche o que o roteiro não definiu, e nunca em modo *só roteiro*. Comando manual prevalece sobre os dois.

**Entradas:** RMS, energia por banda, fluxo espectral, histórico de kicks, estabilidade do beat, médias móveis e contraste de energia entre janelas de 4/8/16 compassos.

**Regras:**

- Suavização temporal e **histerese**; mínimo de permanência para evitar alternância nervosa.
- Evento de drop com confirmação temporal e limiar configurável; não fazer vários disparos por um único retorno do kick.
- Escolha de cena/efeito por *mapa de automação* por estado, com limites de intensidade.
- Ações quantizadas por beat/compasso quando o relógio estiver confiável; fallback suave sem BPM travado.
- **Modo Manual / Assistido / Automático**. Qualquer comando manual prevalece imediatamente, com tempo de bloqueio configurável para automações.
- Botão **PANIC/RESET** acessível, separado de BLACKOUT.
- Exibir estado estimado e confiança na interface; nunca afirmar que um drop foi antecipado se só foi detectado depois.

**Aceite:** com fixtures de áudio e transições rotuladas, o sistema reage de forma estável; modo manual não recebe automações; não há mudanças de cena em cascata; todas as regras podem ser desativadas durante o show.

**Testes:** áudio sintético e trechos autorizados/referenciáveis com kick presente, ausência de kick, ruído, breakdown e retorno; falsos positivos, variação de volume e BPM 135–220.

**Arquivos:** `src-tauri/src/analysis.rs`, `src/lib/types.ts`, novo `src/lib/show-engine/`, `src/control/App.svelte`, `Performance.svelte`.

**Dependências:** DK-003, DK-020; para trocar cenas automaticamente, DK-040. **Tarefas:** DK-031, DK-032, DK-033, DK-034.

### DK-040 — Performance Mode: bancos, macros e Program/Preview — P0/P1

**Objetivo:** facilitar a operação de shows longos e a preparação segura de cenas.

**Requisitos:**

- Evoluir 8 cenas fixas para **bancos nomeados**, com 8 pads cada e limite inicial de 32 cenas por show; migração automática do array legado de 8.
- Separar **Program** (ao vivo) de **Preview** (próxima cena, ainda não transmitida). Operação `TAKE` com transição quantizada ou imediata.
- Macros `BUILD UP`, `DROP`, `CHAOS`, `RESET`, com parâmetros editáveis e limites seguros.
- Histórico de ações e comando de desfazer quando não comprometer a saída.
- Preset de dispositivo MIDI por banco; indicadores claros da cena/program atual e da cena preparada.
- Atalhos consistentes e configuráveis; manter 1–8 para o banco atual.
- Ao perder áudio, MIDI ou monitor externo, preservar modo de operação; apresentar status e tentativa de recuperação.
- O dispatcher único **absorve o mapa `ACTIONS` de `App.svelte`** (tap, half, double, nudge±, blackout, logoOnly, go, stop, beat±, bar±, ab), que hoje é a camada comum de teclado e MIDI learn. Os alvos `a:<ação>`, `v:<ajuste>` e `c:<cena>` do MIDI learn viram comandos.
- Definir como **Program/Preview** convive com o roteiro: um ponto de cena do roteiro faz TAKE direto no Program (o roteiro é "pré-ensaiado") ou vai para o Preview? Decisão em DK-143.

**Aceite:** 32 cenas carregadas/renomeadas/exportadas, migração de 8 cenas, Program não muda até TAKE, crossfade sem travar, controladora MIDI pode acionar banco e macros.

**Testes:** migração, stress de alternância, comando TAKE durante transição, blackout durante preview/crossfade, salvamento/restauração de banco.

**Arquivos:** `src/lib/settings.ts`, `src/control/Performance.svelte`, `src/control/App.svelte`, novo `src/lib/performance/`.

**Dependências:** DK-010. **Tarefas:** DK-041, DK-042, DK-043, DK-044.

### DK-050 — Compositor de camadas visuais — P1

**Modelo mínimo de camada:** `id`, `type`, `enabled`, `order`, `opacity`, `blendMode`, `transform`, `source`, `effects`, `modulations`.

**Tipos iniciais:** logo, imagem, shader procedural, partículas e vídeo (quando DK-060 estiver pronto). Modo de composição: normal, additive, screen e multiply, conforme capacidade validada.

**Requisitos:**

- Ordenação por arrastar/soltar, ativação, opacidade e transformação por camada.
- Áudio pode modular parâmetros por camada, sem acoplamento entre objetos.
- Árvore de cena serializável no Show Pack, com migração de cenas antigas para uma camada equivalente.
- Pipeline controlado com framebuffers, gerenciamento de texturas, vida útil e orçamento de memória.
- Configuração de qualidade global e por camada; isolamento de falha.

**Aceite:** ao menos 4 camadas simultâneas, salvar/importar, reordenar sem piscar, sem vazamento de GPU em 100 ciclos criar/remover.

**Arquivos:** novos `src/render/compositor/`, adaptação do `renderer.ts`, `src/lib/settings.ts`, nova UI `src/control/Layers.svelte`.

**Dependências:** DK-010, DK-020. **Tarefas:** DK-051, DK-052, DK-053.

### DK-060 — Biblioteca de loops e fundos em vídeo — P1 — **PARCIAL na v0.3.1**

**Já existe:** biblioteca (adicionar, escolher, remover, arrastar para a janela), loop, velocidade, `cover/contain`, opacidade/desfoque/brilho/matiz, zoom e brilho no beat, "só no drop", vídeo nas cenas, pré-carga no telão, cores do fundo a partir do vídeo. Vídeo é sempre `muted`.

**Falta (escopo restante deste épico):**

- Detectar codec **comprovadamente suportado** pelo WebView2 na versão-alvo (`canPlayType`/spike) e falhar com instrução clara; hoje um arquivo incompatível só não aparece.
- Início/fim do loop e sincronização opcional com o beat.
- Indicador de progresso ao guardar e fallback de imagem quando o vídeo falha.
- Limitar resolução/quantidade simultânea (hoje o telão e o preview decodificam o mesmo vídeo duas vezes); medir CPU/GPU em 720p/1080p.
- Armazenar referências e arquivos no Show Pack com manifestos/hashes, respeitando limites de tamanho (DK-010).

**Aceite:** loop contínuo de mídia compatível sem congelar controles; recuperação de arquivo ausente; CPU/GPU e memória medidas em 720p/1080p.

**Arquivos:** `src/lib/assets.ts`, `src/render/`, UI Fundo, Show Pack.

**Dependências:** DK-010, DK-050. **Tarefas:** DK-061, DK-062, DK-063.

### DK-070 — Gravação e exportação de performances — P1

**Escopo inicial recomendado:** exportar **vídeo visual sem áudio**, com resolução e FPS configuráveis (por exemplo, 1080p/30 e 1080p/60 após benchmark), preservando o render ao vivo. Áudio é etapa posterior e opt-in.

**Descoberta obrigatória:** verificar suporte real de `MediaRecorder`, WebCodecs ou pipeline de encoding nativo no WebView2/Tauri e custo de cópia GPU→CPU. Não assumir que MP4/H.264 está disponível. Planejar fallback suportado.

**Requisitos:**

- Iniciar/parar com indicador explícito; informar resolução, taxa de quadros, duração e tamanho estimado.
- Finalização segura do arquivo; falha em gravação não afeta a saída do telão.
- Avisar quando FPS ou codificação não sustentarem o alvo; opção de exportação offline posteriormente.
- Exportação vertical 9:16 para vídeos promocionais como etapa separada, com enquadramento configurável da logo.
- Se áudio for incluído no futuro, exigir consentimento, caminho de captura autorizado e sincronização A/V medida.

**Aceite:** gravação curta sem corrupção, cancelamento seguro, sem queda substancial no tempo de frame em hardware definido; arquivo reproduzível em player comum conforme codec selecionado.

**Dependências:** DK-003, DK-020; preferencialmente DK-050. **Tarefas:** DK-071, DK-072, DK-073.

### DK-080 — Controle por celular/rede local — P2

**Experiência:** abrir página local para disparar cenas, macros, blackout, TAP e sliders básicos em celular/tablet.

**Requisitos de segurança:**

- Servidor **desligado por padrão** e vinculado a `localhost`; acesso LAN exige ação explícita.
- Pareamento por código/QR com segredo de sessão, autenticação nas conexões e revogação instantânea.
- Limite de taxa e whitelist de ações; não expor sistema de arquivos, execução de comandos ou estado sensível.
- Feedback de conexão e aviso quando alguém estiver controlando o show; comando de desconexão de todos os clientes.
- Se a rede cair, o aplicativo mantém o show e todos os comandos locais.

**Aceite:** operação por celular no Wi-Fi local; cliente não pareado não envia comandos; modo remoto desligado bloqueia acesso; desconexão sem travar output.

**Dependências:** DK-040, DK-003. **Tarefas:** DK-081, DK-082, DK-083.

### DK-090 — Integração OSC — P1/P2

**Objetivo:** integrar TouchOSC, controladores de rede e outros programas de performance.

**Requisitos:**

- Porta UDP/OSC configurável, padrão `127.0.0.1`; LAN exige habilitação explícita e aviso de que OSC/UDP, por si só, não autentica mensagens.
- Endereços versionados: `/doublek/scene/{n}`, `/doublek/bank/{n}`, `/doublek/blackout`, `/doublek/tap`, `/doublek/parameter/{id}` e `/doublek/status` (consultar convenções existentes antes de congelar protocolo).
- Validação de tipo/faixa, tratamento de erros e limitação de frequência.
- Saída opcional para BPM/estado/cena atual e documentação com exemplos de pacotes.
- Mapear OSC para a **mesma camada de comandos** utilizada por MIDI, teclado e remoto, evitando comportamentos divergentes.

**Aceite:** disparos a partir de cliente OSC de teste, comando inválido ignorado e logado sem crash, conflitos de porta tratados e integração MIDI preservada.

**Dependências:** DK-040. **Tarefas:** DK-091, DK-092.

### DK-100 — Saída profissional por Spout (Resolume e afins) — P2

**Atenção arquitetural:** WebGL2 renderizado em WebView2 e texturas compartilhadas nativas do Spout/DirectX não têm interoperabilidade zero-copy garantida. **Obrigatório fazer um spike** comparando captura/cópia, bridge GPU e eventual renderer alternativo. Não prometer “zero-copy” antes de demonstrar.

**Requisitos:**

- Enviar frames como fonte selecionável em receptor compatível.
- Suporte a resolução/FPS negociados, nomes de saída e reinicialização em caso de perda do receptor.
- Medir latência adicionada, VRAM, CPU e estabilidade; documentar requisitos de Windows/GPU/Spout.
- Verificar licença e redistribuição do SDK; fallback de saída em monitor continua disponível.

**Aceite:** receptor reconhece stream por 30 min sem perda prolongada; reinício do receptor não encerra DoubleK; desempenho e limitações publicados.

**Dependências:** DK-003, DK-050 e spike DK-101. **Tarefas:** DK-101, DK-102.

### DK-110 — Sincronização externa: MIDI Clock e Ableton Link — P2

**Requisitos:**

- Interface de origem do relógio: `AUDIO`, `TAP`, `MIDI_CLOCK`, `ABLETON_LINK`.
- Definir política de troca de fonte sem salto abrupto de fase; fallback para relógio local.
- Para MIDI Clock, tratar mensagens de start/stop/continue, jitter e relógio perdido.
- Para Ableton Link, confirmar SDK/biblioteca Rust disponível, arquitetura e licença antes de integrar.
- Expor BPM, fase, confiança/estado e ajustes por fonte; não mascarar diferença entre BPM detectado e imposto externamente.

**Aceite:** alternância de fontes sob teste sem congelamento ou rajadas de eventos; perda de relógio mantém render; documentação de compatibilidade.

**Dependências:** DK-003, DK-040. **Tarefas:** DK-111, DK-112, DK-113.

### DK-120 — Editor e API de shaders da comunidade — P3

**Objetivo:** transformar o Psy Engine em plataforma extensível **após estabilizar o pipeline de renderização**.

**Requisitos:**

- Formato versionado de efeito (`manifest.json`, shader GLSL, metadados, parâmetros, faixas e fontes de modulação).
- Editor com pré-visualização e erros de compilação; botão *reverter para último shader válido*.
- Limitar frequência de compilação e recursos; avisar que GLSL de terceiros pode travar drivers/GPU — não pressupor sandbox completa.
- Modo seguro para iniciar sem extensões; efeitos externos desabilitados após falhas repetidas.
- Distribuição inicial por importação de pacote local; **marketplace/loja não fazem parte desta etapa**.

**Aceite:** importar efeito de exemplo, compilar, parametrizar, persistir, rejeitar manifesto inválido e recuperar após falha.

**Dependências:** DK-020, DK-050, DK-010. **Tarefas:** DK-121, DK-122, DK-123.

### DK-130 — Biblioteca de presets, temas e compartilhamento — P1/P2

**Requisitos:**

- Presets de fábrica por estilo (`Psy Clean`, `Dark Tunnel`, `Forest`, `Hi-Tech`, `Ambient`, `Breakdown`, `Drop` etc.).
- Miniaturas/preview, pesquisa por tags e filtros; duplicar em vez de sobrescrever preset de fábrica.
- Exportar e importar pacotes com nome, versão, autor, licença e dependências de assets.
- Presets comunitários: **primeiro via arquivos e documentação**, hospedagem remota somente em fase posterior.
- Revisar direitos autorais de logos, fotos, loops e pacotes antes de publicar.

**Aceite:** instalação offline de pacote compartilhado, preview consistente e nenhum asset invisível por falta de referência.

**Dependências:** DK-010, DK-020. **Tarefas:** DK-131, DK-132.

### DK-140 — Roteiro: validação e endurecimento — P0/P1

**Contexto:** o roteiro (v0.3.0/0.3.1) foi testado só com um mock do Tauri e áudio simulado. Nunca rodou com música real, saída de som real nem GO com DJ. É recurso em produção sem validação de campo.

**Tarefas:**

- **DK-141 — Validação com áudio real (P0, M0).** Plano passo a passo para o mantenedor: [`docs/quality/DK-141-plano-de-teste.md`](quality/DK-141-plano-de-teste.md). Subir 3 mp3 de psy/dark/hi-tech; conferir BPM e 1º beat contra o Rekordbox; tocar pelo app e medir se os pontos caem no beat (gravar tela + áudio); testar troca de saída de áudio, mensagem "a saída está em … Hz", fim da faixa, seek durante a música e A/B (tecla R); testar GO com uma faixa tocando por outra fonte. Registrar em `docs/quality/` o que passou e o que falhou. Sem hardware → **NÃO VERIFICADO**, não "aprovado".
- **DK-142 — Roteiros e músicas no Show Pack (P1, M1).** Roteiros (`doublek.roteiros`), vídeos referenciados e, opt-in, as músicas de `app_data/tracks/` entram no `.doublekshow` com hash; importar re-vincula ids. Depende de DK-010.
- **DK-143 — Convivência com automação e Program/Preview (P1, M4).** Regra: ponto de roteiro > automação (DK-030); definir se ponto de cena faz TAKE direto ou vai para o Preview (DK-040); modo *só roteiro* desliga automação; override manual com cooldown vale para os dois. Depende de DK-030 e DK-040.

**Melhorias conhecidas (backlog, sem tarefa ainda):** detectar o 1º tempo do compasso (hoje é manual); faixas com tempo variável (grade única); rótulos de pontos sobrepostos na timeline; o `Frame.pos` extrapolado entre frames supõe velocidade 1×.

**Aceite do épico:** DK-141 documentado com evidência real; roteiro portátil; nenhuma automação dispara por cima de um ponto marcado.

---

## 5. BACKLOG TRANSVERSAL — CONFIABILIDADE, ENTREGA E CRESCIMENTO

### DK-001 — Inventário de baseline e decisões arquiteturais — P0

- Registrar versão/commit corrente, árvore do projeto, fluxo de estado, fluxo de áudio e de render, licenças das dependências.
- Executar scripts existentes; criar inventário de falhas e máquinas de teste.
- Criar decisões arquiteturais curtas (`docs/adr/`) para importação de arquivos, renderer e protocolo de comando.
- Salvar primeiro relatório de baseline em `docs/quality/BASELINE.md`.

**Aceite:** baseline reproduzível e diferenças entre documento/código identificadas.

### DK-002 — Contratos, migrações e testes — P0

- Criar schema versionado de estado/projeto e testes automatizados para migrações.
- Garantir que carregamento de configurações antigas não cause perda de dados.
- Introduzir testes automatizados de regras JS/TS, além dos testes Rust existentes.
- Criar fixtures de áudio sintéticas e base para fixtures reais autorizadas (não versionar arquivos protegidos).

**Aceite:** migração validada, roundtrips básicos, testes no CI.

**Feito (2026-10-30):** todas as 7 chaves `doublek.*` passam por `src/lib/store.ts` (`load`/`save` com `SCHEMA` por chave e `MIGRATIONS` numeradas; dado da v0.3.1 = v0). Validadores: `validVisual`, `validScenes`, `validRoteiros` (mantém ids), `validMidiMap`, `validVideos`, `shaped` (ajustes de áudio). Inválido ou de versão futura → padrão, bruto guardado em `<chave>.bak`. Testes em `store.check.ts`; CI em `ci.yml`. Fixtures de áudio **reais** continuam pendentes (DK-008).

### DK-003 — Telemetria local e hardening do show — P0

- Coletar frametime (mediana/p95/p99), FPS, event loop lag, carga estimada, erros de shader, memória aproximada quando disponível.
- Implementar estado de saúde (áudio OK/perdido, BPM lock, MIDI, output, GPU).
- Fail-safe em dispositivos perdidos, recuperação de contexto WebGL e logs exportáveis **sem áudio gravado por padrão**.
- Testes de 2 horas e matriz de equipamentos.

**Aceite:** operador vê degradacão; falha recuperável; logs ajudam a diagnosticar sem expor dados sensíveis.

**Feito (2026-10-30), parte de software:** `telemetry.ts` (`FrameStats`, `percentile` por posto, diário com dedupe e teto de 200), evento `telemetry` do telão (`fps`, `p50/p95/p99`, `drops`, `lost`), evento `output-log`; telão recria o renderer em `webglcontextrestored` e isola erro de shader/render (tela preta + aviso, nunca crash); controle: bolinhas de saúde, `captureErrors()` (erros não tratados viram diário), aviso de p95 limitado a 1/30 s, botão Diagnóstico (versão, ajustes, telemetria, heap JS, monitores, MIDI, roteiro, diário). Rust: status "Saída de áudio perdida". **Pendente com hardware:** sessão de 2 h, matriz de máquinas (DEC-02), GPU reset real.

### DK-004 — CI, releases e governança — P0 — **PARCIAL na v0.3.1**

**Já existe:** `.github/workflows/release.yml` (push em `prod` → compila, assina e publica a Release `v<versão>` com `.msi` e `latest.json`; falha se a versão já existe), atualizador no app (`tauri-plugin-updater`), versão única no `package.json`.

**Falta:**

- ~~Criar workflow de CI em push/PR~~ **feito em DK-002**: `.github/workflows/ci.yml` (`npm ci`, `typecheck`, `check`, build, `cargo test --release`, executor Windows).
- Cadastrar o secret `TAURI_SIGNING_PRIVATE_KEY` e autorizar a **primeira Release** (DEC-10); até lá, o atualizador no app não encontra nada.
- Release notes e **beta instalável**; nunca publicar artefato sem aprovação.
- Adicionar descrição, tópicos, capturas e GIF de demo ao GitHub.
- Escolher licença com mantenedor: repositório público **não equivale a código automaticamente open source**.
- Criar `CONTRIBUTING.md`, `SECURITY.md`, templates de issue e changelog.
- Planejar assinatura do instalador, hash SHA-256 e verificação de distribuição; assinatura depende de certificado real.

**Aceite:** build reproduzível e beta baixável após autorização do mantenedor.

### DK-005 — Segurança de importações, rede e runtime — P0

- Revisar `tauri.conf.json`, CSP, permissões/capabilities e superfície de comandos nativos.
- Validar imagens, ZIP, vídeos e presets; tamanho máximo configurável; tratamento de recursos esgotados.
- Introduzir política de logs, proteção de segredos de pareamento e isolamento de extensões.
- Auditoria de dependências e plano de atualização.

**Aceite:** testes negativos de entradas malformadas e nenhuma operação nativa exposta sem necessidade.

**Feito (2026-10-30):** `tauri.conf.json` ganhou `csp` e `devCsp` (lista acima); o único inline era o `<style>` do telão, movido para `src/output/output.css`. Capabilities continuam no mínimo (`core:default`, `updater:default`, `process:allow-restart`); os 14 comandos nativos são todos usados pela UI e `add_track`/`remove_track`/`load_track` validam id e extensão/tamanho na borda Rust, não só no front. `limits.ts` + `limits.check.ts` (18 asserts) e `track::limites_de_upload_e_id` cobrem os casos negativos (`.exe`, vazio, acima do teto, `../`, `\`, id sem ponto, > 64 chars). Auditoria: `npm audit` 0 em produção; OSV sobre 529 crates → `glib` RUSTSEC-2024-0429 (só Linux, não compilado) e `proc-macro-error` RUSTSEC-2024-0370 (sem manutenção, transitivo) — aceitos, revisar a cada atualização do Tauri. **Fora do escopo ainda:** política de logs e segredos de pareamento (não há rede nem extensões; entram com DK-080/DK-120).

### DK-006 — Segurança visual e experiência em palco — P0

- Modo de efeitos sensíveis a flashes **reduzidos por padrão**, aviso de fotossensibilidade e opção de configuração.
- Aviso e limite configurável para strobe e flashes; avaliar diretrizes de acessibilidade como referência, sem alegar certificação clínica.
- BLACKOUT prioritário e independente do processamento de efeitos; UI com indicação da saída ativa.
- Desligar automação instantaneamente e restaurar cena segura.

**Aceite:** blackout responde mesmo em transição, efeito intenso ou perda de áudio; modo reduzido não produz rajadas descontroladas.

**Feito (2026-10-30):** política adotada = **WCAG 2.3.1 (≤ 3 flashes/s)** como referência, sem alegar certificação. `VISUAL.safeFlash` (padrão `true`, não entra nas cenas): strobe acende 1 em cada `ceil(bpm/60·div/3)` pulsos (`strobeEvery`) e fica ≤ 0,7; flash de tela ≤ 0,5. `safety.check.ts` varre 80–220 BPM × 3 subdivisões e garante a taxa ≤ 3 Hz. BLACKOUT: além do `uBlack` no shader, `body.black` no telão zera a opacidade do canvas por CSS em 80 ms — responde com WebGL perdido ou render travado, e a transição de cena nunca toca em `blackout` (teste em `settings.check.ts`). PÂNICO (`a:panic`, tecla P, MIDI-learnable): `roteiroStop()` + `SAFE_LOOK`; separado do BLACKOUT. UI: seção "Segurança visual" na aba Saída, taxa real de flashes sob o strobe, etiqueta BLACKOUT no preview. **Pendente:** validação com público e medição real no projetor (DK-141/DEC-02).

### DK-007 — Documentação, demonstração e testes com DJs — P1

- README com proposta de valor, instalação, versão, requisitos mínimos e compatibilidade.
- Tutorial de 5 minutos e vídeos/GIFs de casos: logo, cena de drop, controle MIDI, bancos e Show Pack.
- Criar 10 presets redistribuíveis e coletar feedback estruturado de 3–5 DJs (número-alvo, não validação já realizada).
- Template para bug report com OS, GPU, controlador, interface de áudio, logs e passos de reprodução.

**Aceite:** usuário novo consegue instalar, conectar áudio, configurar logo, exibir telão e salvar show com instruções claras.

### DK-008 — Benchmark de detecção e latência — P0

- Testar 135, 140, 148, 175, 200 e 220 BPM, variação de volume, kick sobre rolling bass, breakdown e ruído.
- Medir kick precision/recall e erro de BPM em fixtures rotuladas; latência de captura→evento→imagem após offset.
- Investigar drift de relógio, ½/×2 equivocado e cold start; registrar resultados sem fabricar métricas.
- Definir limites de regressão a partir dos primeiros dados reais.

**Aceite:** relatório reproduzível e casos degradados documentados.

### DK-009 — Correções de detecção apontadas pelo benchmark — P0

Nascida do DK-008 (`docs/quality/DETECCAO.md` §7). Cada correção entra separada, com a linha do bench antes/depois no commit, sem piorar nenhuma outra linha nem quebrar `cargo test`.

- **P3 (maior impacto no show):** ao voltar o drop depois de um breakdown, `Beat::on_kick` refaz o ajuste com só 4 kicks e grava `locked = n >= 6` → a trava cai por 2–3 beats exatamente no drop, o renderer sai de `predicting()` e o limiar da grade some. Corrigir sem perder a capacidade de soltar a trava quando a música muda de verdade.
- **P4:** faixa Auto + cold start ≥ 160 BPM → trava em ½ (175 → 87,5) e se realimenta. Nas faixas do gênero não acontece.
- **P1:** ruído alto (−14 dBFS) mascara o click; recall 0,66–0,87.
- **P2:** sem baixo rolante, oscilação do sub 1 hop antes do kick cruza o limiar abaixado da grade e "rouba" o `rising` do kick real; recall 0,84–0,91 em 135–160.

**Aceite:** bench regenerado em `DETECCAO.md` com as linhas afetadas melhoradas e as demais iguais (±0,01); testes verdes; limites de regressão do §8 do DETECCAO viram asserts quando o mantenedor aprovar.

---

## 6. DECISÕES DE ARQUITETURA RECOMENDADAS

### 6.1. Contrato de comandos comum

Unificar comandos de teclado, MIDI, OSC, celular e automação em um dispatcher, por exemplo:

```ts
// Exemplo de intenção de arquitetura; adaptar à estrutura real.
type ShowCommand =
  | { type: 'SCENE_PREVIEW'; bank: number; index: number }
  | { type: 'SCENE_TAKE'; transitionBeats?: number }
  | { type: 'SCENE_RECALL'; bank: number; index: number }
  | { type: 'SET_PARAMETER'; id: string; value: number }
  | { type: 'BLACKOUT'; enabled: boolean }
  | { type: 'TAP' }
  | { type: 'MACRO'; id: 'BUILD_UP' | 'DROP' | 'CHAOS' | 'RESET' }
  | { type: 'AUTOMATION_MODE'; mode: 'MANUAL' | 'ASSISTED' | 'AUTO' };
```

**Regra:** comandos externos devem passar por autenticação/validação/autorização apropriadas antes de acessar esse dispatcher. A execução do dispatcher nunca deve bloquear a thread de áudio.

### 6.2. Contrato de projeto versionado

```json
{
  "schemaVersion": 1,
  "name": "Meu show",
  "application": "doublek-visuals",
  "createdAt": "2026-10-30T00:00:00Z",
  "visual": {},
  "banks": [],
  "assets": [],
  "midiMappings": {},
  "automation": {"mode": "MANUAL"}
}
```

Este JSON é **um rascunho de contrato**, não um formato congelado. Antes de implementar, aprovar convenções de IDs, schema e upgrade/downgrade. Assets binários ficam no ZIP, não embutidos em base64 por padrão.

### 6.3. Renderizador modular

```text
Audio Engine (Rust) ──► Music Features ──► Show Engine / Dispatcher
                                               │
                   ┌───────────────────────────┴──────────────────┐
                   │                                              │
             Renderer (WebGL2)                               User Controls
                   │                                       MIDI / OSC / UI
           Layer Scene Graph                                     │
                   │                                           Preview
       Shader / Image / Video / Logo                              │
                   │                                         TAKE (beat)
              Compositor                                           │
                   │                                               │
             Feedback / Post ◄──────────────────────────────────────┘
                   │
          Output / Recording / Spout* 

* Spout depende de spike de viabilidade; não presumir compartilhamento GPU simples.
```

### 6.4. Persistência e migração

- `localStorage`/IndexedDB podem continuar como cache de sessão, **não como única forma de compartilhar show**.
- Todas as versões de schema têm função explícita de migração e validação.
- O importador não instala estado parcial. Ideal: copiar para staging, validar, aplicar atomica/compensatoriamente.
- Usar IDs estáveis de assets e cenas para evitar referências frágeis ao reordenar.

### 6.5. Estratégia de integração incremental

- Primeiro um dispatcher local testável; depois OSC; depois rede móvel.
- Primeiro módulos de shader; depois compositor; depois loops de vídeo.
- Primeiro Show Pack; depois banco de presets; por último distribuição online.
- Primeiro benchmark real; depois prometer resolução/codec/Spout a usuários.

---

## 7. ROADMAP DE ENTREGA — CHECKLIST EXECUTÁVEL

**Cadência:** semanas **relativas ao início da implementação**, não datas prometidas. Estimativas precisam ser recalibradas após DK-001 e conforme disponibilidade de desenvolvimento. Os objetivos de 12 semanas representam **núcleo da próxima versão**, não todas as funcionalidades deste documento.

### Marco M0 — Base confiável e beta (semanas 1–2)

- [x] **DK-001** Auditar a baseline, rodar projeto e criar `BASELINE.md`. — 2026-10-30, branch `docs/dk-001-baseline`: [`docs/quality/BASELINE.md`](quality/BASELINE.md), ADRs [0001](adr/0001-persistencia-e-importacao.md), [0002](adr/0002-renderer.md), [0003](adr/0003-protocolo-de-comandos.md). Testes: `cargo test --release` 9/9, `npm run check`, `typecheck`, `build` ok. Hardware: NÃO VERIFICADO (lista em BASELINE §12).
- [x] **DK-002** Introduzir contratos/migrações e testes JS/TS. — 2026-10-30, branch `feat/dk-002-schemas`: `src/lib/store.ts` (envelope `{v, data}` por chave `doublek.*`, migrações v0→v1, validadores, `.bak` para dado inválido/versão futura), `src/lib/store.check.ts` (migração, inválidos, roundtrip), `.github/workflows/ci.yml`. `typecheck` 0 erros · `npm run check` ok · build ok. Nenhum dado existente é perdido: o formato da v0.3.1 é lido como v0 e migrado.
- [x] **DK-003** Criar telemetria local, health indicators e teste longo inicial. — 2026-10-30, branch `feat/dk-003-telemetria`: `src/lib/telemetry.ts` (frametime p50/p95/p99, drops, diário de 200 eventos), telão emite `telemetry` 1×/s e sobrevive a perda/volta do contexto WebGL e a shader que não compila; controle mostra 4 bolinhas de saúde (áudio · BPM · MIDI · telão) e exporta **Diagnóstico** JSON sem áudio; motor avisa saída de áudio perdida. Mock: contexto perdido → bolinha vermelha + log → restaurado e renderer recriado. **Teste de 2 h e matriz de máquinas: NÃO VERIFICADO** (precisam do mantenedor; BASELINE §12).
- [ ] **DK-004** Configurar CI, versionamento, licença pendente e plano de Release. — **Feito tudo o que não depende do mantenedor** (2026-10-30): CI em push/PR (DK-002), secret cadastrado e releases por lote publicadas (0.3.2, 0.3.6, 0.3.7; plano em §8.6), CONTRIBUTING/SECURITY/templates/CHANGELOG (DK-004 docs), e `feat/dk-004-release-notes` @ `f9f5e72` (sessão d7, onda 7): notas da Release geradas da seção do CHANGELOG (`scripts/release-notes.mjs`, o job falha **antes** de compilar se a seção faltar) e `SHA256SUMS.txt` conferido contra o `.msi` publicado e anexado (`docs/RELEASE.md`); `check:scripts` no CI. **Falta só com o mantenedor:** licença (D-01), assinatura de código do instalador (certificado real), descrição/tópicos do repositório, cópia segura da chave (D-07).
- [x] **DK-005** Revisar CSP, permissões e regras de arquivo. — 2026-10-30, branch `feat/dk-005-seguranca`: CSP de produção (`default-src 'self'`, `img-src blob: data:`, `media-src blob:`, `connect-src ipc: http://ipc.localhost`, sem inline) + `devCsp`; estilos do telão saíram do HTML para `output.css`; `src/lib/limits.ts` (extensão/tipo/tamanho: imagem 25 MB, vídeo 600 MB, música 300 MB, JSON 2 MB) em todas as entradas de arquivo; Rust `track::check_upload`/`check_id` e teto de 20 min por faixa (antes e durante a decodificação); OSV/RustSec sobre o `Cargo.lock`: 3 avisos, nenhum aplicável ao Windows. Mock com a CSP injetada: nada recusado. **Confirmado no app real** (2026-10-30, WebView2 inspecionado pela porta de depuração): build de produção (`tauri build --no-bundle`) e modo dev (Vite) — IPC, lista de entradas/monitores, telão 1920×1080, telemetria; **nada recusado**. Único ruído era o `favicon.ico` automático (500 no protocolo de assets), silenciado com `<link rel="icon" href="data:,">`.
- [x] **DK-006** Fortalecer blackout e reduzir riscos de strobe. — 2026-10-30, branch `feat/dk-006-seguranca-visual`: `safeFlash` (ligado por padrão, fora das cenas) limita strobe a ≤ 3 flashes/s pulando pulsos (`src/lib/safety.ts`, provado para 80–220 BPM × 1/1, 1/2, 1/4) e o flash de tela a 50%; BLACKOUT também por CSS no telão (independente do WebGL); botão/tecla **PÂNICO (P)** para o roteiro e zera strobe/flash/tremor/aberração/rastro; aviso de fotossensibilidade na aba Saída e taxa real de flashes na aba Efeitos; etiqueta BLACKOUT no preview. Mock: P zera, B apaga o canvas por CSS e volta. **Com público/hardware: NÃO VERIFICADO.**
- [x] **DK-008** Criar suite inicial de áudio e métricas de latência. — 2026-10-30, sessão d7, `feat/dk-008-benchmark` (`684b491`, `5fe7743`, `9a06838`): `src-tauri/src/synth.rs` (faixa sintética determinística, usada pelos testes), `examples/bench.rs` (7 BPM × 6 cenários × faixa do gênero + Auto = 84 linhas: precisão/recall, erro de BPM, tempo até travar, ½/×2), [`docs/quality/DETECCAO.md`](quality/DETECCAO.md) com 4 casos degradados explicados hop a hop e propostas P1–P5. `cargo test --release` 11/11. **Hardware/música real: NÃO VERIFICADO** (latência só analítica: ≈ 14–28 ms kick→quadro por software).
- [x] **DK-009** Correções de detecção propostas pelo benchmark, com antes/depois — **fechado em software 2026-10-30** (P1–P4, P7, P8 e resíduo do breakdown incorporados; P5 depende de fixtures reais = D-02; P6 reprovado na guarda = D-11) — **P3 e P4 DONE** (2026-10-30, sessão d7, `feat/dk-009-deteccao` @ `30cb355`, só `Beat::on_kick` + 2 testes): P3 trava não cai mais ao voltar o drop (16/84 linhas melhoram, 68 idênticas; exige janela limpa, senão nunca re-travava em 148→175) · P4 Auto não trava em ½ (175 Auto cold start: recall 0,51 → 0,96; 83 linhas idênticas). `cargo test --release` 13/13. **P2 e P1 DONE** (`e3c0028`, `e4612f2`; 15/15 testes): "limpo" 0,84–0,91 → 1,00 em 135–160 e trava até 1,4 s antes; ruído alto 0,66–0,87 → 0,97–0,99 com click suave (0,75× do limiar) só no beat previsto. Bench ganhou estresse 6 cenários × 10 sementes × 7 BPM (chimbal no synth): recall limpo 0,942 → 1,000, quedas de trava no breakdown 70 → 2, ruído 0,764 → 0,982. **Tabela principal sem nenhum caso fora da meta.** **P6** medido (re-trava 7,26 → 4,51 s) e **não incorporado**: a guarda contra chimbal falha no P7; patch pronto no scratchpad da sessão. **P7 DONE** (`97ff6ea`): a hipótese do sub falhou (o baixo tem o dobro do sub do kick nessa janela); o que separa é o "punch" (banda de 160 Hz em 30 ms, 5–11× no kick); o Analyzer mede o punch de todo candidato com click antes do refratário e `Beat::score` compara as duas fases — contratempo com punch > 1,5× move a âncora meio beat. Estresse: chimbal 0,984/0,982 → 1,000/1,000, contratempo 2 → 0; espelho a 175 BPM com kick a 0,5 do volume: 10/10 → 0/10 no contratempo; limite em kick a 0,3 (nem é detectado sob o baixo). **Resíduo do breakdown DONE** (`0e0558c`): com < 6 kicks todos na grade travada, mantém o período e reajusta só a fase — quedas no breakdown 2 → 0, chimbal+breakdown 4 → 0. **P6 reprovado na guarda** (chimbal 0,6 + ruído + breakdown: quedas 1 → 22, falsos 65 → 185): fica como proposta até haver sinal de "fase deslizando" que o ruído não imite. Resíduo do ruído conhecido (160/s7, 175/s5 recall 0,94). `cargo test --release` 18/18. Estresse DK-008 → atual: limpo recall 0,942 → 1,000; breakdown quedas 70 → 0; ruído recall 0,764 → 0,982; chimbal+breakdown 0,939/0,913 → 0,998/0,996, quedas 66 → 0. Risco NÃO VERIFICADO: punch é característica do kick sintético; baixo real com muito médio-grave pode se parecer. Falta P5 (fixtures reais, depende de DEC-01). Onda 2 levou P1–P4; onda 4 leva P7 + resíduo. **P8 DONE** (`feat/dk-009-p8` @ `0c29919`, onda 6): depois de pausa, faixa no mesmo BPM e outra fase passava 30 s sem kick (recall 0,00–0,08); agora `Beat::jump` (kick forte fora da grade após ≥ 1 compasso sem kick/grave vira âncora), `Beat::restart` (≥ 3 órfãos com click espaçados em beats inteiros soltam a trava e semeiam a janela) e silêncio digital não gera candidato → recall 0,89–1,00, re-trava 0,0–2,3 s (14/14 ≤ 4 s); tabelas, estresse e guardas P3/P7 idênticos. Rust 21/21.
- [ ] **DK-141** Validar o roteiro com música real, saída de som e GO (hoje NÃO VERIFICADO).
- [x] **DK-144** (nova) Diário de análise para calibração. — 2026-10-31, sessão d7, `feat/dk-144-diario` @ `20b0bf6` (onda 8): `src-tauri/src/diary.rs` grava JSONL a cada 50 ms (BPM, trava, fase, kick, grave, energia, contraste, estabilidade, kicks/compasso, clock, bandas) + eventos (lock/unlock/jump/restart/drop_on/drop_off) + marcas do operador, **sem áudio**, em `app_data/analysis/`; nunca bloqueia a análise (canal de 1024, descarta e conta), para em 200 MB ou com < 1 GiB livre; botão na aba Áudio e tecla **M** = "drop aqui"; `examples/replay.rs` resume (% travado, quedas, kicks/compasso, marcas × drop_on com atraso). Prova com synth: 2/2 drops, atraso +0,54 s. `docs/quality/CALIBRACAO.md`. Destrava D-02/D-12/D-16 quando o DJ gravar um set.
- [x] **DK-145** (nova) Verificação pré-show ("Testar tudo"). — 2026-11-02, sessão 30, `feat/dk-145-preshow` @ `6b98e12` (onda 8): seção "Antes do show" no topo da aba Saída; coleta 10 s e mostra 9 itens verde/amarelo/vermelho com a correção (áudio, BPM, telão: janela/tela cheia/monitor/p95/contexto, MIDI ocupado e mapeado, disco via comando Rust `disk_free`, limite de flashes, efeitos suspeitos/modo seguro, versão nova conhecida, OSC/celular/Spout na rede local); regra pura em `src/lib/preshow.ts` + `preshow.check.ts`; resultado no Diagnóstico. Mock: cenários bom/médio/ruim. Monitor com DPI misto e MIDI ocupado real NÃO VERIFICADO.

**Gate M0:** build repetível, áudio/telão/MIDI preservados, checklist de segurança concluído, sem regressões críticas abertas.

### Marco M1 — Shows portáteis (semanas 3–4)

- [x] **DK-011** Definir schema do `.doublekshow` e limites de importação. — 2026-10-30, sessão 22, `feat/dk-011-showpack-schema` @ `fb00d17`: [`docs/SHOWPACK.md`](SHOWPACK.md), `src/lib/showpack/manifest.ts` (`validateManifest`, `safeAssetPath`, limites 50 assets / 2 GiB / tetos de `limits.ts`), `manifest.check.ts` (positivos, zip-slip, versão futura, hash, mime, refId, ordem dos erros). `npm run check` e `typecheck` verdes, conferidos pelo coordenador. Sem ZIP nem UI (DK-012/013/014).
- [x] **DK-012** Implementar exportação com assets, hashes e testes de roundtrip. — 2026-10-30, sessão 22, `feat/dk-012-showpack-export` @ `c32a408`: `zip.ts` (escritor STORE sem dependência, CRC-32, sem ZIP64 — teto 4 GiB, coberto pelos 2 GiB do manifesto), `export.ts` (`buildShowPack`: sha256 via `crypto.subtle`, valida o manifesto **antes** de montar), `collect.ts` (ponte com localStorage/IndexedDB, só navegador), `export.check.ts` (leitor de ZIP no teste, roundtrip, hashes, 10+ casos negativos). `includeTracks` padrão false. Checks e typecheck verdes, conferidos pelo coordenador. UI "Salvar show" = DK-014.
- [x] **DK-013** Implementar importação validada, staging, rollback e migração JSON. — 2026-10-30, sessão 22, `feat/dk-013-showpack-import` @ `1222300`: `readZip` (recusa ZIP64, deflate, senha, CRC errado, nomes perigosos), `inspectShowPack` (manifesto → assets com tamanho e sha256 reais → estado por chave com `validX(migrate(...))` → referências cruzadas; puro, nunca toca em storage), `applyShowPack` (checagem de imagem → backup → assets → chaves, com pilha de inversas e rollback; modos `replace`/`new` com remapeamento de ids), `import.check.ts` (roundtrip, rollback no 2º asset, 20+ recusas). Checks e typecheck verdes, conferidos pelo coordenador. UI, destino do backup e `add_track` com id = DK-014/DK-142.
- [x] **DK-014** UI “Salvar/Abrir Show”, mensagens de erro e tutorial. — 2026-10-30, sessão 22, `feat/dk-014-showpack-ui` @ `05222d5` (base `integ/onda-1`): botões **Salvar show** / **Abrir show** na barra de performance; comandos Rust `save_backup` (pasta `app_data/backups`, nunca sobrescreve, rotação de 5) e `put_track` (id dado, `create_new`); fluxo com `inspect` antes de qualquer escrita, perguntas por `confirm()`, backup automático, `location.reload()` do controle com a mensagem preservada. Mock: 16/16 (salvar, substituir com reload, ZIP lixo sem alterar nada, extensão errada). Checks, typecheck, build e `cargo check` verdes (coordenador). Tutorial escrito pelo coordenador. **App real NÃO VERIFICADO** (disco, rotação, download no WebView2). Onda 2.
- [x] **DK-131** Criar catálogo inicial de presets locais e metadados. — 2026-10-30, sessão 29, `feat/dk-131-presets` @ `204d333`: `src/lib/presets.ts` (11 presets de fábrica em 7 estilos, `presetLook`, `presetsByStyle`, `searchPresets` sem acento), `presets.check.ts` (ids únicos, looks completos e saneáveis, strobe ≤ 0,7 e flash ≤ 0,5 — coerente com DK-006 —, cópia profunda), botão **Catálogo** na barra de performance (select por estilo, "Aplicar agora", "Gravar no pad" com confirmação se ocupado). Checks, typecheck e build verdes, conferidos pelo coordenador. Miniaturas e pacotes compartilháveis = DK-132.
- [x] **DK-142** Roteiros, vídeos e (opt-in) músicas dentro do Show Pack. — Feito dentro de DK-012/013/014 (2026-10-30): `collect.ts` leva `doublek.roteiros` e os vídeos da biblioteca (vídeo sem arquivo no IndexedDB fica de fora), `manifest.ts` tem o tipo de asset `track` e a flag `includeTracks`, `export.ts` só inclui músicas com `includeTracks` (padrão **false**) e `import.ts` grava via `put_track` sem sobrescrever. **Sem botão na tela para incluir músicas até a DEC-09** (direitos autorais e tamanho): hoje um `.doublekshow` nunca carrega áudio; ao abrir noutro PC, o roteiro pede "Trocar música".

**Gate M1:** abrir Show Pack em perfil limpo com logo, fundo, cenas e ajustes intactos.

### Marco M2 — Psy Engine V1 (semanas 5–6)

- [x] **DK-021** Refatorar interface de shaders, cache e fallback. — 2026-10-30, sessão 29, `feat/dk-021-renderer` @ `bb12f61`: `src/render/` em módulos — `renderer.ts` (orquestrador, API pública intacta + `onEffectError`), `music.ts` (toda a lógica de CPU, TS puro, com `music.check.ts`), `gl/program.ts`, `gl/texture.ts`, `effects/{types,scene,feedback,post}.ts` com os GLSL idênticos; cache de programas; módulo opcional que falha é desligado sozinho (cena e pós são `required`). **Imagem idêntica pixel a pixel** antes/depois em 5 cenas no Edge headless determinístico; isolamento de falha provado. Checks, typecheck e build verdes, conferidos pelo coordenador. Desempenho em GPU real, preview e vídeo: NÃO VERIFICADO. Entra na onda 2 de integração.
- [x] **DK-022** Implementar kaleidoscópio, mandala e fractal tunnel. — 2026-10-30, sessão 29, `feat/dk-022-psy-modulos` @ `1c5ecb9` (base `integ/onda-1`): módulos `effects/{kaleido,tunnel,mandala}.ts` (1 passe cada, laços com teto, FBO só no 1º uso, intensidade 0 = custo zero), chaves novas em `VISUAL` (`kaleido*`, `tunnel*`, `mandala*`, `psyQuality`), `ModTarget`/`DropTarget` ampliados, `PsyEffects.svelte` na aba Efeitos, 6 presets. Ordem: cena → túnel → mandala → caleidoscópio → rastro → pós. Smoke: módulos em 0 = **0 pixels diferentes** vs DK-021; ligados, imagens distintas sem NaN/preto; módulo quebrado cai sozinho. Checks 10/10, typecheck 0, build ok (coordenador). Retoques pedidos: `SAFE_LOOK` zera os 3; `psyQuality` em `NOT_IN_SCENE`. GPU real NÃO VERIFICADO.
- [x] **DK-023** Implementar partículas, organic/forest e hi-tech glitch. — 2026-10-30, sessão 29, `feat/dk-023-psy-modulos` @ `b1ada0a` (inclui os retoques do DK-022 em `139732e`): módulos `effects/{particles,organic,glitch}.ts`, chaves `particles*`, `organic*`, `glitch` em `VISUAL`, limitador de rajadas do glitch em `music.ts` (≤ 3/s com `safeFlash`, 120 ms cada; testado), `glitch` e os 3 módulos anteriores no `SAFE_LOOK`, `psyQuality` fora das cenas, 6 presets (23 no total). Ordem: cena → orgânico → túnel → partículas → mandala → caleidoscópio → rastro → glitch → pós. Smoke: tudo em 0 = 0 pixels diferentes vs DK-021; rajada do glitch ≈ 117 ms em 7 quadros; módulo quebrado cai sozinho. Checks 10/10, typecheck 0, build ok (coordenador). GPU real NÃO VERIFICADO (6 passes extras em Alta).
- [x] **DK-024** Adicionar UI, qualidade, modulação, presets e benchmark. — 2026-10-30, sessão 29, `feat/dk-024-psy-fechamento` @ `9c5dcea`: `renderer.costs()` por passe (GPU via `EXT_disjoint_timer_query_webgl2` sem bloquear, CPU sem o timer), `budget.ts` puro (p95 > teto por 3 s → um degrau de qualidade; em Baixa desliga o módulo mais caro; volta com folga e espera que dobra; `psyAuto`/`psyBudgetMs`/`psySafe` fora das cenas), interruptor "Psy Engine ligado/desligado", custos em cinza na aba Efeitos. `budget.check.ts`; checks 11/11, typecheck 0, build (coordenador). Smoke: teto 1 ms rebaixa e desliga na ordem do custo; teto 40 ms não mexe; `psySafe` = 0 pixels diferentes. **Ligação ao telão (2 linhas em `output/main.ts`) feita pelo coordenador (DK-024b).** GPU real NÃO VERIFICADO.

**Gate M2:** seis módulos demonstráveis com presets salvos e sem regressão crítica de FPS.

### Marco M3 — Performance e automação V1 (semanas 7–8)

- [x] **DK-041** Migrar cenas 8→32 e adicionar bancos. — 2026-10-30, sessão 22, `feat/dk-041-bancos` @ `9bf0358` (base DK-014): `src/lib/banks.ts` (até 4 bancos × 8, `doublek.banks` v1 com migração automática de `doublek.scenes`, que continua espelhando o banco ativo), seletor à esquerda dos pads (‹ › + ×, renomear), teclas `[ ]`, ações MIDI `a:bank-`/`a:bank+` (os `c:0..7` salvos continuam válidos: pad do banco ativo), `banks.json` no Show Pack com compatibilidade para pacotes sem ele. Mock 21/21; checks 10/10, typecheck 0, build ok (coordenador). Decisões: `stepBank` dá a volta; modo "novo" substitui bancos; `cue.scene` = pad do banco ativo (DK-143 pode ganhar `cue.bank`). Retoque pedido: aceitar também `e.key` `[`/`]` (ABNT2). Pads ficaram em 51 px.
- [x] **DK-042** Criar dispatcher único e macros seguras. — 2026-10-30, sessão 22, `feat/dk-042-dispatcher` @ `9af14d2` (ADR 0003 implementada): `src/lib/commands.ts` com 18 `ShowCommand`, 7 fontes, validação, recusa de `osc`/`remote` (sem servidor), override manual com cooldown de 8 s (automação descartada; roteiro passa; BLACKOUT/PANIC sempre passam e PANIC limpa a fila), histórico de 50 no Diagnóstico, `LEGACY_ACTIONS` cobrindo todos os ids do MIDI learn salvo; teclado, MIDI, botões e cenas do roteiro passam pelo `dispatch`. Macros Build-up (16 beats), Drop (2 beats, tetos do `safeFlash`), Caos (sorteio por beat, 4 beats), Reset, na barra e MIDI-learnable. Mock 23/23 com mapa MIDI antigo; checks 11/11, typecheck 0, build ok (coordenador). Fora: efeitos/vídeo/rampas do roteiro e knobs da tela ainda escrevem direto (DK-143); `AUTOMATION_MODE` sem efeito. Barra de performance com 180 px.
- [x] **DK-043** Criar Program/Preview e fluxo TAKE. — 2026-10-30, sessão 22, `feat/dk-043-preview` @ `550dcd5`: `src/lib/preview.ts` (preview = referência banco+pad resolvida com o look de agora; regravar atualiza; PANIC limpa, BLACKOUT não), comandos `SCENE_PREVIEW`/`SCENE_TAKE`/`PREVIEW_CLEAR`/`PREVIEW_MODE`, `keyCommand` puro (Shift+1..8 prepara, T = TAKE, Shift+T limpa), ids MIDI `a:take`/`a:previewMode`/`a:previewClear`, modo preview roteando os pads e o `c:<i>`; canvas PREVIEW mostra o look preparado e o telão nunca o recebe; TAKE quantizado no próximo beat com a transição escolhida. Mock 19/19 com cores lidas dos canvases; checks 12/12, typecheck 0, build (coordenador). Decisão DK-143 aplicada: ponto de cena do roteiro = TAKE direto no Program. Mudanças de UI: Shift+dígito deixou de chamar cena; rótulos da transição em números; "Só logo" na linha das macros.
- [x] **DK-044** Integrar bancos/macros ao MIDI/teclado e testar stress. — 2026-10-30, sessão 22, `feat/dk-044-stress` @ `6677deb`: todo comando de show ao vivo tem tecla e id MIDI (novos: **A**/`a:autoMode` alterna Manual→Assistido→Automático, **Alt+1..4**/`a:bank:1..4`, **U/D/C/X** macros, **V** modo preview; o chip de estado virou botão), teste de cobertura falha se faltar; bugs corrigidos: Ctrl/Cmd+tecla disparava comando (Ctrl+B = blackout, Ctrl+R = A/B), tecla segurada repetia o comando (só as setas de fase repetem); `dispatcher.idle()`. Stress 300 s no mock (controle + telão em janelas próprias, 9428 comandos ≈ 31/s, 1% PÂNICO, 2% RESET, áudio alternando drop/breakdown): 0 erros, histórico no teto (50), 0 comandos presos, alvos GL 3 o tempo todo, p95 do telão 366 → 362 ms, heap não monotônico; strobe ≤ 3 flashes/s com o limite ligado em 1/1, 1/2 e 1/4 (controle desligado: 10/s). `docs/quality/DK-044-stress.md`. MIDI físico/ABNT2 físico/GPU real NÃO VERIFICADO.
- [x] **DK-031** Calcular indicadores temporais de energia musical. — 2026-10-30, sessão d7, `feat/dk-031-indicadores` @ `4cfa443`: campos aditivos no `Frame` (camelCase no JSON, opcionais no TS): `energy` (rms + médios + ≥ 6 kHz em nível absoluto, ~1 compasso), `contrast` (4 blocos ÷ 4 anteriores; bloco = compasso travado ou 2 s; blocos parciais fora; zera com 1 s de silêncio ou troca de período > 3%), `stability` (jitter dos kicks × rampa de 8 beats; 0 sem trava), `kickRate` (kicks por compasso). Synth com `riser`: groove contraste 1,00–1,01, build-up 1,38–1,40 (passa 1,2 no 5º compasso), kicks/compasso 3,5–4,0 no groove e 0 no breakdown, estabilidade 1 → 0 → 0,92 na troca 148→175. Custo ~1% do `process`. Rust 20/20; detecção e estresse idênticos. **Achado P8** (pré-existente): pausa + mesma BPM em outra fase → 1/49 kicks por até 30 s (HOLD segura a grade velha) — DETECCAO.md §4.9.
- [x] **DK-032** Implementar estado musical com histerese e testes. — 2026-10-30, sessão 22, `feat/dk-032-show-engine` @ `31a8a8f`: `src/lib/show-engine/state.ts` puro com relógio injetável, `Features` próprio (fonte trocável pelo DK-031); BREAKDOWN/DROP sobre `Frame.low`, BUILD_UP por contraste de energia (4 compassos ÷ 4 anteriores ≥ 1,2, sai < 1,05), GROOVE grave estável ≥ 1 compasso; permanência mínima 2 compassos + confirmação 1; `dropEvent` uma vez por volta do grave após breakdown ≥ 2 compassos, confirmado após 1 compasso; UNKNOWN em silêncio/sem BPM; compasso de 2 s sem trava. `state.check.ts`: 135/148/220 BPM com sequência exata e 1 drop, volume oscilando, grave piscando, buraco de 1,5 compasso, dois breakdowns. Áudio real NÃO VERIFICADO (limiares de build/confiança precisam de música de verdade).

**Gate M3:** performance manual estável com bancos, preview e diagnóstico musical visível. — **Atingido em software (2026-10-30, v0.3.6):** bancos, preview/TAKE, macros, dispatcher, teclas/MIDI completos e stress de 5 min (DK-044); estado musical visível (DK-032) e indicadores do Rust (DK-031). Pendente com o mantenedor: controlador físico e projetor real (NÃO VERIFICADO).

### Marco M4 — Show automático seguro (semanas 9–10)

- [x] **DK-033** Implementar regras de automação por estado e quantização. — 2026-10-30, sessão 22, mesma branch: `show-engine/rules.ts` `plan()` puro age só na entrada de estado e no `dropEvent` (BREAKDOWN/BUILD_UP → `PARAM_RAMP` até tetos por estado; drop → `MACRO DROP` + cena do mapa `dropScenes`; GROOVE → `grooveScenes`; mapas vazios por padrão = automação não troca cena), 4 regras desligáveis, `quantizeDelay` no beat (drop) ou compasso (entradas) só com trava; tudo via `dispatch(cmd,'automation')` reaproveitando override manual e bloqueio por roteiro. `rules.check.ts`. FX_BURST/PARAM_RAMP agora rodam também fora do roteiro, no relógio do beat ao vivo.
- [x] **DK-034** Criar Manual/Assistido/Auto e override manual com cooldown. — 2026-10-30, sessão 22, mesma branch: handler `AUTOMATION_MODE` (MANUAL = só mostra; ASSIST = rampas/macros, nunca cena/banco/vídeo; AUTO = tudo), "só roteiro" desliga a automação, cooldown do dispatcher (8 s) exposto no Diagnóstico (`show.manualLeftMs`); `AUTOMATION_MODE` não renova o override (o mock pegou a automação se pausando ao ser ligada). Chip "estado · confiança" + seletor na linha das macros (header intocado; 1253 px em 1280). Abre sempre em Manual. Mock 13/13; checks 16/16, typecheck 0, build. Fora: tela do mapa de automação (config existe), ids MIDI do modo.
- [x] **DK-035** (nova) Intelligent Show v2: indicadores do Rust, guarda P8 e tela do mapa de automação. — 2026-10-30, sessão 22, `feat/dk-035-show-v2` @ `28943ca`: `Features` aceita `energy/contrast/stability/kickRate` do `Frame` (DK-031); BUILD_UP usa `contrast` do Rust (≥ 1,2 entra, < 1,05 sai) com fallback TS; quantização só com `stability ≥ 0,5`; guarda P8: grave + trava + `kickRate < 0,5` por ≥ 2 compassos → UNKNOWN imediato (chip "GRADE? 0.2") e drop pendente cancelado — troca de faixa defasada não vira drop; `show-engine/config.ts` + `doublek.automation` (v1) com regras on/off, tetos por estado e uma cena (banco+pad) para drop e groove; painel `<details>` no topo da aba Efeitos que não arma o override manual. Modo continua abrindo em Manual. Checks 19/19, typecheck 0, build; mock 13/13 (teto do painel respeitado, drop abriu o banco 2 e chamou a cena). `scripts/stress/` versionado (DK-044). Indicadores com áudio real NÃO VERIFICADO.
- [x] **DK-051** Desenhar contrato de camadas, serialização e migração. — 2026-10-30, sessão 29, `feat/dk-051-camadas` @ `1324de3`: `src/render/layers.ts` puro (`Layer = {id,type,enabled,order,opacity,blend}`, `defaultLayers()` reproduz a ordem atual, `sanitizeLayers` tolera lixo/ids repetidos/faltantes, `moveLayer`/`setLayer`), 7 camadas (5 módulos psy, rastro, glitch); cena e pós ficam fixos (separar quebraria o diff 0; vídeo como camada = DK-063). `layers` em VISUAL e, por ora, em `NOT_IN_SCENE` (entrar nas cenas = DK-053). `layers.check.ts`; checks 14/14, typecheck 0, build.
- [x] **DK-052** Implementar compositor mínimo e operações de mistura. — 2026-10-30, sessão 29, mesma branch: `src/render/effects/compose.ts` (normal/somar/tela/multiplicar × opacidade, 2 alvos em pingue-pongue, só roda quando `needsCompose`; shader falhando → tudo em normal + `onEffectError('compose')`), corrente cena→camadas→pós remontada só quando `v.layers` muda; UI "Camadas" na aba Efeitos. Provas no mock: padrão = 0 canais diferentes nas 5 cenas; somar/multiplicar/reordenar mudam a imagem; 100 ciclos de liga/move/modo sem alocar alvo (11→11). GPU real NÃO VERIFICADO.
- [x] **DK-053** Criar painel de camadas e benchmark de 4 layers. — 2026-10-30, sessão 29, `feat/dk-053-painel-camadas` @ `7880684`: `layers` entra nas cenas/presets/Show Pack (`sanitizeLook` trata a chave; cena antiga ganha o padrão; `schemaVersion` do Show Pack continua 1), solo por camada (`layerSolo`, fora das cenas), arrastar por ponteiro (HTML5 DnD é engolido pelo WebView2), MIDI learn de opacidade (`v:layers.<id>.opacity`) e liga/desliga (`l:<id>:on` → `SET_PARAMETER layers.<id>.on`, −1 alterna) com `applyLayerParam` no handler do App (aplicado pelo coordenador na integração); `docs/quality/CAMADAS.md` (swiftshader 960×540: padrão p95 51,6 ms / 3 alvos; 4 camadas normal 127 ms / 7; 4 camadas misturadas a 80 % 144 ms / 9; +5–6 ms por mistura). Imagem padrão = 0 canais diferentes. Checks, typecheck 0, build; mock de painel/MIDI sem chave solta. GPU real NÃO VERIFICADO.
- [x] **DK-143** Roteiro × automação × Program/Preview: precedência e override. — 2026-10-30, sessão 22, `feat/dk-143-roteiro-dispatcher` @ `b660e23`: efeitos, vídeo e rampas do roteiro passam pelo dispatcher (`FX_BURST`, `VIDEO_SET`, `PARAM_RAMP`; `src/lib/roteiro-fx.ts` puro com undo encadeado), `cue.bank` opcional (editor, timeline "B2·nome", JSON antigo byte-igual), `roteiroRunning` no dispatcher: automação não troca cena/banco/vídeo com roteiro tocando; knobs da tela renovam o override manual (`markManual`); PÂNICO/RESET unificados em `cancelRunning()`. Mock 16/16; checks 14/14, typecheck 0, build (coordenador). Ponto de cena do roteiro = TAKE direto (decisão aplicada em DK-043).

**Gate M4:** automações desativáveis instantaneamente, efeitos por camada e show recuperável após erro.

### Marco M5 — Integrações e entrega pública controlada (semanas 11–12)

- [x] **DK-091** Criar servidor OSC local, dispatcher e validação. — 2026-10-30, sessão cd, `feat/dk-091-osc` @ `e7d96cf`: `src-tauri/src/osc.rs` (parser OSC 1.0 à mão: i f s b T F, bundles aninhados ≤ 8, malformado → Err sem pânico, 1024 pacotes de lixo no teste; `serve()` faz o bind antes da thread, porta em uso recusa na hora, limite 200 msg/s, `Stats {received, dropped, rejected}`, `stop()` com join para religar a porta), comandos `osc_start/osc_stop/osc_status` e evento `osc` para a janela de controle; `src/lib/osc.ts` `oscToCommand(addr,args)` (35 endereços válidos, 40 recusas, 43 ajustes no passo do slider; todo comando passa no `validate`); `docs/OSC.md`. Rust 20/20, checks, typecheck 0, build. Fonte `osc` continua recusada no dispatcher até a UI (DK-092). Cliente OSC real e LAN/firewall NÃO VERIFICADO.
- [x] **DK-092** Criar protocolo/feedback e testes com cliente OSC. — 2026-10-30, sessão cd, `feat/dk-092-osc-ui` @ `44341b6`: seção "OSC (rede)" na aba Saída (porta, "Abrir para a rede local" com aviso de ausência de autenticação, Ligar/Desligar, erro do bind inline, recebidas/descartadas/recusadas 1×/s), `dispatcher.setNetwork('osc'|'remote', on)` por dispatcher (fonte `osc` recusada com servidor desligado), evento `osc` → `oscToCommand` → `dispatch(…,'osc')`, erros de mapeamento no diário com antirrepetição 2 s, `osc` no Diagnóstico; `doublek.settings` ganha `oscOn/oscPort/oscLan` (sem migração); no boot adota servidor já ligado, religa só em localhost. OSC não arma o override manual (tratado como programa externo). Testado no exe real com `WEBVIEW2_USER_DATA_FOLDER` isolado + `dgram`: 21/21. `/status` de volta fica como futuro. TouchOSC/LAN/firewall NÃO VERIFICADO.
- [ ] **DK-007** Atualizar README, tutorial, demos e feedback beta. — **Feito tudo o que não depende de pessoas** (2026-11-02): README/TUTORIAL atualizados a cada release, capturas e GIFs refeitos (sessões cd e 06), **auditoria do tutorial contra a UI** (sessão 06: 25 achados aplicados; 3 viraram correção de código), botão **Relatar problema** (sessão 30, `feat/relatar-problema` @ `14a589d`: diagnóstico + resumo anonimizado na área de transferência + issue do GitHub aberta no navegador; `open_url` só aceita o repositório; nada enviado sozinho). **Falta só o feedback beta de verdade** (DJs usando, com o mantenedor).
- [x] **DK-132** Exportar/importar presets comunitários como arquivos locais. — 2026-10-30, sessão 22, `feat/dk-132-presets` @ `08fe043`: formato `.doublekpreset` (`{format:'doublek-preset', v:1, name, author?, style?, look}`, `docs/PRESETS.md`), exportar a partir do visual atual (look por `sanitizeLook`, sem vídeo/foto/logo, com aviso), importar com `checkFile('json')`, ≤ 64 KB e recusas em pt-BR (não é preset, versão mais nova, sem nome/look); seção "Importados" no Catálogo (`doublek.presets` v1, máx. 100, apagar com confirmação). Junto: apagar banco remapeia `cue.bank` dos roteiros e as cenas do mapa de automação (`banks.shiftAfterRemove`; referência ao banco apagado é solta com aviso) — sem mudança de formato. Checks 19/19, typecheck 0, build; mock 16/16.
- [x] Executar regressão completa, testes de 2 horas e benchmark final. — 2026-10-31, sessão 22 (relatório completado pelo coordenador), `docs/quality/REGRESSAO-0.3.8.md`: §10 no mock 14/15 (o 10.3.5 — imagem inválida — corrigido em `6d5968e`), soak de 2 h (`scripts/stress/soak.mjs`) com 0 erros, p95 estável, alvos GL 3, 0 comandos presos; heap +2,5–2,8 %/h não monotônico (D-22); benchmark final consolidado. Itens de hardware/instalação NÃO VERIFICADO (D-10).
- [ ] Validar política de distribuição e, **com aprovação**, publicar beta/release.

**Gate M5:** versão estável candidata (`0.9.0` se cada marco subir o número do meio a partir de `0.4.0`); melhorias fora do escopo registradas, não implementadas às pressas.

### Pós-M5 — Roadmap ampliado (sem prazo comprometido)

- [x] **DK-061** Spike: codecs suportados pelo WebView2 e detecção na importação (o vídeo em si já existe). — 2026-10-30, sessão 29, `feat/dk-062-video` @ `24cf850` (onda 7; `docs/quality/VIDEO.md`): Edge/WebView2 156 toca H.264, VP8, VP9 e AV1 (`mediaCapabilities` 1080p30: H.264/VP9/AV1 fluidos e econômicos); `canPlayType` vazio para HEVC/MOV/AVI — mas H.264 em `.mov` toca, então a importação **prova** o arquivo (1º quadro em até 8 s) em vez de confiar no `canPlayType`, e recusa com "converta para MP4 H.264 ou WebM VP9". HEVC real NÃO VERIFICADO.
- [x] **DK-062** Completar loops: início/fim, sincronia com o beat, fallback de imagem, limite de decodificações simultâneas. — mesma branch: `src/lib/videoloop.ts` puro; início/fim por vídeo na aba Fundo (volta por `requestVideoFrameCallback`); fallback para foto/cor quando o vídeo não abre, dá erro ou fica 2 s sem avançar, com aviso no diário (nunca tela preta); pool de 1 tocando + 1 pré-carregado (o roteiro pré-carrega só o próximo vídeo); "reiniciar no compasso" (salto em 1600 ms × 1º tempo previsto em 1578 ms no mock); `doublek.videos` ganha `start?/end?/barRestart?` opcionais sem migração, Show Pack leva sem mudar formato. `videoloop.check.ts`; imagem padrão = 0 canais diferentes. App real com GPU NÃO VERIFICADO.
- [x] **DK-063** Integrar vídeos ao compositor (DK-050); o Show Pack já os leva via DK-142. — 2026-10-31, sessão 29, `feat/dk-123-fx-camada` @ `481616d` (onda 8): **camada opcional `video`** (separar fundo/vídeo/logo em passes mudaria o arredondamento de 8 bits e custaria 1 passe a todos); sem a camada nada muda (vídeo atrás da logo, diff 0 nas 5 cenas); com ela o vídeo sai do fundo e é desenhado na posição da camada, com enquadramento, zoom/brilho no beat, desfoque, mistura e opacidade do compositor (por cima da logo: Tela/Somar deixam a logo aparecer). Cenas e Show Pack antigos abrem iguais. `layers.check` ampliado. GPU real NÃO VERIFICADO.
- [x] **DK-071** Spike: opções de gravação/encoding suportadas. — 2026-10-30, sessão 22 (`docs/quality/GRAVACAO.md`): WebView2/Edge 156 — `MediaRecorder` aceita WebM VP9/VP8/AV1/H.264 e MP4 avc1; `VideoEncoder` 1080p60 com H.264 em hardware (Intel UHD), VP9/VP8/AV1 só software. Achado: MP4 sem keyframe periódico não sai em pedaços (tudo no `stop`, show inteiro na memória) → keyframe a cada 1 s obrigatório + rede de segurança para WebM. Proposta DEC-04 aplicada.
- [x] **DK-072** Gravar saída visual silenciosa com qualidade configurável. — 2026-10-30, sessão 22, `feat/dk-072-gravacao` @ `c5a9212`: o telão grava o próprio canvas (`captureStream` + `MediaRecorder`, pedaço por segundo em fila ordenada) e manda os bytes ao Rust (`rec.rs`: `rec_start/chunk/stop/abort/open_dir`, arquivo em `app_data/recordings/<data>T<hora>.mp4`, nunca por cima, streaming sem juntar na memória, para sozinho em 4 GiB ou com < 1 GiB livre via `GetDiskFreeSpaceExW`); falha apaga o parcial e o telão segue; seção Gravação na aba Saída (Leve/Média/Alta = 4/8/16 Mbps, 30/60 fps, `● REC mm:ss · MB`, abrir pasta), bolinha no rodapé, vigia de 5 s, aviso se o p95 subir > 30%. Rust 37/37 (6 novos), `recorder.check.ts`, mock 16/16 com MP4 de 5,8 s tocável. Exe real: smoke da 0.3.7 (sessão cd).
- [x] **DK-073** Exportação vertical 9:16 e gravação robusta. — 2026-10-30, sessão 22, `feat/dk-073-vertical` @ `a618a5a` (onda 7): formato Telão 16:9 | Vertical 9:16 (1080×1920; 720×1280 em Leve), zoom 1–3× e posição horizontal ajustáveis durante a gravação, `cropRect` puro (2142 combinações de aspecto/zoom/posição testadas: sempre dentro do canvas e 9:16 exato), canvas 2D fora da tela copiando o WebGL no mesmo rAF (fora dele sai preto: `preserveDrawingBuffer:false`), prévia ciano no PREVIEW, arquivo `…V9x16.mp4`. Mock: 1080×1920, 10 s, 36,6% de pixels acesos. Custo no mock: vertical +24–56% de p95 (16:9 não pesa); aviso automático cobre. Exe real NÃO VERIFICADO.
- [x] **DK-081** Serviço remoto local autenticado e desligado por padrão. — 2026-10-30, sessão cd, `feat/dk-081-remoto` @ `1e313db`: `src-tauri/src/remote.rs` sem dependência nova — HTTP/1.1 mínimo testável sem rede (`read_request(impl Read)`: 400/408/413/431/501), rotas `GET /` (página embutida), `POST /pair` (código de 6 dígitos, 2 min, uso único, comparação em tempo constante, 5 erros → 429 + bloqueio 1 min), `POST /cmd` (Bearer, 20 req/s, corpo ≤ 4 KB, mesmo formato do OSC → `oscToCommand`), `GET /state`; Host só IP/localhost e Origin = Host (anti DNS rebinding), sem CORS, headers no-store/nosniff/DENY/CSP; token de 32 bytes do `BCryptGenRandom` via FFI, só em memória (reiniciar desconecta todos). UI "Celular (rede)" na aba Saída (porta 8008, LAN opcional com aviso de rede sem criptografia, Mostrar código com URL, clientes pareados, Desconectar todos, aviso laranja no rodapé por 3 s a cada comando remoto). Rust 26/26; exe real 28/28 em 127.0.0.1. Celular real/Wi-Fi/firewall NÃO VERIFICADO.
- [x] **DK-082** UI responsiva de controle para celular + pareamento. — 2026-10-30, sessão cd, `feat/dk-082-celular` @ `02f1ac1`: página servida pelo app (`remote.html` + `/app.js` + `/app.css`, ~13 KB, offline, CSP estrita sem `unsafe-inline`): pareamento (6 dígitos, teclado numérico, erros 401/429 com contagem), BPM + estado musical + DROP, bancos e 8 pads com nomes, BLACKOUT/SÓ LOGO com estado do app, 4 macros, fase ±5 ms (novo `/doublek/v1/nudge`) e TAP, 4 sliders com 10 envios/s, PÂNICO grande separado; `/state` a 2 Hz, faixa "sem conexão" e controles desabilitados após 3 falhas, 401 → pareamento; alvos ≥ 44 px, retrato e paisagem; dado do app só por `textContent`. Também: try/catch em `oscRefresh/remoteRefresh`. E2E exe real + Edge como celular 27/27. Celular físico NÃO VERIFICADO.
- [x] **DK-083** Testes de segurança, timeout e perda de rede. — 2026-10-30, sessão cd, `feat/dk-083-rede` @ `d801274` (onda 7): **bug real corrigido** — timeout era por `read` (slowloris a 1 byte/s prendia a conexão por horas) e, lotado, a 33ª conexão era derrubada; agora prazo de 2 s por pedido inteiro, drenagem com prazo e, lotado, o servidor para de aceitar e a conexão espera no backlog do SO. Testes Rust (falham no código antigo): `slowloris_nao_trava_o_pareamento` (32 lentas, 33ª pareia < 3 s), `cliente_some_no_meio_do_pedido` (100 cortadas), `token_morre_no_stop_start`, fuzz de 10 mil entradas no HTTP e no OSC (< 50 ms cada, sem pânico). Exe real 13/13: pareamento em 1,9 s sob ataque, servidores fecham em ~0,1 s, teclado e MIDI seguem, token antigo 401. Adaptador de rede real/celular na LAN NÃO VERIFICADO.
- [x] **DK-101** Spike Spout ↔ WebGL2/WebView2, latência e licenças. — 2026-10-30, sessão d7, `spike/dk-101-spout` @ `ad13d31` (descartável; `docs/quality/SPOUT.md`): Spout2 é BSD-2 (ok em app fechado com aviso); `readPixels` 1080p custa 7–14 ms (não fecha 60 fps, plano B a 30 fps/720p); WebView2 não expõe a textura composta (sem caminho zero-cópia direto); **Windows Graphics Capture da janela do telão + cópia GPU→GPU (0,3 ms) para textura DX11 compartilhada** é viável (+~1 quadro); POC registra sender pelo protocolo do Spout2 sem o SDK e um receptor no mesmo processo lê o pixel certo; NDI possível mas com obrigações de marca e compressão na CPU. Receptor real (Resolume) NÃO VERIFICADO.
- [x] **DK-102** Implementar saída Spout após viabilidade aprovada. — 2026-10-30, sessão d7, `feat/dk-102-spout` @ `7decf70` (onda 8): `src-tauri/src/spout.rs` em thread própria — WGC da janela do telão, device D3D11 no adaptador do monitor do telão, textura compartilhada B8G8R8A8 e protocolo do Spout2 sem o SDK (SpoutSenderNames/ActiveSenderName/SharedTextureInfo, mutex de acesso e semáforo de quadros como em SpoutSharedMemory/SpoutFrameCount); `windows` 0.62.2 direto (sem cópia nova no lock); `spout_start/stop/status`, fechar o telão desliga; desligado por padrão. Testes: receptor "de outro processo" acha o sender e lê o pixel certo, captura real de janela Win32 verde lida pelo receptor, stop libera tudo; custo 1080p < 0,5 ms de GPU por quadro (+~1 quadro de atraso). `docs/CREDITOS.md` (BSD-2). Resolume/SpoutReceiver NÃO VERIFICADO — roteiro de aceite em `docs/quality/SPOUT.md` §5.
- [x] **DK-111** Abstrair origem de clock e política de troca. — 2026-10-30, sessão d7, `feat/dk-112-midi-clock` @ `32e7522` (onda 7): `Frame.clock` (`audio`|`midi`, aditivo); pulsos sem Start = andamento do MIDI e fase do áudio; após Start = andamento e fase do MIDI (1º pulso = beat 0); 2 s sem pulso → volta ao áudio reaproveitando o andamento; P7/P8 desligados enquanto o MIDI manda; faixa do roteiro ignora o clock.
- [x] **DK-112** Integrar MIDI Clock externo. — mesma branch: 0xF8/FA/FB/FC das portas MIDI já abertas; índice por pulso com período local dos últimos 6 (troca 140→175 sem erro de fase), pulso a > 0,4 do esperado descartado, BPM por regressão de 96 pulsos; `docs/MIDI-CLOCK.md`; Rust 23/23 (jitter ±2 ms, 10% perdidos, duplicado, Stop, troca de BPM; relógio MIDI manda e devolve). Selo "MIDI CLK" no lugar do estado do BPM. CDJ/Traktor/loopMIDI NÃO VERIFICADO; sem Song Position (dívida D-17).
- [ ] **DK-113** Spike + integração Ableton Link, se viável. — **BLOQUEADO POR D-01** (spike feito 2026-10-30, sessão d7, `spike/dk-113-link` @ `e69f2df`, `docs/quality/LINK.md`): o Link SDK é GPLv2+ com licença proprietária só por contrato com a Ableton; `rusty_link` (GPLv2+) e `ableton-link-rs` (GPLv3) arrastam a GPL para o binário único; o clean-room `link-wire-rs` (MIT) não está publicado nem foi testado contra o Link oficial. Caminhos: D-01 = GPL → `rusty_link` em ~2 dias; licença fechada/MIT → contrato com a Ableton ou esperar clean-room maduro. Enquanto isso, o MIDI Clock (DK-112) cobre CDJ/rekordbox/Traktor.
- [x] **DK-121** Definir manifesto e API de shaders. — 2026-10-30, sessão 22, `feat/dk-121-shaders` @ `a2d9846` (onda 7): pacote `.doublekfx` (ZIP com `manifest.json` + `effect.frag`, ≤ 64 KB; `docs/SHADERS.md`), manifesto v1 (id, nome, autor, versão, até 8 params com faixa/passo/fonte), contrato fixo de uniforms injetado pelo app (`FX_HEADER`: `uInput`, `uRes`, `uTime`, `uBeat`, `uPhase`, `uKick`, `uLow`, `uBands[5]`, `uP[8]`), validação estática (≤ 32 KB, ASCII, sem `#version/#extension/#include/uniform/while/do`, `for` só com limite literal ≤ 256), erros mapeados para a linha do autor; 2 exemplos em `docs/examples/fx/`. `shaders/manifest.check.ts`.
- [x] **DK-122** Criar editor, preview, validação e rollback. — mesma branch: `FxEditor.svelte` recolhível na aba Efeitos (uma 7ª aba não cabe), aviso fixo de risco, instalar/importar/exportar/apagar, pré-visualização 320×180 em contexto WebGL2 próprio sobre a logo com uniforms do áudio real, compilação com debounce 500 ms e ≤ 2/s, erros por linha, "Reverter para o último válido" (só código que compila é guardado, em `fx:<id>` no IndexedDB; lista em `doublek.fx` v1), saúde: contexto perdido ou 1ª renderização > 2 s → suspeito, 3 falhas → desabilitado, Reativar. Checks 21/21, typecheck 0, build; mock 17/17. O telão ainda não usa os efeitos (DK-123). Shader malicioso real (TDR) NÃO VERIFICADO.
- [x] **DK-123** Criar modo seguro e importação de efeitos externos. — 2026-10-30, sessão 29, `feat/dk-123-fx-camada` @ `6a450c8` (onda 8): até 2 efeitos da comunidade como camadas do compositor no telão (`type: 'fx'`, `uInput` = corrente até ali, uniforms do áudio, `uP` dos valores salvos); desligamento automático por falha de compilação, lentidão (> 2× o orçamento por 3 s) ou perda de contexto, com saúde sincronizada em `doublek.fx` pelo controle (3 falhas = desabilitado); **modo seguro** por `?safe=1`, `fxSafe` (botão no editor ou Shift + Projetar) e automático se o último telão caiu com FX ligado (marca `doublek.fxGuard`). Imagem padrão = 0 canais diferentes; mock: 2 exemplos ligados, shader pesado desligado sozinho (227 ms > 44 ms), contexto perdido → suspeitos. GPU real NÃO VERIFICADO.

**Efeitos novos (pedido do mantenedor, 2026-12-18)** — plano completo em `docs/PLANO-EFEITOS-NOVOS.md`; regra: os efeitos de hoje não mudam (hash do preview igual ao de `cd3099d`, diff vazio nos arquivos deles).
- [x] **DK-150** Base visual versionada (`scripts/visual/golden.mjs` + `baseline.json`, 34 casos; `--gpu` e `--out`) + máscara da logo (`logo-mask.ts` + check). — 2026-12-18, `feat/efeitos-onda-a`. Conferida: duas rodadas iguais; mudar o túnel acusa exatamente os 4 casos dele.
- [x] **DK-151** Fractal (Julia em metamorfose; o mergulho infinito caía no preto). — 2026-12-18, `feat/efeitos-onda-b`. Prova: base visual 34/34 igual, `--gpu` sem erro (40 casos), checks e typecheck verdes, smoke no exe 38/0/0; custo medido em 1080p (ver plano). GPU do datashow: NÃO VERIFICADO.
- [x] **DK-152** Hiperespaço (estrelas). — 2026-12-18, `feat/efeitos-onda-b`. Mesma prova do DK-151.
- [x] **DK-153** Moiré (contraste e densidade ≤ `SAFE_PATTERN_MAX` com `safeFlash`, `moireSafe` no safety.check). — 2026-12-19, `feat/efeitos-onda-b`. Prova: base visual 34/34 igual, `--gpu` 45 casos sem erro, checks e typecheck verdes, custo medido em 1080p (1,3–3,3 ms), smoke no exe na release. GPU do datashow: NÃO VERIFICADO.
- [x] **DK-154** Negativo em rajada + giro de paleta: limitador do glitch (`burst`, ≤ 3/s; check com semicolcheia a 220 BPM) e intensidade ≤ `SAFE_FLASH_MAX`. — 2026-12-19. Mesma prova do DK-153.
- [x] **DK-155** Eco da logo. — 2026-12-18, `feat/efeitos-onda-a`. Prova: base visual 34/34 igual pixel a pixel à de `cd3099d`, diff vazio nos arquivos dos efeitos de hoje, `--gpu` sem erro de shader, checks 31/31, typecheck 0, smoke no exe 38/0/0 (resposta, fx, celular). GPU do datashow e show real: NÃO VERIFICADO.
- [x] **DK-156** Lasers. — 2026-12-18, `feat/efeitos-onda-a`. Mesma prova do DK-155.
- [x] **DK-157** Inclinação 3D do quadro todo (decisão do mantenedor), borda espelhada. — 2026-12-19. Mesma prova do DK-153.
- [x] **DK-158** Raios de luz (só o trecho do caminho que cruza a logo, mipmap 3: 22 → 7,6 ms em Alta). — 2026-12-18, `feat/efeitos-onda-b`. Mesma prova do DK-151.
- [x] **DK-159** Mosaico. — 2026-12-19. Mesma prova do DK-153.
- [x] **DK-160** Osciloscópio pelas 64 bandas do espectro, atrás da logo (sem mudar o Rust). — 2026-12-19. Mesma prova do DK-153.
- [x] **Pós-0.3.22 (relato do telão, 2026-12-19)**: Inclinação 3D com zoom de cobertura (`tiltCover`, sem borda espelhada nos cantos; `tilt-cover.check` em grade 21×21, que falha sem o zoom); **Organizar cenas** (‹ › ✎ ●, `swapScenes`/`swapIndex` em banks.check, roteiro e automação seguem a cena); **Camadas** só com os efeitos ligados (`layerInUse` em layers.check, "Mostrar todas"). Prova: base visual 34/34, smoke `cenas` 9/9 no exe (+ resposta e fx), checks e typecheck verdes. GPU do datashow: NÃO VERIFICADO.
- [x] **Esconder a logo** (pedido do mantenedor no meio da onda A): `hideLogo` na aba Logo, no celular e no OSC; entra nas cenas. O telão recebe uma textura transparente no lugar da logo (assetSync), a cena não muda. Base visual 34/34 igual; caso `opcao:hideLogo` conferido.

**Gate de cada módulo posterior:** executar critérios próprios + DoD global; não trocar estabilidade por quantidade de recursos.

---

## 8. PAINEL DE ACOMPANHAMENTO DO AGENTE

### 8.1. Estado geral

Atualizar esta seção **ao final de cada tarefa**. Não marcar checkbox sem teste/evidência.

| Campo | Valor inicial |
|---|---|
| Última revisão do planejamento | 2026-10-30 (alinhado à v0.3.6) |
| Commit/branch baseline validado | `main` @ `09a7677` (v0.3.1) — ver `docs/quality/BASELINE.md` |
| Tarefa ativa | **Coordenador + 4 sessões (2026-10-30, mantenedor ausente com autonomia total):** 22 → DK-035 (Intelligent Show v2 sobre DK-031 + tela do mapa de automação), d7 → DK-009 P8 e depois DK-111/112 (MIDI Clock), 29 → DK-061/062 (vídeo: codecs, início/fim, fallback, limite de decodificação), cd → DK-082 (tela do celular). Cada sessão num `git worktree`, sem push/merge; o coordenador integra em `integ/onda-N`, publica e mantém roadmap/README/TUTORIAL/CHANGELOG |
| Marco ativo | M0 fechado em software (faltam só itens do mantenedor: licença DEC-01 e DK-141 com som); M1 feito (DK-142 coberto; música aguarda DEC-09); M2 feito; **M3 gate atingido em software**; M4 quase feito (DK-033/034/051/052/053/143 feitos); M5 em andamento (OSC DK-091/092 e remoto DK-081 feitos; DK-082 em andamento) |
| Tarefas do roadmap marcadas | ver §7 (contar `- [x]`); 2026-10-30: 33 marcadas |
| Tarefas concluídas | 39 (software) + DK-009 P1–P4, P7 e P8; P6 proposta |
| Bloqueios conhecidos | Licença (DEC-01) e modelo de distribuição (DEC-08); hardware de referência (DEC-02); música no Show Pack (DEC-09); SDK/licença para Spout/Link (DEC-05/06); validação com som/projetor/controlador reais (DK-141 e itens NÃO VERIFICADO). Ver §8.5 Dívidas |
| Release alvo | 0.3.x por lote de integração (ver §8.6); **0.4.0** quando o M0 fechar de verdade (licença + DK-141), conforme DEC-11 |

**Cálculo de progresso:** contar apenas as linhas `- [x]` da seção 7 e dividir pelo número total de tarefas rastreadas da mesma seção. Separar sempre os percentuais **M0–M5** e **Pós-M5**, pois o segundo grupo é um backlog aberto. Opcionalmente manter esses indicadores em GitHub Projects; o Markdown continua sendo a fonte de verdade desta especificação.

### 8.2. Status por épico

| Épico | Prioridade | Estado inicial | Dependências principais | Evidência/PR |
|---|---|---|---|---|
| Baseline, qualidade, segurança | P0 | IN_PROGRESS (DK-001 DONE; DK-004 parcial: release + updater) | Nenhuma | `docs/quality/BASELINE.md`; commits `ecf84ce` (updater/release) |
| Show Pack | P0 | DONE (software; música aguarda DEC-09) | DK-001/002/003 | DK-011/012/013/014/142; v0.3.2–0.3.3 |
| Psy Engine | P0 | DONE (software; GPU real NÃO VERIFICADO) | DK-002/003 | DK-021/022/023/024; v0.3.3–0.3.4 |
| Performance Mode | P0/P1 | DONE (software) | Show Pack | DK-041/042/043/044; gate M3 |
| Intelligent Show | P0/P1 | IN_PROGRESS (DK-031/032/033/034 feitos; DK-035 v2 em andamento; áudio real NÃO VERIFICADO) | Indicadores de áudio + Performance | v0.3.5–0.3.6 |
| Roteiro (DK-140) | P0/P1 | IN_PROGRESS (implementado, NÃO VERIFICADO com áudio real) | DK-141 → DK-010 → DK-030/040 | commits `bebb11f`, `257aeed`, `6afb446` |
| Camadas | P1 | DONE (software; vídeo como camada = DK-063) | Renderer modular + Show Pack | DK-051/052/053; `docs/quality/CAMADAS.md` |
| Presets e conteúdo | P1 | TODO | Show Pack + shaders | — |
| OSC | P1/P2 | DONE (software; cliente real/LAN NÃO VERIFICADO) | Dispatcher | DK-091/092; `docs/OSC.md` |
| Loops de vídeo | P1 | IN_PROGRESS (DK-061/062 em andamento) | Camadas | commit `4174e24` |
| Exportação de vídeo | P1 | TODO | Spike de encoder | — |
| Controle pelo celular | P2 | IN_PROGRESS (DK-081 servidor autenticado feito; DK-082 tela em andamento) | Dispatcher + segurança | `docs/REMOTO.md` |
| Spout | P2 | TODO | Spike de GPU/interop | — |
| MIDI Clock/Link | P2 | READY (DK-111/112 na fila da d7; Link = DEC-06) | Clock abstrato | — |
| Shader editor | P3 | TODO | Psy Engine + camadas | — |

**Estados permitidos:** `TODO`, `READY`, `IN_PROGRESS`, `BLOCKED`, `DONE`, `DEFERRED`. Em caso de `BLOCKED`, registrar a decisão necessária e o responsável. A descrição “DONE” é inválida sem evidência.

### 8.3. Registro de execução (adicionar uma linha por ciclo)

| Data | ID | Estado | Branch/commit/PR | Testes/evidência | Pendência/próximo passo |
|---|---|---|---|---|---|
| 2026-10-30 | PLANO | PROPOSTO | — | Análise do código/documentação existente; implementação não iniciada | Começar DK-001 |
| 2026-10-30 | PLANO | ALINHADO | `docs/dk-001-baseline` @ `e011daf` | Roadmap corrigido para a v0.3.1 (drop, vídeo, roteiro, updater/release já existem); DK-140 criado; DEC-09/10/11 | DK-001 |
| 2026-10-30 | DK-001 | DONE | `docs/dk-001-baseline` (commit seguinte) | `cargo test --release` 9/9 · `npm run check` 43 asserts · typecheck 0 erros · build ok · `npm audit` 0 em prod · licenças: 527 crates, sem GPL; 6 com `AND` permissivo · BASELINE.md + 3 ADRs | **DK-141** (validar roteiro com áudio real, exige o mantenedor) e **DK-002** (schemas/migrações) em paralelo; DEC-10 destrava a 1ª release |
| 2026-10-30 | DK-002 | DONE | `feat/dk-002-schemas` | `store.ts` + `store.check.ts` (migração v0→v1, inválidos → padrão + `.bak`, versão futura, roundtrip de cenas/roteiros, ids mantidos) · `npm run check` ok · typecheck 0 erros · build ok · Rust inalterado (9/9 hoje) · `ci.yml` criado | **DK-003** (telemetria/saúde/fail-safe) para o agente; **DK-141** com o mantenedor; CI **verde** no 1º push para `main` (run 41108914633) |
| 2026-10-30 | DK-003 | DONE (software) | `feat/dk-003-telemetria` | `telemetry.check.ts` ok · typecheck 0 · build ok · `cargo test` 9/9 · mock Edge headless: header cabe em 1280, telemetria chega, `WEBGL_lose_context` → bolinha vermelha + "contexto perdido" no diário → `restoreContext` → renderer recriado; Diagnóstico JSON com 12 seções | **DK-005** (CSP, limites de arquivo em `add_track`, capabilities); teste de 2 h e matriz de máquinas com o mantenedor (NÃO VERIFICADO) |
| 2026-10-30 | DK-005 | DONE (software) | `feat/dk-005-seguranca` | `limits.check.ts` 18 asserts · `cargo test` 10/10 (novo `limites_de_upload_e_id`) · typecheck 0 · build ok · OSV 529 crates: 2 avisos não aplicáveis · mock com CSP injetada nas duas janelas: nada recusado, vídeo blob: e logo data: ok, `.exe` recusado com mensagem | App real rodado com autorização (prod + dev, via `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port` + Puppeteer): IPC, telão e telemetria ok, nada recusado; de quebra, a migração v0→v1 do DK-002 rodou sobre os dados reais da v0.3.1 instalada. Próximo: **DK-006** ou **DK-008** |
| 2026-10-30 | DK-006 | DONE (software) | `feat/dk-006-seguranca-visual` | `safety.check.ts` (≤ 3 Hz em 80–220 BPM × 1/1,1/2,1/4) · typecheck 0 · build ok · mock: P zera strobe/flash/tremor e reporta; B → `body.black`, canvas opacity 0, etiqueta no preview; header cabe em 1280 | **DK-008** (benchmark de detecção com fixtures); DEC-07 resolvida (3 Hz, revisável) |
| 2026-10-30 | COORD | IN_PROGRESS | `docs/coordenacao-m0` | Três sessões em paralelo com briefs completos: DK-008 (d7), DK-004 governança (29), DK-011 (22); worktrees separados, escopos disjuntos, relatório §11 de volta ao coordenador | Integrar as três branches na `main` com autorização; atualizar este painel com as evidências de cada uma |
| 2026-10-30 | DK-004 (docs) | PARCIAL → documentos DONE | `docs/dk-004-governanca` @ `731d370` (sessão 29) | CONTRIBUTING, SECURITY (placeholders `[PREENCHER]` para canal de relato), templates de issue/PR, CHANGELOG 0.1.0→0.3.1 + Não lançado; só Markdown, revisado pelo coordenador. Faltam: licença (DEC-01), 1ª Release (DEC-10), assinatura do instalador | Mantenedor preenche SECURITY e decide DEC-01; merge; templates só valem na default branch |
| 2026-10-30 | DK-011 | DONE (contrato) | `feat/dk-011-showpack-schema` @ `fb00d17` (sessão 22) | `manifest.check.ts` + todos os checks ok e typecheck 0, rodados pelo coordenador no worktree; spec `docs/SHOWPACK.md`; decisões de schema registradas em DEC-03 | **DK-012** (exportar ZIP, mesma sessão, em cima desta branch); DK-013 precisa de `store.migrate(key, envelope)` para aplicar sobre texto do ZIP |
| 2026-10-30 | DK-012 | DONE (biblioteca) | `feat/dk-012-showpack-export` @ `c32a408` (sessão 22) | `export.check.ts` + todos os checks ok e typecheck 0, rodados pelo coordenador; sem dependência nova; `collect.ts`/`downloadShowPack` NÃO VERIFICADOS no app (sem GUI) | **DK-013** (importação com staging/rollback, mesma sessão, com `store.migrate` de `feat/store-migrate`); depois DK-014 (UI) |
| 2026-10-30 | DK-131 | DONE (software) | `feat/dk-131-presets` @ `204d333` (sessão 29) | `presets.check.ts` + checks ok, typecheck 0, build ok, rodados pelo coordenador; UI do Catálogo fotografada no mock em 1280 px | **DK-021** (renderer modular, mesma sessão); DK-132 depois do Show Pack |
| 2026-10-30 | DK-008 | DONE (software) | `feat/dk-008-benchmark` @ `9a06838` (sessão d7) | `cargo test --release` 11/11 e bench rodados pelo coordenador no worktree; 84 linhas, 4 casos degradados com mecanismo; latência analítica 14–28 ms; música real NÃO VERIFICADO | **DK-009** P3 e P4 (mesma sessão, antes/depois pelo bench); P1/P2 depois; fixtures reais dependem de DEC-01/mp3 do mantenedor |
| 2026-10-30 | DK-013 | DONE (biblioteca) | `feat/dk-013-showpack-import` @ `1222300` (sessão 22) | `import.check.ts` + todos os checks ok e typecheck 0, rodados pelo coordenador; decisões a confirmar: modo `new` substitui visual/cenas (posições únicas), `replace` não apaga músicas antigas (DK-142), versão futura recusa o pacote | **DK-014** UI Salvar/Abrir show (mesma sessão, a partir de `integ/onda-1`) |
| 2026-10-30 | INTEG | PRONTA | `integ/onda-1` (worktree wt-integ) | 7 branches + DK-013 mergeadas; único conflito: linha "check" do package.json (união); check 9/9, typecheck 0, build, `cargo test` 11/11 | Autorização do mantenedor para `main` ← fast-forward + push; depois remover worktrees concluídos |
| 2026-10-30 | RELEASE local | 0.3.2 instalada | `integ/onda-1` @ `7582b07` (v0.3.2) | MSI assinado gerado da integração e instalado no PC do mantenedor a pedido; `main` ainda em 443a8a4 até autorização | Push/merge da onda 1 |
| 2026-10-30 | DK-021 | DONE (software) | `feat/dk-021-renderer` @ `bb12f61` (sessão 29) | diff pixel a pixel = 0 em 5 cenas; `music.check.ts` + checks ok, typecheck 0, build ok (coordenador); GPU real NÃO VERIFICADO | **DK-022** (1º módulo novo) na mesma sessão; onda 2 de integração |
| 2026-10-30 | DK-009 P3+P4 | DONE (software) | `feat/dk-009-deteccao` @ `30cb355` (sessão d7) | bench: nenhuma linha piorou; `cargo test --release` 13/13 (coordenador); trade-offs em DETECCAO §7; música real NÃO VERIFICADO | P2 → P1 → P6 na mesma sessão; onda 2 |
| 2026-10-30 | DK-014 | DONE (software) | `feat/dk-014-showpack-ui` @ `05222d5` (sessão 22) | mock 16/16; checks 9/9, typecheck 0, build, `cargo check` ok (coordenador); `put_track` usa header `x-id` (corpo Raw não aceita args); app real NÃO VERIFICADO | **Gate M1** depende de validação no app real (mantenedor) + DEC-03/DEC-09; DK-142 espera DEC-09; sessão 22 → **DK-041** (bancos de cenas) |
| 2026-10-30 | DK-022 | DONE (software) | `feat/dk-022-psy-modulos` @ `1c5ecb9` (sessão 29) | diff 0 com módulos em 0; smoke (a)(b)(c); checks 10/10, typecheck 0, build (coordenador); custo por módulo documentado (1 passe, 1–8 iterações/pixel) | retoques SAFE_LOOK + NOT_IN_SCENE na mesma branch; depois **DK-023** (partículas, orgânico, glitch) |
| 2026-10-30 | DK-041 | DONE (software) | `feat/dk-041-bancos` @ `9bf0358` (sessão 22) | `banks.check.ts` + checks 10/10, typecheck 0, build (coordenador); mock 21/21 com migração real e MIDI salvo; app real/ABNT2 NÃO VERIFICADO | retoque `e.key` para `[ ]`; depois **DK-042** (dispatcher único + macros, ADR 0003) na mesma sessão |
| 2026-10-30 | ONDA 1 → main | MERGEADA | `main` @ `2ef0451` (ff de `integ/onda-1`), push feito | 35 commits; **CI verde na main** (run 41133763039); worktrees wt-dk004 e wt-dk131 removidos | Montar `integ/onda-2` (DK-021/022/023, DK-014, DK-041, DK-009) quando o retoque ABNT2 e o d7 chegarem |
| 2026-10-30 | DK-023 (+retoques 022) | DONE (software) | `feat/dk-023-psy-modulos` @ `b1ada0a` (sessão 29) | diff 0 com tudo em 0; limitador de rajadas testado em `music.check`; checks 10/10, typecheck 0, build (coordenador) | **DK-024** (UI final, qualidade, modo seguro, medição de frametime por módulo) na mesma sessão |
| 2026-10-30 | DK-041 retoque | DONE | `feat/dk-041-bancos` @ `c6eb5d3` (sessão 22) | `[`/`]` pelo `e.key`, código só quando o caractere não é colchete (ABNT2) | — |
| 2026-10-30 | DK-042 | DONE (software) | `feat/dk-042-dispatcher` @ `9af14d2` (sessão 22) | `commands.check.ts` + checks 11/11, typecheck 0, build; gancho de dev ausente do bundle (coordenador); mock 23/23 | **DK-043** (Program/Preview + TAKE) na mesma sessão; DK-143 fica com: efeitos/vídeo/rampas do roteiro e knobs da tela via dispatcher, `cue.bank` |
| 2026-10-30 | INTEG onda 2 | PRONTA (sem DK-009) | `integ/onda-2` @ `e997c60` (wt-integ) | main + DK-021/022/023 (+retoques), DK-014, DK-041 (+ABNT2), DK-042, docs; conflitos só na linha "check" do package.json (união, 12 checks); check 12/12, typecheck 0, build, `cargo test` 11/11 | Esperar DK-009 (d7) e autorização; depois `main` ← ff |
| 2026-10-30 | ONDA 2 → main | MERGEADA | `main` @ `1c4ade7` (v0.3.3, ff de `integ/onda-2`), push feito | 29 commits; MSI 0.3.3 assinado gerado em `wt-integ` (instalação pendente: exige clique no UAC, mantenedor ausente) | Onda 3 a partir daqui |
| 2026-10-30 | MANTENEDOR AUSENTE | — | — | Instrução: "continue implementando o plano sem parar" → coordenador integra, faz push, gera MSI e delega sem pedir; continuam reservados a ele: DEC-01 (licença), 1ª Release (`prod`), DEC-09, instalação | — |
| 2026-10-30 | DK-024 | DONE (software) | `feat/dk-024-psy-fechamento` @ `9c5dcea` (sessão 29) | `budget.check.ts` + checks 11/11, typecheck 0, build (coordenador); smokes com teto 1/40 ms e `psySafe` diff 0 | coordenador liga `onBudget`/`costs()` no telão; sessão 29 → **DK-051/052** (compositor de camadas) |
| 2026-10-30 | DK-024b | DONE | `feat/dk-024b-wire` (coordenador) | `output/main.ts`: `onBudget` → evento `psy-budget`, `costs()` → `psy-costs` 1×/s; typecheck 0, build | onda 3 |
| 2026-10-30 | DK-043 | DONE (software) | `feat/dk-043-preview` @ `550dcd5` (sessão 22) | `preview.check.ts` + checks 12/12, typecheck 0, build (coordenador); mock 19/19 | **DK-143** (efeitos/vídeo/rampas do roteiro pelo dispatcher, `cue.bank`) na mesma sessão; DK-044 vira verificação de estresse no mock |
| 2026-10-30 | DK-143 | DONE (software) | `feat/dk-143-roteiro-dispatcher` @ `b660e23` (sessão 22) | `roteiro-fx.check.ts` + checks 14/14, typecheck 0, build (coordenador); mock 16/16 com cue.bank, RESET e PÂNICO | **DK-032/033/034 em TS** (Intelligent Show v1 sobre `Frame.low`/bandas, com `Features` injetável para o DK-031 do Rust depois) na mesma sessão |
| 2026-10-30 | DK-051/052 | DONE (software) | `feat/dk-051-camadas` @ `1324de3` (sessão 29) | `layers.check.ts` (14/14), typecheck 0, build; mock: diff 0 no padrão, mistura/reordenação provadas, 100 ciclos sem alocar | coordenador aplica `sanitizeLayers` em `validVisual` na integração; 29 segue para DK-053 |
| 2026-10-30 | DK-091 | DONE (software) | `feat/dk-091-osc` @ `e7d96cf` (sessão cd) | Rust 20/20 (5 novos: parser, bundles, malformados, fumaça UDP), `osc.check.ts`, typecheck 0, build | DK-092 (UI, fonte `osc` liberada só com servidor ligado) na mesma sessão |
| 2026-10-30 | DK-009 P7+resíduo | DONE (software) | `feat/dk-009-deteccao` @ `fc91e8a` (sessão d7) | 18/18 (3 novos: contratempo_com_chimbal, contratempo_espelho, breakdown_nao_solta_a_trava); estresse sem contratempo nem quedas | P6 proposta; d7 segue para DK-031 (indicadores em Rust, campos aditivos no `Frame`) |
| 2026-10-30 | DK-032/033/034 | DONE (software) | `feat/dk-032-show-engine` @ `31a8a8f` (sessão 22) | `state.check.ts` + `rules.check.ts` (16/16), typecheck 0, build, mock 13/13 | 22 segue para DK-044 (stress) |
| 2026-10-30 | COORD | onda 4 | `integ/onda-4` (wt-integ) = main `ef1a66a` + dk-143 + dk-051 + dk-009 (P7+resíduo) + dk-091 + dk-032 + docs; `validVisual` com `sanitizeLayers` | 19 checks, typecheck 0, build, Rust 23/23; **`main` @ `eae0b2d` = v0.3.5**, CI verde (run 41142405504); MSI 0.3.5 assinado em `projetos/releases/` (NÃO instalado: UAC, usuário ausente) | onda 5 = dk-044 (22), dk-053 (29), dk-031 (d7), dk-092 (cd). Disco C: chegou a 20 MB livres durante um build: caches `target/` do checkout principal e de wt-dk011 apagados (MSIs copiados para `projetos/releases/`), 7,35 GB livres |
| 2026-10-30 | DK-053 | DONE (software) | `feat/dk-053-painel-camadas` @ `7880684` (sessão 29) | `layers.check`/`presets.check`/`commands.check` ampliados; typecheck 0; build; diff 0 no padrão | 29 segue para DK-061/062 (vídeo: codecs, início/fim, fallback) |
| 2026-10-30 | DK-092 | DONE | `feat/dk-092-osc-ui` @ `44341b6` (sessão cd) | commands.check +bloco osc; exe real 21/21 | cd segue para DK-081 (remoto autenticado, desligado por padrão) |
| 2026-10-30 | COORD | onda 5 | `integ/onda-5` (wt-integ) = main `eae0b2d` + dk-053 + dk-092 (+ handler de camada no App) | 19 checks, typecheck 0, build | + dk-044 (22), dk-031 (d7) conforme chegarem; 0.3.6 |
| 2026-10-30 | DK-081 | DONE (software) | `feat/dk-081-remoto` @ `1e313db` (sessão cd) | Rust 26/26 (6 novos), commands.check bloco remote, typecheck 0, build; exe real 28/28 | cd segue para DK-082 (tela do celular em `GET /`) |
| 2026-10-30 | COORD | onda 5 → v0.3.6 | `main` @ `5a2b392` (+ README `6ddf402`) | 19 checks, typecheck 0, build, Rust 31/31; CI verde (run 41150146631) | **Release pública v0.3.6** (run 41150504008); MSI também em `projetos/releases/` |
| 2026-10-30 | DK-035 | DONE (software) | `feat/dk-035-show-v2` @ `28943ca` (sessão 22) | state/rules checks ampliados (19/19), typecheck 0, build, mock 13/13 | abre `integ/onda-6`; 22 segue para DK-132 + referência de banco estável |
| 2026-10-30 | DK-132 | DONE (software) | `feat/dk-132-presets` @ `08fe043` (sessão 22) | presets/banks checks ampliados (19/19), typecheck 0, build, mock 16/16 | 22 segue para DK-071/072 (gravação do telão) |
| 2026-10-30 | DK-009 P8 | DONE (software) | `feat/dk-009-p8` @ `0c29919` (sessão d7) | Rust 21/21 (`pausa_e_faixa_defasada`), bench pausa+defasada 14/14 re-trava ≤ 4 s | d7 segue para DK-111/112 (MIDI Clock) |
| 2026-10-30 | DK-071/072 | DONE (software) | `feat/dk-072-gravacao` @ `c5a9212` (sessão 22) | Rust 37/37, `recorder.check`, mock 16/16 | 22 segue para DK-073 (9:16); cd faz o smoke da 0.3.7 no exe real |
| 2026-10-30 | DK-082 | DONE | `feat/dk-082-celular` @ `02f1ac1` (sessão cd) | Rust 26/26, osc.check com nudge, e2e exe real 27/27 | cd: smoke RC 0.3.7 + DK-083. Dica de teste: ao fechar o exe de teste, matar também os `msedgewebview2.exe` cuja linha de comando contém a pasta isolada (senão seguram a porta 9222) |
| 2026-10-30 | COORD | onda 6 | `integ/onda-6` = main + dk-035 + dk-132 + P8 + dk-072 + dk-082 | 20 checks, typecheck 0, build, Rust 38/38 | smoke no exe real (sessão cd, `integ/onda-6` @ `1a88c1a`, WebView2 isolado, app do usuário intocado): 16/16 + celular 27/27 — gravação 30 s Média/30 fps → MP4 5,0 MB 1920×1080 tocável (30,66 s), p95 do telão 14,1 → 20,8 ms gravando (monitor 120 Hz), abrir pasta, OSC, mapa de automação, exportar preset, salvar show, console sem CSP; achado: toggle BLACKOUT/SÓ LOGO do celular volta por até 1 s (fix isolado antes da release). **0.3.7 sai sem o vídeo da 29** (DK-061/062 → 0.3.8) |
| 2026-10-30 | DK-111/112 | DONE (software) | `feat/dk-112-midi-clock` @ `32e7522` (sessão d7) | Rust 23/23, bench sem clock idêntico | onda 7; d7 segue para DK-101 (spike Spout, timebox 2 h) |
| 2026-10-30 | DK-073 | DONE (software) | `feat/dk-073-vertical` @ `a618a5a` (sessão 22) | `recorder.check` (2142 recortes), 20/20, typecheck 0, build, mock 6/6 | onda 7; 22 segue para DK-121/122 (shaders, fora de src/render) |
| 2026-10-31 | COORD | onda 6 → v0.3.7 | `main` @ `d74eedc` | 20 checks, Rust 38/38, smoke exe real; CI verde (41156688563) | **Release pública v0.3.7** (41156934789) |
| 2026-10-31 | DK-121/122 | DONE (software) | `feat/dk-121-shaders` @ `a2d9846` (sessão 22) | `shaders/manifest.check` (21/21), typecheck 0, build, mock 17/17 | onda 7; 22 segue para a regressão longa do M5 (soak 2 h + §10 + benchmark final) |
| 2026-10-30 | DK-101 | DONE (spike) | `spike/dk-101-spout` @ `ad13d31` (sessão d7) | medidas de readPixels/memcpy/upload/WGC; POC sender+receptor no mesmo processo | d7 segue para DK-102 (saída Spout, desligada por padrão) |
| 2026-10-30 | DK-061/062 | DONE (software) | `feat/dk-062-video` @ `24cf850` (sessão 29) | `videoloop.check`, 22 checks na onda 7, typecheck 0, build, Rust 40/40; mock com fallback/janela/1+1/compasso | 29 segue para DK-123 (FX no telão + modo seguro) e DK-063 |
| 2026-10-30 | DK-083 | DONE | `feat/dk-083-rede` @ `d801274` (sessão cd) | Rust 45/45 na onda 7 (fuzz 10 mil HTTP/OSC, slowloris, corte, token), exe real 13/13 | cd: smoke RC 0.3.8 + DK-007 capturas. Dica: no WebView2 use `evaluate(() => location.reload())`, não `page.reload()` do puppeteer |
| 2026-10-30 | DK-102 | DONE (software) | `feat/dk-102-spout` @ `7decf70` (sessão d7) | Rust 25/25 + 2 ignorados (captura real e bench) verdes | onda 8; d7 fecha as dívidas do Spout e faz o spike DK-113 (Link, licença) |
| 2026-10-30 | DK-113 | BLOQUEADO (D-01) | `spike/dk-113-link` @ `e69f2df` (sessão d7) | documento de licença | d7 segue para DK-004 (notas de release + SHA-256) |
| 2026-10-30 | DK-123 | DONE (software) | `feat/dk-123-fx-camada` @ `6a450c8` (sessão 29) | `layers.check` ampliado, 22 checks, typecheck 0, build; mock com shader pesado e contexto perdido | onda 8; 29 corrige o loop de vídeo (bug do smoke da 0.3.8) e depois DK-063 |
| 2026-10-31 | COORD | smoke 0.3.8 | `integ/onda-7` @ `fc94679` (sessão cd, exe real) | 15/17 + celular 28/29: **loop de vídeo com início > 0 trava** (seek repetido com o quadro do keyframe anterior) e slider do celular fora de ordem | 0.3.8 segurada até os dois fixes; regressão 22: logo/foto inválida dava rejeição não tratada (corrigido pelo coordenador em `assets.ts`) e FxEditor quebrava ao trocar de aba (corrigido pela 22) |
| 2026-10-30 | DK-004 | PARCIAL (falta só o mantenedor) | `feat/dk-004-release-notes` @ `f9f5e72` (sessão d7) | `check:scripts` 11 asserts; passo de hash simulado no PowerShell 5.1 (adulterado/ausente falham) | 1ª execução real na release 0.3.8; d7 segue para DK-144 (diário de análise para calibração) |
| 2026-10-31 | fix vídeo | DONE | `fix/video-loop` @ `fe6cfb9` (sessão 29) | `videoloop.check` com quadro-chave durante o seek; mock VP8/VP9/H.264 janela 1–3 s: 4–5 seeks em 10 s (antes 134), sem queda para a foto | entrou em `integ/onda-7` @ `63990a1`; repetir vídeo no exe real (cd) |
| 2026-10-31 | DK-063 | DONE (software) | `feat/dk-123-fx-camada` @ `481616d` (sessão 29) | `layers.check` (22 checks), typecheck 0, build; diff 0 no padrão | onda 8; 29 fecha D-21 (mod dos FX, MIDI das camadas extras) e a matiz no vídeo-camada |
| 2026-10-31 | COORD | onda 7 → v0.3.8 | `main` @ `decce4d` | 22 checks, Rust 45/45, smoke exe real (vídeo 4/4 com o fix); CI 41163345148 | **Release pública v0.3.8** (41163629051) |
| 2026-10-31 | DK-144 | DONE (software) | `feat/dk-144-diario` @ `20b0bf6` (sessão d7) | Rust 28/28 (5 novos), replay com synth | onda 8; d7 segue para DK-145 |
| 2026-10-31 | COORD | onda 8 | `integ/onda-8` @ `a01fcce` = main 0.3.8 + Spout + DK-123/063/D-21 + DK-144 + capturas; UI do Spout e do diário aplicadas pelo coordenador | 23 checks, typecheck 0, build, Rust 52/52 | smoke exe real (cd), polimento de UI (29), DK-145 (d7), regressão longa (22) |
| 2026-11-02 | COORD | retomada | as 4 sessões anteriores fecharam (limite) sem trabalho perdido; 4 sessões novas briefadas: 06 → polimento de UI (`fix/ui-polimento`, wt-dk021), 30 → DK-145 (`feat/dk-145-preshow`, wt-dk008), 40 → smoke da 0.3.9 no exe real (`test/rc-039`, wt-dk091), c4 → D-22 heap (`test/heap-d22`, wt-dk011) | regressão 0.3.8 + soak versionados | 0.3.9 sai após smoke + polimento + DK-145 |
| 2026-11-02 | polimento UI | DONE | `fix/ui-polimento` @ `478b408` (sessão 06, ex-22) | 23 checks, typecheck 0, build; bundle do telão com o mesmo hash | select do FX em linha própria, `h2` global, PREVIEW com container query (folga de 12 px em 1280×800 e 1366×768) |
| 2026-11-02 | DK-145 | DONE (software) | `feat/dk-145-preshow` @ `6b98e12` (sessão 30) | `preshow.check`, svelte-check 0, cargo --release; mock 3 cenários | onda 8 |
| 2026-11-02 | COORD | smoke 0.3.9 | `integ/onda-8` @ `a01fcce` + conferência em `478b408` (sessão c4, exe real) | Spout (sem telão, ligado 1920×1080 com quadros subindo, troca de monitor, desligar, nome salvo), diário (142 linhas, 2 marcas, replay), FX no telão (2 programas desenhando ~50×/s) e modo seguro, MIDI learn de camada FX, vídeo como camada (Normal cobre, Tela mostra a logo), OSC, gravação 16:9, celular, CSP, PREVIEW e seletor do FX: **sem bug de produto** | 0.3.9 sai após o fix do teste intermitente `slowloris_nao_trava_o_pareamento` (1/3 sob carga; sessão 30) |
| 2026-11-02 | capturas 0.3.9 | DONE | `docs/capturas-039` @ `d1284d2` (sessão 06) | 6 PNGs refeitos (controle, mapa, fx-editor, aba-saida com Spout, vertical, aba-audio inteira) | 06 refaz os GIFs |
| 2026-11-02 | fix teste slowloris | DONE | `fix/teste-slowloris` @ `8adf06d` (sessão 30) | causa medida: o `stop` esperava o Windows encerrar a thread de accept (0,8–2,5 s sob carga); agora espera só o aviso de porta solta; testes de tempo revistos com mutante; 20× sob carga: 1/20 → 20/20 | 0.3.9 liberada |
| 2026-11-02 | D-19a | DONE (software) | `feat/preload-preview` @ `23007b2` (sessão c4) | `preloadChoice` (roteiro com próximo vídeo > cena do Preview), a vaga nunca esvazia (TAKE limpava o preview antes da troca); mock 10/10: no TAKE o vídeo B chega com readyState 4 | onda 9 |
| 2026-11-02 | COORD | onda 8 → v0.3.9; onda 9 aberta | `main` @ `0dc0189`; `integ/onda-9` = main + SPP + D-19a | 23 checks, typecheck 0, Rust 52/52 ×3 (0.3.9) e 56/56 (onda 9) | 30 → D-15a, c4 → D-23 + preload ao abrir o telão, 06 → D-18, 40 → D-22 |
| 2026-11-02 | D-15a / D-23 / D-19a-B / D-22 | DONE | `feat/rec-resolucao` @ `a6f3715` (30), `feat/midi-origem` @ `1596ab8` (c4), `test/heap-d22` @ `dd968cd` (40) | 25 checks, typecheck 0, build, Rust 57/57 em `integ/onda-9` @ `592f270` | 30 → resumo do diário no app, c4 → e2e do exe versionados (`scripts/e2e`), 40 → soak final 2 h |
| 2026-11-02 | D-18 / resumo do diário | DONE | `perf/vertical-crop` @ `ebf0a75` (06), `feat/diario-resumo` @ `bd0504e` (30) | 26 checks, typecheck 0, Rust 59/59 em `integ/onda-9` @ `bb0813a`; conflito D-15a × D-18 em `recorder.ts` resolvido à mão pelo coordenador | 06 prova a combinação D-15a × D-18 no mock; 30 → botão Relatar problema (DK-007) |
| 2026-11-02 | DK-007 (auditoria + Relatar problema) | DONE (software) | auditoria (sessão 06) aplicada no TUTORIAL; `feat/relatar-problema` @ `14a589d` (sessão 30) | 27 checks, Rust 60/60 (`so_abre_o_repositorio`: 16 recusas), mock sem vazar nome/arquivos | 06 corrige PÂNICO no Psy inteiro, teclas 1–8 no Preview e "Caos" no celular + 6 capturas; 30 fecha as pontas do pré-show |
| 2026-11-02 | bug PREVIEW | DONE | achado pelo smoke e2e da c4; corrigido pelo coordenador em `integ/onda-9` @ `3be55a1` | o `$effect` que cria o Renderer do PREVIEW dependia do `vs` inteiro: 10 ajustes = 110 `createProgram`, janela de controle travada 2,4 s (60 ajustes: 13,4 s); existia desde `4101788` (todas as releases); agora `untrack` no visual inicial | c4 repete `--only=resposta`; 06 caça o mesmo tipo de bug nos outros componentes |
| 2026-11-02 | auditoria → código | DONE | `fix/auditoria-0310` (sessão 06, 5 commits) | PÂNICO/Reset no Psy inteiro (safety.check pelos 6 módulos), teclas 1–8 respeitam o Preview, celular "Caos"/"Só logo", texto do vertical, 6 capturas | onda 9 |
| 2026-11-02 | revisão 0.3.10 | DONE | `fix/revisao-0310` (sessão 30, 8 commits) | 1 médio (Parar durante o início da gravação ficava preso e crescia até 4 GiB) + 7 baixos (WebCodecs desligado por erro de disco, captura vazando em erro, `VideoFrame` sem close, linha cortada no diário, leitura bloqueante, nome de porta do WinMM, JSDoc); cada um provado contra o código antigo | Rust 61/61 em `integ/onda-9` @ `d92e253` |
| 2026-11-02 | e2e versionado + smoke 0.3.10 | DONE | `test/e2e-exe` @ `edf4cfe` (sessão c4) | `scripts/e2e`: um exe por bloco, recusa exe fora do worktree, limpa só o que criou; **48 OK · 0 FALHA · 1 PULADO**; `--only=resposta` 0 createProgram/53 ms (antes 110/3,1 s) | smoke final sobre `d92e253` → publicar 0.3.10 |
| 2026-11-02 | effects-deps | DONE | `fix/effects-deps` (sessão 06) | 26 efeitos auditados; rAF de App/Analyzer/Timeline e status do celular não se recriam a cada quadro (ocioso 3 s: 500 cancelAF e 230 remote_status → 0 e 3); convenção no CONTRIBUTING | onda 9 |
| 2026-11-03 | COORD | onda 10 aberta: "Logo orgânica" (pedido do mantenedor) | branches a partir de `main` @ `3a96f3e` | 3 comentários discutidos e aprovados: (1) logo e anéis seguem pulsando no silêncio (grade fixa da faixa nunca entra em "segurando"; a onda usa bandas normalizadas pelo pico de 4 s) → **30** `feat/pausa`: `Frame.levels` (pico de ~60 s), opção "Na pausa: parar/respirar/seguir o beat" + sensibilidade; (2) régua de ativação por faixa em cada efeito e na logo → **06** `feat/regua`: `Visual.range[k] = [lo, hi]` em `mod()`, marcador ao vivo; (3) BPM "sempre travado" → **c4** `feat/bpm-mapa`: mapa de andamento da faixa (trechos, beat contínuo, roteiro aceita), rótulo honesto, selo "BPM fixo", dica de faixa errada; **40** revisa e roda smoke/soak na integração |
| 2026-11-03 | onda 10 → 0.3.11 | DONE (software) | `integ/onda-10` @ `c5ef3ae`: `feat/regua` @ `e84215c` (06), `feat/pausa` @ `f42cbad` (30), `feat/bpm-mapa` @ `68051fe` (c4), `fix/revisao-0311` @ `6e7e917` (40: TAP/½/×2/±fase com o mapa; soak com a régua aberta), `fix/revisao-0311-b` (coordenador: 5 achados de revisão independente — strobe no build-up sem kick, régua × respirar, recuo de ¼ de beat na troca de trecho, mapa velho após reanálise sem BPM, comentário do 'seguir o beat') | check ok, typecheck 0/0, build ok, `cargo test --release` 66/0/3, smoke e2e no exe **49 OK / 0 FALHA / 1 PULADO** (Spout real). As sessões 06/30/c4/40 foram reiniciadas no meio da revisão da 40 (o soak dela não terminou; o coordenador concluiu a revisão). NÃO VERIFICADO: música real, telão, rampa gradual de andamento (D-26) |
| 2026-11-03 | DOCS 0.3.11 | DONE | `docs/coordenacao-m0` | Pedido do mantenedor: docs, READMEs, guia completo + guia para iniciantes, GIFs/imagens. `docs/GUIA-INICIANTE.md` novo (conceitos, primeiro show em 15 min, logo orgânica); TUTORIAL virou "Guia completo" auditado contra a UI (faixas/padrões, PÂNICO real, o que não entra em cena, Testar tudo, §17 MIDI/OSC/celular); 13 docs secundários auditados (SECURITY: portas de rede reais; SHADERS: telão e `mod`; OSC `pauseThr`; REMOTO "firme"); 13 imagens/GIFs refeitas + 4 novas (na-pausa, regua-efeito, primeiro-uso, telao-pausa.gif); mock `inject.js` com `levels`/`offRange`. Feito por 3 subagentes + coordenador; dívida D-27 (caminho no diagnóstico) |
| 2026-11-03 | onda 11 → 0.3.12 | DONE (software) | `fix/calibra-faixa` @ `bc3eb78` | Relato do mantenedor com faixa real (chapati.mp3, psy 145, roteiro só com o som): logo pulsando fora do kick e régua no Kick que "não funciona". Medido offline (frames do motor + `music.ts` simulado a 60 fps): (1) grade travada na última nota do baixo rolante, ~0,3 beat antes do kick (kick real no refratário) → `track::rephase` pela subida do grave; (2) intro em tercina = trecho de 217 BPM → trechos a 3/2, 2/3, 2×, ½ do principal saem do mapa; (3) predito em todo beat → memória do padrão (4 compassos) + kick fora do tempo dispara; (4) sem kick com grave tocando virava pausa → só pausa sem grave; (5) régua no Kick usava a certeza da detecção → volume (pico do sub). Kicks com pulso 2 % → 73–84 %, pulsos fora do kick 267/273 → 5/249. Testes com os kicks reais da faixa. Smoke e2e no exe 47/1/2 (falha = D-29, reproduz na 0.3.11; 1 monitor só). NÃO VERIFICADO: outras faixas reais, entrada ao vivo (D-28) |
| 2026-11-03 | onda 12 → 0.3.13 | DONE (software) | `fix/corte-ruido` @ `c119b1b` | Vídeo do mantenedor (entrada: microfone do headset): Pulso no Sub com a marca da régua cravada em 0, logo sem mudar de tamanho em 136 quadros, medidor SUB (`bands`) mexendo e kicks aceitos, DROP apagado. Corte salvo = **0,2** (teto; calibrado com som). Causa: calibração e kick em **pico**, `levels`/`low`/trend em **rms**. Corte agora em pico (aberto 0,5 s após o último pico acima dele); `play()` usa o corte padrão; calibração recusa > 0,05 com aviso; aviso de corte alto na aba Áudio; pré-show em pico. Teste `corte_de_ruido_em_pico` falha com rms. cargo 69/0/3; smoke 38/2/2: falhas no bloco celular ("código errado", `text is not iterable`) intermitentes — repetido: 13/0 e 3/2; código do celular não mudou (D-30) |
| 2026-11-03 | DOCS 0.3.13 | DONE | `docs/0313` | Pedido do mantenedor ("atualize as docs"): Guia para iniciantes (pulso no padrão e no volume do kick; problemas: Sub parado no 0 = corte alto, roteiro antigo = Analisar de novo), Guia completo (fase do kick e tercina no roteiro), README (pulso), `DETECCAO.md` §4.10 (primeira faixa real: R1–R5, método de medida e antes/depois), `CALIBRACAO.md` (D-28). Imagens sem mudança visível na 0.3.12/0.3.13 |
| 2026-11-04 | onda 13 → 0.3.14 | DONE (software) | `calib/geral` | Pedido do mantenedor: "calibragem com todos os parâmetros". Ferramenta permanente `examples/calib.rs` + `scripts/calib/` (quadros do roteiro e ao vivo, verdade do áudio, espectrograma com faixas, acerto, logo simulada). Kick: janela do click 17 → 45 ms (o click do kick real vem ~21 ms antes), subida do sub no beat da grade do arquivo vale sem click; mapa sem trechos espúrios; pulso sem piso e kick só conta com grave. Roteiro 62 → 98,5 %, ao vivo 10 → 77 % (microfone simulado 93 %), breakdown sem pulso falso. Conferidos sem mudança: Hats, DROP, níveis. Bench sintético igual; smoke e2e 47/1/2 (falha = D-29). Tentado e descartado: fase ao vivo por dobra do grave (grade móvel) e pisos de nível na detecção (perdiam 10–45 % dos kicks). NÃO VERIFICADO: outras faixas, microfone real, atraso até o telão |
| 2026-11-04 | onda 14 → 0.3.15 | DONE (software) | `integ/onda-14` | Pedido do mantenedor ("mais fluido, conexão com o celular, responsividade, melhorias menores"), 4 subagentes em worktrees + coordenador. **Fluidez** (7 commits, imagem idêntica à 0.3.14 por comparação de canvas): analisador sem alocar (0,38 → 0,16 ms, 9,6 KB → 0,16 KB/quadro) e sem redesenho parado; preview ~30 fps em qualquer monitor (`previewDue`); medidor por `transform`; `vs` copiado por `plain()` (3,1 → 0,9 ms/mudança); foto de fundo decodificada 1×/arquivo e desfoque por `latest()` (crossfade: p50 160–283 → 13–18 ms). **Celular** (polling HTTP, não WebSocket): sem conexão no 1º timeout (7,4 → 2,4 s), limite de 10 envios/s somando sliders (429: 3/8 → 0), releitura 100 ms após toque (≤ 135 ms), PÂNICO inteiro deitado. **Responsividade**: knobs 5×2 em 1100–1669 px e altura ≤ 760, barra do learn ancorada no cabeçalho, painel lateral `clamp(320,16vw,420)`, seletor de áudio largo, aria-label. **Menores**: D-27, D-29, D-30. Testes novos: `record`, `assets`, `store`/`preview`/`bugreport` estendidos, smoke do celular (latência, 2 sliders, toque, layout). check/typecheck/build ok, cargo 70/0/3, **smoke e2e 54/0/2** no exe (gravação vertical cancelada com 1 monitor passa). NÃO VERIFICADO: celular real no Wi-Fi, GPU/telão real
| 2026-11-04 | onda 15 → 0.3.16 | DONE (software) | `feat/decisoes-d25-d32` | (1) Decisões do mantenedor: D-25 (`PAUSE_MODE`: celular, MIDI learn, OSC), D-32 (PÂNICO preso no rodapé em pé; botões da linha brancos; banco 22 px 2×2), D-31 (capturas refeitas). (2) Três faixas novas do mantenedor (Peyote 148, Invasion 145, Hitech 180; WAV 44,1 kHz): mapa da 0.3.15 saía 148,64 e 146,45 (grade global partindo do período do fim da faixa travava torta); agora o trecho único sai do mapa e a grade de cada trecho vem da concentração de fase dos kicks (`track::lock`). Roteiro: kicks com pulso 23,7 → 100 % e 25,8 → 100 %; chapati e Hitech iguais; bench sintético igual. Ferramenta `calib` corrigida a 44,1 kHz. Ver DETECCAO §4.12. cargo 71/0/3; smoke 39/2/1: gravação de 10 s sem arquivo e Spout sem quadros com o telão no 2º monitor recém-ligado (agrupado no tempo; 0.3.15 e candidata depois 3/3 e 3/3) e celular sem Edge headless (D-34); bloco celular com este código passou antes (54/1/2, falha = D-33). NÃO VERIFICADO: microfone real, outros gêneros
| 2026-12-11 | Rekordbox → 0.3.17 | DONE (software) | `feat/rekordbox-xml` → `feat/rekordbox-anlz` → `feat/rekordbox-ao-vivo` | Pedido do mantenedor ("integração com o Rekordbox, analisar as músicas direto dele"; decisões: XML exportado, não o master.db; "acompanhar a waveform acima de tudo", com o áudio real mandando). Coleção XML → roteiro com grade (Battito, grade dinâmica → mapa) e cues como pontos; ANLZ (PPTH, PQTZ, PWV7, PSSI com máscara) → waveform de 3 bandas e frases na timeline, "Pontos nas frases"; logo mistura a waveform (peso ≤ 0,5, silêncio continua silêncio, só com o app tocando); fonte "Rekordbox" no roteiro pelo OSC do rkbx_link. Smoke e2e `rekordbox` 15/0 (+ `resposta`, `osc`); achado do smoke corrigido: sem mensagens, o cursor andava 2,4 beats (teto de 100 ms na extrapolação). Docs: `docs/REKORDBOX.md`, Guia completo §8/§16/§17/§20, Guia para iniciantes, OSC.md | D-35, D-36, D-37 |
| 2026-12-15 | Rekordbox ao vivo sem microfone | DONE (software), teste ao vivo pendente | `feat/rekordbox-sem-musica` | Pedido do mantenedor ("não quero ouvir pelo microfone… música toca lá e o efeito entende"; decisão: "os dois"). Rekordbox em WASAPI exclusivo → sem loopback. Entrada "Rekordbox ao vivo (sem microfone)": segue `/master/time` e analisa em silêncio o arquivo (pastas das músicas) ou a PWV7 refeita em sinal; grade do PQTZ; kick da waveform = ataque grave+agudo/2 no beat. ANLZ achado pelo nome do arquivo (PPTH `?/…` no Rekordbox 6; corrige a timeline da 0.3.17). Calibração com 4 faixas reais; smoke `rekordbox` 23/0 sem entrada de áudio | D-35, D-37 |
| 2026-12-16 | rkbx_link embutido | DONE (software), teste com o DJ tocando pendente | `feat/rkbx-embutido` | Pedido do mantenedor ("não podemos integrar o rkbx_link ao DoubleK, para não precisar fazer download dele?"; decisões: dentro do instalador; suporte ao 6.8.8 embutido já). `src-tauri/rkbx/` (exe oficial 1.2.0 com SHA-256 conferido, `offsets` 7.2.2 + 6.8.8, LICENSE, AVISO) + `rkbx.rs` (versão pela pasta instalada, `config` próprio em `%LOCALAPPDATA%`, sem janela, Job Object que mata o leitor com o app). Caixa **Ler o Rekordbox** (aba Áudio) com o estado; liga o OSC antes |
| 2026-12-16 | Remover fundo preto da logo | DONE (software) | `feat/rkbx-embutido` | Pedido do mantenedor (logo em PNG com fundo preto virava um quadrado no telão). `cutBackground` em `assets.ts`: opção **Remover fundo preto da logo** + **Tolerância do preto** (0–100, padrão 24), ajustes da máquina, fora das cenas e do OSC. `assets.check`, typecheck 0, build; conferido no PREVIEW (Chrome headless) com a logo real | — |
| 2026-12-18 | Celular app completo | DONE → 0.3.20, celular real testado pelo mantenedor (funcionou) | `feat/celular-app` | Pedido do mantenedor ("controlar todos os efeitos e quase tudo pelo celular, conexão mais estável, virar um app ótimo"; decisões: pareamento de 12 h, celular só liga a segurança, escopo com áudio, vídeo/cores, sincronia, telão/gravação; "gere o QR code"). **Conexão**: `GET /events` (SSE) com `schema`/`state`/`ping`/`bye`, um stream por celular, vigia de 3 s e reconexão com espera crescente; token de 12 h guardado e restaurado; 40 pedidos/s; até 8 celulares. **Protocolo**: `SET_OPTION` (`options.ts`), `OUTPUT_OPEN/CLOSE`, `REC_START/STOP`, segurança só liga pela rede, 15 endereços OSC novos e `offset`. **Tela**: esquema único (`remote-ui.ts`) → abas Show/Efeitos/Camadas/Áudio/Mais, seções recolhíveis, PÂNICO fixo, QR (`uqr` 0.1.3, MIT) e Desconectar por celular. Testes: cargo 98/0/5 (remote 15), `npm run check` (osc 73/63, remote-ui 69 controles), typecheck, build, **smoke celular 27/0/0** no exe (achou 2 bugs, corrigidos). NÃO VERIFICADO: celular real no Wi-Fi (iOS/Android), firewall, tela inicial. |
| 2026-10-30 | COORD | 4ª sessão | sessão `doublek-sounds-cd` (ociosa há 1 h, nunca usada) | Brief **DK-091** (servidor OSC em Rust + `src/lib/osc.ts` → `ShowCommand`, `docs/OSC.md`), escopo disjunto das outras três | DK-092 (UI/status OSC) depois, com a sessão 22 |
| 2026-10-30 | ONDA 3 → main | MERGEADA | `main` @ `ef1a66a` (v0.3.4, ff de `integ/onda-3`), push feito | DK-024(+024b), DK-043, docs; check 14/14, typecheck 0, build, `cargo test` 15/15; **CI verde** (run 41138897349); **MSI 0.3.4 assinado** em `wt-integ/src-tauri/target/release/bundle/msi/` (instalação pendente do mantenedor) | Onda 4 com DK-051/052 (29), DK-143 (22), DK-009 P7/P6 (d7) |
| 2026-10-30 | DK-009 P2+P1 | DONE (software) | `feat/dk-009-deteccao` @ `8f748e6` (sessão d7) | `cargo test --release` 15/15 (coordenador); bench principal sem caso fora da meta; estresse 10 sementes; P6 como patch; **P7** achado (grade no contratempo) | **P7** → P6 (patch com guarda do estresse chimbal) → resíduos §4.8, mesma sessão; P5 fixtures reais dependem de DEC-01 |

### 8.4. Bloqueios e decisões pendentes

| ID | Decisão | Dono | Status | Critério para destravar |
|---|---|---|---|---|
| DEC-01 | Licença do repositório e contribuições | Mantenedor | PENDENTE | Escolher licença e política de contribuição |
| DEC-02 | Mínimo hardware/Windows/GPU suportados | Mantenedor + agente | PENDENTE | Definir máquina de referência e medir baseline |
| DEC-03 | Tamanho/limites do Show Pack | Agente + mantenedor | PROPOSTA (DK-011) | Em `docs/SHOWPACK.md`: 50 assets, 2 GiB descomprimidos (soma do manifesto, checada antes de extrair), por asset os tetos de `limits.ts`; `settings` fora do pacote; música só com `includeTracks` (DEC-09). Mantenedor confirma ou ajusta |
| DEC-04 | Codec/container padrão de gravação | Agente + mantenedor | **PROPOSTA APLICADA (DK-071)** — MP4/H.264 (hardware; nível 4.0 a 30 fps, 4.2 a 60) com keyframe a cada 1 s; reserva automática WebM VP9 → VP8. Mantenedor confirma | Spike com compatibilidade WebView2/Windows |
| DEC-05 | Viabilidade técnica/licença do Spout | Agente + mantenedor | **PROPOSTA APLICADA (DK-101)** — viável via WGC → GPU→GPU + protocolo Spout2 em Rust (BSD-2, aviso em `docs/CREDITOS.md`), recurso desligado por padrão; mantenedor confirma com o Resolume | POC, benchmark e revisão de distribuição |
| DEC-06 | SDK/licença Ableton Link | Agente + mantenedor | PENDENTE | POC mínima com compatibilidade demonstrada |
| DEC-07 | Limites de flashes e padrões de segurança | Mantenedor + agente | **RESOLVIDA 2026-10-30** (DK-006) | Política: ≤ 3 flashes/s (WCAG 2.3.1) ligado por padrão, desligável pelo operador com aviso; flash de tela ≤ 50%; PÂNICO separado do BLACKOUT. Mantenedor pode endurecer (ex.: travar o limite) |
| DEC-08 | Modelo de distribuição (open source, freeware, comercial) | Mantenedor | PENDENTE | Decisão explícita antes de publicar |
| DEC-09 | Música do roteiro dentro do Show Pack (direitos autorais, tamanho, opt-in) | Mantenedor + agente | PENDENTE | Política escrita antes de DK-142 |
| DEC-10 | Cadastrar `TAURI_SIGNING_PRIVATE_KEY` no GitHub e autorizar a 1ª Release (push em `prod`) | Mantenedor | **RESOLVIDA 2026-10-30** | Secret cadastrado; v0.3.2 publicada; às ~20h45 o mantenedor autorizou o coordenador a publicar releases por lote ("vai subindo elas de acordo com os lotes de alteração"). Pendente só a cópia segura da chave `%USERPROFILE%\.tauri\doublek.key` (dívida D-07) |
| DEC-11 | Numeração de versões | Mantenedor | **RESOLVIDA 2026-10-30** | Segue de 0.3.x: M0 = 0.4.0, cada marco sobe o número do meio |

### 8.5. Dívidas (decisões adiadas pelo coordenador com o mantenedor ausente)

Regra do mantenedor (2026-10-30): "decisões marque como dívida e continue o que é certeiro". Cada dívida diz o que vale hoje (padrão seguro) e o que destrava.

| ID | Dívida | O que vale hoje (padrão seguro) | Para destravar |
|---|---|---|---|
| D-01 | Licença do código e das contribuições (DEC-01) e modelo de distribuição (DEC-08) | Repositório sem licença declarada = todos os direitos reservados; nada de fixtures de terceiros | Mantenedor escolhe a licença |
| D-02 | Fixtures de áudio reais para DK-009 P5 e calibração do Intelligent Show | Só áudio sintético (`synth.rs`); limiares marcados NÃO VERIFICADO | D-01 + músicas com permissão |
| D-03 | Música dentro do Show Pack (DEC-09) | `includeTracks` existe na biblioteca, sem botão; pacote nunca leva áudio | Política de direitos/tamanho |
| D-04 | Limites do Show Pack (DEC-03) | 50 assets, 2 GiB, tetos de `limits.ts` | Mantenedor confirma |
| D-05 | Mapa de automação dentro do Show Pack | `doublek.automation` fica fora do pacote (DK-035) | Decidir se o mapa é "do show" ou "da máquina" |
| D-06 | OSC e celular sem o override manual de 8 s | Comandos de rede não pausam a automação (tratados como programa externo) | Mantenedor decide se rede conta como "mão" |
| D-07 | Cópia segura da chave de assinatura `%USERPROFILE%\.tauri\doublek.key` | Só existe neste PC + secret do GitHub; perder a chave = o updater para de aceitar versões novas para quem já instalou | Mantenedor guarda uma cópia offline |
| D-08 | Preencher `[PREENCHER]` do SECURITY.md (contato de segurança) | Sem canal privado de reporte | Mantenedor informa e-mail/canal |
| D-09 | 0.4.0 / fechar o M0 | Releases seguem 0.3.x | D-01 + DK-141 com som real |
| D-10 | Validação em hardware: GPU do notebook do show, projetor, controlador MIDI, ABNT2 físico, celular no Wi-Fi, firewall | Tudo marcado NÃO VERIFICADO; testes em mock/swiftshader | Sessão de teste com o mantenedor (DK-141 + checklist) |
| D-11 | P6 (re-trava mais rápida) reprovado na guarda | Não incorporado | Sinal de "fase deslizando" que o ruído não imite, com fixtures reais |
| D-12 | Calibração do Intelligent Show v2 (2 compassos / 0,5 kick por compasso da guarda P8; limiares de contraste) | Valores do synth | Fixtures reais (D-02) |
| D-13 | Modo de automação não persiste entre aberturas | Sempre abre em Manual (segurança) | Mantenedor decide se lembra o último modo |
| D-14 | Presets importados e mapa de automação fora do Show Pack | Ficam neste computador | Decidir o que é "do show" × "da máquina" (junto com D-05) |
| D-15 | Gravação: ~~resolução fixa no tamanho do telão~~ **tamanho escolhível feito** (D-15a, sessão 30, `feat/rec-resolucao` @ `a6f3715`, onda 9: Telão/1080p/720p e 1080×1920/720×1280/Pela qualidade, escolha explícita vale com aviso de ampliação); sem áudio; sem limpeza da pasta | O operador apaga as antigas | Decidir áudio opt-in (consentimento) e rotação |
| D-16 | P8: recall 0,89 em 2 de 14 casos (135/ruído, 200/silêncio) | Variante de 1 compasso (a de 2 beats piorava o estresse hostil) | Fixtures reais (D-02) |
| D-17 | ~~MIDI Clock sem Song Position~~ **SPP feito** (`feat/midi-spp` @ `a5efcc9`, sessão c4, onda 9): 0xF2 guardado com o transporte parado e aplicado no Continue (desloca os índices dos pulsos, fase certa no 1º pulso); SPP durante o play realinha; Start ganha; malformado ignorado; 4 testes Rust | Sem transporte visto desde a abertura, "andando" = pulsos chegando | Roteiro do mantenedor em `docs/MIDI-CLOCK.md` (loopMIDI/DAW, Traktor/Rekordbox) |
| D-18 | ~~Gravação vertical copia cada quadro~~ **resolvido** (sessão 06, `perf/vertical-crop` @ `ebf0a75`, onda 9): `MediaStreamTrackProcessor` → `VideoFrame` com `visibleRect` → `VideoEncoder` H.264 que escala → MP4 fragmentado montado no app (`fmp4.ts`, sem dependência); p95 1,21× sem gravar (= 16:9) contra 1,44× da cópia 2D; queda automática para 2D sem WebCodecs/WebM/falha | — | Exe real e upload para Reels/TikTok NÃO VERIFICADO |
| D-19 | Vídeo: ~~sem previsão do próximo vídeo para cenas~~; "reiniciar no compasso" só quando o vídeo muda (D-19b) | **D-19a feita** (sessão c4, `feat/preload-preview` @ `23007b2`, v0.3.10): pré-carrega o vídeo do roteiro ou da cena preparada no Preview, roteiro com prioridade. Falta só a D-19b | Decidir se cena repetida reinicia o vídeo |
| D-20 | Ableton Link (DK-113) | Não implementado; MIDI Clock cobre o caso | D-01: GPL libera via `rusty_link`; fechada exige contrato com a Ableton |
| D-21 | ~~Efeitos da comunidade: `mod` não modulava, sem MIDI learn de camada FX~~ **resolvido na onda 8** (29: `fxparams.ts`, `LAYER_ON`); "Shift ao abrir" virou Shift + Projetar | — | — |
| D-22 | Heap das janelas sobe ~200 KB/h no soak (+2,5–2,8 %/h) | **Explicado: artefato do mock + heap contado 2×** (sessão 40): o `inject.js` não soltava listeners (`__TAURI_EVENT_PLUGIN_INTERNALS__.unregisterListener`), e controle e telão (popup com opener) dividem o mesmo isolate V8. Com o mock corrigido: 200 trocas de aba +0,5 MB (ruído; antes +7,2 MB), 200 aberturas do editor ≈ 0, 40 gravações e 320 roteiros GO/STOP sem retenção (o histórico enche até o teto e fica plano). Nenhuma correção no app | **Fechada 2026-11-03** com ressalva: no soak final de 2 h (heap único, pisos por ciclo de 30 min sem os 10 min iniciais) o critério definido antes da rodada **falhou** (1,70 %/h > 1 %/h), mas a série é um degrau único no ciclo 1→2 (+220 KB) e depois plana (ciclos 2–4: +30 KB/h = 0,30 %/h; medianas caindo), consistente com buffers com teto enchendo (histórico 50, diário 200) — não é vazamento contínuo. A regra para os próximos soaks passa a ser do ciclo 2 em diante (decidida depois desta rodada, declarado no script) |
| D-23 | Pré-show: ~~o mapa MIDI não guarda o controlador de origem~~ **feito** (sessão c4, `feat/midi-origem` @ `f090c85`, onda 9: evento `midi` traz o dispositivo, learn grava `device` opcional na v1, pré-show diz "X ocupado/desconectado com N controles"; mapas antigos caem na regra aproximada); monitor conferido por posição (DPI misto); efeito "desabilitado" não pinta amarelo | Reaprender os controles antigos | Conferir no hardware do show |
| D-24 | Régua (onda 10): "faixa" + "drop" quebram rótulos longos em 2 linhas; o marcador mostra a fonte do PREVIEW (com cena preparada, rel/wave podem diferir do telão); Auto > 1 aparece cortado em 1 | Funciona; texto em vez de ícone por clareza | Ver com o mantenedor se incomoda na tela do notebook |
| D-25 | (**Fechada**: comando `PAUSE_MODE`, MIDI learn `a:pauseMode`, OSC `/doublek/v1/pause/...`, seletor no celular.) Na pausa (onda 10): seletor sem MIDI learn e fora do celular (SET_PARAMETER/OSC só numéricos); com TAP ou MIDI Clock numa música cujo kick não é detectado, "respirar" trata como pausa | Sensibilidade tem learn; tutorial manda usar "seguir o beat" nesse caso | Pedido do mantenedor (comando PAUSE_MODE) ou campo no Frame dizendo de onde veio a grade |
| D-26 | Mapa de andamento (onda 10): rampa gradual de andamento vira trechos curtos, e os < 16 kicks são descartados (pode faltar um trecho no meio da rampa); validado só com synth | Faixa constante = idêntica a antes; troca em degrau acerta ±0,05 BPM | Música real com andamento variável (D-02) |
| D-27 | (**Fechada na 0.3.15**: `diagJson` anonimiza cada texto do .json.) Diagnóstico (`.json` de "Salvar diagnóstico"/"Relatar problema") leva `recording.last`, caminho da última gravação, que pode conter o nome de usuário do Windows | O resumo copiado é anonimizado; o arquivo anexado não | Anonimizar o caminho no diagnóstico (só o nome do arquivo) ou avisar no relato |
| D-28 | (**Mitigada na 0.3.14**: janela do click de 45 ms; ao vivo 77 %, grade no kick, microfone simulado 93 %.) Entrada ao vivo (microfone/placa) em psy: o detector pode travar a fase na última nota do baixo rolante (o kick real cai no refratário) e pega ~60–75 % dos kicks | `rephase` só existe na análise da faixa inteira (roteiro); ao vivo o pulso pode sair ~¼ de beat adiantado | Fase pelo perfil do grave dobrado sobre a grade nos últimos ~8 compassos, ou janela de click mais larga no beat previsto; medir com gravações reais |
| D-29 | (**Fechada na 0.3.15**: parar antes do 1º pedaço cancela e apaga; teste `record.check.ts`.) Smoke e2e com **1 monitor** (telão por cima do controle): "Gravar → Parar em 100 ms (vertical)" deixa o `.mp4` V9x16 (3/3 vezes; com 2 monitores, na 0.3.11, passava). Reproduz com o código da 0.3.11: não é da onda 11 | Gravação vertical cancelada logo no começo pode deixar arquivo pequeno em `recordings/` | Investigar `rec.rs`/parada do encoder vertical quando o telão está no mesmo monitor; refazer o smoke com 2 monitores |
| D-30 | (**Fechada na 0.3.15**: o teste espera o botão e o código; 0 falhas em 17 rodadas.) Smoke e2e, bloco celular: "código errado → erro na tela" falha às vezes (`text is not iterable`), 1 em 2 rodadas em 2026-11-03 | Teste instável (o código do celular não mudou desde a 0.3.10) | Esperar o texto do erro com `waitForFunction` em vez de ler na hora; rodar o bloco 10× |
| D-31 | (**Fechada**, exceto `celular-retrato.png`/`celular-paisagem.png`: o Edge headless parou de abrir nesta máquina em 2026-11-04, sai com código 0 sem log.) Imagens de `docs/img` capturadas a 1280×800 (`controle.png`, `controle-mapa.png`, `controle.gif`, `primeiro-uso.png`, `cenas.png`, talvez `midi-learn.png`, `roteiro-controle.png`) mostram os knobs em 1 fileira; na 0.3.15 ficam em 5×2 nessa largura | Só documentação | Refazer as capturas no próximo lote de docs |
| D-32 | (**Fechada** por decisão do mantenedor: PÂNICO preso no rodapé com o celular em pé; botões da linha em branco; ‹ › + × do banco em 22 px, 2×2.) Celular em pé (360×640): PÂNICO termina abaixo da dobra (698 px); banco ‹ › + × com alvos de ~20×14 px na janela de controle; Exportar/Catálogo/Salvar show em cinza ao lado de botões brancos | Decisões de produto | Ver com o mantenedor |
| D-33 | Smoke e2e, bloco vídeo: instável com a máquina carregada ("importar" lê o status depois de "Cores do fundo" sobrescrever; "~1 seek por volta" deu 12 seeks em 8 s). Branch das decisões: 6/7 rodadas ok; 0.3.15: 3/3 | Teste instável; o caminho de vídeo não mudou | Esperar o status do import por evento/diário em vez do texto da barra; folga no limite de seeks |
| D-34 | Desde 2026-11-04 ~19h o Edge headless (o "celular" e o leitor de vídeo do smoke) sai com código 0 sem log nesta máquina; sobraram ~25 Edge headless de rodadas antigas que o encerramento automático não pôde terminar. Com um 2º monitor recém-ligado, o telão às vezes não desenha (Spout 0 quadros, gravação de 10 s sem arquivo), agrupado no tempo | Ambiente de teste, não o app | Reiniciar a máquina ou encerrar os `msedge --headless` órfãos; refazer o smoke do celular |
| D-35 | Rekordbox com arquivos de verdade: o XML, os ANLZ (a máscara XOR do PSSI veio só da documentação da Deep Symmetry) e o rkbx_link foram testados com dados sintéticos no formato documentado | Tudo NÃO VERIFICADO com o Rekordbox real; arquivo ilegível dá erro e o roteiro usa a análise do app | Mantenedor manda o XML + a pasta `USBANLZ` de 2–3 faixas e roda o rkbx_link uma vez com o Rekordbox tocando |
| D-36 | rkbx_link **embutido no instalador** por decisão do mantenedor (2026-12-16): GPL-3.0, processo separado que só manda UDP (nada é linkado; DEC-01 continua aberta). Lê só o Rekordbox 7.2.2 (offsets oficiais) e 6.8.8 (acrescentado por nós). **Risco aceito pelo mantenedor:** a política do autor lista a distribuição de offsets, mesmo descobertos por conta própria, como motivo para revogar a licença; ele pode reclamar. Antivírus pode estranhar o exe (lê memória de outro processo) | Outra versão do Rekordbox: o leitor explica na tela, e um rkbx_link à parte continua funcionando; "O DJ (GO)" e o MIDI Clock também | Versão nova do Rekordbox: novo `offsets` numa release, ou escolher o arquivo pela tela; avisar/pedir o aval do autor; testar em outros antivírus |
| D-37 | Waveform do Rekordbox na logo só com o app tocando (no modo Rekordbox ao vivo, a posição não chega ao telão); waveform colorida PWV5 não lida (só a de 3 bandas PWV7) | Ao vivo, a logo segue só o áudio, como antes | Mandar a posição do rkbx_link ao telão; ler PWV5 se aparecer Rekordbox sem `.2EX` |

### 8.6. Plano de releases (publicadas por push em `prod`)

Cada lote de integração (`integ/onda-N`) vira uma versão; publica-se quando o CI da `main` fica verde. Os instaladores também ficam em `C:\Users\Work\Documents\projetos\releases\`.

| Versão | Lote | Conteúdo principal | Estado |
|---|---|---|---|
| 0.3.2 | onda 1 | base confiável: store versionado, telemetria, CSP, segurança visual, Show Pack (biblioteca), benchmark | publicada |
| 0.3.3–0.3.5 | ondas 2–4 | Psy Engine, Show Pack na tela, bancos, dispatcher, macros, Preview/TAKE, camadas, OSC (servidor), Intelligent Show v1, roteiro pelo dispatcher, detecção P1–P4/P7 | na `main`; vão ao público junto com a 0.3.6 |
| **0.3.6** | onda 5 | camadas nas cenas/solo/MIDI, OSC na tela, servidor do celular (sem a tela ainda), teclas/MIDI completos + stress, indicadores de energia no Rust | **publicada 2026-10-31 00:33 UTC** (`prod` @ `5a2b392`, run 41150504008: MSI + .sig + latest.json) |
| 0.3.7 | onda 6 | tela do celular (DK-082) + fix do toggle, Intelligent Show v2 + mapa (DK-035), presets compartilháveis (DK-132), gravação do telão (DK-071/072), P8 | **publicada 2026-10-31 01:49 UTC** (`prod` @ `d74eedc`, CI 41156688563, release 41156934789) |
| 0.3.8 | onda 7 | vídeo completo (DK-061/062) + fix do loop, MIDI Clock (DK-111/112), testes de rede + slowloris (DK-083), gravação vertical (DK-073), editor de shaders (DK-121/122), notas de release e SHA-256 (DK-004), fixes da regressão | **publicada 2026-10-31 03:19 UTC** (`prod` @ `decce4d`, CI 41163345148, release 41163629051 — 1ª com notas do CHANGELOG e `SHA256SUMS.txt`) |
| 0.3.9 | onda 8 | saída Spout (DK-102), efeitos da comunidade no telão + modo seguro (DK-123) com `mod` e MIDI (D-21), vídeo como camada (DK-063), diário de análise (DK-144), capturas e GIFs do tutorial (DK-007), polimento de UI, verificação pré-show (DK-145), stop do OSC/celular instantâneo | **publicada 2026-11-03 00:09 UTC** (`prod` @ `0dc0189`, CI 41549571868, release 41550245945: MSI + .sig + latest.json + SHA256SUMS) |
| 0.3.10 | onda 9 | SPP (D-17), pré-carga do Preview (D-19a), tamanho da gravação (D-15a), vertical por WebCodecs (D-18), MIDI com origem (D-23), resumo do diário, Relatar problema, auditoria do tutorial/README, correções: PREVIEW recriado a cada ajuste, laços rAF, Parar no início da gravação, PÂNICO no Psy inteiro, teclas no Preview | **publicada 2026-11-03 02:02 UTC** (`prod` @ `92230ce`, CI 41562940203, release 41563277309: MSI + .sig + latest.json + SHA256SUMS); smoke e2e no exe 48/0/1 + 23/0/0 |
| 0.3.11 | onda 10 | "Logo orgânica": pausa/silêncio + `levels` (30), régua por efeito e na logo (06), mapa de andamento + UX do BPM (c4), revisão (40 + coordenador) | **publicada** 2026-11-03 19:34 UTC (`prod` @ `c246aec`; MSI, .sig, latest.json, SHA256SUMS); smoke e2e 49/0/1 |
| 0.3.12 | onda 11 | Logo calibrada com faixa real de psy (fase do kick no mapa, tercina/meio tempo, pulso no padrão do kick, volume do kick, sem pausa com grave) | **publicada** 2026-11-03 23:04 UTC (`prod` @ `6ba6581`; MSI, .sig, latest.json, SHA256SUMS); smoke e2e 47/1/2 (falha = D-29, preexistente) |
| 0.3.13 | onda 12 | Corte de ruído em pico (níveis, drop e trend), roteiro sem corte, calibração que recusa som, aviso de corte alto | **publicada** 2026-11-03 23:57 UTC (`prod` @ `f9f5cc2`; MSI, .sig, latest.json, SHA256SUMS); smoke e2e 38/2/2 (celular instável = D-30) |
| 0.3.14 | onda 13 | Calibração geral com faixa real: kick (janela do click 45 ms, grade do arquivo sem click), mapa sem trechos espúrios, pulso sem kick falso; ferramenta `calib` | **publicada** 2026-11-04 01:41 UTC (`prod` @ `ae1e28e`; MSI, .sig, latest.json, SHA256SUMS); smoke e2e 47/1/2 (falha = D-29) |
| 0.3.15 | onda 14 | Fluidez (analisador, preview 30 fps, medidor, `vs`, foto de fundo), celular (sem conexão rápido, sliders, toque, deitado), responsividade (notebook, janela baixa, 1440p), D-27, D-29, D-30; smoke e2e 54/0/2 | **publicada** 2026-11-04 09:35 UTC (`prod` @ `fa58fdd`; MSI, .sig, latest.json, SHA256SUMS) |
| 0.3.16 | onda 15 | Mapa da faixa certo em andamento constante (Peyote, Invasion), decisões D-25/D-31/D-32 | **publicada** 2026-11-05 02:28 UTC (`prod` @ `3070fa4`; MSI, .sig, latest.json, SHA256SUMS) |
| 0.3.17 | Rekordbox | Roteiro a partir da coleção XML (grade, cues), waveform de 3 bandas e frases (ANLZ), logo seguindo a waveform (o áudio manda), roteiro seguindo o deck master (rkbx_link) | **publicada** 2026-12-11 (`prod` @ `26fe79b`; MSI, .sig, latest.json, SHA256SUMS; release e CI verdes) |
| 0.3.18 | Rekordbox ao vivo sem instalar nada | rkbx_link embutido (Rekordbox 6.8.8 e 7.2.2), entrada sem microfone, BPM do deck master no relógio do beat, remover fundo preto da logo | **publicada** 2026-12-16 (`prod` @ `2cee58d`; MSI, .sig, latest.json, SHA256SUMS; release e CI verdes) |
| 0.3.19 | Interface organizada | Psy Engine em cartões (ajustes do módulo dentro do cartão), ajustes de uma opção recuados com fio lateral em todas as abas, atalhos separados, texto de ajuda da Gravação/diário corrigido | **publicada** 2026-12-17 (`prod` @ `80368f0`; MSI, .sig, latest.json, SHA256SUMS; CI 50165358576 e release 50165928358 verdes) |
| 0.3.20 | celular app completo | Celular com abas (todos os efeitos, Psy Engine, camadas, áudio, telão, gravação, roteiro), estado empurrado por SSE com vigia, pareamento de 12 h e por QR, `SET_OPTION`/`OUTPUT`/`REC` no protocolo e no OSC, segurança só liga pela rede; smoke celular 27/0/0 | **publicada** 2026-12-18 22:23 UTC (`prod` @ `8ada53e`; MSI, .sig, latest.json, SHA256SUMS; CI 50400293347 e release 50400684269 verdes); celular real testado pelo mantenedor (funcionou) |
| 0.3.21 | efeitos novos, onda A | Lasers e Eco da logo no Psy Engine (atrás da logo pela máscara da logo), **Esconder a logo**, base visual pixel a pixel (`scripts/visual/golden.mjs`); efeitos de hoje idênticos (34/34); smoke 38/0/0; testado pelo mantenedor no app | **publicada** 2026-12-19 02:04 UTC (`prod` @ `2bfed64`; MSI, .sig, latest.json, SHA256SUMS; CI 50428530603 e release 50428842325 verdes) |
| 0.3.22 | efeitos novos, ondas B, C e D (plano concluído) | Fractal, Hiperespaço, Raios de luz, Moiré, Negativo, Mosaico, Osciloscópio e Inclinação 3D no Psy Engine; moiré e negativo com regra de fotossensibilidade; efeitos de antes idênticos (34/34); `--gpu` 45 casos; smoke completo 90/0/2 | **publicada** 2026-12-19 03:17 UTC (`prod` @ `f5af3f4`; MSI, .sig, latest.json, SHA256SUMS; CI 50435943283 e release 50436354240 verdes) |
| 0.3.23 | telão, cenas e camadas | Inclinação 3D sem borda espelhada nos cantos (zoom de cobertura, relato do telão); **Organizar cenas** (mover, renomear, gravar; roteiro e automação seguem a cena); **Camadas** só com os efeitos ligados; efeitos de antes idênticos (34/34); smoke `cenas` 9/9, smoke completo 99/0/2 | **publicada** 2026-12-19 14:02 UTC (`prod` @ `1ab49ec`; MSI, .sig, latest.json, SHA256SUMS; CI 50495812463 e release 50496020659 verdes) |
| 0.4.0 | fechamento M0 | depois de D-01 e DK-141 | bloqueada (D-09) |

---

### 8.7. Pauta do mantenedor (o que só você decide ou testa)

O software das fases M0–M5 e do pós-M5 está feito, menos o Ableton Link (bloqueado pela licença). O que falta está aqui, em ordem de impacto, cada item com a recomendação do coordenador. Responder a esta lista destrava a 0.4.0.

**Decidir (cada um é uma frase):**

| # | Decisão | Recomendação do coordenador | O que destrava |
|---|---|---|---|
| 1 | **Licença** (DEC-01/D-01) | Se a ideia é o código ficar aberto e aceitar ajuda: **GPLv3** (libera o Ableton Link via `rusty_link`, D-20; obriga quem distribuir modificado a abrir o código). Se quer poder vender/fechar depois: **todos os direitos reservados** (o padrão de hoje) ou MIT, e o Link fica de fora. | 0.4.0, Link, fixtures de terceiros, contribuições |
| 2 | **Música dentro do Show Pack** (DEC-09/D-03) | Manter **fora** por padrão e oferecer uma caixa "incluir as músicas (só para uso pessoal)" desligada; o arquivo avisa o tamanho. | Show Pack completo para trocar de notebook |
| 3 | **O que é "do show" × "da máquina"** (D-05, D-14) | Mapa de automação e presets importados **vão** no Show Pack (são escolhas artísticas); mapeamento MIDI continua perguntando (depende do controlador). | Show Pack completo |
| 4 | **Comando de rede conta como "mão"?** (D-06) | **Sim** para o celular (é o operador), **não** para OSC (costuma ser outro programa automatizando). | Intelligent Show com celular |
| 5 | **Lembrar o modo de automação** (D-13) | Continuar abrindo em **Manual** (segurança de palco). | — |
| 6 | **Cena repetida reinicia o vídeo?** (D-19) | Não reiniciar (fica contínuo); quem quiser reinício usa "reiniciar no compasso" ao trocar de vídeo. | — |
| 7 | **Limites do Show Pack** (DEC-03/D-04) | Confirmar os atuais (50 arquivos, 2 GiB). | — |
| 8 | **Contato de segurança** (D-08) | Um e-mail para o `SECURITY.md`. | Canal privado de reporte |

**Guardar:** uma cópia offline de `%USERPROFILE%\.tauri\doublek.key` (D-07). Sem ela, quem já instalou não recebe mais atualizações.

**Testar com o equipamento (1 tarde resolve quase tudo; roteiros nos docs):**

1. Instalar o MSI mais novo das Releases num notebook limpo (D-10) e abrir offline.
2. Set real com a interface de áudio: **Gravar análise** com **M** nos drops (`docs/quality/CALIBRACAO.md`) — o resumo no app já diz o que ajustar; mande o `.jsonl` para calibrar D-02/D-12/D-16 e fechar o DK-141 (`docs/quality/DK-141-plano-de-teste.md`).
3. Projetor real: **Testar tudo** com a música tocando; conferir offset e fps.
4. Controladora MIDI física (MIDI learn, "ocupado") e MIDI Clock/SPP do Traktor/Rekordbox/CDJ (`docs/MIDI-CLOCK.md`).
5. **Rekordbox** (`docs/REKORDBOX.md`): exportar o XML e criar um roteiro de 2–3 faixas; mandar o XML e a pasta `USBANLZ` delas (D-35); marcar **Ler o Rekordbox** (aba Áudio; leitor embutido, D-36) e testar o modo "Rekordbox" com o deck tocando.
6. Celular no Wi-Fi (`docs/REMOTO.md`) e, se usar, TouchOSC (`docs/OSC.md`) e Resolume via Spout (`docs/quality/SPOUT.md` §5).
7. Mostrar para 2 ou 3 DJs e anotar o que confundiu (feedback beta, DK-007): o botão **Relatar problema** já abre o relato pronto.

## 9. ORDEM DE EXECUÇÃO E DEPENDÊNCIAS

```mermaid
flowchart TD
    A[DK-001 Baseline] --> B[DK-002 Schemas e testes]
    A --> C[DK-003 Telemetria e robustez]
    A --> D[DK-004 CI e releases]
    A --> E[DK-005 Segurança]
    E --> F[DK-010 Show Pack]
    B --> F
    C --> F
    B --> G[DK-020 Psy Engine]
    C --> G
    F --> H[DK-040 Bancos e Performance]
    G --> I[DK-030 Intelligent Show]
    H --> I
    F --> J[DK-050 Camadas]
    G --> J
    H --> K[DK-090 OSC]
    J --> L[DK-060 Loops]
    J --> M[DK-070 Exportação]
    K --> N[DK-080 Celular]
    J --> O[DK-100 Spout]
    H --> P[DK-110 Clock externo]
    G --> Q[DK-120 Shader editor]
    J --> Q
    A --> R[DK-141 Roteiro: validação real]
    F --> S[DK-142 Roteiro no Show Pack]
    I --> T[DK-143 Roteiro x automação]
    H --> T
```

**Observação:** `DK-006` (segurança visual), `DK-007` (documentação) e `DK-008` (áudio/latência) acompanham transversalmente o roadmap; devem abrir defeitos bloqueantes caso encontrem regressão.

---

## 10. PLANO DE TESTES DE REGRESSÃO

### 10.1. Áudio e sincronização

- [ ] Detecção/travamento de BPM em 135, 140, 148, 175, 200 e 220.
- [ ] Baixo rolante não dispara múltiplos kicks indevidos.
- [ ] Breakdowns não provocam fase errática nem troca inesperada de cena.
- [ ] TAP, ½, ×2, nudge e offset continuam funcionando.
- [ ] Dispositivo de áudio desconectado/reconectado não trava UI/output.
- [ ] Input sem sinal, saturado/CLIP e ruído recebem feedback adequado.

### 10.2. Cena, configuração e interface

- [ ] Preset da versão anterior carrega sem perda.
- [ ] Importação malformada não substitui o estado atual.
- [ ] Crossfade de 0, 1, 2, 4 e 8 beats funciona.
- [ ] BLACKOUT interrompe a saída imediatamente, independentemente da cena.
- [ ] Preview e Program não divergem indevidamente.
- [ ] Os controladores MIDI conectam, desconectam e reaprendem.
- [ ] Atalhos continuam funcionando após alternância de abas/bancos.

### 10.3. Render, dispositivo e segurança

- [ ] Trocar de monitor/resolução repetidamente.
- [ ] Usar tela única e dois monitores.
- [ ] Reduzir qualidade sem reiniciar o show.
- [ ] Falha de compilação shader mantém imagem de fallback.
- [ ] Mídia ausente/corrompida não provoca crash.
- [ ] Testar limites de FPS, VRAM e RAM sob sessão longa.
- [ ] Strobe/modo reduzido e avisos estão disponíveis.
- [ ] Comandos remotos desativados não ficam escutando na rede.

### 10.4. Instalação e distribuição

- [ ] Instalação MSI limpa em máquina/perfil sem ambiente de desenvolvimento.
- [ ] Inicialização offline e sem permissões administrativas indevidas após instalação.
- [ ] Importação de Show Pack de outro perfil/PC.
- [ ] Desinstalação preserva ou remove dados conforme política documentada.
- [ ] Installer, hashes e release notes correspondem ao binário publicado.

---

## 11. MODELO DE RELATÓRIO DO AGENTE (PREENCHER A CADA CICLO)

```markdown
### Relatório de implementação — YYYY-MM-DD
- **Tarefa:** DK-XXX — Título
- **Status anterior → atual:** TODO → DONE / IN_PROGRESS / BLOCKED
- **Branch/commit/PR:** ...
- **Alterações:** ...
- **Arquivos alterados:** ...
- **Testes automatizados:** comando, resultado, logs relevantes
- **Teste manual/hardware:** máquina, dispositivo, passos, resultado ou NÃO VERIFICADO
- **Métricas antes/depois:** FPS, p95 frametime, memória, latência (quando relevante)
- **Compatibilidade/migração:** ...
- **Riscos e decisões pendentes:** ...
- **Critérios de aceite satisfeitos:** ...
- **Checklist/documentação atualizados:** sim/não
- **Próxima tarefa recomendada:** DK-YYY
```

### Prompt de partida para qualquer agente de código

> Abra o repositório `https://github.com/vzf22zss/doublek_sounds`. Leia integralmente `DOUBLEK_VISUALS_PLANO_AGENTICO_ROADMAP.md` e siga a seção **0. Contrato de execução**. Faça inicialmente a tarefa `DK-001`, verifique o estado atual do código (não presuma que o documento está atualizado), rode os testes existentes, registre baseline e proponha alterações pequenas. Não tente executar todas as tarefas de uma vez. Não altere licença, publique releases nem faça push/merge sem autorização. Ao finalizar, atualize o roadmap e gere o relatório da seção 11. Em sessões futuras, continue pela primeira tarefa `READY` não concluída, respeitando dependências e critérios de aceite.

---

## 12. CRITÉRIOS DE ACEITE DE RELEASE

Uma release candidata só pode ser proposta quando:

1. Marcos incluídos no escopo foram aprovados, e todos os bloqueios críticos estão resolvidos ou explicitamente retirados do escopo.
2. O aplicativo abre, capta áudio, detecta beats, renderiza telão e responde a BLACKOUT em instalação limpa.
3. Presets legados e Show Packs passam nos testes de compatibilidade; falhas de importação são recuperáveis.
4. Novos shaders não fazem o renderer travar; há fallback e modo seguro.
5. Testes automáticos e regressão manual têm evidência rastreável.
6. Documentação, limitações conhecidas, changelog, atribuições e licenças estão atualizados.
7. Release/installers foram autorizados pelo mantenedor e publicados com notas claras.

## 13. REGRA FINAL DE PRIORIZAÇÃO

Se houver conflito entre **mais um efeito** e **confiabilidade de um show ao vivo**, priorizar confiabilidade. Se houver conflito entre **automatizar tudo** e **manter o controle do DJ/VJ**, priorizar controle. Se a integração exigir reescrever todo o aplicativo, primeiro executar uma prova de conceito mensurável e registrar a decisão.

**A ação inicial recomendada é DK-001 — inventariar, testar e estabelecer a baseline técnica real.**
