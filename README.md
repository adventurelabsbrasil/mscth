# mscth

**Music theory lab — interactive, single-page, browser-native.**

`mscth` é um laboratório audiovisual de teoria musical. Duas páginas HTML (`index.html` e o túnel do tempo, `tunel.html`) com Web Audio API, sem build e sem framework — abre no navegador e funciona. Pensado como ferramenta de exploração para músicos, estudantes e curiosos: ouvir, ver e manipular conceitos que normalmente só vivem em livros.

**Live:** https://adventurelabsbrasil.github.io/mscth/

---

## escopo

14 seções interativas em **4 salas** — *escala e modo*, *harmonia*, *mapas* e *som e física* — em ordem pedagógica (do concreto ao abstrato), com piano sticky no rodapé. A **estante**, fixa no topo, mostra a tônica, o modo e as notas da escala, e é onde se troca o tom. O endereço guarda a sala e o tom (`#harmonia&t=D&m=dorian`); links antigos sem sala (`#t=D&m=dorian`) abrem em *escala e modo*. Sem endereço, o app abre na última sala usada; a apresentação do topo só aparece na primeira visita. O **console de som** acima das teclas vale para a página inteira: timbre (piano · sintético), tempo com tap, metrônomo (2/4 · 3/4 · 4/4), diapasão A4 (415–466 Hz), afinação igual/justa, volume, modo do teclado, transpor e oitava. `?pro` no endereço abre o **modo músico** (sem níveis, progresso nem desafio).

1. **tônica** — 12 notas cromáticas, transposição completa
2. **série harmônica · timbre** — 16 parciais com cents off, presets (senoide, quadrada, serra, órgão), síntese aditiva clicável e ativável parcial-a-parcial
3. **escala** — visual + áudio, toggle 12-TET ↔ justa entonação 5-limit com cents off, opção de exibir frequências em Hz
4. **modo** — 17 escalas em 5 categorias (gregos, harmônicas, exóticas, simétricas, pentatônicas)
5. **caráter do modo** — nota característica, mood, flavor histórico-cultural
6. **padrões melódicos** — ascendente, descendente, ida-e-volta, terças, quartas, tetracordes, no tempo do console (40–220 BPM, com tap) e visualização da nota atual sincronizada com a escala
7. **campo harmônico** — três tabs:
   - **diatônicos** — acordes do modo, com voicing tríade / tétrade / **quíntade (com 9ª)** e até 5 inversões (visualizadas em torre vertical)
   - **emprestados** — modal interchange (acordes do modo paralelo)
   - **dominantes 2ª** — acordes de preparação (V7/V, V7/vi, etc.)
   - sub-seção **intervalos compostos** — comparativo audível de 2ª↔9ª, 4ª↔11ª, 6ª↔13ª
8. **cadências** — 16 cadências por função (perfeita, imperfeita, plagal, de engano, suspensiva, ii-V-I, turnaround, doo-wop, axis, andaluza, dórica, mixolídia...), com qualidade fixa, versão maior/menor conforme o modo, empréstimos sinalizados e condução de vozes
9. **círculo das quintas** — anel externo (maiores) + anel interno (relativos menores), 2 níveis interativos
10. **tonnetz** — rede tonal de Euler/Riemann, triângulos clicáveis, modo **tríades** ou **tétrades** (com overlay tracejado da 7ª), nome do acorde flutuando ao tocar
11. **piano circular** — as 88 teclas enroladas em espiral (croma no ângulo, oitava no raio), vista 3D, espiral de quintas, rastro, cor da nota pela luz; abre o **túnel do tempo** (`tunel.html`, também no topo do app): o piano circular anda no tempo e cada nota deixa um fio em espiral, com MIDI, **tocar ao vivo** (teclado do computador ou MIDI), cifra e grau, teia dos acordes e piano roll, **bateria vista de cima** (as peças acendem na batida do canal 10), e a vista **constelação** (a peça acumulada num espaço 3D, posição pela hélice de altura ou pela PCA do cromagrama)
12. **lissajous** — a forma de um intervalo, ouvido junto, subindo ou descendo: razão simples fecha a figura, o batimento a faz girar (a forma se repete a cada batimento), quinta do lobo na afinação justa
13. **órbitas** — o intervalo como sistema solar: cada nota é um planeta (frequência = velocidade angular, raio pela lei de Kepler), a linha entre os dois desenha a rosa do intervalo, p − q conjunções por ciclo, precessão no ritmo do batimento; ressonâncias reais (Netuno·Plutão 3:2, Io·Europa 2:1, Júpiter·Saturno ≈ 5:2, Vênus·Terra ≈ 13:8 e o pentagrama)
14. **chladni** — o som desenhado na areia: 7 mil grãos chutados onde a placa vibra se juntam nas linhas nodais; aba *placa* com os modos reais (f ∝ n² + m², série inarmônica, sem a quinta), nota do piano → modo mais próximo em cents, varredura de frequência que para em cada ressonância; aba *intervalo* (didática) em que p:q escolhe o modo

**Grafia:** uma letra por grau nos modos de 7 notas (dó menor = C D E♭ F G A♭ B♭), em escala, acordes, campo, cadências e pentagrama. Escalas de 5, 6 e 8 notas seguem a letra do grau da escala-mãe (regra no código, em `GRAFIA`).

Cada seção tem botão `?` que abre modal explicativo com profundidade teórica em pt-br — incluindo referências históricas (Bach, Fourier, Helmholtz, Euler, Riemann, Tymoczko, Wagner, Coltrane, Beatles, Bacharach, Jobim, Stevie Wonder).

**Drawer lateral** (`≡ menu`) reúne progresso, desafio do dia, voicing, inversão, tema, cores e o link de compartilhar.

**Desenho sonoro** (`desenho.html`, protótipo): improvisar dentro do tom desenhando no ar pela câmera (pinça polegar + indicador) ou com mouse/toque. O ângulo em volta do centro escolhe a nota do modo e a distância escolhe a altura (*roda*: anel = oitava; *espiral*: uma volta = uma oitava). Forma *duas mãos*: a esquerda sobe e desce numa escada de acordes (ou baixo) e a direita sola num teclado horizontal da escala. Cada mão um instrumento (piano, guitarra, guitarra distorcida), graus I–VII do campo harmônico com filtro *só notas do acorde*, rastro na cor da nota e teia ligando os ataques. A câmera é lida só no aparelho.

**Piano na mesa** (`mesa.html`, protótipo): finja tocar piano numa mesa e a câmera lê cada dedo, com teclas pretas (dedo pra frente), pedal de sustain pela cabeça, o piano do mscth e piano roll de Jingle Bells ou Für Elise para tocar junto. **Coreografia** (`coreografia.html`, simulação): a música vira gesto, com a cabeça num leque da harmonia (tônica no centro, subdominante à esquerda, dominante à direita) e as duas mãos na melodia, mais um painel que mede se os gestos são viáveis.

---

## piano interativo (sticky)

Piano fixado no rodapé: **5 oitavas (C2–C7, 61 teclas)** em tela de 1000 px ou mais, 3 oitavas (C3–B5) no tablet, 2 ou 1 no celular:

- **Cliques** tocam notas com sustentação configurável
- **Teclado do computador no mapa do [Virtual Piano](https://virtualpiano.net/)**, então as partituras em letras de lá tocam igual:
  - brancas = `1234567890 qwertyuiop asdfghjkl zxcvbnm`, de C2 (`1`) a C7 (`m`); `t` = dó central (C4)
  - pretas = Shift + tecla (ou Caps Lock), rotuladas como no Virtual Piano: `! @ $ % ^ * (` e maiúsculas
  - pela posição física da tecla: vale em QWERTY e ABNT2; ↑↓ trocam a oitava; o túnel usa o mesmo mapa
- **3 modos**: livre · sustain (mantém notas) · snap to mode (só permite notas do modo atual)
- **Identificação de acordes em tempo real** — toque 3+ notas e o sistema identifica `Cmaj7`, `Dm9`, `Bø7`, etc.
- **Display de intervalo** — ao tocar duas notas em sequência, mostra a distância (`5J · 5ª justa · 7 semitons ↑`); distingue 2ª de 9ª, 4ª de 11ª, 6ª de 13ª quando ambas as oitavas são conhecidas
- **Cores semânticas** opcionais (no menu): paleta de **distância tonal** (círculo de quintas) ou **dissonância sensorial** (Plomp-Levelt)

---

## sincronização cross-section

Cada nota ou acorde tocado em qualquer seção se reflete imediatamente em todas as outras:

- Clique numa nota da escala → tecla pisca no piano · pisca no Tonnetz · pisca no círculo
- Clique num acorde do campo harmônico → 3-5 teclas piscam simultaneamente · triângulo do Tonnetz acende · acorde aparece flutuando dentro do triângulo
- Toque acordes no piano → triângulo correspondente acende no Tonnetz · grau aparece destacado no campo harmônico

---

## sistema de progresso

Cada seção tem um botão circular (○ ◔ ◕ ●) ao lado do `?` para auto-marcar nível de entendimento:

- **○** não vi ainda
- **◔** explorei
- **◕** entendi
- **●** domino

Progresso salvo automaticamente via `localStorage`. Barra superior mostra porcentagem global. Não há gamificação compulsória — apenas referência pessoal de auto-avaliação.

---

## stack

- **HTML/CSS/JS** vanilla: `index.html` (~6500 linhas) e `tunel.html` + `tunel/*.js` (leitor de MIDI, bateria, banda, voz gravada, formas por timbre, trajeto da constelação, modo áudio)
- **Web Audio API** — síntese em tempo real; amostras quando há rede, síntese quando não há
- **SVG / Canvas** — Tonnetz, círculo de quintas, túnel 3D
- **localStorage** — persistência de progresso

O núcleo não tem dependência de pacote nem build. O que vem de fora, carregado em tempo de execução:

- **Google Fonts** — JetBrains Mono
- **VexFlow 4.2.5** (jsDelivr) — partitura; sem ela a notação não aparece e o resto funciona
- **Salamander Grand Piano** (tonejs.github.io) — amostras de piano; sem rede, cai no piano sintetizado
- **Bateria do túnel**, versionada no repositório: kit *estúdio* = SM Drums (domínio público, `tunel/bateria/estudio/`), kit *jazz* = Virtuosity Drums (CC0, `tunel/bateria/`)
- **Guitarras e baixos do túnel**: FluidR3 GM (CC BY 3.0), versionados no repositório (`tunel/banda/`)
- **Outros instrumentos do túnel** (órgão, cordas, metais, sopros, coro/voz, synth, percussão afinada): bancos MusyngKite (CC BY-SA 3.0), FluidR3 GM (CC BY 3.0) e FatBoy (CC BY-SA 3.0), baixados de [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts) (gleitz.github.io) só com as notas que a música usa; sem rede, cada instrumento cai no timbre sintético

Sem build step. Sem framework. Sem package.json. Abre `index.html` direto no navegador; o modo áudio do túnel usa um Web Worker e, aberto por `file://`, cai na análise direta (mais lenta, trava a tela durante a análise).

## testes

```sh
node --test
```

Roda `tests/*.test.js` (leitor de MIDI e análise de áudio) com o runner nativo do Node, sem instalar nada. O CI (`.github/workflows/testes.yml`) roda o mesmo em todo push e PR.

Compatibilidade: macOS Safari/Chrome/Firefox + iOS Safari testados.

---

## rodar localmente

```bash
git clone https://github.com/adventurelabsbrasil/mscth.git
cd mscth
open index.html  # ou xdg-open / start
```

Para servir via HTTP (necessário em alguns navegadores estritos com Web Audio):

```bash
python3 -m http.server 8080
# acessar http://localhost:8080
```

---

## deploy

GitHub Pages é o caminho natural. No repo: **Settings → Pages → Source: main, root**. URL fica `https://adventurelabsbrasil.github.io/mscth/`.

Domínio customizado (ex. `mscth.adventurelabs.com.br`) requer adicionar arquivo `CNAME` e configurar DNS.

---

## estrutura de código

Tudo em `index.html`. Os blocos lógicos do JS são organizados em ordem:

- **Dicionários de dados**: `NOTES`, `JUST_RATIOS`, `CATEGORIES`, `MODES`, `CADENCES`, `HARMONIC_PRESETS`, `MODAL_DOCS`, `KB_QWERTY`, `KB_CHORD_PATTERNS`, `INTERVAL_NAMES`, `COMPOUND_NAMES`
- **State**: tonic, modeIdx, categoryId, voicing (triad/seventh/ninth), inversion, fieldType (diatonic/borrowed/secondary), showSevenths, kbMode, levels, etc.
- **Áudio**: Web Audio scheduling, justa entonação, cents off
- **Construtores de acordes**: `chordOfDegree`, `chordFromScale`, `getBorrowedChords`, `getSecondaryDominants`
- **Renderizadores**: `renderTonics`, `renderScale`, `renderChords`, `renderCircle`, `renderTonnetz`, `renderHarmonicTable`, `showInversionStack`, `renderCompoundIntervals`, `buildKeyboard`, etc.
- **Sincronização**: `pianoEcho`, `pianoEchoChord`, `syncCrossSectionHighlights`, `logTonalNote`
- **Progresso**: `loadLevels`, `saveLevels`, `cycleLevel`, `applyLevels`
- **Drawer / Modal**: overlays
- **Event listeners**: handlers de tabs, drawer, ESC, init

Convenção: cada bloco prefixado com `// ============ NOME ============`. `renderAll()` reidempotente, chamado após qualquer mudança de state.

---

## roadmap

Versões entregues — ver [CHANGELOG.md](./CHANGELOG.md).

**Atual: v0.28** — além da base teórica, notação musical (VexFlow), transformações neo-Riemann (P, L, R) no Tonnetz, MIDI, microfone e o túnel do tempo. Histórico completo no [CHANGELOG.md](./CHANGELOG.md).

Próximos passos candidatos (em ordem aproximada de prioridade):

- **harmonia negativa** — espelhamento de Levy / Jacob Collier sobre o eixo C-G
- **microtonalidade real** — maqamat árabes (bayati, rast, hijaz), ragas indianas (yaman, bhairav), gamelan (slendro, pelog), com 24-TET / shrutis / Pythagorean / 5-limit
- **construtor de acordes interativo** — empilhar intervalos visualmente, ver qualidade emergente
- **tabela comparativa de escalas** — todas as 16 em C lado a lado, semitons marcados
- **acordes estendidos completos** — 11, 13, alterados (7♭9, 7#11, 7alt), drop2/drop3, quartal harmony (McCoy Tyner), místicos de Scriabin
- **eixo temporal** — sequenciador rítmico, polirritmia, clave 3-2/2-3, hemiola
- **dodecafonia** — matriz 12×12 de Schoenberg, 4 operações (P, R, I, RI)
- **integração com Claude API** — geração assistida (vibe → modo + cadência + melodia + análise)
- **mscth-violão** (módulo paralelo) — diapasão 6×24, digitações, repertório clássico aplicado (Tárrega, Sor, Villa-Lobos, Brouwer)

---

## referências teóricas

Bibliografia consultada na construção dos modais explicativos:

- Tymoczko, D. — *A Geometry of Music* (Oxford, 2011) — orbifold, voice leading, Tonnetz topológico
- Cohn, R. — *Audacious Euphony* (Oxford, 2012) — neo-Riemannian theory
- Helmholtz, H. — *On the Sensations of Tone* (1863) — psicoacústica
- Plomp & Levelt — "Tonal Consonance and Critical Bandwidth" (JASA, 1965) — dissonância sensorial
- Fourier, J. — *Théorie analytique de la chaleur* (1822) — síntese aditiva
- Forte, A. — *The Structure of Atonal Music* (Yale, 1973) — set theory
- Levy, E. — *A Theory of Harmony* (SUNY, 1985) — harmonia negativa
- Touma, H. — *The Music of the Arabs* (Amadeus, 1996) — maqamat
- Bhatkhande, V. — *Hindusthani Sangeet Paddhati* (1909-1932) — ragas
- Persichetti, V. — *Twentieth-Century Harmony* (Norton, 1961) — extensões e clusters

---

## licença

MIT — ver [LICENSE](./LICENSE).

---

## créditos

**Rodrigo Ribas** — founder, Adventure Labs
[adventurelabs.com.br](https://adventurelabs.com.br) · [contato@adventurelabs.com.br](mailto:contato@adventurelabs.com.br)
Instagram: [@ribasrodrigo91](https://instagram.com/ribasrodrigo91) · [@adventurelabsbrasil](https://instagram.com/adventurelabsbrasil)

Construído iterativamente com Claude (Anthropic) como pair programmer.

---

*"a música é o esforço que fazemos para tornar a vida menos áspera."* — fernando pessoa
