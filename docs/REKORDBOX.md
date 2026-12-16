# Rekordbox

O DoubleK lê do Rekordbox o que o DJ já conferiu lá: a música, a grade (BPM e 1º tempo do compasso), os cues, a waveform de 3 bandas e as frases (intro, subida, drop, breakdown, outro). Ao vivo, ele também pode seguir o deck master do Rekordbox.

**Só quer configurar o ao vivo?** Vá direto para a [seção 3](#3-ao-vivo-seguir-o-deck-master-do-rekordbox): não precisa das seções 1 e 2.

Tudo é só leitura: o app nunca escreve na biblioteca do Rekordbox.

## 1. Trazer uma música com a grade e os cues

1. No Rekordbox: **Arquivo → Exportar coleção em formato xml**. Salve o arquivo onde quiser.
2. No DoubleK, aba **Roteiro → Rekordbox…** e escolha esse XML (até 200 MB).
3. Busque por artista ou título, ou filtre por playlist, e clique na faixa.

O app copia a música para a pasta dele, como no botão **Nova música**, e cria o roteiro com:

- **a grade do Rekordbox**: BPM, 1º beat e em qual beat começa o compasso. Uma grade dinâmica vira o mapa de andamento do roteiro. A análise do app ainda roda para desenhar a waveform, mas não troca a grade;
- **os cues como pontos de cena**: hot cue A–H vira um ponto no pad 1–8, e memory cue ou loop vira um ponto no pad 1. Cada ponto mostra o nome do cue ("Hot A · Psy clean"). Troque a cena ou o tipo do ponto à vontade.

**Puxar do Rekordbox** (com o XML aberto) volta a grade para a do Rekordbox e atualiza os pontos que vieram dos cues. Os pontos que você criou ficam. Use depois de mexer nos cues lá, ou depois de clicar em *Analisar de novo* aqui.

Faixa sem grade no Rekordbox (não analisada): o roteiro usa a análise do app.
O XML não fica guardado: ao abrir o app de novo, escolha o arquivo outra vez (só para criar roteiros ou puxar de novo; os roteiros já criados não precisam dele).

## 2. Waveform e frases na timeline

Se o Rekordbox **deste computador** analisou a faixa, a timeline do roteiro mostra:

- a **waveform de 3 bandas** do Rekordbox (grave azul, médio âmbar, agudo branco), no lugar da waveform do app;
- as **frases** como faixas coloridas com o nome (Intro 1, Up 2, Chorus 1, Down, Outro…). Para isso, a análise de frases (*Phrase*) precisa estar ligada no Rekordbox.

O botão **Pontos nas frases** cria um ponto de cena no começo de cada frase: Intro → cena 1, Up/Verse → 2, Chorus → 3, Down/Bridge → 4, Outro → 1. Ele só cria onde ainda não há ponto, então clicar de novo não duplica.

O app procura a análise em `%APPDATA%\Pioneer\rekordbox\share\PIONEER\USBANLZ`. Ele acha a pasta da faixa pelo caminho da música gravado nela. Faixa analisada depois de abrir o app também é encontrada.

### A logo também segue a waveform

Com a faixa do Rekordbox **tocando pelo app**, a logo e os efeitos que seguem grave, médio ou agudo misturam o áudio com a waveform do Rekordbox naquele ponto. O ajuste fica na aba **Logo → Reação → Peso da waveform do Rekordbox** (padrão 30 %; só aparece com um roteiro do Rekordbox aberto). Aceita MIDI learn e OSC (`/doublek/v1/parameter/rbWeight`).

**O áudio real manda:** o peso vai no máximo até 50 %, e silêncio no som continua silêncio, mesmo que a waveform diga que há música. Na entrada ao vivo (DJ tocando nos decks), a mistura fica desligada.

## 3. Ao vivo: seguir o deck master do Rekordbox

O Rekordbox não tem um jeito oficial de contar a outro programa qual faixa está tocando nem em que ponto. Quem descobre isso é o **[rkbx_link](https://github.com/grufkork/rkbx_link)**, um programa da comunidade, de grufkork, que lê essas informações na memória do Rekordbox. **Ele já vem com o DoubleK:** não precisa baixar, configurar nem abrir nada.

**Versões do Rekordbox aceitas: 6.8.8 e 7.2.2.** A leitura é feita para cada versão. Não atualize o Rekordbox perto de um show: a versão nova pode não ser aceita. Para outra versão, veja [Usar o seu próprio rkbx_link](#usar-o-seu-próprio-rkbx_link).

### Antes de começar

- **Rekordbox 6.8.8 ou 7.2.2**, aberto **no mesmo computador** que o DoubleK. Para ver a sua versão, abra a janela "Sobre" do Rekordbox.
- As músicas do set já **analisadas no Rekordbox** (aparecem com a waveform colorida e o BPM).
- Até **2 decks**.
- Não precisa exportar XML, subir música no DoubleK, criar roteiro nem mexer em configuração do Rekordbox.

### Qual jeito usar

| A sua situação | Use | O que move a logo |
|---|---|---|
| O DJ toca no Rekordbox **neste notebook** | [Jeito A: sem microfone](#jeito-a-sem-microfone-nem-cabo) | A própria música do deck master, sem cabo e sem microfone |
| Você já tem o **cabo da mesa** ou um microfone, e quer o BPM exato | [Jeito B: som da sala + BPM do Rekordbox](#jeito-b-som-da-sala--bpm-do-rekordbox) | O som que chega na entrada; o BPM vem do Rekordbox |
| O Rekordbox está em **outro computador**, ou é de outra versão | [O seu próprio rkbx_link](#usar-o-seu-próprio-rkbx_link) | Depende da entrada escolhida |
| O DJ toca em **CDJ com pendrive**, sem o Rekordbox aberto | Cabo da mesa, como em qualquer show | O som que chega na entrada |

### Jeito A: sem microfone nem cabo

![Configuração do Rekordbox ao vivo: entrada e Ouvir no topo, caixa Ler o Rekordbox e o estado na aba Áudio](img/rekordbox-ao-vivo.png)

1. No topo do DoubleK, abra a lista de entradas, escolha **Rekordbox ao vivo (sem microfone)** e clique **Ouvir**.
2. Na aba **Áudio**, confira que **Ler o Rekordbox** ficou marcada. Ela se marca sozinha quando você escolhe essa entrada; se não estiver, marque.
3. Olhe a linha logo abaixo da caixa. Ela tem de dizer **Conectado ao Rekordbox 6.8.8** (ou 7.2.2). Se disser *Esperando o Rekordbox abrir…*, abra o Rekordbox: o DoubleK conecta sozinho em alguns segundos.
4. No Rekordbox, carregue uma música em cada deck e dê **play** no deck que está como **MASTER**.
5. Opcional: se as músicas ficam numa pasta diferente de Música, Downloads, Área de Trabalho ou Documentos, escreva essa pasta em **Pastas das músicas** (aba Áudio). Para várias, separe com `;`. Com o arquivo na mão, a reação é a mais fiel; sem ele, o app usa a waveform do Rekordbox.

Da próxima vez que você abrir o DoubleK, ele já volta nesse modo.

### Jeito B: som da sala + BPM do Rekordbox

1. No topo, escolha a entrada de áudio (a interface com o cabo da mesa, ou o microfone) e clique **Ouvir**.
2. Na aba **Áudio**, marque **Ler o Rekordbox**.
3. Confira a linha **Conectado ao Rekordbox…** e dê play no deck master.

A logo reage ao som que entra, e o andamento passa a ser o do Rekordbox, com o pitch. A fase do beat vem dos kicks que a entrada ouve.

### Como saber se está funcionando

| Onde olhar | Está certo quando mostra |
|---|---|
| Aba **Áudio**, embaixo de *Ler o Rekordbox* | **Conectado ao Rekordbox 6.8.8** (ou 7.2.2) |
| Topo, ao lado do número do BPM, com o deck master tocando | **BPM · REKORDBOX**, com o mesmo BPM do deck |
| Rodapé, no jeito A | `Rekordbox: <música> · arquivo` ou `· waveform do Rekordbox` |
| Aba **Roteiro**, sem roteiro aberto | "Rekordbox ao vivo · No master: …" |

Com o deck parado, é normal o **REKORDBOX** sumir do topo em meio segundo: ele volta no play.

### Se não funcionar

| O que aparece | O que fazer |
|---|---|
| *Esperando o Rekordbox abrir…* | Abra o Rekordbox neste computador. |
| *Rekordbox aberto, mas sem leitura…* | Carregue uma música em cada deck. Confira também se a versão **aberta** é a que o aviso mostra, caso tenha duas instaladas. |
| *O Rekordbox X não é aceito pelo leitor embutido* | O leitor só lê o 6.8.8 e o 7.2.2. Veja [O seu próprio rkbx_link](#usar-o-seu-próprio-rkbx_link). |
| *Não achei o Rekordbox instalado* | O app procura na pasta padrão do Windows (`C:\Program Files`). Instalado em outro lugar, use o seu próprio rkbx_link. |
| *Leitor parado: ligue o OSC* | Aba **Saída → Ligar OSC**. Se der erro de porta em uso, troque a porta e ligue de novo. |
| *O leitor fechou sozinho* | Desmarque e marque **Ler o Rekordbox**. Se repetir, veja se o antivírus bloqueou o `rkbx_link.exe`. |
| *Usando o rkbx_link que já estava aberto* | Feche esse rkbx_link, desmarque e marque a caixa. |
| Rodapé: *esperando o nome da faixa do master* | Desmarque e marque a caixa, ou aperte MASTER em outro deck e volte. |
| Rodapé: *não achei a análise do Rekordbox nem o arquivo* | Analise a música no Rekordbox deste computador, ou coloque a pasta dela em **Pastas das músicas**. O título no Rekordbox precisa ser igual ao nome do arquivo. |
| Conectado, mas a logo segue a música errada | O DoubleK segue só o deck **MASTER**: confira qual deck está com o MASTER aceso. |

### Antes do show

- [ ] Atualizações do Rekordbox só depois do show: a versão nova pode não ser aceita.
- [ ] **Conectado** na aba Áudio e **BPM · REKORDBOX** no topo, com uma música tocando.
- [ ] Troque o MASTER de um deck para o outro e veja o BPM e o nome da música mudarem.
- [ ] Acerte o **Offset visual** olhando para o telão.
- [ ] Deixe um plano B à mão: o cabo da mesa ou um microfone. Se o leitor parar, escolha essa entrada no topo e clique **Ouvir**.

### Como funciona por dentro

A caixa liga o OSC do app sozinha (aba Saída, porta 9000), porque é por ele que o leitor fala com o DoubleK. Desligar o OSC fecha o leitor. O leitor roda escondido e fecha junto com o DoubleK. Na próxima vez que o app abrir, ele volta ligado (menos com o OSC aberto para a rede local, que sempre pede o clique).

No jeito B, a fase do beat vem dos kicks da entrada, como no MIDI Clock sem Start. Deck parado ou leitor fechado: em meio segundo o BPM volta a ser o do áudio.

### Usar o seu próprio rkbx_link

Serve para outra versão do Rekordbox (o autor vende uma [licença](https://3gg.se/products/rkbx_link) com as versões mais novas), para 4 decks ou para o Rekordbox em outro computador.

1. Ligue o OSC do DoubleK (aba Saída) e deixe **Ler o Rekordbox** desmarcada. Com ela marcada e um rkbx_link já aberto, o DoubleK usa o que está aberto e não abre o segundo.
2. No arquivo `config` do seu rkbx_link:
   ```
   osc.enabled true
   osc.destination 127.0.0.1:9000
   osc.msg.master/time true
   ```
   Rekordbox em outro computador: marque **Abrir para a rede local** antes de ligar o OSC (só em rede confiável) e troque `127.0.0.1` pelo IP do computador do DoubleK.
3. **Abra o DoubleK antes dele.** O rkbx_link só manda o BPM e o nome da faixa quando eles mudam. Se ele já estava aberto, feche e abra de novo, ou aperte MASTER num deck e volte.

Para a fase também vir do Rekordbox (a logo pulsa na grade dele mesmo quando a entrada não ouve o kick), ponha `osc.msg.master/beat/subdiv 4` nesse `config`. São mais umas 50 mensagens por segundo, dentro do limite de 200 do servidor. O leitor embutido não manda isso.

### O que o leitor embutido faz no seu computador

- Só **lê** a memória do Rekordbox; não escreve nada nele. Por fazer isso, um antivírus pode reclamar.
- Manda os dados só para o DoubleK, neste computador. Ao abrir, consulta no GitHub se há versão nova do rkbx_link. Sem internet, funciona igual.
- Guarda a configuração em `%LOCALAPPDATA%\com.doublek.visuals\rkbx`, refeita a cada início.
- É um programa separado, com licença **GPL-3.0**. A licença, o link do código-fonte e a nota do que foi alterado estão na pasta `rkbx` da instalação. O executável é o oficial da versão 1.2.0. O suporte ao Rekordbox 6.8.8 foi acrescentado pelo projeto DoubleK e não tem suporte do autor do rkbx_link.

### Como o app "ouve" a música sem som (jeito A)

Quando o Rekordbox roda no mesmo notebook, o som dele não passa pelo Windows (WASAPI exclusivo ou ASIO da controladora): não dá para capturar o que está tocando, e o leitor não manda áudio. Por isso o DoubleK refaz a música por conta própria.

O DoubleK segue a posição do deck master (`/master/time`) e passa pelo analisador de sempre, em silêncio e na mesma posição:

- **o próprio arquivo da música**, quando ele está numa das **Pastas das músicas** (aba Áudio; vazio = Música, Downloads, Área de Trabalho e Documentos do usuário). O arquivo é achado pelo nome: o título que o rkbx_link manda é o nome do arquivo. É a reação mais fiel, igual a ouvir a música;
- senão, **a waveform que o Rekordbox desenha** (3 bandas, 150 pontos por segundo, do ANLZ deste computador), refeita em sinal de análise. O kick vem do ataque de grave e agudo em cima de cada beat da grade do Rekordbox; o DROP, os níveis e as bandas, da própria waveform. Funciona com toda faixa que o Rekordbox analisou, sem configurar nada.

A grade é sempre a do Rekordbox (PQTZ). Troca de master, loop, cue e salto realinham na hora (salto de mais de 0,25 s), e o BPM acompanha o pitch (`/master/bpm/current ÷ /master/bpm/original`). As faixas dos outros decks (`/N/track/title`) já ficam carregadas, para a troca de master ser imediata. Deck parado: o analisador recebe silêncio no ritmo do relógio, e vale a regra "Na pausa".

Limites: faixa que o Rekordbox não analisou e que não está nas pastas não casa (o rodapé avisa). Faixa com o título trocado no Rekordbox (diferente do nome do arquivo) também não.

### Roteiro com pontos de cena (opcional)

Para ter pontos de cena numa faixa, crie o roteiro dela (seção 1). Depois:

1. Na aba **Roteiro → Quem toca a música**, escolha **Rekordbox (deck master)**. O leitor liga sozinho, e a linha de baixo mostra a faixa que está no master.
2. Clique **▶ Seguir** (ou G). O cursor do roteiro anda na posição do deck master, com o pitch, os loops e os saltos que o DJ fizer, sem precisar de GO.

Quando o DJ troca a faixa do master, o DoubleK abre sozinho o roteiro dessa faixa e continua seguindo. Ele acha o roteiro pelo título e artista; com o XML aberto, pela própria faixa da coleção. Se a faixa nova não tem roteiro, o roteiro anterior para (os pontos dele não valem nessa música) e a logo continua no BPM do Rekordbox.
Se o deck parar ou o leitor fechar, o cursor espera onde está. Quando a posição volta a chegar, ele continua.

Endereços usados (deck master): `/master/time` (f, segundos), `/master/track/title` e `/master/track/artist` (s), `/master/bpm/current` (f) e, se ligado, `/master/beat/subdiv/4` (f, 0–1 a cada 4 beats). Também aceita a forma `/time/master`. O resto que o rkbx_link manda (outros decks, álbum, `bpm/original`, frases) é descartado sem aviso.

Nas faixas sem a tag de artista, o rkbx_link manda o artista vazio e o título inteiro como está no Rekordbox (por exemplo "Mad Tribe - Fake Guru (Original)"). O roteiro criado pelo XML tem esse mesmo nome, então a troca automática funciona igual.

## O que foi testado

- Coleção XML, grade, cues, cópia da música e o modo ao vivo por OSC: testes automáticos (`src/lib/rekordbox.check.ts`) e smoke no exe real (`node scripts/e2e/smoke.mjs --only=rekordbox`), com um XML e mensagens OSC sintéticas no formato do Rekordbox e do rkbx_link.
- Waveform e frases: testes em Rust (`cargo test rekordbox`) e smoke com arquivos ANLZ sintéticos montados pela [análise da Deep Symmetry](https://djl-analysis.deepsymmetry.org/rekordbox-export-analysis/anlz.html).
- **rkbx_link de verdade (2026-12-14):** Rekordbox 6.8.8 com rkbx_link 1.2.0 mandando para a porta 9000, sem música nem roteiro no DoubleK. Com o deck master tocando, o canto mostra o BPM do Rekordbox (145, 148, 180) e "BPM · REKORDBOX" sem falhar (~48 mensagens/s), troca de BPM e de nome na troca de master, e volta para o áudio ao pausar. A posição chega a 30–50 por segundo (não 60). Na carga de faixa no deck master o Rekordbox manda 120 BPM por meio segundo antes do BPM certo.
- **Rekordbox ao vivo sem microfone (2026-12-15):** a waveform do Rekordbox comparada com o próprio arquivo nas 4 faixas reais deste computador (`cargo test --release --lib calibra_com_faixa_real -- --ignored --nocapture`): kicks a menos de 30 ms do beat, ~4 por compasso no groove, 2–4 nas intros (kick filtrado), DROP igual nas duas fontes em 84–93% do tempo. Smoke no exe com ANLZ sintético e OSC simulando o rkbx_link, sem entrada de áudio: acha a waveform pelo nome, BPM 145 · REKORDBOX e DROP aceso.
- **Leitor embutido (2026-12-16):** o rkbx_link 1.2.0 que vem no app, aberto escondido, conectou no Rekordbox 6.8.8 e mandou faixa e BPM dos dois decks. Ele fecha junto com o app, até quando o app é encerrado à força. **NÃO VERIFICADO:** Rekordbox 7.2.2 de verdade e antivírus além do Windows Defender.
- **NÃO VERIFICADO:** o modo sem microfone com o rkbx_link de verdade (atraso entre o kick ouvido e o pulso, loop e cue ao vivo), e `/master/time` com arquivo de 48 kHz. XML exportado por um Rekordbox de verdade, ANLZ gravados pelo Rekordbox 6/7 (a máscara das frases foi implementada pela documentação), a waveform do Rekordbox medida com a faixa de calibração, o roteiro seguindo o rkbx_link de verdade, e a fase vinda de `/master/beat/subdiv/4` (testada só com mensagens sintéticas). Para fechar, o mantenedor precisa mandar o XML e a pasta `USBANLZ` de 2–3 faixas.
