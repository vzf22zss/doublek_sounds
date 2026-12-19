# Plano — 10 efeitos novos no Psy Engine (DK-150…160)

Pedido do mantenedor (2026-12-18): "faça um plano para todos os novos efeitos! mas não pode mexer nos outros!".
Estado de partida: `main` @ `cd3099d` (v0.3.20). **Plano concluído.** Onda A publicada na 0.3.21 (lasers, eco da logo, base visual, máscara da logo e, a pedido, **Esconder a logo**). Ondas B, C e D juntas na 0.3.22, a pedido do mantenedor ("1 só com todos os efeitos"): fractal, hiperespaço, raios, moiré, negativo, mosaico, osciloscópio e inclinação 3D.

## 1. A regra: não mexer nos efeitos que já existem

O que **não muda** (nem uma linha de lógica ou GLSL):
`src/render/effects/{scene,post,feedback,glitch,kaleido,tunnel,mandala,particles,organic,compose,video,fx,pass}.ts`,
`src/render/music.ts`, os valores padrão de hoje em `settings.ts`, o conteúdo dos presets de hoje, a ordem das 7 camadas
de hoje e o Rust.

O que **muda só por acréscimo** (linhas novas em listas, tipos e tabelas — nenhuma linha existente alterada, a não ser
o fechamento de uma lista): `renderer.ts` (import + 1 item na lista de módulos + linha na tabela de custo),
`settings.ts`, `layers.ts`, `budget.ts`, `safety.ts`, `osc.ts`, `remote-ui.ts`, `PsyEffects.svelte`. Os checks que
contam controles/camadas (`layers.check`, `osc.check`, `remote-ui.check`) têm o número ou a lista esperada atualizados.

Como provar, a cada efeito:
1. **Imagem idêntica**: `scripts/visual/golden.mjs` (DK-150) grava a base de `main` @ `cd3099d` em
   `scripts/visual/baseline.json`: 34 casos (as cenas padrão, os 23 presets e cada módulo sozinho), renderizados no
   Edge headless por software, com relógio e `Math.random` congelados e 2 s de um psy sintético a 145 BPM; o hash
   junta 12 quadros de cada caso. Com os efeitos novos em 0, os 34 hashes têm que sair **iguais**. Mesmo critério do
   DK-021 ("diff pixel 0"), agora versionado. Conferido: duas rodadas dão o mesmo hash, e mudar 0,35 → 0,36 no túnel
   acusa exatamente os 4 casos que usam o túnel.
2. **Diff vazio nos intocáveis**: `git diff main --stat -- src/render/effects/scene.ts src/render/effects/post.ts …`
   (a lista acima) não pode mostrar nada.
3. **Dados antigos abrem iguais**: cena, preset, Show Pack e `doublek.visual` salvos antes não têm as chaves novas →
   `sanitize` põe o padrão (intensidade 0) → nada muda. Um caso no `settings.check` com um visual salvo da 0.3.20.

Desligado (intensidade 0, `psySafe`, PÂNICO ou orçamento) cada módulo novo devolve `null`: não desenha, não aloca
textura (o alvo do `Pass` só nasce no 1º uso) e custa ~0.

## 2. Duas técnicas já usadas no app, sem tocar na cena

A logo é desenhada dentro do shader da cena (fixo). Os módulos novos são camadas depois dela e recebem o quadro
pronto em `uSrc`. Para parecerem "atrás da logo":

- **Máscara de brilho** (a do túnel, `tunnel.ts`): `mask = 1 - smoothstep(0.15, 0.5, luminância)`; o efeito só
  aparece onde o quadro é escuro. Serve para fundos: fractal, hiperespaço, moiré.
- **Máscara da logo** (nova, arquivo novo `src/render/effects/logo-mask.ts`): o módulo lê `textures.logo` com a
  mesma geometria da cena (`logoW = size/100 · min(W,H) · (1 + mod(amount)·amount)`, `LOGO_PAD`, aspecto) e sabe
  onde a logo está. Desenha só onde o alfa da logo é ~0 → lasers, raios e eco ficam atrás dela de verdade.
  A conta é **duplicada de propósito** de `scene.ts` (que não pode mudar); `logo-mask.check.ts` fixa os números
  para 3 tamanhos/aspectos e um comentário nos dois lugares aponta um para o outro.

## 3. Os 10 efeitos

Todos são módulos do Psy Engine (`psy = true`, classe `Pass`): entram no `psySafe`, no orçamento automático, nas
camadas (ordem/mistura/opacidade), nas cenas, presets e Show Pack, no MIDI learn, no OSC, no celular, no chip de
fonte (`mod`) e no "só no drop" (`drop`). Até 3 ajustes cada, para caber no cartão. Custo: estimativa na unidade do
`budget.ts`; medir com `costs()` (Diagnóstico) e corrigir a tabela antes de fechar.

| # | id | Nome na UI | O que faz | Ajustes (além da intensidade) | Fonte padrão | Técnica | Custo B/M/A |
|---|----|-----------|-----------|-------------------------------|--------------|---------|-------------|
| 1 | `fractal` | Fractal | Julia em metamorfose contínua (sem mergulho infinito, ver nota), paleta das cores do fundo → cor da logo; o grave dá o zoom | Velocidade, Forma | `bass` | máscara de brilho | 12/12/15 medido (iterações 24/48/96) |
| 2 | `stars` | Hiperespaço | Estrelas vindo do centro; esticam em traço com a intensidade e no drop | Velocidade, Quantidade | `kick` | máscara de brilho | 13/14/24 medido |
| 3 | `moire` | Moiré | Dois conjuntos de linhas concêntricas girando em sentidos opostos | Densidade, Giro | `lfo` | máscara de brilho | 2/2/2 |
| 4 | `invert` | Negativo | Inverte as cores no kick e solta em `rel`; opcional girar a paleta do quadro a cada beat | Girar paleta (°/beat) | `kick` | quadro inteiro | 1/1/1 |
| 5 | `mosaic` | Mosaico | O quadro quebra em blocos no kick e volta | Tamanho do bloco | `kick` | quadro inteiro | 1/1/1 |
| 6 | `lasers` | Lasers | N feixes saindo de trás da logo, varrendo em sincronia com a fase do beat, na cor da logo | Feixes (2–12), Varredura | `kick` | máscara da logo | 3/4/6 |
| 7 | `echo` | Eco da logo | Cópias da logo cada vez maiores e mais apagadas atrás dela, com matiz deslocado; o kick empurra | Cópias (2–6), Abertura | `kick` | máscara da logo | 4/5/7 |
| 8 | `tilt` | Inclinação 3D | O quadro todo vira uma tela inclinada em perspectiva e balança com o kick | Inclinação, Balanço | `kick` | quadro inteiro (§5) | 1/1/2 |
| 9 | `rays` | Raios de luz | Luz volumétrica saindo da logo (desfoque radial da máscara da logo, não do fundo) | Comprimento | `kick` | máscara da logo | 15/22/30 medido |
| 10 | `scope` | Osciloscópio | Linha de neon atravessando a tela, desenhada pelas 64 bandas do espectro espelhadas | Altura, Espessura | `mid` | por cima, somar | 2/3/4 |

Notas por efeito:
- **Fractal** (feito, 0.3.22): virou **metamorfose** em vez de mergulho. O centro de um Julia costuma ser preto (o
  mergulho cairia no escuro) e o `float` do shader acaba em ~1e-5 de zoom. A constante `c` anda no círculo de raio
  0,7885 e a fonte dá o zoom.
- **Raios** (feito, 0.3.22): a 1ª versão (40 amostras no caminho inteiro) custava ~22 ms em Alta em 1080p. A final
  amostra só o trecho do caminho que cruza a logo, no mipmap 3: 3,8 / 5,5 / 7,6 ms. Ganhou feixes girando devagar,
  senão uma logo redonda dava só um halo.
- **Custos medidos** (1080p, GPU do PC de desenvolvimento, ms acima da base): lasers ~2; eco 4–5; fractal 3,0–3,8;
  hiperespaço 3,2–6,0; raios 3,8–7,6; moiré, negativo, mosaico, osciloscópio e inclinação 1,3–3,3; para comparar, o
  orgânico 6,9–12,2.
- **Negativo** (feito, 0.3.22): usa o limitador de rajadas do glitch (`burst`) em vez de um novo. Com o limite de
  flashes, a inversão para em 50%: a imagem fica acinzentada na rajada. Sem o limite, inverte inteira.
- **Negativo**: é um flash. Com `safeFlash` (padrão) obedece ao mesmo limite do strobe (`strobeEvery`, ≤ 3/s) e a
  intensidade para em `SAFE_FLASH_MAX`. `safety.check` ganha a varredura 80–220 BPM para ele. PÂNICO zera.
- **Moiré**: listras de alto contraste podem incomodar pessoas fotossensíveis mesmo sem piscar. Com `safeFlash`,
  teto de contraste 0,5 e densidade limitada. Aviso no cartão.
- **Osciloscópio**: o `Frame` não traz a forma de onda (só espectro e bandas). A v1 usa o espectro — nenhuma
  mudança no Rust. Forma de onda de verdade = campo opcional novo no `Frame` (como o DK-031), só se o mantenedor
  pedir depois.
- **Mosaico / Negativo** ficam melhor no fim (depois do glitch): mexem no quadro inteiro.

## 4. Receita por efeito (o mesmo caminho da mandala)

1. `src/render/effects/<id>.ts` — novo, `extends Pass`; comentário de topo com o que faz, fonte e custo.
2. `renderer.ts` — import, 1 item na lista `this.effects` (antes do `FeedbackEffect` ou depois do `GlitchEffect`),
   1 linha na tabela de custo do topo.
3. `settings.ts` — chaves em `VISUAL` (intensidade **0** + ajustes), `ModTarget`, `DropTarget`, fonte padrão em
   `mod`, `false` em `drop`.
4. `layers.ts` — id no **fim** de `LAYER_IDS` + nome em `LAYER_NAMES`. No fim porque é onde o `sanitizeLayers` já
   põe id que falta numa lista salva: instalação nova e cena antiga ficam na mesma ordem. O operador reordena no
   painel de camadas.
5. `budget.ts` — `NAMES` e `ESTIMATE`.
6. `safety.ts` — `<id>: 0` em `SAFE_LOOK` (PÂNICO zera).
7. `osc.ts` — faixas de cada chave; `docs/OSC.md`.
8. `remote-ui.ts` — 1 linha `...psy('<id>', '<Nome>', [...])` (o celular sai daí; `remote-ui.check` falha se faltar).
9. `PsyEffects.svelte` — cartão `.psy` com os ajustes dentro de `.sub`, igual aos de hoje; `ms('<id>')` mostra o custo.
10. Checks: listas/contagens esperadas; `logo-mask.check` (6, 7, 8, 9); `safety.check` (4); caso de dado antigo.
11. Prova da §1 (hash igual à base + diff vazio) e smoke e2e no exe real: o efeito liga, desenha no telão, MIDI learn
    arma, PÂNICO e `psySafe` desligam, o orçamento derruba.
12. Docs no mesmo lote: TUTORIAL, GUIA-INICIANTE, `quality/CAMADAS.md`, CHANGELOG, roadmap, capturas da aba Efeitos
    e do celular.

Um commit por efeito, na branch da onda.

## 5. Logo 3D (DK-157) — decidido: B, inclinar o quadro todo

Inclinar a logo exige que a logo plana **não** seja desenhada pela cena, senão as duas aparecem. Caminhos:
- **A — gancho na cena**: 1 uniform novo `uLogoHide` em `scene.ts` (padrão 0 = imagem idêntica, provado pelo hash);
  o módulo `tilt` desenha a logo em perspectiva. É a única linha num arquivo intocável → só com OK do mantenedor.
- **B — inclinar o quadro todo**: a imagem inteira vira uma "tela flutuando" em 3D (bordas espelhadas). Não toca
  em nada, mas inclina o fundo junto.
- **C — não fazer**: o eco e os raios já dão profundidade à logo.

**Decisão do mantenedor (2026-12-18): B.** O módulo `tilt` não usa a máscara da logo: projeta o quadro inteiro
num plano inclinado e balança com o kick; fora do plano, espelha a borda (como o caleidoscópio) em vez de mostrar
preto. Nenhum arquivo existente muda.

## 6. Ondas e releases

| Onda | Tarefas | Por quê nessa ordem | Release |
|------|---------|---------------------|---------|
| A | DK-150 base visual (§1) + `logo-mask.ts`; DK-156 Lasers; DK-155 Eco | Os dois de maior impacto e a infraestrutura que os outros usam | 0.3.21 |
| B | DK-151 Fractal, DK-152 Hiperespaço, DK-158 Raios de luz | Os pesados: precisam do orçamento medido em GPU real | 0.3.22 |
| C | DK-153 Moiré, DK-154 Negativo, DK-159 Mosaico, DK-160 Osciloscópio | Baratos; dois deles com regra de segurança | 0.3.22 (junto com B e D) |
| D | DK-157 Inclinação 3D | Decidido (§5) | 0.3.22 (junto com B e C) |

Numeração: DK-150 infraestrutura; 151 fractal; 152 hiperespaço; 153 moiré; 154 negativo; 155 eco; 156 lasers;
157 inclinação 3D; 158 raios; 159 mosaico; 160 osciloscópio.

Fora do plano (só se pedirem): presets novos usando os efeitos; forma de onda real no `Frame`; mais de 3 ajustes
por efeito.

## 7. Critério de pronto de cada efeito

Hash das capturas igual à base de `cd3099d` · diff vazio nos intocáveis · `npm run check`, typecheck, build e cargo
verdes · smoke e2e no exe · custo medido e tabela corrigida · docs e capturas no mesmo lote.
**Com GPU fraca, projetor e público: NÃO VERIFICADO** até o mantenedor testar (regra do roadmap).
