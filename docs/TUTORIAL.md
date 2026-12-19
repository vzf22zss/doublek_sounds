# DoubleK Visuals — Guia completo

Tudo o que o app faz, do zero até o show: instalar, ligar os cabos, regular o som, montar o visual,
projetar no telão e operar ao vivo (inclusive com controlador MIDI, celular e roteiro). Versão 0.3.11.

> **Primeira vez?** Comece pelo [Guia do iniciante](GUIA-INICIANTE.md): o caminho curto até a sua
> logo pulsando no telão. Volte aqui quando quiser ir além.

> As imagens deste guia foram feitas com uma logo de exemplo ("DK") e um som simulado a 148 BPM.
> No seu notebook, a tela é a mesma, só que com a sua logo e a sua música.

![O telão pulsando no beat](img/telao.gif)

---

## Sumário

1. [Como funciona, em 30 segundos](#1-como-funciona-em-30-segundos)
2. [Instalar](#2-instalar)
3. [Ligar os cabos](#3-ligar-os-cabos)
4. [Conhecendo a tela](#4-conhecendo-a-tela)
5. [Primeiro uso: fazer o app ouvir o som](#5-primeiro-uso-fazer-o-app-ouvir-o-som)
6. [Regular a detecção do kick](#6-regular-a-detecção-do-kick)
7. [BPM e andamento](#7-bpm-e-andamento)
8. [Colocar a sua logo](#8-colocar-a-sua-logo)
9. [Fundo](#9-fundo)
10. [Efeitos](#10-efeitos)
11. [O que no som move cada efeito](#11-o-que-no-som-move-cada-efeito)
12. [Efeitos só no drop (quando o grave entra)](#12-efeitos-só-no-drop-quando-o-grave-entra)
13. [Projetar no telão](#13-projetar-no-telão)
14. [Acertar o atraso do projetor (offset)](#14-acertar-o-atraso-do-projetor-offset)
15. [Cenas: trocar o visual no meio do set](#15-cenas-trocar-o-visual-no-meio-do-set)
16. [Roteiro: efeitos marcados numa música](#16-roteiro-efeitos-marcados-numa-música)
17. [Controlador MIDI, OSC e celular](#17-controlador-midi-osc-e-celular)
18. [Atalhos do teclado](#18-atalhos-do-teclado)
19. [Checklist do dia do show](#19-checklist-do-dia-do-show)
20. [Problemas e soluções](#20-problemas-e-soluções)
21. [Plano B](#21-plano-b)

---

## 1. Como funciona, em 30 segundos

```
 Mesa (Rec/Booth out) ──► Interface USB ──► Notebook ──► Datashow
                                             │
                                    DoubleK Visuals
                         ┌───────────────────┴───────────────────┐
                  Janela de CONTROLE                       Janela do TELÃO
                  (fica no notebook,                    (tela cheia no datashow,
                   você mexe aqui)                       só a logo e os efeitos)
```

- O app **escuta** o som que sai da mesa e acha o **kick** (o bumbo) e o **BPM**.
- Com o BPM firme, ele **prevê** onde vai cair o próximo beat. Por isso o pulso pode
  sair até um pouco *antes* do som, para compensar o atraso do projetor.
- São **duas janelas**. Você opera na do notebook e o público só vê a do telão.

---

## 2. Instalar

1. Pegue o instalador mais novo na página de **Releases** do projeto no GitHub: **`DoubleK Visuals_<versão>_x64_pt-BR.msi`**.
2. Dê dois cliques nele e siga o instalador (Avançar → Instalar → Concluir).
3. Se aparecer **"O Windows protegeu o computador"**, clique em **Mais informações** →
   **Executar assim mesmo**. O aviso aparece porque o instalador não tem assinatura digital
   paga; não é vírus.
4. O app aparece no menu Iniciar como **DoubleK Visuals**.

Precisa de Windows 10 ou 11 (64 bits). Não precisa instalar mais nada.

### Atualizações

Quando sai uma versão nova, aparece no rodapé da janela, ao abrir o app, o botão
**"Nova versão X — atualizar"**. Um clique baixa, instala e reabre o app, com as suas
configurações, cenas, logo e MIDI preservados.

- O app **nunca atualiza sozinho**. Você escolhe a hora.
- Com o **telão aberto**, o botão fica bloqueado, para ninguém derrubar a projeção no meio
  do set. Atualize antes do show, em casa.
- Sem internet, nada acontece: o app funciona normalmente.

---

## 3. Ligar os cabos

### Opção A — Line-in pela interface de áudio (recomendado)

1. Da mesa, puxe a saída **REC OUT** ou **BOOTH OUT** para a entrada de uma
   **interface de áudio USB** (ex.: Behringer UMC, Focusrite, a placa da própria controladora).
2. Ligue a interface no notebook.
3. Deixe o volume dessa saída **fixo** durante o set. Se você mexer no volume do booth,
   o app recebe mais ou menos sinal.

Por que é a melhor opção: o sinal chega limpo, sem o barulho da pista, e o kick fica muito
mais fácil de detectar.

### Opção B — Microfone

Funciona no improviso: pode ser o microfone do notebook ou um microfone USB perto da caixa.

- Na aba **Áudio**, **desligue** Exigir o "click" do kick (seção 6), porque o microfone
  longe da caixa perde os agudos do kick.
- Use **Calibrar ruído** antes de começar (seção 5).

### Opção C — Rekordbox neste mesmo notebook (sem cabo nem microfone)

Se o DJ toca no **Rekordbox 6.8.8 ou 7.2.2** aberto neste computador, o app pode seguir a música
do deck master sem ouvir som nenhum:

1. No topo, escolha a entrada **Rekordbox ao vivo (sem microfone)** e clique **Ouvir**.
2. Na aba **Áudio**, confira **Ler o Rekordbox** marcada e, embaixo, **Conectado ao Rekordbox**.
3. Dê play no deck **MASTER**: o topo mostra **BPM · REKORDBOX**.

![Configuração do Rekordbox ao vivo](img/rekordbox-ao-vivo.png)

O passo a passo completo, com o que fazer se não conectar, está em
[docs/REKORDBOX.md](REKORDBOX.md#3-ao-vivo-seguir-o-deck-master-do-rekordbox). Deixe um cabo ou
microfone à mão como plano B.

### O datashow

1. Ligue o datashow no HDMI do notebook.
2. Aperte **Windows + P** e escolha **Estender**. Assim o datashow vira uma "segunda tela"
   e o notebook continua mostrando o controle.

---

## 4. Conhecendo a tela

![Mapa da janela de controle](img/controle-mapa.png)

| # | O quê | Para que serve |
|---|---|---|
| 1 | **Entrada de áudio** + **Ouvir** | Escolhe de onde vem o som (interface, mic) e o canal. *Ouvir* liga a escuta. |
| 2 | **Medidor** | Nível do sinal. Verde é bom; **CLIP** vermelho quer dizer que está alto demais. |
| 3 | **BPM** + bolinhas | O andamento detectado e o estado (*procurando / ajustando / firme / segurando*); com **Travar BPM** ligado aparece o selo **BPM FIXO**. As 4 bolinhas andam no compasso; a pílula **DROP** acende quando há grave (seção 12). |
| 4 | **TAP ½ ×2 ◀ ▶** | Ajuste manual do andamento (seção 7). |
| 5 | **MIDI**, **PÂNICO** e **BLACKOUT** | Liga o modo de mapear o controlador (seção 17); PÂNICO para o roteiro e zera os efeitos agressivos; BLACKOUT apaga o telão na hora. Ao lado ficam as **4 bolinhas de saúde** (áudio · BPM · MIDI · telão) e o fps do telão; clicar nelas abre o menu **Salvar diagnóstico** / **Relatar problema**. |
| 6 | **Preview** | O mesmo visual que está no telão, em tamanho pequeno. |
| 7 | **Analisador** | Mostra o que o app está ouvindo e cada kick que ele aceitou (seção 6). |
| 8 | **Abas de ajuste** | Áudio, Logo, Fundo, Efeitos, Saída e **Roteiro** (seção 16). |
| 9 | **Knobs de performance** | Os 10 efeitos mais usados ao vivo, sempre à mão. |
| 10 | **Cenas e barra de performance** | 8 pads por banco (até 4 bancos), transição, **TAKE**/Preview, **Macros**, Catálogo de presets, Exportar/Importar e **Salvar/Abrir show** (seção 15). |

**As 4 bolinhas de saúde** (passe o mouse para ver o nome de cada uma):

| Bolinha | Verde | Laranja | Vermelha |
|---|---|---|---|
| **Áudio** | som chegando | — (apagada = nada chega há mais de 1,5 s) | o app avisou que a entrada ou a saída caiu |
| **BPM** | firme | achou, mas ainda ajustando | — |
| **MIDI** | controlador conectado | — | — |
| **Telão** | aberto e fluido | aberto, mas engasgando (p95 acima de 25 ms) | perdeu a placa de vídeo (ele se recupera sozinho quando ela volta) |

O número ao lado é o fps do telão. **Clicar nas bolinhas** abre um menu:

- **Salvar diagnóstico** grava um arquivo `.json` com versão, ajustes, estatísticas do telão e os
  últimos 200 eventos, **sem nenhum áudio**.
- **Relatar problema** salva o diagnóstico, copia um resumo curto para a área de transferência e
  abre no navegador a página para criar o relato no GitHub. Lá, cole (**Ctrl+V**) o resumo e
  arraste o arquivo `.json`. O resumo não leva seu nome de usuário do Windows nem nomes de
  músicas ou arquivos, e nada é enviado sozinho: só vai o que você colar.

![A janela de controle funcionando](img/controle.gif)

**Como mexer nos controles:**

- **Sliders:** arraste. **Duplo clique** volta ao valor padrão. Alguns sliders têm, ao lado do
  nome, o seletor roxo da fonte e o botão **faixa** (seção 11) e o chip **drop** (seção 12).
- **Knobs:** arraste para cima ou para baixo, ou use a roda do mouse.
  Segure **Shift** para ajuste fino. **Duplo clique** volta ao padrão.
- **Tudo é salvo sozinho.** Fechou e abriu o app, está tudo como você deixou.

---

## 5. Primeiro uso: fazer o app ouvir o som

![Aba Áudio](img/aba-audio.png)

1. No topo, escolha a **entrada** (ex.: *Line In (UMC204HD)*) e o canal (**L+R** serve para
   quase tudo).
2. Clique em **Ouvir**. Embaixo aparece "Ouvindo: …".
3. Solte uma música. O **medidor** (2) deve mexer.
4. Ajuste o **Ganho** até o medidor ficar entre **−12 dB e −3 dB** nos trechos fortes,
   **sem** chegar no CLIP.
5. Com a música **parada**, clique em **Calibrar ruído (2 s de silêncio)**. O app mede o
   chiado da linha e define o **Corte de ruído**. Abaixo desse nível, ele ignora o som. Se
   tiver som durante a calibração, o app avisa e não muda o corte. Com o corte alto (acima de
   0,050) aparece um aviso: ele corta a própria música, e Sub, Bass, Mid, Hats e a pílula DROP
   ficam em 0. **Duplo clique** no fader volta ao padrão (0,003). A música tocada pelo próprio
   app (roteiro) não usa esse corte.

> O app lembra a entrada escolhida. Da próxima vez, ele já começa a ouvir sozinho.
> Se a interface for desplugada, ele tenta reconectar a cada segundo.

---

## 6. Regular a detecção do kick

O analisador é onde você vê se o app está "entendendo" a música:

![Analisador](img/analisador.gif)

- **Em cima:** o espectro, do grave (esquerda) ao agudo (direita), dividido em SUB, BASS,
  MID, CLICK e AIR.
- **À direita:** um medidor por banda. O **SUB fica rosa** a cada kick aceito.
- **Embaixo:** a linha da "subida do sub" contra o **limiar tracejado**. Cada **traço rosa**
  é um kick que o app aceitou.

**O certo é:** um traço rosa por beat, certinho, sem traços no meio.

| O que você vê | O que fazer |
|---|---|
| Faltam kicks (beats sem traço rosa) | Aumente a **Sensibilidade** (de 0,50× a 3,00×; padrão 1,40×). |
| Traços a mais, entre os kicks (o app está pegando o baixo rolante) | Diminua a **Sensibilidade** e confira se **Exigir o "click" do kick** está ligado. |
| Nada detecta, nem com sensibilidade alta, usando microfone | **Desligue** Exigir o "click" do kick e suba o **Ganho**. |

**Por que existe o "click":** no psytrance, o baixo rolante (K-B-B-B) bate na mesma região
grave do kick. A diferença é que o kick tem um estalo agudo (o "click") e o baixo não.
Exigindo os dois juntos, o app ignora o baixo.

### Gravar a análise para ajustar a detecção

Para deixar a detecção afinada com a **sua** música, grave a análise de um set: na aba **Áudio**,
seção **Gravar análise (calibração)**, clique em **Gravar análise (sem áudio)**, toque normalmente e
aperte **M** no instante de cada drop. **Parar gravação da análise** salva um arquivo `.jsonl` com
só números (BPM, grave, kicks por compasso, a cada
50 ms) — **nenhum som é gravado**. Com esse arquivo dá para medir onde o app errou e ajustar os
limites. Ao parar, a aba Áudio mostra um **resumo**: quanto tempo o BPM ficou travado, quantos
drops você marcou, quantos o app pegou (e com que atraso) e quantos perdeu, com uma orientação
pronta (por exemplo, "o app perdeu 2 de 5 drops: baixe o Limiar do grave"). **Abrir pasta das
análises** mostra os arquivos. Como gravar e mandar o arquivo: [docs/quality/CALIBRACAO.md](quality/CALIBRACAO.md).

---

## 7. BPM e andamento

Na aba **Áudio**, em **Andamento**, escolha a faixa do estilo que você vai tocar:

| Faixa | BPM | Quando usar |
|---|---|---|
| **Psy** | 135–150 | Psytrance, full-on, progressive |
| **Dark/Forest** | 145–185 | Dark, forest, night |
| **Hi-tech** | 175–220 | Hi-tech, psycore |
| **Auto** | 80–220 | Set misturado. Pode confundir metade e dobro. |

Escolher a faixa certa evita o erro clássico de o app achar 74 em vez de 148.

**Estados do BPM** (ao lado do número):

- **procurando**: ainda não achou o andamento.
- **ajustando**: achou, mas os kicks ainda estão irregulares.
- **firme**: a grade explica os kicks. O número fica branco e brilha, e a partir daqui o pulso é
  **previsto**. Firme não quer dizer preso: se a música muda de andamento, ele acompanha.
- **segurando (sem kick)**: veio um breakdown sem kick. O app segura o andamento por até
  30 segundos, para o visual não morrer no meio da música.
- **MIDI CLK**: o andamento está vindo do MIDI Clock do equipamento do DJ (seção 17).

**Botões manuais** (no topo):

| Botão | Tecla | O que faz |
|---|---|---|
| **TAP** | Espaço | Bata no tempo (4 ou mais toques) para dar o andamento na mão. |
| **½** | — | O app achou o dobro? Divide por 2. |
| **×2** | — | O app achou a metade? Multiplica por 2. |
| **◀** | ← | Puxa a fase do beat 5 ms para trás (adianta o pulso). |
| **▶** | → | Empurra a fase 5 ms para frente (atrasa o pulso). |

**Travar BPM:** com a opção ligada, o número não muda mais. Só a fase continua acompanhando
os kicks. Use quando o BPM estiver certo e você não quiser que ele oscile. Enquanto ela está
ligada, o selo **BPM FIXO** aparece no topo; clique nele para soltar.

**Faixa errada:** se a faixa escolhida não combina com a música, o BPM não firma e o topo avisa,
em laranja, *"A música parece estar a X BPM, fora da faixa Psy; usar Auto?"* (com o nome da sua
faixa). Clique no aviso para trocar para **Auto**. O aviso só aparece enquanto o BPM não está firme
e a faixa não é Auto.

![O selo BPM FIXO e o aviso de faixa errada no topo](img/bpm-dica-e-selo.png)

---

## 8. Colocar a sua logo

![Aba Logo](img/aba-logo.png)

1. Aba **Logo** → **Escolher logo**. Escolha um PNG com fundo transparente (o ideal) ou um
   JPG/PNG com fundo branco ou preto.
2. Se o fundo for branco, marque **Remover fundo branco da logo** e ajuste a
   **Tolerância do branco** até sumir o fundo sem comer a logo. Se o fundo for preto, marque
   **Remover fundo preto da logo** e ajuste a **Tolerância do preto** (de 0 a 100, padrão 24):
   aumente se sobrar mancha do fundo, diminua se sumirem partes escuras da logo. O preto (ou
   branco) de dentro do desenho, como contornos e o miolo das letras, também fica transparente.
3. **Cor do brilho:** a cor do glow em volta da logo. Ela também vira a cor de destaque da
   janela de controle.
4. **Cores da logo** (o jeito rápido): o app analisa a logo e acerta tudo de uma vez. A cor
   mais viva vai para o brilho, as ondas, o flash e o espectro. A segunda cor vira o
   **degradê do fundo**. Exemplo: numa logo lima e roxa, ficam ondas lima sobre um fundo
   roxo. Depois dá para ajustar qualquer cor na mão.
5. **Esconder a logo:** tira a logo do telão e deixa só o fundo, a foto ou o vídeo, com os
   efeitos. O brilho e a aberração somem junto. Vale por cena: dá para ter uma cena só com o
   vídeo e voltar para a logo na próxima. Também pelo celular (aba Efeitos → Logo) e pelo OSC
   (`/doublek/v1/option/hideLogo`).

| Ajuste | O que faz |
|---|---|
| **Tamanho** | Tamanho da logo no telão (de 10% a 150% da altura da tela; padrão 40%). |
| **Pulso** | Quanto a logo cresce a cada kick. |
| **Brilho (glow)** | A aura de luz em volta da logo. |
| **Aberração cromática** | Separa o vermelho e o azul nas bordas: efeito "glitch" no beat. Tem chip **drop** (seção 12). |

Pulso, Brilho e Aberração têm o seletor da fonte e a régua **faixa** (seção 11).

**Reação** (mais abaixo, na mesma aba):

| Ajuste | O que faz |
|---|---|
| **Duração do pulso** | Quanto tempo o pulso leva para voltar. Curto = seco; longo = macio. |
| **Seguir a música sem kick** | Nos trechos sem kick, a logo continua respirando com a música. |
| **Na pausa** | Quando a música silencia (sem kick e com o som baixo): **respirar** (padrão: sem pulso nem anéis, a logo respira devagar), **parar** (fica parada) ou **seguir o beat** (continua pulsando em todo beat previsto, como nas versões antigas). Fora do *seguir o beat*, a logo pulsa nos tempos em que a música tem kick (kick a cada 2 tempos = pulso a cada 2 tempos), e o kick fora do tempo (contratempo) também pulsa. Enquanto o grave toca não é pausa: um kick que o app deixou de ouvir não apaga o pulso. Um breakdown sem kick mas com música não é silêncio: a logo segue a onda. Quando o kick volta, o pulso volta na hora. Aceita MIDI learn (cada toque passa ao próximo modo), OSC (`/doublek/v1/pause/...`) e o celular. |
| **Sensibilidade do silêncio** | Só aparece com **Na pausa** em *respirar* ou *parar*. Abaixo deste nível (em % do mais alto que tocou no último minuto; de 0% a 30%, padrão 8%), sem kick, é silêncio. Se um trecho baixo da música vira silêncio, diminua; se o chiado de uma pausa ainda mexe a logo, aumente. Aceita MIDI learn. Se você usa **TAP** ou **MIDI Clock** numa música em que o kick não é detectado, escolha **seguir o beat**. |
| **Peso da waveform do Rekordbox** | Só aparece com um roteiro vindo do Rekordbox aberto, e só vale com o app tocando a música (seção 16). A logo e os efeitos que seguem grave, médio ou agudo misturam o som com a waveform de 3 bandas do Rekordbox naquele ponto da música (de 0% a 50%, padrão 30%). O som manda: a waveform nunca passa da metade, e silêncio no som continua silêncio. Aceita MIDI learn e OSC. |

![O seletor Na pausa e a Sensibilidade do silêncio, na seção Reação da aba Logo](img/na-pausa.png)

![No telão: pulsa com o kick, só respira no silêncio e volta a bater com o kick](img/telao-pausa.gif)

> A logo fica salva dentro do app. Pode apagar ou mover o arquivo original depois.
>
> **Na pausa**, a **Sensibilidade do silêncio** e o recorte do fundo branco ou preto são ajustes da máquina:
> não mudam quando você troca de cena.

---

## 9. Fundo

![Aba Fundo](img/aba-fundo.png)

- **Cor 1 / Cor 2 / Degradê:** um fundo liso ou em degradê. Com **Degradê** marcado aparece o
  **Ângulo do degradê**.
- **Foto de fundo:** escolha uma imagem, ou **arraste a imagem para cima da janela**.
  *Preencher* corta para cobrir a tela toda; *Caber inteira* mostra a foto inteira.
  **Remover foto** volta para a cor.
- **Cores do fundo (automático):** ao escolher a foto ou o vídeo, o app tira dele a cor mais
  viva para o **brilho** (glow, anéis, flash e espectro) e as **Cor 1 / Cor 2** do fundo. Mudou
  as cores na mão e quer voltar às do fundo? Clique em **Cores do fundo**.
- **Opacidade, Desfoque e Brilho da foto/vídeo:** para a foto não brigar com a logo.
  Escurecer e desfocar um pouco costuma ficar ótimo.
- **Girar matiz:** as cores do fundo giram sem parar (graus por segundo; é o mesmo que o knob
  **Matiz** da barra de performance).
- **Zoom do fundo / Brilho do fundo:** o fundo "respira" junto com o beat. Os dois têm seletor de
  fonte, régua **faixa** (seção 11) e chip **drop** (seção 12).

### Vídeo em loop

![Vídeo no fundo, com a logo na frente](img/video-telao.png)

1. Em **Vídeo em loop**, clique em **Adicionar vídeo** (mp4, m4v, webm ou mov), ou **arraste o vídeo
   para cima da janela**. O app testa o arquivo antes de guardar: se este Windows não consegue
   tocar (por exemplo HEVC/H.265, comum em vídeo de iPhone), ele recusa e diz para converter
   para **MP4 H.264** ou **WebM VP9**. Aceito, o vídeo fica guardado na sua biblioteca.
2. Clique no nome de um vídeo para usá-lo, ou em **Sem vídeo** para voltar à foto ou cor.
   O **×** tira o vídeo da biblioteca.
3. **Velocidade do vídeo** (aparece com um vídeo escolhido): de 0,25× (câmera lenta) a 2×.
4. **Início** e **Fim** (em segundos): com o vídeo na tela, escolha de que segundo a que segundo ele
   repete (fim 0 = até o final). Bom para aproveitar só o trecho bonito de um clipe.
5. **Reiniciar no compasso:** quando esse vídeo entra (por cena ou roteiro), ele volta ao
   começo no próximo 1º tempo da música, em vez de entrar no meio. Sem BPM firme, volta na hora.

![Vídeo em loop com início e fim do trecho e reinício no compasso](img/video-loop.png)

Se um vídeo der erro ou travar no meio do show, o telão volta sozinho para a foto ou a cor de
fundo e avisa no Diagnóstico, sem tela preta. Para o notebook não sofrer, o app deixa no máximo
um vídeo tocando e um preparado (o próximo do roteiro); os outros ficam parados.

O vídeo usa os mesmos ajustes da foto (opacidade, desfoque, brilho, matiz, zoom e brilho no
beat). Ele também pode ficar **só no drop** (seção 12). As **cenas** guardam qual vídeo está
tocando, então trocar de cena pode trocar o vídeo.

> Para o notebook não sofrer, prefira vídeos em **1080p ou menos**. Loops curtos (10 a 30 s)
> feitos para VJ funcionam muito bem.

---

## 10. Efeitos

![Aba Efeitos](img/aba-efeitos.png)

Os efeitos clássicos ficam no fim da aba, depois do Psy Engine e das Camadas, a partir da seção **Flash, anéis e espectro**:

| Efeito | O que faz |
|---|---|
| **Flash** | A tela clareia a cada kick. |
| **Anéis a cada kick** | Ondas de anel saindo da logo. |
| **Espectro em barras** | Barras do espectro na base da tela. |
| **Espectro radial na logo** | As barras em círculo em volta da logo (veja a cena "Radial"). |
| **Rastro / túnel › Rastro** | Cada quadro deixa um rastro. Junto com o zoom, vira um **túnel**. |
| **Zoom do rastro / Giro do rastro** | Para onde o rastro anda: para dentro, para fora, girando. |
| **Strobe › Intensidade** + 1/1, 1/2, 1/4 | Pisca no tempo: a cada beat, a cada meio beat ou a cada quarto de beat. |
| **Tela › Vinheta** | Escurece os cantos. |
| **Linhas de TV / Granulado** | Textura de tela antiga e de filme. |
| **Tremor** | A imagem treme no kick. |

Flash, Zoom do rastro e Tremor têm o seletor da fonte e a régua **faixa** (seção 11). Flash, Anéis,
os dois Espectros, Rastro, Strobe e Tremor têm o chip **drop** (seção 12).

### Psy Engine

Acima dos efeitos clássicos (logo depois do **Mapa de automação** e dos **Efeitos da comunidade**), a aba Efeitos tem a seção **Psy Engine**: dezesseis módulos que
desenham por cima ou por baixo da logo, cada um com o próprio slider (0 = desligado, custo zero),
seletor da fonte, régua **faixa** e chip **drop**. Cada módulo fica num **cartão** próprio: quando o slider
sai do 0, o cartão acende e os ajustes extras do módulo aparecem **dentro dele**, recuados e com um fio
na lateral. Tudo o que está dentro do cartão é daquele módulo; o próximo efeito começa no próximo cartão.

![Psy Engine com Mandala e Partículas ligadas](img/psy-engine.png)

O mesmo fio na lateral aparece em todas as abas: o que está recuado com o fio pertence à opção logo acima.
Por exemplo, **Tolerância do branco/preto** (aba Logo), **Sensibilidade do silêncio** (Na pausa), **Ângulo do
degradê** e os ajustes do vídeo escolhido (aba Fundo), **Zoom** e **Posição** da gravação vertical (aba Saída),
os ajustes de **Quem toca a música** e os campos de cada ponto (aba Roteiro).

| Módulo | O que faz | Ajustes extras | O que a fonte move |
|---|---|---|---|
| **Caleidoscópio** | Dobra o quadro inteiro em fatias simétricas. A logo entra na dobra. | **Fatias** (3–12), **Giro**, **Zoom**, **Espelhar as fatias** | Empurrão no giro |
| **Túnel fractal** | Túnel por baixo da logo e dos anéis. | **Velocidade**, **Densidade** | Velocidade |
| **Mandala** | Anéis e pétalas em volta da logo, abrindo a cada compasso. | **Pétalas** (4–16) | Brilho |
| **Partículas** | Campo de partículas por baixo da logo. | **Quantidade**, **Direção** (90° = sobem), **Turbulência** | Empurrão e brilho |
| **Orgânico** | Textura viva com as cores do fundo; gira com o **Girar matiz** do fundo (knob **Matiz**). | **Escala** | Acende a cor |
| **Glitch** | Fatias deslocadas, blocos e separação RGB em rajadas curtas (120 ms). | — | **Disparo** da rajada |
| **Lasers** | Feixes finos na cor da logo saindo **de trás** dela; varrem para lá e para cá a cada compasso. | **Feixes** (2–12), **Varredura** | Acende os feixes |
| **Eco da logo** | Cópias da logo cada vez maiores e mais apagadas **atrás** dela, com a cor girando de uma cópia para a outra. | **Cópias** (2–6; na qualidade Baixa, no máximo 3), **Abertura** | Empurra as cópias para fora |
| **Fractal** | Fractal de Julia mudando de forma devagar, com as cores do fundo e da logo, por baixo da logo. | **Velocidade**, **Forma** | Zoom |
| **Hiperespaço** | Estrelas saindo do centro, por baixo da logo, que viram traços. Com "só no drop", o drop vira salto para o hiperespaço. | **Velocidade**, **Quantidade** | Acelera e estica os traços |
| **Raios de luz** | Luz saindo de trás da logo, no formato dela. Não aparece com **Esconder a logo**. | **Comprimento** | Acende e estica os raios |
| **Moiré** | Anéis que se cruzam e criam ondas de interferência, por baixo da logo. | **Densidade**, **Giro** | Acelera o giro |
| **Negativo** | Inverte as cores numa rajada curta (120 ms). **Girar paleta** muda as cores do quadro todo a cada beat. | **Girar paleta** (−90° a 90° por beat) | **Disparo** da rajada |
| **Mosaico** | O quadro quebra em blocos e volta liso aos poucos. | **Tamanho do bloco** | Tamanho dos blocos |
| **Osciloscópio** | Linha de neon atravessando a tela, ondulando com o espectro da música (graves no meio), por trás da logo. | **Altura**, **Espessura** | Acende a linha |
| **Inclinação 3D** | A imagem inteira vira uma tela inclinada em perspectiva, balançando a cada compasso; a imagem dá um zoom só o bastante para a tela inclinada cobrir o telão inteiro, sem borda nos cantos. | **Inclinação**, **Balanço** | Empurrão no kick |

![Os dez efeitos novos do Psy Engine (0.3.21 e 0.3.22), cada um sozinho, logo depois de um kick](img/efeitos-novos.png)

- **Qualidade do Psy Engine** (Baixa/Média/Alta) é ajuste da máquina, não da cena. Com **Ajuste
  automático** ligado, se o telão engasgar (p95 acima do **Teto do quadro (p95)**, de 12 a 40 ms,
  22 ms por padrão) por 3 s, o app desce um degrau sozinho e, em baixa, desliga o módulo mais caro;
  volta devagar quando sobra folga. A linha abaixo avisa.
- Abaixo de cada knob aparece o **custo medido** (ms de GPU, ou de CPU quando a placa não
  informa).
- **Psy Engine: ligado/desligado** é um interruptor que pausa todos os módulos sem mexer nos
  valores das cenas. **PÂNICO** e **Reset** zeram todos os módulos.
- O glitch respeita o limite de flashes: com ele ligado, no máximo 3 rajadas por segundo (6 com o
  limite desligado). O **Negativo** usa o mesmo limite e, com ele ligado, inverte no máximo 50% (a imagem
  fica acinzentada na rajada em vez de virar o negativo inteiro). O **Moiré** também: com o limite, o
  contraste e a densidade das listras ficam pela metade, porque listras fortes incomodam quem é
  fotossensível mesmo sem piscar.

Exemplos de cenas que já vêm prontas:

| Dark túnel | Radial | Strobe |
|---|---|---|
| ![Dark túnel](img/telao-tunel.gif) | ![Radial](img/telao-radial.gif) | ![Strobe](img/telao-strobe.gif) |

> ⚠️ **Strobe:** cuidado com a intensidade. Luz piscando rápido pode causar mal-estar e, em
> pessoas sensíveis, crises de epilepsia fotossensível. Por padrão o app **limita a 3 flashes
> por segundo** (aba Saída → Segurança visual): a 148 BPM, o strobe 1/4 daria quase 10 por
> segundo e passa a acender 1 em cada 4 pulsos. A aba Efeitos mostra a taxa real. Desligue o
> limite só se souber o que está fazendo, e avise o público na entrada.

---

### Camadas

Cada módulo do Psy Engine, o rastro e o glitch são **camadas**: na aba Efeitos, a seção
**Camadas** mostra, na ordem em que são desenhadas (a de baixo da lista fica por cima), só os
efeitos **ligados** (intensidade acima de 0), mais o vídeo e os efeitos da comunidade se você os pôs
como camada. Marque **Mostrar todas** para ver as dezessete. Na lista enxuta, ▲▼ e arrastar trocam
com a vizinha que aparece. Em cada linha dá para ligar e desligar, escolher o **modo de mistura** e a **opacidade**, e
mover com ▲▼. Os modos: **Normal** (a camada cobre o que está embaixo, custo zero), **Somar**
(clareia: bom para partículas e mandala sobre o túnel), **Tela** (clareia mais suave) e
**Multiplicar** (escurece: o túnel a 60 % em Multiplicar vira uma textura escura sobre a logo).
Qualquer modo diferente de Normal, ou opacidade abaixo de 100 %, gasta um passe a mais de GPU
por camada; a aba Efeitos mostra o custo. Fundo, foto, vídeo, logo e pós (vinheta, strobe,
blackout) não são camadas: ficam sempre no lugar de sempre. As camadas fazem parte da cena:
salvar um pad guarda ordem, modos e opacidades, e chamar a cena troca tudo de uma vez no meio
do crossfade. **S** deixa só aquela camada desenhando (solo) sem mexer no liga/desliga das
outras, com um aviso em laranja enquanto estiver ativo. Para reordenar, arraste pelo nome ou
use ▲▼. No MIDI learn, a opacidade e o liga/desliga de cada camada aprendem como qualquer
knob ou botão.

![Seção Camadas da aba Efeitos: mandala em Somar a 70 %](img/camadas.png)

**Vídeo como camada:** normalmente o vídeo fica no fundo, atrás da logo. Em **+ Adicionar
camada… › Vídeo do fundo como camada**, ele sai de trás e vira uma camada: dá para pôr na frente
de efeitos, misturar em **Tela** ou **Somar** (a logo continua aparecendo) ou baixar a opacidade.
Em **Normal** a 100 % o vídeo cobre a logo. O **×** da linha devolve o vídeo para o fundo.

### Efeitos da comunidade (shaders)

Quem programa shaders pode criar efeitos novos. Na aba **Efeitos**, abra **Efeitos da
comunidade (FX)**: **Importar** traz um arquivo `.doublekfx`, **Novo** abre um modelo para
escrever o seu, **Exportar** gera o arquivo para compartilhar. O editor mostra uma
pré-visualização sobre a sua logo, reagindo ao som de verdade, e aponta o erro com a linha; se
algo quebrar, **Reverter para o último válido** volta ao código que funcionava. Cada efeito
pode ter até 8 controles deslizantes (alguns sobem e descem sozinhos com o som, se o autor
escolheu uma fonte, como o kick ou o grave).

![Editor de efeitos da comunidade com o RGB split no kick](img/fx-editor.png)

**No telão:** em **Efeitos › Camadas**, use **+ Adicionar camada…** e escolha o efeito (até 2 ao
mesmo tempo). Ele vira uma camada como as outras: ordem, modo de mistura, opacidade, solo e MIDI
learn. Se o efeito não compilar no telão, pesar demais (mais que o dobro do orçamento por 3 s)
ou derrubar a placa, o telão desliga **só aquele efeito** e avisa no Diagnóstico.

**Modo seguro:** **Abrir telão em modo seguro** (no editor) ou **Shift + Projetar** abre o
telão sem nenhum efeito da comunidade. Se o último telão caiu com efeitos ligados, o app abre o
próximo em modo seguro sozinho e avisa. Para voltar ao normal, clique em **Sair do modo seguro** no
editor.

> ⚠ Código de shader de outra pessoa pode travar a placa de vídeo. Importe só de quem você
> confia. Um efeito que derruba a pré-visualização fica marcado como **suspeito** (**Tentar de
> novo** testa outra vez) e, depois de 3 falhas, é desligado até você clicar em **Reativar**. O formato está em [docs/SHADERS.md](SHADERS.md).

---

## 11. O que no som move cada efeito

Ao lado de vários ajustes há um seletor pequeno, em roxo. Ele escolhe **qual parte da música
move aquele efeito**. Ele aparece em: **Pulso**, **Brilho (glow)** e **Aberração cromática** (aba
Logo); **Zoom do fundo** e **Brilho do fundo** (aba Fundo); **Flash**, **Zoom do rastro**,
**Tremor** e os dezesseis módulos do **Psy Engine** (aba Efeitos).

| Fonte | Reage a |
|---|---|
| **Auto** | Ao kick. Quando não tem kick, à onda da música. (Padrão.) |
| **Kick** | Só ao kick. Cada pulso tem o tamanho do **volume** daquele kick (o grave dele): kick fraco, pulso pequeno. |
| **Sub** | Ao grave profundo (35–100 Hz). |
| **Bass** | Ao baixo (100–250 Hz), ou seja, ao baixo rolante do psy. |
| **Mid** | Aos médios: synths e leads. |
| **Hats** | Aos agudos: chimbal e percussão. |
| **Beat** | A uma onda regular, uma por beat (mesmo sem kick). |
| **Compasso** | A uma onda lenta, uma a cada 4 beats. |
| **LFO** | A uma onda lenta e contínua, que não depende da música. |

Ideias: **Glow → Bass** (a aura vibra com o baixo rolante), **Aberração → Hats**
(o glitch acompanha o chimbal), **Zoom do fundo → Compasso** (o fundo respira devagar).

Kick, Sub, Bass, Mid e Hats são medidos em relação ao **mais alto que tocou no último minuto**: um
trecho mais baixo aparece mais baixo, e o chiado de uma pausa fica perto de zero.

**Régua (faixa):** ao lado da fonte há o botão **faixa**. Ele abre uma régua com **mínimo** e
**máximo** e uma marca que mostra, ao vivo, o nível da fonte escolhida (fica rosa quando passa do
mínimo). Abaixo do mínimo o efeito fica parado; entre o mínimo e o máximo ele cresce; no máximo
chega a 100%. Exemplo: **Pulso** com **Bass** em 30–80 faz a logo só começar a mexer quando o
grave passa de 30% e bater cheia a partir de 80%. Com **Kick**, a régua fala do volume do kick:
**Pulso** com **Kick** em 50–100 ignora os kicks fracos do breakdown e bate cheio no drop. Vale para todos os ajustes que têm o seletor da
fonte (a lista acima). **Duplo clique** na régua volta à faixa inteira. Fechado, o botão mostra a
faixa escolhida (ex.: 30–80); com a faixa inteira, mostra só "faixa". A régua entra nas cenas e
presets (presets antigos abrem sem régua).

![Régua da fonte aberta no Pulso](img/regua.png)

![Régua aberta num efeito, com a marca do nível ao vivo](img/regua-efeito.png)

---

## 12. Efeitos só no drop (quando o grave entra)

No psytrance, o breakdown tira o kick e o baixo; quando o grave volta, é o **drop**. O app
percebe isso sozinho, e cada efeito pode ficar **só no drop**: no breakdown fica só a logo,
limpa, e no drop os efeitos entram.

| Breakdown (sem grave) | Drop (grave de volta) |
|---|---|
| ![Breakdown: só a logo](img/drop-breakdown.png) | ![Drop: anéis, espectro e rastro entram](img/drop-drop.png) |

**Como usar:**

1. Nos sliders de efeito (Flash, Anéis, Espectros, Rastro, Strobe, Aberração, Tremor, Zoom e
   Brilho do fundo, Opacidade da foto/vídeo e os dezesseis módulos do Psy Engine) há um chip **drop**.
2. Clique nele para ligar (fica rosa). Aquele efeito passa a sumir no breakdown e entrar no drop.
3. No topo, ao lado das bolinhas do compasso, a pílula **DROP** acende quando o app ouve grave.

**Regulagem** (aba **Áudio**, seção **Drop (grave)**):

- **Limiar do grave** (10% a 80%; padrão 35%): se a pílula DROP apaga com o grave tocando,
  **baixe**. Se ela acende no breakdown, **suba**.
- **Entrada/saída do drop** (0,25 a 8 beats; padrão 1): quantos beats o efeito leva para aparecer
  e sumir. Com 1 beat o drop "explode"; com 4 a 8 beats ele entra suave. Aceita MIDI learn.

> O app compara o grave de agora com o grave do último minuto. Por isso funciona igual numa
> pista alta ou baixa, e não confunde uma faixa mais "magra" com um breakdown.

---

## 13. Projetar no telão

![Aba Saída](img/aba-saida.png)

1. Confira se o datashow está em **Estender** (Windows + P).
2. Aba **Saída** → escolha o monitor do datashow na lista.
3. Clique em **Projetar** (ou aperte **F**).
   A janela abre em tela cheia no datashow, sem bordas e sem cursor.
4. No topo do controle, o número ao lado das bolinhas de saúde mostra os quadros por segundo do
   telão (60 é o ideal; "—" com o telão fechado). Se cair muito abaixo de 60, abaixe a
   **Resolução de render** (aba Saída, seção **Desempenho**; de 40% a 100%), por exemplo para 75%.
5. Para fechar: **Fechar telão**, **F** no controle, ou **Esc** no telão (clique nele antes, para ele ficar em foco).

> Enquanto o telão está aberto, o Windows não apaga a tela nem entra em descanso.
> Mesmo assim, deixe o notebook **na tomada** e no modo de energia **Melhor desempenho**.

A aba **Saída** tem, de cima para baixo: **Antes do show** (Testar tudo), **Telão**, **Spout
(Resolume)**, **Gravação**, **Sincronia** (offset, seção 14), **Segurança visual**,
**Desempenho**, **OSC (rede)** e **Celular (rede)** (seção 17).

### Testar tudo (antes de abrir a pista)

No topo da aba **Saída**, seção **Antes do show**, o botão **Testar tudo** confere o show em
10 segundos. Deixe a música tocando e o telão projetado e clique: o botão conta "Testando… N s" e
depois mostra uma lista com **Áudio**, **BPM**, **Telão** (aberto, em tela cheia, no monitor certo
e fluido), **MIDI**, **Disco**, **Flashes** (limite ligado?), **Efeitos da comunidade**,
**Versão** e **OSC / celular / Spout**. Cada item vem em verde, amarelo ou vermelho, com o que
fazer. Resolva os vermelhos antes de abrir a pista.

### Segurança visual e os dois botões de emergência

- **Limitar flashes a 3 por segundo** (aba Saída) vem **ligado**. Com ele, o strobe pula pulsos
  para nunca passar de 3 por segundo e o flash de tela fica em no máximo 50%. O glitch e o negativo
  também ficam em 3 rajadas por segundo, e o moiré com metade do contraste. É a referência
  da WCAG 2.3.1 para fotossensibilidade. Não é laudo médico: avise na entrada quando usar strobe.
- **BLACKOUT (B):** apaga o telão na hora, por cima de qualquer efeito, transição ou roteiro.
  Funciona até se a placa de vídeo travar, porque não depende do desenho.
- **PÂNICO (P):** não apaga; **para o roteiro** e a macro em andamento, zera na hora strobe,
  tremor, aberração, rastro, granulado, linhas de TV e os dezesseis módulos do Psy Engine, baixa o flash e
  o brilho do fundo, limpa o Preview, desliga BLACKOUT e Só logo e religa o limite de flashes. Fica
  só a logo pulsando calma. Use quando algo sair do controle mas você não quer o telão preto.

---

### Gravar o telão

Na aba **Saída**, seção **Gravação**, o app grava exatamente o que o telão está mostrando (sem
som), para postar depois. Escolha **Formato**, **Tamanho**, **Qualidade** (**Leve**, **Média** ou
**Alta**) e **FPS** (30 ou 60) e clique em **Gravar** (precisa do telão aberto). Enquanto grava, a
seção mostra `● REC` com o tempo e o tamanho, e uma bolinha vermelha pisca no rodapé. **Parar**
fecha o arquivo ("Finalizando…" por um instante); **Abrir pasta das gravações** mostra onde ficou
(um `.mp4` com data e hora no nome, que abre em qualquer player; num Windows sem H.264 o app grava
em `.webm`). Se a gravação pesar no telão, o app avisa para baixar para 30 fps ou
Leve; se algo der errado (disco cheio, telão fechado), a gravação para com uma mensagem e **o
telão continua normal**. A gravação para sozinha em 4 GB ou se o disco ficar com menos de 1 GB
livre. Apague as gravações antigas de vez em quando: o app não apaga nada sozinho.

**Tamanho:** **Telão (nativo)** grava no tamanho em que o telão está (sem custo extra); **1080p**
ou **720p** gravam nesse tamanho mesmo que o telão seja outro (um pouco mais de custo, porque o app
redimensiona cada quadro). A linha "Grava em W×H" mostra o resultado antes de começar, e avisa
quando o telão tem menos detalhe e a imagem vai ser ampliada.

**Vertical (9:16) para Reels/TikTok:** em **Formato**, troque **Telão (16:9)** por **Vertical
(9:16)**. Um retângulo ciano aparece por cima do PREVIEW mostrando o pedaço do telão que vai ser
gravado; ajuste o **Zoom do recorte** (1× a 3×) e a **Posição horizontal** (dá para mexer gravando).
Em **Tamanho**, escolha 1080×1920 (o que Reels e TikTok pedem) ou 720×1280; em **Pela qualidade**,
o app grava 720×1280 no Leve e 1080×1920 em Média ou Alta, e cai para 720×1280 quando o telão é
pequeno demais para 1080. O arquivo sai com `V9x16` no nome. O app
recorta o quadro pela placa de vídeo (WebCodecs) e o vertical custa o mesmo que o 16:9; num
Windows sem esse recurso ele copia cada quadro e pesa mais — aí prefira Leve ou 30 fps.

![Gravação vertical: o retângulo ciano no PREVIEW mostra o recorte 9:16](img/gravacao-vertical.png)

### Spout: mandar o telão para o Resolume

Se você usa **Resolume**, **TouchDesigner**, **OBS** (com plugin) ou outro programa que recebe
**Spout**, o DoubleK pode mandar a imagem do telão direto para ele, sem cabo nem placa de
captura. Na aba **Saída**, seção **Spout (Resolume)**: projete o telão, escolha o nome (padrão
"DoubleK Visuals") e clique em **Ligar**. No Resolume, a fonte aparece em **Sources › Spout**
com esse nome. A seção mostra o tamanho, os quadros por segundo e quantos quadros já foram.
A janela do telão **não pode ficar minimizada** (o Spout copia o que ela mostra); se você mudar o
telão de monitor, o Spout religa sozinho com o mesmo nome. Fechar o telão desliga o Spout. Custa
quase nada para a placa de vídeo (menos de 0,5 ms por quadro) e atrasa a imagem em cerca de um
quadro. O Spout é de Lynn Jarvis, licença BSD-2 (ver [docs/CREDITOS.md](CREDITOS.md)).

---

## 14. Acertar o atraso do projetor (offset)

Todo projetor atrasa a imagem (30 a 80 ms é comum). Se nada for feito, o pulso parece
chegar "depois" do kick. Como o app prevê o beat, dá para **adiantar** o pulso.

1. Toque uma faixa com kick bem marcado e espere o BPM ficar **firme**.
2. Olhe para o **telão** (não para o preview) e escute o kick.
3. Na aba **Saída**, seção **Sincronia**, mexa no **Offset visual** (de −150 a +50 ms; padrão
   −40 ms):
   - O pulso vem **depois** do kick → deixe **mais negativo** (−50, −60…).
   - O pulso vem **antes** do kick → deixe **menos negativo** (−30, −20…).
4. Achou o ponto em que os dois "colam"? Pronto. Esse valor vale para esse projetor.

Para o ajuste fino durante o set, use **◀ ▶** (ou as setas do teclado). Cada toque desloca
5 ms.

> **Pulsar pelo relógio do beat** precisa estar ligado para o offset funcionar. Desligado,
> o pulso segue o kick detectado na hora: não dá para adiantar, mas também não depende do BPM.

---

## 15. Cenas: trocar o visual no meio do set

![Knobs e cenas](img/cenas.png)

Uma **cena** é uma "foto" de todo o visual: cores, efeitos e fundo. São 8 posições por banco (até
4 bancos, veja abaixo).

| Ação | Como |
|---|---|
| **Chamar** uma cena | Clique no pad, ou as teclas **1** a **8**. |
| **Gravar** o visual atual | Clique num pad vazio (**+ gravar**), ou **Shift + clique** num pad cheio (grava por cima). |
| **Renomear** | Duplo clique no pad, ou ✎ em **Organizar cenas**. |
| **Mudar de lugar** | **Organizar cenas** (abaixo dos pads): ‹ e › trocam a cena com o pad vizinho (vazio também). |
| **Transição** | *corte* (na hora) ou 1/2/4/8 beats de crossfade. |

**Organizar cenas** troca os pads por ferramentas: **‹ ›** mudam a cena de lugar, **✎** renomeia
e **●** grava o visual de agora nela (pergunta antes se o pad já tem cena; o nome fica). Nesse modo,
clicar no pad não chama a cena. **Pronto** volta ao normal. Pontos de roteiro e as cenas do mapa de
automação que usavam a cena vão junto para o novo pad. O MIDI e as teclas 1–8 continuam presos à
posição: o botão 1 do controlador chama o que estiver no pad 1.

O crossfade **começa no próximo beat** e dura o número de beats escolhido. Assim, a troca de
visual entra na música, não fora dela. A barrinha rosa embaixo do pad mostra o progresso.

**Só logo (L):** desliga todos os efeitos e deixa só a logo pulsando. Bom para os momentos
calmos.

**BLACKOUT (B):** apaga o telão com um fade curto. Aperte de novo para voltar.

**Exportar / Importar:** salva o visual e as 8 cenas **do banco aberto** num arquivo `.json`
(Importar troca as cenas desse banco). Para levar tudo de uma vez (bancos, logo, vídeos,
roteiros, MIDI), use **Salvar show**, logo abaixo.

> O que **não** entra na cena: offset e "Pulsar pelo relógio do beat", resolução de render,
> qualidade e interruptor do Psy Engine, solo de camada, modo seguro, **Na pausa** e a
> sensibilidade do silêncio, recorte do fundo branco ou preto da logo, limite de flashes, blackout e só logo.
> São ajustes do lugar e da operação, não do visual.

### Bancos de cenas

Além dos 8 pads, você pode ter até **4 bancos** de 8 cenas (32 no total). O seletor fica à
esquerda dos pads: **‹ ›** troca de banco, **+** cria um banco vazio, **×** apaga o banco
atual (pergunta antes se ele tem cenas). Duplo clique no nome do banco para renomear. Teclas
**[** e **]** trocam de banco; com o MIDI learn ligado, clique em ‹ ou › e mexa num botão do
controlador para trocar de banco pelo MIDI. Os pads 1–8, as teclas 1–8, os botões MIDI já
aprendidos e os pontos de cena do roteiro agem sempre no **banco que está aberto**. Quem já
tinha cenas encontra todas no banco 1, "Principal". Ao apagar um banco, os pontos de roteiro e
o mapa de automação que apontavam para os bancos seguintes são renumerados sozinhos; os que
apontavam para o banco apagado passam a usar o banco aberto (roteiro) ou "nenhuma" (automação),
e a confirmação avisa quantos são.

### Catálogo e presets compartilhados

O botão **Catálogo** lista os 23 presets de fábrica por estilo (Psy, Dark, Forest, Hi-Tech,
Ambient, Breakdown, Drop): **Aplicar agora** muda o visual sem gravar em cena, **Gravar no pad**
guarda na cena ativa ou na primeira vazia (pergunta antes de gravar por cima). Para trocar presets com outros DJs, **Exportar preset** salva o
visual atual num arquivo `.doublekpreset` (pequeno, só os ajustes: sem logo, foto nem vídeo) e
**Importar preset** traz um arquivo desses para a seção **Importados** do Catálogo (até 100;
**Apagar** remove um importado). Arquivos que não são preset, ou de uma versão mais nova do app,
são recusados com o motivo. O formato está em [docs/PRESETS.md](PRESETS.md).

### Preview e TAKE

O canvas grande da janela de controle é o **PREVIEW**: só você vê. O telão é o **Program**. Para
preparar uma cena sem o público ver, aperte **Shift + 1..8** (ou ligue o botão **Preview** e toque
o pad, ou o pad do controlador MIDI): o pad ganha um contorno ciano tracejado e o canvas mostra a
cena, com a etiqueta "PREVIEW: nome — T para TAKE". Quando estiver pronto, aperte **T** (ou o
botão **TAKE**): a cena vai para o telão no próximo beat, com a transição escolhida ("TAKE · 4
beats"; em "corte", na hora). **Shift+T** ou **×** desfaz o preparo. Pode trocar de banco com a
cena preparada: o TAKE volta ao banco dela. Regravar a cena preparada atualiza o preview.
**PÂNICO** limpa o preview; **BLACKOUT** não. Os pontos de cena do roteiro vão direto para o
telão, sem passar pelo preview. No MIDI learn, TAKE, Preview e × podem ser aprendidos como
qualquer botão.

### Macros

Na barra de performance, a linha **Macros** tem 4 botões que mexem em vários efeitos de uma vez,
no tempo da música: **Build-up** sobe rastro, anéis e zoom do fundo aos poucos por 16 beats
(para a subida antes do drop); **Drop** dá flash + strobe por 2 beats com anéis no máximo e
depois volta ao que estava (com o limite de flashes ligado, o strobe e o flash respeitam o
teto); **Caos** sorteia aberração, tremor e giro do rastro a cada beat por 4 beats e volta;
**Reset** acalma o visual como o PÂNICO (zera strobe, tremor, aberração, rastro e os módulos do
Psy Engine e baixa o flash), mas **sem parar o roteiro**. Cada macro pode ser aprendida no MIDI learn como qualquer botão. Chamar uma
cena, o PÂNICO ou outra macro interrompe a que estiver rodando.

### Intelligent Show: o app lê o momento da música

Na linha das macros, depois de "Só logo", um chip mostra o **estado estimado da música** e a
confiança: **BREAK** (sem grave), **BUILD** (energia subindo, grave ainda fora), **GROOVE**
(grave presente e estável), **DROP** (o grave acabou de voltar depois de um breakdown) ou **—**
quando o app não tem certeza (começo, silêncio, sem BPM). É uma estimativa pelo sinal: o drop
aparece no chip **depois** que ele acontece, nunca antes, e um breakdown mais curto que dois
compassos não conta como breakdown. Se aparecer **GRADE?**, o app ouve grave mas nenhum kick cai
no tempo que ele tinha travado (típico depois de trocar de faixa com uma pausa): a automação fica
parada até os kicks voltarem a bater; um **TAP** (Espaço) no tempo novo resolve na hora. Clicar no
chip (ou a tecla **A**) alterna o modo.

Ao lado, o seletor **Manual / Assistido / Automático** decide o que o app faz com isso:

- **Manual** (padrão ao abrir): só mostra o chip. Nada muda sozinho.
- **Assistido:** no breakdown as rampas baixam rastro, anéis e zoom aos poucos; no build-up
  sobem por 16 beats; no drop dispara a macro **Drop** (respeitando o limite de flashes).
  Nunca troca cena, banco nem vídeo.
- **Automático:** tudo do Assistido e, se houver cena marcada para o drop ou para o groove no
  mapa de automação, chama essa cena (abrindo o banco dela) no compasso.

**Mapa de automação:** no topo da aba **Efeitos**, abra **Mapa de automação**.

![Mapa de automação aberto na aba Efeitos](img/mapa-automacao.png)

Ali dá para ligar ou desligar cada regra (**Breakdown acalma**, **Build-up sobe**, **Drop: macro
(e cena)**, **Groove: cena**), escolher o teto de rastro, anéis, zoom do fundo e aberração no
**Breakdown** e no **Build-up** (duplo clique volta ao padrão) e, em **Cenas (só no Automático)**,
escolher a cena **No drop** e **No groove** (banco e pad, ou "nenhuma (só a macro)"). Mexer no mapa não pausa a
automação. O mapa fica salvo neste computador e ainda não vai junto no Show Pack.

Regras que valem sempre: **qualquer comando seu** (pad, knob, tecla, MIDI) pausa a automação por
8 segundos (o Diagnóstico mostra quanto falta); com um **roteiro tocando**, o roteiro manda e a
automação não troca cena, banco nem vídeo; no modo **só roteiro** a automação fica desligada;
**Reset** e **PÂNICO** desfazem o que a automação estava fazendo. As ações entram no próximo
beat (drop) ou compasso (entradas de estado) quando o BPM está firme; sem isso, na hora.
Para começar, deixe em **Assistido** durante um set inteiro e veja se as rampas acompanham o
seu gosto antes de passar para Automático.

### Salvar e abrir um show (`.doublekshow`)

Um **show** é um arquivo só com tudo o que você montou: visual, todos os bancos de cenas, transição,
roteiros, logo, foto de fundo, vídeos da biblioteca e, se quiser, o mapeamento MIDI. Serve
para levar o show do seu PC para o notebook da festa, ou para guardar uma cópia.

**Salvar:** na barra de performance, clique em **Salvar show**, dê um nome e escolha se quer
incluir o MIDI. O arquivo `.doublekshow` vai para a pasta de downloads. As **músicas dos
roteiros não vão no arquivo** (direitos autorais e tamanho): no outro computador, o roteiro
abre e pede **Trocar música**. Os ajustes de áudio (entrada, ganho, ruído) também não vão,
porque são da máquina, nem o mapa de automação, os efeitos da comunidade instalados e os presets
importados: leve esses à parte (os `.doublekfx` e `.doublekpreset`).

**Abrir:** clique em **Abrir show** e escolha o arquivo. O app confere tudo antes de mexer em
qualquer coisa: se o arquivo estiver corrompido, incompleto ou for de uma versão mais nova do
DoubleK, ele avisa na linha de baixo e o seu show atual continua intacto. Depois pergunta:

- **Substituir o show atual** (OK): troca tudo pelo do arquivo.
- **Importar como novo** (Cancelar e depois OK): soma os vídeos e roteiros do arquivo aos
  seus; o visual, a transição e os **bancos de cenas** vêm do arquivo (os atuais vão para o
  backup). Pergunta se troca a logo e a foto.
- Se o arquivo tiver MIDI, pergunta se aplica. O controlador de outra máquina pode estar
  mapeado diferente.

Antes de aplicar, o app **sempre salva um backup** do show atual em
`%APPDATA%\com.doublek.visuals\backups` (ficam os 5 mais recentes). Para voltar atrás, use
**Abrir show** com o backup. Depois de abrir, a janela de controle recarrega sozinha e a
linha de baixo mostra o resultado e onde ficou o backup.

---

## 16. Roteiro: efeitos marcados numa música

Para as músicas que você conhece de cor (a abertura do set, a faixa autoral), dá para
**marcar na música** o que acontece em cada ponto: troca de cena no drop, um strobe de 4
beats no build, outro vídeo no breakdown, o rastro subindo devagar até o clímax.

![Aba Roteiro e a timeline](img/roteiro-controle.png)

### Criar um roteiro

1. Abra a aba **Roteiro** e clique em **Nova música**. Escolha o arquivo (mp3, wav, flac, m4a,
   aac ou ogg; até 300 MB e 20 minutos). Ele fica **guardado dentro do app**. O roteiro ganha o
   nome do arquivo (dá para mudar no campo de nome) e depois é escolhido na lista
   "— escolha um roteiro —".
2. O app analisa a música, acha o **BPM** e o **1º beat** e desenha a música na timeline (no
   lugar do analisador). Em **rosa** aparece o grave, então dá para ver onde estão os drops e
   os breakdowns.
3. Confira a grade. As linhas são os beats, e as numeradas são os compassos.
   - Se o "1" do compasso não cai no tempo forte, use **1º tempo − / +**.
   - Se as linhas estão um pouco antes ou depois dos kicks, use **Alinhar −5ms / +5ms**.
   - Se o BPM saiu errado, digite o BPM certo, ou confira a faixa de andamento na aba Áudio e
     clique em **Analisar de novo**.
   - Se o andamento muda dentro da música, a análise monta um **mapa de andamento** com cada
     trecho e o painel mostra *"Andamento muda na música: 140.00 → 146.00 BPM (2 trechos)"*. Com
     o app tocando a música, a timeline, os pontos e o pulso seguem cada trecho sem pular beat.
     **−5ms / +5ms** arrastam a grade inteira; digitar um BPM troca o mapa por esse BPM fixo, e
     **Analisar de novo** refaz o mapa. Música de BPM constante e roteiros antigos ficam como
     sempre foram.
   - A análise acha onde o kick cai de verdade pela subida do grave. No psy, com o baixo rolante,
     a grade antes podia ficar ~¼ de beat adiantada, e a logo pulsava antes do kick. Um trecho
     em tercina ou em meio tempo (ex.: intro com kick a cada ⅔ de tempo) não vira outro BPM: a
     música toda fica no andamento principal. Roteiros analisados antes da 0.3.12 guardam a
     análise antiga: clique em **Analisar de novo** (os pontos podem andar um pouco junto com a
     grade). Antes da 0.3.16, algumas músicas de BPM constante saíam com o BPM um pouco errado
     (ex.: 148,64 numa música a 148) e a grade escorregava ao longo da faixa, com a logo pulsando
     fora do kick: se as linhas vão se afastando dos kicks, clique em **Analisar de novo**.

### Criar um roteiro direto do Rekordbox

Se o DJ usa o Rekordbox, a música já tem lá a grade conferida (BPM e o "1" do compasso), os cues
e a análise de frases. O app aproveita tudo isso:

1. No Rekordbox: **Arquivo → Exportar coleção em formato xml**.
2. Na aba **Roteiro**, clique em **Rekordbox…** e escolha esse arquivo (até 200 MB).
3. Busque por artista ou título, ou escolha uma playlist, e clique na faixa.

O roteiro nasce com a **grade do Rekordbox**, inclusive a grade dinâmica, que vira o mapa de
andamento. Os **hot cues** viram pontos de cena (A → pad 1 … H → pad 8), e os **memory cues** e
loops viram pontos no pad 1. Na timeline, cada ponto mostra o nome do cue ("Hot A · Psy clean").
Faixa sem grade no Rekordbox usa a análise do app.

Se o Rekordbox **deste computador** analisou a faixa, a timeline mostra a **waveform de 3
bandas** dele (grave azul, médio âmbar, agudo branco) e as **frases** (Intro, Up, Chorus, Down,
Outro…) em faixas coloridas. **Pontos nas frases** cria um ponto de cena no começo de cada frase
(Intro → cena 1, Up → 2, Chorus → 3, Down → 4), só onde ainda não há ponto.

**Puxar do Rekordbox** (com o XML aberto de novo) volta a grade para a de lá e atualiza os pontos
que vieram dos cues; os pontos que você criou ficam. O XML não fica guardado: para criar outro
roteiro ou puxar de novo depois de reabrir o app, escolha o arquivo outra vez.

![Roteiro vindo do Rekordbox: waveform de 3 bandas, frases e cues como pontos](img/rekordbox-roteiro.png)

Detalhes, e o que ainda não foi testado com um Rekordbox de verdade, em
[docs/REKORDBOX.md](REKORDBOX.md).

### Marcar os pontos

![Timeline com pontos](img/roteiro-timeline.png)

| Na timeline | Faz |
|---|---|
| **Duplo clique** | Cria um ponto no beat (com **Shift**, no compasso). |
| **Clique** num ponto | Seleciona o ponto, que você edita na aba Roteiro. |
| **Arrastar** um ponto | Muda o ponto de lugar (com **Shift**, de compasso em compasso). |
| **Clique** no fundo | Leva o cursor (linha branca) até ali. |
| **Arrastar** o fundo / **roda** | Rola / dá zoom. |
| **Delete** | Apaga o ponto selecionado (ou **Apagar ponto**, na aba Roteiro). |

Também dá para criar pelo painel: em **Pontos**, escolha o tipo e clique em **+ no cursor**.

Cada ponto é de um tipo (a cor na timeline mostra qual):

| Tipo | O que faz |
|---|---|
| **Cena** (roxo) | Chama uma das 8 cenas, com crossfade de N beats. |
| **Efeito** (rosa) | **Strobe** (1/1, 1/2 ou 1/4) por N beats, **Flash** (um clarão no beat), **Blackout** ou **Só logo** por N beats. Depois volta ao que estava. |
| **Vídeo** (azul) | Troca o vídeo de fundo, de forma instantânea (o telão já deixa carregado). |
| **Knob** (verde) | Leva um ajuste (rastro, glow, zoom, matiz…) até um valor em N beats, como uma automação. |

Os pontos ficam marcados **em beats**, não em segundos. Por isso o mesmo roteiro funciona
mesmo se o DJ mexer no pitch.

### Rodar: quem toca a música?

**O app toca** (*O app*). Bom para abertura, intro gravada ou apresentação.

1. Escolha a **saída de áudio** (por exemplo, a que vai para a mesa).
2. Posicione o cursor e clique em **▶ Tocar** (ou **G**). O app toca o arquivo e os pontos
   disparam exatamente no tempo. **⏸ Pausar** (ou **G** de novo) pausa; **■** (ou **Shift + G**)
   para. A barra da timeline mostra o compasso, o tempo e o próximo ponto.
3. Clicar na timeline durante a música pula para aquele ponto. O visual já assume a cena e o
   vídeo daquele trecho.

**O DJ toca nos decks** (*O DJ (GO)*). O app não sabe onde a música está, então você avisa
com o **GO**:

![Modo DJ: GO](img/roteiro-dj.png)

1. Escolha o **compasso do GO**, por exemplo o 1º compasso ou o primeiro drop. Coloque o
   cursor lá e clique em **usar cursor**.
2. Com a música tocando e o **BPM firme**, aperte **GO** (**G** ou um pad MIDI) **no beat**
   em que a música chega naquele compasso.
3. Daí em diante, o roteiro anda junto com o BPM ao vivo, mesmo com o pitch mexido.
4. Errou o GO? **‹ ›** corrigem 1 beat e **« »** corrigem 1 compasso (teclas **, .** e **; '**).

**O Rekordbox toca** (*Rekordbox · deck master*). Sem GO: o roteiro anda na posição do deck
master do Rekordbox, com o pitch, os loops e os saltos do DJ. Quem lê essa posição é o
**rkbx_link**, que já vem com o DoubleK e aceita o **Rekordbox 6.8.8 e 7.2.2**. Detalhes em [docs/REKORDBOX.md](REKORDBOX.md#3-ao-vivo-seguir-o-deck-master-do-rekordbox).

1. Escolha **Rekordbox** em *Quem toca a música*. O leitor e o OSC ligam sozinhos.
2. Dê play no deck master. A linha de baixo mostra a faixa que está no master.
3. Clique em **▶ Seguir** (ou **G**). **⏸ Soltar** para de seguir.
4. Quando o DJ troca a faixa do master, o app abre sozinho o roteiro dessa faixa e continua
   seguindo. Se a faixa nova não tem roteiro, o roteiro anterior para. Se o deck para, o roteiro espera.

**Sem roteiro também funciona.** Com **Ler o Rekordbox** marcada (aba **Áudio**) e a entrada de
áudio ligada, a logo pulsa no **BPM do deck master** (o canto mostra **BPM · REKORDBOX**) sem
subir nenhuma música no app. O roteiro só é preciso para ter pontos de cena. A linha
embaixo da caixa mostra se o app está conectado ao Rekordbox ou o que falta.

**Sem microfone.** Se o Rekordbox roda neste mesmo notebook, escolha no topo a entrada
**Rekordbox ao vivo (sem microfone)** e clique **Ouvir** (o leitor e o OSC ligam sozinhos). O app não ouve
som nenhum: segue a posição do deck master e analisa, em silêncio, o **próprio arquivo da
música** (se achar nas pastas das músicas) ou a **waveform que o Rekordbox desenhou**. Kick,
DROP, grave, médio e agudo reagem à música do master; troca de master, loop, cue e pitch entram
na hora. O status no rodapé diz o que está sendo usado ("· arquivo" ou "· waveform do
Rekordbox"). Na aba **Áudio**, o campo **Pastas das músicas** (opcional, várias separadas por
`;`) diz onde procurar os arquivos; vazio = Música, Downloads, Área de Trabalho e Documentos.

![Roteiro tocando](img/roteiro.gif)

### Modo

- **Roteiro + ao vivo:** os pontos disparam e o visual continua reagindo ao som (pulso,
  anéis, espectro). Os knobs, as cenas e o MIDI também continuam funcionando.
- **Só roteiro:** o visual muda **apenas nos pontos marcados** e não reage ao som. Bom para
  um show "coreografado", que fica igual toda vez.
- **Só o som:** a música toca, mas os pontos **não** disparam: o visual só reage ao áudio,
  do jeito que ficaria ao vivo sem roteiro.

### Comparar na hora: com roteiro × só o som

Toque a música pelo app e aperte **R** (ou o botão **Com roteiro / Só o som** na barra da
timeline) **com a música tocando**. O telão troca na hora entre o visual do roteiro e o visual
só reagindo ao som, no mesmo trecho da música. Assim dá para decidir se um ponto vale a pena
ou se o som sozinho já resolve.

| Com roteiro (no drop entra a cena "Radial") | Só o som (mesmo trecho, sem os pontos) |
|---|---|
| ![Com roteiro](img/ab-roteiro.png) | ![Só o som](img/ab-som.png) |

![Alternando com R durante a música](img/roteiro-ab.gif)

Voltar para o roteiro aplica na hora a cena e o vídeo daquele trecho. O modo também pode ser
trocado na aba Roteiro, a qualquer momento.

**Exportar / Importar** (seção **Arquivo** da aba Roteiro) salvam o roteiro em `.json`, sem a
música. Para levar a outro computador, importe o roteiro e use **Trocar música** para apontar o
arquivo de novo (os pontos ficam; a música nova é analisada). **Apagar** remove o roteiro (pede
confirmação).

**Ponto de cena de outro banco:** ao editar um ponto de cena, escolha "Banco aberto na hora"
(o pad do banco que estiver aberto quando o ponto passar, como sempre foi) ou um banco fixo.
Com banco fixo, o app abre esse banco na hora do ponto e chama a cena; na timeline o ponto
aparece como "B2·nome". **Reset** desfaz na hora os efeitos do roteiro que estiverem rodando
(strobe, blackout, só logo) e para as rampas de knob, mas o roteiro continua; **PÂNICO** faz o
mesmo e para o roteiro. Tudo o que o roteiro faz fica registrado no Diagnóstico.

---

## 17. Controlador MIDI, OSC e celular

Qualquer controlador MIDI USB funciona (Korg nanoKONTROL, Akai LPD8/MPD, Novation Launch
Control, Arturia BeatStep…).

### Mapear (MIDI learn)

1. Ligue o controlador no USB. Pode ser com o app aberto: ele aparece em até 2 segundos.
2. Clique em **MIDI** no topo. Os controles que podem ser mapeados ficam com contorno
   tracejado.
3. **Clique no controle da tela** que você quer comandar. Ele fica piscando em rosa
   ("armado").
4. **Mexa no knob ou aperte o pad** do controlador. Aparece um selo, como **CC16** ou **N41**,
   no controle da tela.
5. Repita para os outros controles. No fim, clique em **Concluir** (ou **Esc**).

O app guarda de qual controlador veio cada controle aprendido. Assim o **Testar tudo** (aba
Saída) avisa exatamente "o controlador X está ocupado (ou desconectado) e tem N controles
mapeados". Controles aprendidos antes da versão 0.3.10 não sabem de qual controlador vieram:
aprenda de novo para o teste ficar preciso.

![MIDI learn: o knob Pulso armado e outros já mapeados](img/midi-learn.png)

**O que dá para mapear:**

- os 10 knobs de performance e os sliders das abas Logo, Fundo, Efeitos e Saída (inclusive os do
  Psy Engine e a **Sensibilidade do silêncio**), e a **Entrada/saída do drop** da aba Áudio;
- as 8 cenas;
- TAP, ½, ×2, ◀, ▶, BLACKOUT, Só logo e PÂNICO;
- as 4 macros, TAKE, Preview e limpar o Preview, os botões de banco (‹ ›) e o chip do modo de
  automação;
- os botões do roteiro (tocar/GO, parar, ±1 beat, ±1 compasso, A/B);
- liga/desliga e opacidade de cada camada.

Tudo o que está na tabela de atalhos (seção 18) também aprende no MIDI.

**Como cada tipo de controle responde:**

- **Knob/fader do controlador** em um ajuste contínuo: o curso todo (0 a 127) vira a faixa
  toda do ajuste.
- **Pad/botão** numa ação ou cena: dispara ao apertar. Funciona tanto com controlador que
  manda *nota* quanto com o que manda *CC 127/0*.

**Trocar ou apagar:** com o modo MIDI ligado, clique no controle e mexa em outro knob
(substitui o anterior), ou clique em **Apagar mapeamento**.

O LED ao lado de "MIDI" pisca toda vez que chega uma mensagem do controlador. É o jeito
rápido de saber se ele está conectado.

### Atenção: controladora de DJ

No Windows, **só um programa por vez** consegue abrir um aparelho MIDI. Se a sua
controladora de DJ já está no Rekordbox ou no Serato, ela aparece como **"(ocupado)"** no
DoubleK. Para o visual, use um **controlador separado** (um pequeno e barato já resolve).

> Se o knob do controlador estiver numa posição diferente do knob da tela, o valor **pula**
> para a posição do controlador no primeiro movimento. Antes de começar, deixe os knobs na
> posição dos da tela.

### MIDI Clock: o BPM vindo do equipamento do DJ

Se o mixer, a CDJ ou o software do DJ (Traktor, Rekordbox, Ableton) manda **MIDI Clock** para
uma porta que o DoubleK está usando, o app passa a seguir o andamento do equipamento em vez de
adivinhar pelo som, e o texto ao lado do BPM mostra **MIDI CLK**. Quando o equipamento manda
**Start**, o 1º tempo também vem dele. Se o clock parar de chegar, depois de 2 segundos o app
volta a ouvir o som sozinho, já no andamento certo. A porta precisa estar livre (veja a nota
acima sobre "(ocupado)"); um cabo MIDI ou interface USB-MIDI separado resolve. Detalhes e roteiro
de teste em [docs/MIDI-CLOCK.md](MIDI-CLOCK.md).

---

### Controlar pela rede (OSC)

Programas como TouchOSC, Pure Data, Max ou qualquer coisa que fale **OSC** podem mandar
comandos para o app. Na aba **Saída**, seção **OSC (rede)**: escolha a porta (padrão 9000) e
clique em **Ligar OSC**. Por padrão o app só escuta o próprio computador (`127.0.0.1`); para um
tablet na mesma rede, marque **Abrir para a rede local** antes de ligar e leia o aviso: **não
há senha** — quem estiver no mesmo Wi-Fi controla o show. Use só em rede sua, e desligue
quando não precisar. O Windows pode perguntar sobre o firewall na primeira vez.

Os endereços seguem `/doublek/v1/...` e cobrem tudo o que o teclado e o MIDI fazem: cenas
(`/doublek/v1/scene/3`), bancos, macros, blackout, "só logo", PÂNICO, TAP, nudge, qualquer
knob (`/doublek/v1/parameter/trail 0.5`) e o roteiro (go, stop). A lista completa, com tipos e
faixas, está em [docs/OSC.md](OSC.md). Com o servidor ligado, a seção mostra **recebidas ·
descartadas · recusadas** (descartadas = acima de 200 por segundo; recusadas = endereço ou
valor inválido, que também aparecem no diário do Diagnóstico). Comando por OSC não pausa a
automação do Intelligent Show (é tratado como outro programa, não como a sua mão); PÂNICO e
BLACKOUT por OSC têm a mesma prioridade de sempre.

O mesmo servidor recebe o **leitor do Rekordbox** (rkbx_link: faixa e posição do deck master do Rekordbox, endereços
`/master/...`): é o que faz o roteiro seguir o Rekordbox (seção 16).

### Celular na mesma rede

Dá para comandar **o show inteiro** pelo celular, sem instalar nada: na aba **Saída**, seção
**Celular (rede)**, marque **Abrir para a rede local** (antes de ligar: com o servidor ligado a
opção fica travada), clique em **Ligar celular** e depois em **Mostrar código**.
No celular (no mesmo Wi-Fi), **aponte a câmera para o QR code** que aparece: ele abre a página e
pareia sozinho. Sem câmera, abra o endereço mostrado (`http://IP-do-notebook:8008`) e digite os 6
dígitos. O código vale 2 minutos e uma vez só; depois de 5 tentativas erradas o pareamento trava
por 1 minuto.

**O celular fica pareado por 12 horas:** pode fechar a aba, travar a tela, desligar e religar o
serviço ou reiniciar o app, que ele volta sozinho. No iPhone, **Compartilhar → Adicionar à Tela de
Início** abre em tela cheia, com cara de app.

| ![Celular em pé](img/celular-retrato.png) | ![Aba Efeitos no celular](img/celular-efeitos.png) | ![Celular deitado](img/celular-paisagem.png) |
|---|---|---|

No topo ficam o BPM (com uma luz que pisca a cada tempo), o estado da batida, o DROP e uma bolinha
verde quando o celular está recebendo do app. Embaixo, sempre à vista, o **PÂNICO** e cinco abas:

- **Show:** bancos, **Preview**/**TAKE**/**Limpar**, os 8 pads com os nomes das cenas (segure um pad
  para salvar o visual atual nele), **BLACKOUT**, **Só logo**, **Na pausa**, as macros, rajadas de 4
  beats (strobe, flash, blackout, só logo), **TAP**, fase ◀ ▶ e BPM ½ / ×2.
- **Efeitos:** todos os efeitos do app em seções que recolhem com um toque no título (Logo, Flash,
  Strobe, Rastro, **Psy Engine** com um cartão por módulo, Fundo com as cores, Tela e Reação). Cada
  efeito que reage ao som tem o chip da **fonte** (Auto, Kick, Sub…) e o chip **só no drop**.
- **Camadas:** liga/desliga, opacidade e solo (S) de cada camada.
- **Áudio:** ganho, corte de ruído, sensibilidade do kick, gênero (faixa de BPM), travar BPM e limiar
  do grave.
- **Mais:** projetar e fechar o telão, gravar, roteiro (GO, STOP, A/B, ±beat, ±compasso), automação,
  vídeo de fundo, sincronia (o **Offset visual** dá para acertar andando pela pista, olhando o
  telão) e segurança.

Pelo celular, o **limite de flashes** e o **modo seguro** só podem ser **ligados**; desligar é no
notebook. Se o app recusar um comando (ex.: TAKE sem nada preparado), o motivo aparece em laranja no
celular. Se o celular perder o app (Wi-Fi caiu, app fechado), aparece uma faixa "sem conexão" e os
botões ficam desligados até voltar sozinho; o show no notebook continua normal.

Na aba Saída, a lista mostra cada celular pareado, até que horas vale e o botão **Desconectar**;
**Desconectar todos** derruba todos na hora. Enquanto alguém comanda pelo celular, um aviso laranja
aparece no rodapé. A rede local não é criptografada: use só em Wi-Fi seu. O Windows pode perguntar
sobre o firewall na primeira vez. Detalhes em [docs/REMOTO.md](REMOTO.md).

## 18. Atalhos do teclado

| Tecla | Ação |
|---|---|
| **Espaço** | TAP (bater o tempo) |
| **← / →** | Adiantar / atrasar a fase 5 ms (segurar repete) |
| **1 … 8** | Chamar cena (com o modo Preview ligado: preparar, como os pads) |
| **Shift + 1 … 8** | Preparar a cena no Preview, sem o telão ver |
| **T** / **Shift + T** | TAKE (manda o Preview para o telão no próximo beat) / limpar o Preview |
| **V** | Ligar/desligar o modo Preview dos pads |
| **[ / ]** | Banco anterior / próximo |
| **Alt + 1 … 4** | Abrir o banco 1 a 4 |
| **U / D / C / X** | Macros Build-up / Drop / Caos / Reset |
| **A** | Automação: Manual → Assistido → Automático |
| **B** | Blackout (apaga o telão) |
| **P** | Pânico (para o roteiro e zera os efeitos agressivos) |
| **L** | Só logo |
| **F** | Abrir/fechar o telão |
| **G** | Roteiro: tocar / pausar (o app toca) ou **GO** (o DJ toca) |
| **Shift + G** | Roteiro: parar |
| **, / .** | Roteiro: −1 / +1 beat |
| **; / '** | Roteiro: −1 / +1 compasso |
| **R** | Roteiro: compara com roteiro × só o som (com a música tocando) |
| **M** | Marcar um drop na gravação da análise (aba Áudio; só com a gravação ligada) |
| **Esc** | Sair do modo MIDI (no controle) · fechar o telão (no telão) |

Os atalhos só valem sem **Ctrl** (ou Cmd): Ctrl+C, Ctrl+R e afins continuam com o Windows. Segurar
uma tecla não repete o comando (segurar **D** dá um Drop só); só as setas de fase repetem. Todo
comando desta tabela também tem um id para o **MIDI learn**: clique no botão correspondente com o
modo MIDI ligado (para abrir um banco pelo MIDI, abra o banco e clique em "Banco N/M"; para o
modo de automação, clique no chip de estado).

---

## 19. Checklist do dia do show

**Em casa (uma vez):**

- [ ] Logo carregada e conferida no preview.
- [ ] 3 ou 4 cenas montadas (ex.: calma, pesada, túnel, strobe) e nomeadas.
- [ ] Controlador MIDI mapeado.
- [ ] Roteiros conferidos (tocar pelo app e ver os pontos caírem no tempo).
- [ ] **Salvar show** (`.doublekshow`) num pendrive ou na nuvem: leva cenas, bancos, roteiros,
      logo, foto, vídeos e MIDI.

**Na festa (antes de abrir a pista):**

- [ ] Notebook **na tomada**, modo **Melhor desempenho**, notificações desligadas
      (Assistente de foco / Não perturbe).
- [ ] Datashow em **Estender** (Windows + P).
- [ ] Cabo do REC/BOOTH na interface → **Ouvir** → **Ganho** no ponto → **Calibrar ruído**
      com a mesa em silêncio.
- [ ] Usando o **Rekordbox ao vivo**: **Conectado** na aba Áudio e **BPM · REKORDBOX** no topo, com
      uma música tocando. Não atualize o Rekordbox antes do show.
- [ ] Faixa de BPM certa (Psy / Dark/Forest / Hi-tech).
- [ ] **Projetar** → o número ao lado das bolinhas de saúde marca ~60 (quadros por segundo).
- [ ] Acertar o **Offset visual** olhando para o telão.
- [ ] Com a música tocando e o telão projetado: aba **Saída** → **Testar tudo**. Em 10 s o app
      confere áudio entrando, BPM firme, telão no monitor certo e fluido, MIDI, espaço em disco,
      limite de flashes, efeitos da comunidade, versão e rede, e mostra cada item em verde,
      amarelo ou vermelho com o que fazer (seção 13). Resolva os vermelhos antes de abrir a pista.
- [ ] Ter na cabeça: **B** = blackout, **L** = só logo, **Espaço** = tap, **P** = pânico.

---

## 20. Problemas e soluções

| Problema | Solução |
|---|---|
| O medidor não mexe | Confira a entrada escolhida e clique em **Ouvir** de novo. Confira se o REC/BOOTH da mesa tem volume. No Windows: Configurações → Privacidade → **Microfone** → permitir apps da área de trabalho. |
| Medidor no **CLIP** | Abaixe o **Ganho** (ou o volume do booth). |
| BPM na metade ou no dobro | Escolha a faixa certa de andamento ou use **½ / ×2**. |
| BPM pulando | Ligue **Travar BPM** quando ele estiver certo, ou dê **TAP**. |
| BPM não firma | Veja se o topo sugere outra faixa (aviso *fora da faixa*) ou use **Auto**. |
| O pulso sai atrasado em relação ao som | **Offset visual** mais negativo (seção 14). |
| A logo pulsa com o baixo, não com o kick | Ligue **Exigir o "click" do kick** e baixe um pouco a **Sensibilidade**. |
| Logo quase parada num breakdown longo | Sem kick, a logo segue a onda da música (no modo **Na pausa: respirar** ou **parar**, já a partir de 2 a 3 beats sem kick e sem grave). Suba **Seguir a música sem kick** para ela mexer mais, ou escolha **Na pausa: seguir o beat** para manter o pulso no beat. |
| Logo pulsando ou anéis no silêncio | Escolha **Na pausa: respirar** ou **parar** e suba a **Sensibilidade do silêncio** (aba Logo). |
| Não acho a **Sensibilidade do silêncio** | Ela só aparece com **Na pausa** em *respirar* ou *parar* (aba Logo › Reação). |
| O selo **BPM FIXO** está aceso e o BPM não muda | **Travar BPM** está ligado (aba Áudio). Clique no selo para soltar. |
| Telão travando, fps baixo | Abaixe a **Resolução de render**. Feche outros programas. Deixe o notebook na tomada. |
| O telão abriu no monitor errado | Feche (**F**), escolha o outro monitor na aba **Saída** e projete de novo. |
| Efeito "só no drop" não aparece com o grave tocando | A pílula **DROP** está apagada: baixe o **Limiar do grave** (aba Áudio). |
| Pulso no **Sub** (ou Bass, Mid, Hats) parado no 0, com o kick piscando no analisador | O **Corte de ruído** está alto (aviso na aba Áudio): duplo clique nele volta ao padrão (0,003), e calibre de novo com a música parada. |
| Roteiro no modo DJ escorregando | O BPM ao vivo não estava firme no GO. Espere firmar (ou dê TAP), e corrija com **‹ ›** / **« »**. |
| **Rekordbox…** diz "não é uma coleção exportada do Rekordbox" | Exporte de novo pelo menu **Arquivo → Exportar coleção em formato xml** (não serve playlist em .txt/.m3u8). |
| Ao clicar na faixa do Rekordbox: "Música não encontrada" | O arquivo mudou de lugar desde a exportação: no Rekordbox, ache o arquivo de novo (*Relocate*), exporte o XML outra vez e tente de novo. |
| Roteiro do Rekordbox sem a waveform de 3 bandas e sem as frases | O Rekordbox **deste computador** precisa ter analisado a faixa (para as frases, com a análise de frases ligada). Sem isso, o roteiro usa a waveform do app. |
| Entrada **Rekordbox ao vivo**: a logo não reage | O rodapé diz "esperando o nome da faixa"? Aperte MASTER num deck e volte (o rkbx_link só manda o nome quando muda). Diz "não achei a análise do Rekordbox nem o arquivo"? A faixa precisa ter sido analisada pelo Rekordbox deste computador, ou estar numa das **Pastas das músicas** (aba Áudio) com o nome igual ao título. Veja também o estado em **Áudio → Rekordbox ao vivo**. |
| Roteiro no modo Rekordbox não anda | A aba **Áudio → Rekordbox ao vivo** diz *Conectado*? Ela mostra o que falta (Rekordbox fechado, versão não aceita, OSC desligado). O deck master está tocando? Sem posição chegando, o roteiro espera. |
| "O Rekordbox X não é aceito pelo leitor embutido" | O leitor aceita o 6.8.8 e o 7.2.2. Para outra versão, use o seu próprio rkbx_link ([docs/REKORDBOX.md](REKORDBOX.md#usar-o-seu-próprio-rkbx_link)). |
| O antivírus reclama do `rkbx_link.exe` | É o leitor do Rekordbox que vem com o DoubleK; ele lê a memória do Rekordbox, e isso pode parecer suspeito. Sem ele, o resto do app funciona normalmente. |
| Roteiro no modo Rekordbox não troca de roteiro com a faixa | O roteiro precisa ter sido criado pelo botão **Rekordbox…**. O app acha o roteiro pelo título e artista; mudou o nome do roteiro? Abra o XML (assim ele acha pela coleção) ou volte ao nome "Artista - Título". |
| Roteiro: pontos adiantados ou atrasados em relação à música | Alinhe a grade com **−5ms / +5ms**; se for um beat inteiro, **1º tempo − / +**. |
| "A saída está em … Hz" ao tocar o roteiro | A saída de áudio mudou: escolha a saída de novo na aba Roteiro (a música é preparada de novo). |
| Telão ficou preto e a bolinha do telão está vermelha | A placa de vídeo "sumiu" por um instante (driver, monitor trocado). O app recria o telão sozinho quando ela volta; se não voltar em alguns segundos, **F** duas vezes (fecha e reabre). |
| Quer relatar um problema | Clique nas **4 bolinhas** no topo → **Relatar problema**: salva o diagnóstico (sem áudio), copia um resumo e abre a página do relato no GitHub. Cole o resumo, arraste o `.json` e conte o que aconteceu. |
| "Não aceitei …: tipo não aceito / grande demais" | Limites do app: **imagem** até 25 MB (png, jpg, webp, gif, bmp, svg); **vídeo** até 600 MB (mp4, m4v, webm, mov); **música** até 300 MB e 20 min (mp3, wav, flac, m4a, aac, ogg); **preset ou roteiro** até 2 MB. Converta ou corte o arquivo. |
| Controlador aparece como "(ocupado)" | Outro programa está com ele (Rekordbox, Serato…). Use outro controlador ou feche o programa. |
| O controlador não aparece | Desplugue e plugue de novo. O app reconecta em até 2 s. |

---

## 21. Plano B

Se algo der errado no notebook do show, o app antigo em HTML continua funcionando: o arquivo
`legacy/logo-pulsante-2.0.html` abre direto no Chrome ou Edge, sem instalar nada. Vale
deixar uma cópia num pendrive.
