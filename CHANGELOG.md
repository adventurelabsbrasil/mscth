# changelog

Todas as mudanças notáveis deste projeto. Baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [não lançado]

### added
- **Bateria no ar (protótipo, `bateria.html`).** A batida é o gesto que a câmera vê melhor: um pico de velocidade da mão para baixo que para seco. Sete peças no ar, vistas como espelho (chimbal e prato à esquerda, caixa, dois tons, surdo, condução); a peça mais perto da mão toca e a força da batida vira volume. O som dispara já na freada, antes da parada total, pra ganhar uns 30 ms de atraso. **Bumbo no aceno de cabeça** (o mesmo detector no nariz, com a altura do rosto como régua) ou na barra de espaço; **boca aberta abre o chimbal**. Bateria sintetizada na hora (sem amostras pra licenciar) e metrônomo pelo relógio do áudio. Salto de leitura (mão pulando de peça num quadro) é ignorado. Lógica pura em `desenho/bateria.js` com `tests/bateria.test.js`.
- **Pads no ar: forma arco (cotovelo apoiado).** Cada mão toca no arco que o braço faz com o cotovelo na mesa, ajustado por **🎯 calibrar arco** (10 s varrendo; círculo por mínimos quadrados). Brancas no arco, grave perto do meio da tela; **pretas numa faixa de fora**, na divisa das brancas. Esquerda com os **7 acordes do campo** na ordem da gravitação (ii IV · vi I iii · V vii°). **Mão espalmada** deslizando no arco troca a oitava. Modo **🎥 gravar movimento** só com rastros, pra medir o arco confortável.
- **Pads no ar (protótipo, `maos.html`).** O jeito simples de tocar com as mãos, depois de o piano na mesa esbarrar no que a câmera do notebook enxerga (o dedo batendo na mesa não aparece bem; a posição da mão, sim). Mãos no ar, imagem espelhada: a direita aponta uma de 8 faixas largas com as notas da escala e **fecha a pinça** pra tocar (segurar sustenta, arrastar muda a nota); a esquerda toca acordes (I, IV, V, vi). Nenhuma nota soa errada. **Tocar junto** em modo espera: Ode à Alegria ou Brilha, brilha, estrelinha caem nas faixas e a música só anda com a faixa certa. Tom escolhível, o piano do mscth (Salamander). Lógica em `desenho/pads.js` com `tests/pads.test.js`.
- **Piano na mesa (protótipo, `mesa.html`).** Finge-se tocar piano numa mesa e a câmera lê **cada dedo**: a ponta que desce rápido em relação ao nó do dedo (comparada com o repouso, aprendido sozinho) toca a tecla embaixo dela, com força pela velocidade; vizinho arrastado junto é filtrado, acorde passa. Na câmera do notebook a imagem das mãos é **girada 180°** e vira a vista dos vídeos de piano: mãos entrando por baixo, dedos pra cima, a direita à direita, e levar o dedo **pra frente** sobe na tela até a fileira das **teclas pretas** (decidida pela posição de repouso do dedo, não pelo meio do toque, senão o toque viraria preta). **🎯 calibrar** ajusta o teclado à largura das mãos paradas na mesa (guardado no aparelho). **Pedal de sustain pela cabeça**: baixar a cabeça abaixa o pedal, levantar solta (espaço também). Som: **o piano do mscth** (Salamander, CC-BY 3.0), agora num módulo compartilhado com pedal (`desenho/salamander.js`). **Piano roll** de Jingle Bells ou Für Elise caindo até as teclas, com brilho, faíscas no toque e placar de acertos. Ajustes ao vivo de profundidade, velocidade, filtro de vizinho, fileira das pretas e pedal. Lógica pura em `desenho/mesa.js` com `tests/mesa.test.js`.
- **Coreografia (simulação, `coreografia.html`): a música vira gesto.** O caminho inverso: Jingle Bells e Für Elise (dos MIDIs do túnel) viram a coreografia que as tocaria pela câmera. A **cabeça num leque** dita a harmonia como gravitação tonal: centro = tônica, esquerda = subdominante, direita = dominante (dominante secundária mais longe), distância pela tensão do `tensao.js`; ela segue a função, não a cor do acorde, chega antes da batida e a levada (baixo + arpejo) sai da região. As **duas mãos** tocam a melodia por golpe num teclado com pretas; quem toca cada nota sai de uma busca do caminho mais confortável. Painel de viabilidade: golpes/s por mão, viagem e pico do braço, velocidade da cabeça, notas fora da escala. Resultado: duas mãos cortam o caminho do braço pela metade (Jingle Bells: pico 1,21 → 0,48 tela/s), o trilo do Für Elise vira revezamento de mãos e a cabeça fica em 64–77°/s. Lógica pura em `desenho/coreografia.js` com `tests/coreografia.test.js`.
- **Desenho sonoro (protótipo, `desenho.html`): improvisar desenhando no ar.** O caminho inverso da visualização (a música que vira desenho, como em *Giant Steps in a Mathematical Visualization*): aqui o desenho vira música, dentro do tom. Em volta do centro, **o ângulo escolhe a nota** do modo (tônica em cima, graus no sentido do relógio) e **a distância escolhe a altura**; o furo do meio é silêncio. Duas formas: *roda* (anel = oitava) e *espiral* (uma volta = uma oitava, a altura sobe sem salto: o piano circular ao contrário). **Pela câmera** (MediaPipe, processado só no aparelho): a pinça polegar + indicador encosta a caneta; cada mão um instrumento (padrão: esquerda piano, direita guitarra; também guitarra distorcida); a força vem da velocidade do traço. **Campo harmônico:** tom e os 17 modos do app (mesmo `#t=&m=` do `index.html`), graus I–VII (teclas 1–7) com cifra, filtro *só notas do acorde* e acompanhamento do acorde no piano. O rastro tem a cor da nota (vizinhas no círculo das quintas, cores vizinhas), cada ataque marca o nome, e a **teia** liga os ataques em linha reta: a melodia vira geometria. Sem câmera, mouse e toque (vários dedos) desenham. Forma **duas mãos**, pensada pra câmera (um eixo por mão; a profundidade, que a câmera mede mal, fica de fora): a **esquerda sobe e desce numa escada de acordes** (graus I–VII de baixo pra cima; para o centro, 1ª e 2ª inversão; toca acordes, baixo ou baixo + acorde a cada pinça) e a **direita sola num teclado horizontal** só com as notas da escala, em que subir e descer a mão não muda a nota; o acorde da esquerda acende (ou, com o filtro, prende) as notas do solo. Lógica pura em `desenho/mapa.js` e timbres (piano aditivo com inarmonicidade, guitarra Karplus-Strong) em `desenho/som.js`, com teste em `tests/desenho.test.js`.
- **Constelação: espaço *gravidade · altura na vertical*.** Terceira opção do seletor *espaço* (junto de *livre* e *gravidade*; também por `&espaco=gravvert` no link). A altura do som (a mesma da gravidade, em semitons) vira o eixo de cima pra baixo da tela, grave embaixo e agudo em cima, e a PCA só define o plano horizontal: é a vista mais fiel à frequência (a vertical é a altura real, em escala logarítmica; o horizontal é "quem soa parecido"). A bateria fica em alturas diferentes (bumbo embaixo, pratos em cima) e o fio **não liga uma peça à outra**: sem traço vertical entre bumbo e prato (padrão adotado, trocável); golpes seguidos da mesma peça continuam ligados. Os outros espaços não mudam.
- **Constelação: a bateria ganha cor pela peça.** Em *caminho: cor da nota*, a bateria (que não tem nota) deixa de usar uma cor única e passa a ter a cor do timbre: bumbo laranja, caixa dourada, pratos (chimbal, crash, ride) dourado-claro e tambores (tons, surdo) num laranja-âmbar entre os dois. Vale para o caminho e para os ataques (lampejo do prato, bolha do tambor). *Cor do instrumento* e a vista túnel não mudam; a textura dos fios também não.
- **MIDIs em domínio público no repo** (`midis/`): *Für Elise*, *Ode à Alegria*, o *Prelúdio em Dó* de Bach e o *Minueto em Sol*, do Mutopia Project, com fonte e licença em `midis/README.md`. Abrem no túnel por `tunel.html#midi=midis/<arquivo>.mid`, prontos para aula e para tarefas do piloto.
- **Elementos musicais visíveis (túnel e constelação), pra quem não ouve sentir a música.** Seis camadas novas, cada uma com liga/desliga em ⚙ › cena:
  - **Pulso e compasso.** No túnel, uma régua cinza por fora das notas: anel cheio no 1 do compasso, tracejado fraco nos outros tempos, acendendo quando a cabeça passa. Na constelação, o espaço respira a cada tempo (mais no 1). Nas gravações em faixas, o andamento é detectado do áudio (bateria e baixo pesam mais) e o 1 vem do bumbo; aparece ao lado do nome (Beggin: ~134 bpm).
  - **Seções e repetição.** A música é comparada com ela mesma e cortada onde muda de caráter; trechos parecidos ganham a mesma letra (A, B, C). Na constelação, quando um trecho volta, o caminho da vez anterior reaparece fraco no lugar onde nasceu (com um círculo onde a música estava); no túnel, o fundo ganha um tom bem leve por trecho. A legenda mostra "trecho B (2ª vez)".
  - **Tensão e resolução.** Cada acorde tem uma tensão pela função no tom (I repouso, V7 e diminuto no alto) e pela aspereza das notas. Na tensão, o túnel se estreita e a constelação se contrai; no pouso na tônica, um anel quente se abre na cabeça do túnel e um halo do centro da constelação.
  - **Técnicas de guitarra.** O MIDI passa a ler o pitch-bend (com a extensão que o arquivo declara). O fio curva até a nota alcançada (bend), ondula (vibrato) ou desliza (slide); a nota abafada (palm mute, inferido) vira fio fino e pontilhado. Na constelação, o caminho do instrumento é empurrado pro lado pelo bend. O som ainda toca a nota reta.
  - **Estéreo e ambiente (gravações).** Cada faixa mede o balanço esquerda/direita, a abertura (o quanto L e R diferem) e o ambiente (a cauda larga do reverb). O caminho anda para o lado do balanço na tela; uma faixa aberta (guitarra dobrada) vira dois fios; o ambiente vira um halo suave.
  - **Uníssono e dobras.** Duas partes tocando a mesma linha (na mesma nota ou em oitavas) se trançam: no túnel, dois fios nas cores das partes enrolados na linha comum; na constelação, um fio trançado liga os dois caminhos. A legenda diz quem dobra quem (Walk This Way: o baixo dobra o riff da guitarra em oitavas).
- **Gravação de verdade, separada em faixas.** O 📂 aceita várias gravações de uma vez (por exemplo, as 4 faixas que o Demucs separa de uma música: *vocals*, *drums*, *bass*, *other*): cada faixa vira um instrumento, com o próprio caminho na constelação, e as 4 tocam juntas em sincronia com a música (mudo, solo e volume do quadro *banda* valem para elas; dá pra calar a bateria e tocar junto). A escuta de cada faixa também vira notas e batidas, então túnel, teclado, bateria, braço e acordes funcionam com a gravação: a nota vem da escuta e a oitava é estimada pelo papel (baixo grave, voz no meio); na bateria, a energia grave de cada golpe separa bumbo, caixa e chimbal. A grade do túnel conta a 120 bpm. Testado com duas músicas de estúdio: 4 faixas analisadas em ~3 s, som a menos de 20 ms do desenho. Nenhuma gravação entra no repositório.
- **Constelação: espaço *gravidade*.** Seletor *espaço: livre / gravidade* ao lado da memória. Na gravidade, a direção de cada instante continua vindo da PCA (os caminhos seguem dançando), mas a distância do centro é a altura do som: grave no miolo, compacto (baixo, bumbo, tambores), agudo longe e espalhado (guitarra, voz, pratos). A bateria usa a peça do último golpe.
- **Constelação: o silêncio vira vazio.** Quando um instrumento cala, a cabeça some em ~meio tempo e o caminho abre um vão (a bateria segura ~1 tempo entre batidas); quando a banda inteira para (parada seca), a memória recua para ~15% até o próximo som.
- **Esconder e mostrar quadros.** Barra *quadros* com teia, teclado, bateria, braço e banda (cada um volta onde estava); a barra de cima recolhe (▴) e o quadro *banda* dobra; arrastar a borda do quadro *banda* alarga a coluna dos nomes (duplo clique volta).
- **Constelação: o caminho tem a cor da nota; o instrumento é a textura do traço.** Pensado pra quem não ouve: dá pra reconhecer cada instrumento sem depender da cor nem do número. O caminho troca de cor a cada nota (dois instrumentos na mesma nota ficam da mesma cor naquele instante) e cada família tem o seu traço: piano com marteladas, violão e guitarra limpa em corda dupla que vibra, distorcida em serra (com choque elétrico só enquanto soa), baixo em onda grossa, contrabaixo com fibras, cordas de arco em 3 fibras, sopros em lufadas, órgão e pads em tubo, voz em véu, bateria em fio com contas; na memória longa, cada família tem o seu tracejado. O caminho engrossa no grave. Ataques: prato vira lampejo que cintila, tambor uma bolha que achata e volta, acorde uma flor (uma pétala por nota, na direção e na cor dela); a cabeça de cada caminho tem a forma do instrumento, sem a bola branca. Seletor *caminho: cor da nota / cor do instrumento* e **força da memória** (0–200%) ao lado de *memória*.
- **Quadro banda: menu do instrumento, olho e 2D grande.** Clicar no nome abre o menu com o **som** da trilha (32 instrumentos General MIDI: trocar muda o som e a forma) e o banco; o **👁** esconde o instrumento na constelação (o som continua); clicar num mini-gráfico abre o 2D de todos os instrumentos lado a lado. Nomes dos instrumentos em inglês (a lista oficial do General MIDI), pra padronizar com arquivos e programas de música.
- **Braço da guitarra: trilha e afinação.** Escolha da trilha (todas as guitarras — cada nota com o número da trilha, pra distinguir base e solo —, uma só, ou tudo) e da afinação: guitarra padrão, ½ tom abaixo (Guns N' Roses), 1 tom abaixo, drop D; baixo de 4 cordas (padrão e ½ tom abaixo) e de 5. Escolher a trilha do baixo vira um braço de 4 cordas — antes as notas do baixo não cabiam em nenhuma corda de guitarra e não apareciam.
- **Cores.** Tema *luz* (padrão) com as 12 notas em 12 tons bem separados, na mesma ordem do espectro (antes F♯, G e G♯ eram três vermelhos iguais); a versão anterior virou o tema *luz física*. 16 cores de instrumento sem repetir.

### changed
- **Constelação: ponto = só ataque.** A bateria desenhava uma conta a cada 1/4 de tempo (`f % 2`) e o piano uma martelada a cada `f % 4`, tocasse ou não; o aluno lia como nota. Agora o fio da bateria é liso (o golpe é o nó da peça, que já existia) e a martelada do piano virou um risquinho transversal, preso ao mesmo índice. Os tracejados da memória que viravam pontinho (bateria, arco, distorcida) ficaram traços de verdade. Densidade e índice dos pontos não mudaram. Contagem (Walk This Way, 12 s): contas de textura da bateria 86 → 0, golpes reais 57; Für Elise: martelos de textura 49 → 0, ataques 64.
- **Constelação: marcas mais calmas.** Guitarra jazz e violão: ponto macio com halo quente; aço e limpa: ponto com anel fino; distorcida: ponto com grãos e um choque curto só no ataque (a memória fica calma); sem palitinhos nem raio.
- **Teclado:** a nota que já tocou some (sem memória embaixo das teclas); clarão do ataque menor e na cor da nota. No túnel, a faísca do piano ficou menor e quase sem branco.
- **Constelação mais leve com muitos instrumentos:** orçamento de pontos por quadro e a história dos 2D guardada numa camada — 14 instrumentos (November Rain) a 61 quadros por segundo.
- **Constelação: trajeto — a música vira um caminho, um por instrumento, com memória em órbita.** Novo modo da constelação (o padrão), no estilo do modo áudio: a cada 1/8 de tempo cada instrumento vira um "quadro de som" (que notas soam, com quinta e terça; em que oitavas está a energia; grave ↔ agudo; volume; e, na bateria, que peças tocam), cada nota com o envelope do seu instrumento. Uma PCA só, com os quadros de todos, põe todos no mesmo espaço: cada instrumento tem o próprio caminho e a própria história, e eles dançam juntos — quem toca parecido se aproxima. A mesma nota num contexto diferente cai noutro lugar. A bateria também anda (antes ficava parada no lugar). Os ataques viram nós com a forma do instrumento, maiores quanto mais grave; a cabeça de cada caminho leva o número do instrumento, e o nome fica na legenda (quadro *banda*). **Memória** ao lado de *vista*: *órbita* (padrão: o passado gira em volta do eixo, uma volta a cada 40 s, e se afasta devagar, preenchendo o espaço), *rastro* (só os últimos 12 s; o resto quase some) ou *escultura* (tudo fica e vai se solidificando). Os modos *teoria* (hélice) e *dados* (PCA por nota) continuam no ⚙. Metallica: 8 caminhos calculados em 49 ms; 2,8 ms por quadro.
- **Quadro banda: o 2D de cada instrumento.** Cada linha ganhou um mini-gráfico com o caminho daquele instrumento (PC1 × PC2, todos na mesma escala): os últimos 8 s fortes, a história fraquinha, o ponto de agora.
- **Túnel: a forma pelo timbre.** A grossura do fio vem só da altura da nota (grave = mais grosso, em qualquer instrumento: dó central 1×, C2 1,7×, E1 2×, C6 0,57×); o instrumento decide a forma: *piano* martelo (nó no ataque e anel que se espalha), *violão e guitarra limpa* o fio vibra fino depois do ataque, *distorcida* raio, *baixo* onda lenta, *contrabaixo* onda curta com fibras, *cordas de arco* fibras como crina e sem ataque duro, *sopros e metais* o fio respira, *órgão e pads* tubos paralelos, *voz* véu. Na constelação, o ponto tem a forma da família.
- **Túnel e constelação: o ataque de cada família é diferente.** O clarão branco igual pra tudo virou: faísca curta no piano, anéis finos na cor da nota no violão, pulso largo e escuro no baixo, nuvem que incha nos sopros, brilho que cresce devagar no arco; distorcida, órgão e voz sem clarão extra.
- **Constelação: cabe na área livre e tem memória.** O desenho se ajusta ao espaço entre a barra de cima e os quadros (não passa mais por trás deles); luzes de ataque menores; a percussão com o tamanho real de cada peça; a melodia mostra um cometa indo de uma nota pra próxima.
- **Teclado: mais largo e com nomes nas teclas.** 380 → 640 px; o rodapé escolhe *nome da nota* (C4 no dó), *tecla do computador* (o mapa do Virtual Piano, seguindo a oitava das setas) ou *sem nomes*.
- **Túnel: voz gravada junto com a banda.** *🎤 juntar voz*, no quadro *banda*, aceita um áudio (wav, mp3…) com a voz cantada que começa no tempo 0 do MIDI — por exemplo, exportado de um sintetizador de canto (OpenUtau) a partir do mesmo arquivo. A gravação toca em sincronia com a banda: segue o ▶/pausa, o andamento, os pulos e a volta da música, e se ressincroniza sozinha quando se afasta mais de 0,15 s. Por padrão ela entra *no lugar* da trilha de voz do MIDI (que continua desenhada no túnel, na constelação e na teia, só não soa); dá pra trocar qual trilha ela substitui ou tocar junto, ajustar o volume (0–150%), calar e tirar. Trocar de música tira a voz. Testado com o Enter Sandman: posição da voz e da música a menos de 10 ms ao longo de 9 s, pulo exato, pausa e retomada a menos de 7 ms. Nenhuma gravação ou letra entra no repositório.
- **Túnel: faixa da música e ⏮.** Ao lado do ▶: a posição na música (`1:06 / 5:25`), uma faixa para arrastar e pular para qualquer ponto, e ⏮ (ou a tecla Home) para voltar ao começo. Antes, depois de passar do início, só recarregando. Some no modo ao vivo e no modo áudio.
- **Túnel: deixar soar nas guitarras.** MIDI de internet costuma escrever o arpejo nota a nota (cada uma acaba quando a próxima começa), mas no instrumento as cordas continuam vibrando por baixo. Com *deixar soar* (botão **~** de cada guitarra no quadro *banda*), cada nota segue soando até 1,6 s depois do fim escrito e cala antes se a mesma nota voltar (é a mesma corda) ou se já houver 6 soando (são 6 cordas). Ligado por padrão em guitarra limpa e violão; desligado nas distorcidas, para o riff abafado ficar seco. Medido na intro do Enter Sandman: o arpejo passa de −15 dB com buracos a −11 dB contínuo.
- **Túnel: som gravado para os outros instrumentos, em 3 bancos à escolha.** Órgão, cordas, metais, sopros e palhetas, coro e voz, synth e percussão afinada tocavam no timbre padrão (piano ou sintético) — um violino soava como piano. Agora tocam com gravações dos 128 instrumentos General MIDI, em 3 bancos: **MusyngKite** (padrão, o maior: 1,75 GB na origem), **FluidR3** (o mesmo das guitarras) e **FatBoy**, ou o *sintético* de antes. A escolha vale para a música em ⚙ › som › instrumentos e pode ser trocada por trilha no quadro *banda*. Só baixa as notas que cada trilha usa (uma a cada 3 semitons), do midi-js-soundfonts (servido com CORS pelo GitHub Pages do projeto); cada gravação é normalizada ao decodificar, para nenhum banco soar mais alto. Os arquivos têm ~3,1 s: nos instrumentos que sustentam, o trecho estável repete em laço com emenda suave enquanto a nota dura. Voz e coro usam o *choir aahs* (o GM não tem voz solo gravada). Piano, guitarras, baixos e bateria continuam como estavam. O ▶ já decodifica o que foi baixado, para a 1ª nota não sair no timbre reserva.
- **Túnel: kits de bateria — "estúdio" (novo, padrão) e "jazz".** ⚙ › som › bateria ganhou a escolha do kit. O novo *estúdio* é o SM Drums (Scott McLean, Tod Stillwell, Suleiman Ali; domínio público): escolhido medindo o "Classic Drumset" do virtualdrumming.com como referência e comparando 4 kits abertos — foi o mais próximo nas três peças principais (bumbo com 83% da energia abaixo de 80 Hz, referência 96%; centro de brilho da caixa em 3,3 kHz, referência 2,8; chimbal em 11,4 kHz, referência 10,5). O kit anterior (Virtuosity) vira *jazz*: 3%, 0,9 e 4,2 kHz. 42 trechos novos, 816 KB, cada peça no mesmo volume da equivalente do kit jazz; meia-lua e cowbell vêm do jazz. A equalização e a camada de soco do bumbo (#34) ficam só no kit jazz, que é quem precisa. Créditos em `tunel/bateria/estudio/LEIAME.md`.
- **Túnel: inverter o cone.** ⚙ › desenho › forma do cone ganhou *grave na borda · agudo no centro* (como era) ou *grave no centro · agudo na borda* — a mesma escolha do *⇣ borda* do piano circular da página principal. Vale pra tudo que usa a altura como distância: fios, acordes, a bateria no kit (o chimbal vai pra borda junto com os agudos), a teia e o OBJ exportado; a ponta do cone acompanha. `#inverter` no endereço abre invertido.
- **Túnel: câmera livre.** Arrastar gira nos dois eixos sem trava (dá a volta completa por cima e por baixo); shift + arrastar, botão direito ou dois dedos movem a cena; pinça e roda dão zoom; o *100%* e o duplo clique recentralizam.
- **Túnel: a espessura do fio acompanha a energia do som até virar fio fino.** Antes a fita parava em ~metade da largura, por mais que o som já tivesse morrido; agora afina junto com a queda (a onda se espalhando no ar) — o pedal só estica o tempo da queda. Corda (piano, violão, guitarra, baixo) morre depois do ataque; sopro, arco, órgão, coro, pad e voz sustentam e ficam grossos enquanto a nota dura. O brilho continua como era.
- **Túnel: o braço da guitarra aparece sozinho** quando a música tem guitarra ou baixo, e no modo ao vivo — no canto de cima à esquerda, que é o único livre. Desde a v0.27 ele nascia escondido e só aparecia pelo ⚙ › quadros. Escolher a vaga dele à mão desliga o automático.
- **Túnel e constelação: zoom.** Roda do mouse, pinça com dois dedos (tablet/celular) ou os botões *− 100% +* na barra de cima; duplo clique volta ao normal (40% a 600%). Na pinça a câmera não gira. Quadro *banda*: os botões quebram linha em vez de sair do quadro.
- **Túnel: giro e banda à vista.** Botão *túnel gira / túnel parado* na barra de cima (antes só no ⚙ › desenho › movimento, com o slider no zero; desligar lembra a velocidade). Quadro *banda* com *ouvir todos* e *calar todos* sempre visíveis (o antigo *todos* só aparecia depois de calar alguma trilha, e não dava pra calar todas de uma vez).
- **Piano no tamanho e no mapa do Virtual Piano.** Em tela de 1000 px ou mais o piano mostra 5 oitavas + o dó de cima (C2–C7, 36 brancas), em vez de 3 (C4–B6); entre 761 e 999 px, 3 oitavas (C3–B5). O teclado do computador passou a usar o mapa do [virtualpiano.net](https://virtualpiano.net/): brancas `1234567890 qwertyuiop asdfghjkl zxcvbnm` de C2 a C7, `t` no dó central, pretas com Shift e rótulo `! @ $ % ^ * (`/maiúsculas — as partituras em letras de lá tocam igual. Antes eram 46 teclas com pontuação (A1–C8), que só coincidiam na fileira `q…p`. Pretas com largura proporcional ao número de teclas. Vale também no túnel; `tests/teclado.test.js` confere o mapa e que os dois são iguais.
- **Página principal: 4 salas e a estante (fase 1 da revisão de UX/UI).** A rolagem única de 14 seções (~10.800 px no desktop) virou 4 salas, uma por vez: *escala e modo* (escala, modo, caráter, padrões), *harmonia* (campo harmônico, cadências), *mapas* (círculo das quintas, tonnetz, piano circular) e *som e física* (série harmônica, lissajous, órbitas, chladni). A barra do topo virou a **estante**: tônica e modo (seletores nativos), as notas da escala como pastilhas (tônica em destaque) e os botões de ajuda, tema, menu e som; a seção *01 tônica* deixou de existir. Navegação: lateral no desktop (≥ 1200 px), abas sob a estante no tablet e barra fixa embaixo no celular, ao alcance do polegar (alvos de 44 px). O endereço leva a sala na frente (`#harmonia&t=D&m=dorian`), o voltar do navegador troca de sala e os links antigos (`#t=D&m=dorian`) abrem em *escala e modo*. Sem endereço, abre na última sala usada. A apresentação do topo só aparece na primeira visita; "como funciona" foi para o `?` da estante. Textos de ajuda que citavam "seção 02" ou "role de cima pra baixo" foram reescritos para as salas. As seções foram movidas sem redesenho interno (isso vem nas próximas fases).
- **Túnel: modo áudio — a gravação vira um modelo matemático (estilo Lucio Arese).** Além de MIDI, o 📂 aceita uma gravação (mp3, wav, m4a, ogg, flac…) — ou arraste o arquivo. O app analisa a música inteira no navegador (3 min em ~0,5 s): a cada ~46 ms o som é quebrado em 36 faixas microtonais (3 por semitom, dobradas nas oitavas, 80 Hz–5 kHz); uma PCA resume as 36 faixas em 3 eixos e cada instante vira um ponto no espaço 3D — sons parecidos ficam perto, não notas iguais (por isso não há "nota → região fixa"). O caminho liga os instantes no tempo (os últimos 12 s fortes, o resto fraco), os ataques (picos do fluxo espectral) viram nós com a cor da nota dominante e o tamanho do volume, e o ponto atual mostra as 3 coordenadas. Painéis: domínio microtonal ao vivo (as 36 faixas), coordenadas PCA nos últimos 15 s (com quanto do som cada eixo explica) e brilho × volume (centroide espectral por volume, cor = fluxo). A cena gira devagar; ▶ toca a gravação. Testado com a *Primavera* de Vivaldi e a *Für Elise* (gravações CC BY-SA do Wikimedia Commons, não incluídas no app).
- **Túnel: interface — barra em grupos e ⚙ com abas.** A barra de cima tem hierarquia: linha 1 = *tocar* (▶ em destaque, andamento) e *música* (escolher, subir MIDI, nome da música inteiro); linha 2 = *aparência* (vista, câmera, som, tema, timbre, ⚙, exportar), menor, com a dica de uso no fim — nada fica mais por cima da dica. Giro e memória foram pro ⚙ (*movimento*). Painéis e quadros de cima começam logo abaixo da barra, quantas linhas ela tiver. ⚙ ganhou tema e predefinições no topo e 3 abas: *desenho* (fios, acordes, cena, movimento, cone, constelação, bateria no túnel, cor do acorde, tom), *som* (bateria, pedal) e *quadros* (teia, quadros 2D, posição de cada quadro). A cifra do canto troca de cor com o tema; a teia não encosta mais no teclado em telas de ~1200 px; no celular a mesa de som fica escondida (não cabe junto com teclado e bateria).
- **Túnel: interface — mesa de som e destaque que segue o tema.** Quadro *banda* virou mesa de som: um canal por instrumento com medidor que acende quando ele está tocando agora (dá pra ver quem entra e sai na música), nome da trilha + instrumento embaixo, fader discreto (acende ao passar o mouse) e M/S como LEDs (mudo vermelho, solo âmbar). Um destaque só, que segue o tema: laranja na *luz*, âmbar de LED de amplificador no *rock* (botões ligados, grau do acorde, caixas do ⚙); sliders da barra neutros. "carregando…" só aparece quando carrega de fato; o seletor de posição de cada quadro só aparece ao passar o mouse (no toque, sempre).
- **Túnel: a voz vira véu de respiração; raio menor.** Trilha de voz (pelo nome — vocal, voice, voz, canto… — ou pelos instrumentos de voz do GM) é o único instrumento feito de ar: fita translúcida de vapor, contínua, sem núcleo duro nem ponta; vibrato que entra depois do ataque nas notas longas; desliza de uma nota pra próxima dentro da frase (portamento, no lugar do contorno reto); um sopro de luz no começo de cada frase (a inspiração). Som: um "ah" pelas vogais (formantes) com vibrato. Raio da guitarra distorcida reduzido de novo (~metade).
- **Túnel: volume controlado na banda + tema na barra de cima.** O volume de cada instrumento agora é dele, não da música inteira: antes um redutor único (pelo máximo de notas simultâneas) abaixava todos os instrumentos numa banda grande, menos a bateria, que ficava por cima. Agora cada parte soa pelo volume do canal no arquivo (controle 7 × expressão 11 do MIDI, a mixagem do transcritor), pela sua própria polifonia e por um **controle de volume por instrumento** no quadro *banda* (0–150%). Sons gravados recalibrados medindo a saída: acorde da guitarra distorcida ≈ bumbo, nota do baixo ≈ 2/3 do bumbo, limpa um pouco abaixo; banda inteira sem passar de pico 0,54. *tema* (luz / rock) também na barra de cima, ao lado do timbre.
- **Túnel: som de bateria "rock".** O kit gravado é de jazz (microfone de ambiente) e soava chocho pra rock. ⚙ *som da bateria* → *rock* (padrão): bumbo com grave e clique, caixa com corpo e estalo, compressão em paralelo (a cópia esmagada somada ao original, o soco das baterias de rock) e uma sala curta; o bumbo vem pra frente. Medido na saída: bumbo +12% e caixa +48% de energia, com o mesmo pico (o limitador segura). *natural* volta ao kit como foi gravado.
- **Túnel: tema rock — prata e ouro.** ⚙ *tema* troca as cores da luz (cada nota uma cor do arco-íris) por tons de metal: prata fria, platina, champanhe, ouro, ouro velho, bronze, ouro rosé, aço — distribuídos pelo círculo de quintas, então notas vizinhas na harmonia ficam com tons vizinhos e o acorde segue coerente. Vale pra notas, fios, acordes, teclado, teia e o quadro da banda; `#tema=rock` abre direto nele.
- **Túnel: o timbre molda o fio — raio na guitarra, onda no baixo.** Guitarra limpa vira fio liso e fino. Com overdrive ou distorção, o raio é o *agora*: uma descarga curta no ataque de cada nota (~0,25 s, estala e some, com galhos saindo do ponto tocado) e, nas notas longas, um raio crepitando na ponta enquanto a nota sustenta, como microfonia; o rastro que fica pra trás é calmo, com a borda serrilhada (mais distorção, mais áspera) — o túnel guarda a harmonia legível. Baixo vira onda grossa e lenta, perpendicular ao fio — quanto mais grave a nota, mais devagar ondula — que vai assentando enquanto a nota soa; quando cai junto com o bumbo, os dois pulsam juntos (o encaixe da cozinha). Acorde de guitarra com distorção dá choque no golpe: por ~0,3 s cada aresta entre as notas vira um arco elétrico que treme e pisca, com faísca nas pontas e, com distorção alta, um arco atravessando o acorde; depois volta o polígono calmo, como o do piano e do violão.
- **Túnel: banda — cada trilha com o seu instrumento.** O leitor de MIDI agora guarda o instrumento de cada canal (General MIDI, *program change*) e o nome de cada trilha. Quadro novo *banda* (nasce no topo à direita; vaga escolhível como os outros): uma linha por instrumento, com **M** (calar) e **S** (ouvir só ela; solo ganha de mudo) e *todos* pra voltar. Mudo e solo valem pro som, túnel, constelação, teia e bateria. Aparece só quando a música tem instrumentos diferentes (piano a duas mãos não vira banda). Guitarras (limpa, overdrive, distorcida) e baixos (palheta, dedo) tocam com **som gravado** do *FluidR3 GM* (Frank Wen, CC BY 3.0, via midi-js-soundfonts — 79 trechos, ~1,6 MB, uma nota a cada 3 semitons, carregado só quando a música usa o instrumento); o quadro mostra *som gravado* / *carregando…*. Sem a gravação, cada família cai num timbre sintético próprio. Instrumento de baixo vira o papel *baixo* venha de onde vier. Exemplo novo: *banda de rock* (`tunel.html#banda`, composto aqui), com os instrumentos entrando aos poucos — guitarra limpa → chimbal → baixo → guitarra com overdrive e bateria → solo de guitarra distorcida.
- **Túnel e constelação: a percussão gira com a órbita.** No túnel, cada peça mora no seu lugar numa faixa por dentro da órbita, entre o eixo e as notas mais agudas: ângulo = onde ela fica no kit visto de cima (o mesmo desenho do quadro), distância = frequência do corpo do som (grave por fora, como as notas), e gira com a órbita igual às notas. Tambor vira bolha translúcida que estoura (a pele empurra o ar): infla no golpe, a casca se parte em pedaços que voam pra fora e somem, gotículas vão mais longe, e fica só um pontinho fantasma pra o rastro do ritmo seguir legível — cada tambor estoura do seu jeito (caixa rápida com muitas gotículas, como a esteira; cross-stick um estalinho; rimshot com anel branco no aro). O bumbo, no centro do kit, é um anel grande em volta do eixo, como o disco da constelação: incha e brilha no golpe, com um véu translúcido por dentro, e os antigos ficam como costelas fracas ao longo do túnel, marcando o pulso. Prato não é mais círculo: na batida abre um leque de fios pra fora (meia-lua apontando pra longe do eixo) que segue pelo tempo enquanto o som dura, apagando, com o caráter de cada um — ataque largo e longo com brilhos, ataque 2 mais longo e liso, china quebrado em zigue-zague, splash curto, condução um *ping* com fio estreito, chimbal fechado um tique, aberto um chiado cortado na hora em que o chimbal fecha, meia-lua chacoalhando. ⚙ *bateria no túnel* volta pros anéis no eixo. Na constelação, cada peça é uma estrela fixa num cilindro em volta da hélice (ângulo = lugar no kit, altura = frequência) que acende na batida e solta o mesmo leque do prato, escorrendo pra fora; tambor vira bolha que estoura; o bumbo é um disco no chão que pulsa.
- **Túnel: kit de bateria maior, com as articulações.** O kit visto de cima ganhou china, splash, segundo prato de ataque, cowbell, meia-lua, quatro tons (os seis tons do General MIDI) e as baquetas. Sons novos gravados (*Virtuosity Drums*, CC0, +19 trechos): baqueta no aro da caixa (cross-stick, nota 37), aro e pele juntos (rimshot, 40), chimbal meio aberto, cúpula da condução, meia-lua (54), cowbell (56), china e o segundo ataque; contagem nas baquetas (31) e palma (39) sintetizadas. Batidas juntas: limitador no canal da bateria (bumbo + caixa + dois pratos não estouram) e a mesma peça no mesmo instante vira uma batida só. Teclado do computador no modo bateria: V = no aro · B = rimshot · A = chimbal meio aberto · L = surdo 2 · Q = china · T = splash · Y = ataque 2 · I = cúpula · W = meia-lua · C = cowbell · Z = baquetas · X = palma. Exemplo novo: *kit completo* (`tunel.html#kit`).
- **Túnel: pratos como explosão metálica; batidas juntas soltam uma onda.** No eixo do tempo, tambor segue anel liso e sólido e prato vira vários fios finos e irregulares que tremem e amortecem, com riscos e gotas que espirram na batida (branco-quente no golpe, esfriando pro dourado); cada prato com tamanho e caráter próprios (ataque largo, ataque 2 maior e mais liso, china o maior e mais áspero, splash rápido, condução contida com *ping* no centro, chimbal seco/meio/aberto, meia-lua chacoalhando). Cross-stick vira anel pequeno e fino; rimshot, caixa mais grossa e branca. Três peças ou mais no mesmo instante, ou bumbo + prato, soltam uma onda de impacto que se abre — maior quanto mais peças.
- **Túnel: bateria no eixo do tempo.** Cada batida vira um anel em volta do eixo, dentro do cone das notas, que fica pra trás e apaga com a memória — bumbo anel grosso laranja, caixa anel claro, tons e surdo anéis médios, chimbal e condução anéis pequenos dourados, crash anel largo; incha e brilha no ataque. Dá pra ver a levada e as viradas ao lado da harmonia; vale pra música e pro ao vivo, e entra no OBJ exportado (opção *bateria (anéis no eixo)*). Liga/desliga em ⚙ cena.
- **Túnel: cada instrumento escolhe onde fica.** Teclado, guitarra (braço) e bateria viraram quadros separados; cada um nasce embaixo no centro e escolhe a vaga pelo seletor no rodapé do quadro ou em ⚙ *quadros dos instrumentos*: embaixo (centro, esquerda, direita), em cima (esquerda, direita) ou escondido. Na mesma vaga ficam lado a lado; a escolha fica salva. O acorde do canto sobe quando há quadro embaixo à direita.
- **Túnel: bateria vista de cima.** Quadro 2D com o kit (bumbo, caixa, chimbal, tons, surdo, crash, condução) em que a peça acende na batida, lida do canal 10 do MIDI (mapa General MIDI) e tocada com amostras gravadas de uma bateria acústica (*Virtuosity Drums*, Versilian Studios · Karoryfer Samples, CC0 — 30 trechos, ~550 KB, 2 a 3 camadas de força, gravações alternadas, chimbal aberto cortado pelo fechado); sem as amostras, cai no som sintetizado. Aparece sozinho quando a música tem bateria; MIDI só de bateria agora abre. Ao vivo, uma bateria eletrônica no canal 10 acende e soa, dá pra tocar clicando nas peças, e o teclado do computador alterna entre piano e bateria (Tab ou botão `teclado`): espaço = bumbo, F J = caixa, D/E/S = chimbal fechado/aberto/pedal, G H = tons, K = surdo, R = crash, U = condução, Shift = mais forte; a tecla aparece em cada peça. A troca solta as notas e o pedal do piano, pra nada ficar preso. Exemplo novo: *groove de rock com bateria* (`tunel.html#groove`). Liga/desliga em ⚙ camadas.
- **Túnel do tempo** (`tunel.html`, link na seção 11) — o piano circular anda no ritmo da música e gira devagar; cada nota deixa um fio no espaço (comprimento = duração, espessura e brilho = o som morrendo, cor = cor da luz da nota) e o que já soou vai apagando. Fio liso, sem ondinha: a espiral já é a senoide vista de lado. Vistas *lado*, *frente* e *viagem* (câmera dentro do túnel), giro, memória, andamento e câmera que segue ou fica parada.
  - **MIDI**: subir ou arrastar um `.mid` (leitor próprio, formatos 0 e 1, sem dependência); melodia e baixo pela trilha, compasso e anacruse do arquivo; a bateria (canal 10) vai pro quadro da bateria. Exemplo embutido: *Für Elise* (MIDI do Mutopia Project, domínio público).
  - **Acordes**: lidos por janela harmônica (arpejo conta) com casamento de modelo de acorde; cifra brasileira (`C7M`, `Am7(♭5)`, `C/E`), composição (`C E G B`) e grau no tom (`I7M`); tom automático (Krumhansl-Kessler) ou escolhido. Cor do acorde pela fundamental (menor puxa pra cor da 3ª e fica tracejado), pela mistura das notas ou branca.
  - **Camadas** (⚙): cada elemento liga e desliga, predefinições *limpo*/*completo*, pedal virtual (sustenta até o fim do compasso), contorno da melodia, clarão branco no ataque.
  - **Teia da música**: quadro 2D que não apaga — acordes como raios, melodia como espiral de seda, baixo como fio-guia — e vira um quadro abstrato da peça (⤓ png).
  - **Piano roll** de jogo: as notas caem até o teclado, a tecla acende na cor da nota com clarão no ataque.
  - **Exportar a escultura** (⤓): da música inteira, sem precisar tocar até o fim — **OBJ** 3D (cada nota é um tubo em volta do eixo do tempo, raio afinando com o som; anéis fechados nas trocas de acorde; cor por vértice, abre no Blender), teia em **PNG** (2048 px) e **SVG**, **JSON** com notas, acordes, tom e mapeamento, e PNG da vista atual. Escolhe o que entra (melodia, baixo, notas do acorde, anéis), colorido ou branco, fundo preto ou transparente.

### fixed
- **Link com `t=` pegava o parâmetro errado.** O tempo inicial do link (`#...&t=108.5`) era lido por uma expressão que também casava dentro de outros parâmetros (como `part=1` ou `dispk=`); agora exige `#` ou `&` antes do `t=`.
- **Piano tocável por teclado e leitor de tela.** As 61 teclas eram `<div>` sem papel, foco nem nome. Agora o piano é um grupo com uma só parada no Tab (roving tabindex): ← → andam por semitom (brancas e pretas), Home/End vão às pontas, PageUp/PageDown pulam uma oitava, Enter ou Espaço tocam enquanto apertados (sustain e pedal como no mouse). Cada tecla é um botão com nome em português ("Dó 4", "Ré bemol 4", grafia do tom atual) e `aria-pressed` quando soa; o foco aparece com contorno. As letras do computador seguem tocando e, fora do piano, as setas continuam transpondo.
- **Túnel: violão tocava como piano.** Os programas 25 e 26 do General MIDI (violão de náilon e de aço) não tinham som gravado e, com o timbre *piano*, caíam no piano — a intro do Enter Sandman soava como piano. Agora usam a guitarra limpa gravada.
- **Túnel: acorde longo de guitarra distorcida cortava.** As gravações têm ~3,1 s; um acorde de 4,15 s sumia antes da hora. Overdrive e distorção agora repetem o trecho estável em laço enquanto a nota dura (a mesma emenda dos outros instrumentos). Medido: o acorde de 7,8 s a 11,95 s segura até o fim.
- **Túnel: a caixa de muitos MIDIs de rock saía como rimshot.** A nota 40 era tocada como "aro e pele juntos", mas no General MIDI ela é a *caixa eletrônica* — uma caixa comum, e muito arquivo de rock (ex.: um Highway to Hell testado, 175 caixas na 40 contra 14 na 38) usa ela como caixa principal: todo contratempo saía com estalo de aro. Agora a 40 toca a caixa; o rimshot do app (tecla B e os exemplos) ganhou um código interno próprio, fora do GM, e não vai parar em arquivo exportado.
- **Túnel: o bumbo não soava como o das músicas.** A gravação é um bumbo de jazz: medido nas 3 camadas, fundamental em 84–86 Hz, 1–5% da energia abaixo de 80 Hz e nenhum clique de baqueta — a equalização do som *rock* só reforçava o que não existe. Agora, no *rock*, cada bumbo leva uma camada por baixo, como em estúdio: um soco grave (senoide de 120 → 52 Hz) e o clique (ruído em 3,5 kHz, ~12 ms), e o "bum" de 86 Hz da gravação é segurado. Simulando a soma: fundamental 52 Hz, energia abaixo de 80 Hz de 3% para 55% (com 44% de corpo em 80–250 Hz) e clique +7 dB. *natural* continua com a gravação pura.
- **Lissajous seguia o piano só com 2 teclas seguradas juntas** — com mouse ou toque, impossível, então a figura parecia parada. Agora segue as 2 últimas notas tocadas, igual às órbitas (segurar 2 continua valendo; o botão de intervalo da seção manda até a próxima nota).
- **Túnel: a análise de áudio não trava mais a tela.** A análise (FFT, 36 faixas, PCA) roda num Web Worker, com progresso na barra (`analisando… 42%`) e cancelamento ao escolher outra música. Numa gravação de 3 min, a maior trava da interface caiu de ~540 ms para ~20 ms. Arquivos acima de 100 MB são recusados com aviso. Sem Worker (página aberta por `file://`), cai na análise direta de antes. O núcleo foi para `tunel/audio-analysis.js` (sem DOM, testável no Node), com resultado idêntico ao anterior.
- **Testes e CI.** `node --test` roda os testes do leitor de MIDI e da análise de áudio, sem instalar nada; o workflow `testes` roda o mesmo em todo push e PR.
- **Documentação em dia.** README sai da v0.18, separa o núcleo sem dependências do que vem de fora (VexFlow, fontes, amostras de piano) e explica os testes; HANDOFF marcado como histórico; descrição da página sem a promessa de "zero dependências".
- **Celular: nada sobra pro lado.** Em 320 e 390 px a página tinha 397 px de largura (cabeçalho da série harmônica e a linha de presets). Cabeçalhos de seção e linhas de botões agora quebram a linha em tela estreita.
- **Celular: piano do tamanho do dedo.** Até 480 px o piano mostra 1 oitava (teclas de ~46 px em vez de ~15 px), até 760 px mostra 2; nessas telas a faixa visível acompanha a oitava escolhida em *8ª*. Em tela estreita o piano começa recolhido e abre no botão ou quando um exemplo toca (o botão agora informa `aria-expanded`). Desktop segue com 3 oitavas.
- **Celular: túnel com tocar e música sempre à vista.** Na barra de cima, ▶ e a escolha da música ficam grudados na esquerda e o resto rola por baixo deles, com um `›` na borda direita avisando que há mais controles.
- **MIDI respeita mudanças de andamento.** O leitor usava só o primeiro andamento do arquivo; ritardandos e trechos mais rápidos saíam no tempo errado. Agora os tempos passam pelo mapa de andamentos (o app segue tocando num andamento só, então as notas são convertidas para semínimas no andamento inicial e soam no tempo real; a grade de compassos segue o andamento inicial). Arquivos de andamento único saem idênticos.
- **MIDI respeita o pedal de sustentação (CC64).** Nota solta com o pedal abaixado dura até o pedal subir ou a mesma tecla ser tocada de novo, como no piano.
- **Ajuda e menu acessíveis pelo teclado.** Fechados, saem da ordem do Tab e do leitor de tela (`inert`, no lugar de `aria-hidden` com botões dentro). Abertos, são diálogos de verdade (`role="dialog"`, `aria-modal`): o foco entra na janela, o resto da página fica inerte e, ao fechar, o foco volta pra quem abriu. A página ganhou a região principal `<main>`.
- **MIDI com SysEx não desloca mais o tempo.** O leitor pulava o tamanho do SysEx contando errado (`p += vlq()` lia o cursor antes de `vlq()` avançá-lo), e as notas seguintes iam parar segundos adiante. Também passa a recusar cabeçalho truncado e divisão de tempo zero com mensagem clara, e lê até onde a trilha existe quando ela declara bytes a mais. Testes em `tests/midi-parse.test.js` (`node --test`).
- **Link com parâmetro malformado não trava mais a abertura.** `#t=%` derrubava a inicialização (URI malformed) e a página abria sem os botões de tônica; agora o parâmetro ruim é ignorado e o resto do link vale.
- **Nenhuma nota presa ao trocar de aba ou app.** Na página principal e no túnel ao vivo, perder o foco da janela solta as teclas e o pedal do teclado do computador (o modo sustentar e o pedal de um teclado MIDI de verdade seguem valendo).
- **Tab volta a navegar no túnel ao vivo.** A troca piano ⇄ bateria saiu do Tab e foi pra tecla à esquerda do 1 (` no teclado US, ' no ABNT2).
- **Túnel: fio sem degraus.** Cada nota é uma fita contínua com espessura variando ponto a ponto; o baixo (o fio mais grosso) mostrava blocos, sobretudo na vista viagem.
- **Teia não satura em música longa**: um polígono por troca de acorde (intensidade pela duração) e fios mais tênues quando há muitas notas.
- **Painéis ⚙ e ⤓ por cima do quadro da teia.**

### added (túnel)
- **Vista constelação ✶** (botão de vista, 5ª opção; `#view=constelacao`): sem eixo do tempo, a peça inteira se acumula no mesmo espaço 3D em órbita lenta. Cada nota é um ponto, a linha liga as notas em sequência (melodia pela voz de cima, baixo pela de baixo), os 4 últimos passos ficam grossos na cor da nota, as notas que soam brilham com nome e o que soa junto vira polígono preenchido. O passado apaga sem sumir. Inspirada no *Visual Model* de Lucio Arese (Paganini, Coltrane). Posição escolhida no ⚙ (`#pos=teoria|pca`):
  - **teoria**: hélice de altura (ângulo = nota, altura = oitava). Posição fixa, então a mesma escala desenha sempre a mesma figura.
  - **dados**: cromagrama de cada nota (a nota 3×, harmônicos 3 e 5, o que soa junto, um pouco da nota anterior da mesma voz) → PCA em 3 eixos sobre a música inteira. Rótulo com as coordenadas, legenda com a variação explicada por eixo. Ao vivo a PCA se refaz a cada ~0,7 s, sem trocar o sinal dos eixos, e os pontos deslizam até a posição nova. Trocar teoria ↔ dados também desliza.
- **Piano roll com memória** (tocando música): o que já soou continua descendo abaixo do teclado por 3 tempos, apagando. Ao vivo segue como antes.
- **Braço do violão com previsão** (tocando música): as próximas notas (até 2 tempos) aparecem como anéis que se fecham sobre a casa onde vão soar.
- **Acorde incompleto** (ao vivo): com 3+ notas, aceita o acorde com UMA nota faltando, desde que a fundamental soe, e avisa o que falta — `F A B` → `Bm7(♭5)/F`, `B F A · sem 3ª`. Sus e quinta pura não entram na tolerância. Sem acorde nenhum, o canto mostra `?`, as notas e o trítono, se houver.
- **Joyful a 140 bpm** (padrão do exemplo).
- **Grau com inversão** (estilo popular): o baixo entra no grau pelo intervalo a partir da fundamental — `C/E` → `I/3`, `C/G` → `I/5`, `G7/F` → `V7/7`, `Am/C` → `VIm/3`; baixo fora do acorde também (`C/D` → `I/9`).
- **Exemplo Joyful, Joyful, We Adore Thee** no seletor (melodia Hymn to Joy, Beethoven 1824; letra H. van Dyke 1907; domínio público): arranjo de hino próprio em Sol maior, 100 bpm, acordes sustentados, cadência IV–V7–I.
- **Exemplo Jingle Bells** no seletor (Pierpont, 1857, domínio público; arranjo próprio em 3 trilhas, 160 bpm, baixo alternado em oitava para não virar falsa inversão).
- **Prisma do acorde** (camada ⚙ `forma do acorde em 3D`, ligada por padrão): a forma do acorde esticada pelo tempo em que ele soa, pele translúcida na cor do acorde, torcida pelo giro do túnel, com uma seção a cada tempo; tríade vira prisma triangular, tétrade quadrangular.
- **Microfone ancorado no ataque**: a nota entra no instante do toque, não quando o detector confirma (atraso medido 281 ms → 20 ms); fim da nota 80 ms mais cedo.
- **Comparar violão × MIDI** (`⇄ comparar`, depois de gravar com o microfone): onda do áudio cru, ataques reais, notas MIDI e ligação ataque→nota na mesma linha do tempo; mede atraso e variação; toca original, MIDI ou os dois; versões deslocada e ancorada no ataque; baixa `.wav`.
- **Gravar e ouvir em piano** (modo ao vivo): `⏺ gravar trecho` captura o que você toca no violão (microfone), no teclado ou no MIDI; `▶ ouvir no piano` toca a gravação como MIDI no túnel com piano de verdade (amostras Salamander Grand Piano, CC-BY 3.0; sem rede, piano sintetizado); `⤓ .mid` baixa o arquivo. Estalos com menos de 70 ms saem. Novo seletor `timbre: sintético | piano` para todo o app do túnel.
- **Braço do violão** (aba no quadro do piano roll): afinação padrão, 15 trastes, digitação mais provável (janela de 4 trastes + cordas soltas, perto da pestana), outras posições como círculos vazios, clique toca no modo ao vivo. Mi maior, Dó maior e Sol maior saem nas formas abertas.
- **Piano roll e braço juntos** (liga/desliga independentes), **19 casas**, **trava de posição** (auto ou casa 1–15) e **guitarra MIDI** (1 canal por corda = corda exata). A forma do acorde sai das notas ouvidas: Dm aberto, pestana na 5ª ou forma de E na 10ª.
- **Afinador** (com o microfone): nota, Hz, régua de cents com verde/amarelo/vermelho e gráfico da altura nos últimos 5 s. Detector de uma nota só por autocorrelação (McLeod); voz sintética a +12 cents medida em +11,4.
- **Microfone** (🎤, no modo ao vivo): ouve piano, violão ou voz e desenha no túnel, aproximado. Energia por nota + soma de harmônicos, subtraindo só a parte esperada dos harmônicos (a oitava de cima que sobra é nota de verdade); espera o estalo do ataque passar; notas do microfone ficam mudas no app. Validado com violão sintético: Mi maior de 6 cordas e Dó maior de 5 cordas exatos.
- **Vista órbita** (⟳): a câmera dá a volta completa no sistema, por cima e por baixo do túnel.
- **Tocar ao vivo** (`🎹` no seletor, ou `tunel.html#aovivo`): o usuário toca e o túnel desenha na hora. Teclado do computador (A W S E D F T G Y H U J K, Z/X oitava, espaço = pedal), teclado MIDI de verdade via Web MIDI (força da nota e pedal) ou clique no piano roll. Acorde, grau e tom detectados enquanto toca; a teia se tece junto; o piano roll mostra as notas subindo; o improviso pode ser exportado como escultura.

### changed
- **Teclado do computador com 46 teclas brancas** (app e túnel): `1234567890-=` `qwertyuiop[]\` `asdfghjkl;'` `zxcvbnm,./`, do A1 ao C8, T continua no dó central; **Caps Lock ligado** ou Shift = pretas.
- **Túnel abre com o Prelúdio em Dó de Bach (BWV 846)**: um acorde arpejado por compasso, a progressão inteira aparece no eixo (`C · Dm7/C · G7/B · C · Am/C · D7/C · G/B · C7M/B…`). Für Elise e o exemplo curto continuam no seletor. MIDI do Mutopia Project, domínio público.
- **Entrada pelo topo do app**: `túnel do tempo ↗` ao lado de "como funciona", além do link na seção 11.
- **Forma do cone escolhível** (⚙, com `?` explicando cada uma): *ouvido* (igual a cada semitom, padrão, 4,5×), *Kepler* (r ∝ f^−2/3, a lei da seção 13, ≈ 28×) e *ar* (comprimento de onda: A0 = 12,5 m, C8 = 8 cm, 152×). Escala *piano inteiro* (A0–C8, padrão, para comparar esculturas) ou *ajustar à música*. Vale para túnel, teia e exportações.
- **Túnel mais suave: nada pontiagudo além dos acordes.** Fitas das notas com ponta em meia-lua (também onde são cortadas perto da câmera), contorno da melodia e fios da teia com ponta e junção redondas (inclusive no PNG/SVG exportados), tracejados com ponta redonda, notas e teclas do piano roll arredondadas, tubos do OBJ com ponta em meia-esfera. Os polígonos dos acordes mantêm os cantos vivos.
- **Seção 13 · órbitas — o intervalo como sistema solar.** Cada nota vira um planeta em volta da tônica: frequência = velocidade angular, raio pela 3ª lei de Kepler (r ∝ f^−2/3, a grave por fora). A linha entre os planetas, desenhada ao longo de um ciclo inteiro, forma a *rosa do intervalo*; os pontos marcam as p − q conjunções por ciclo. Razão exata (afinação justa) → rosa parada; temperamento igual → a rosa gira e volta à forma a cada batimento (mesma conta da seção 12, com câmera lenta acima de ~3 Hz). Segunda linha com ressonâncias reais pela razão medida dos períodos: Netuno·Plutão (3:2, quinta), Io·Europa (2:1, oitava), Júpiter·Saturno (≈ 5:2), Vênus·Terra (≈ 13:8, o pentagrama de Vênus; Fibonacci e φ no modal). Modal `?` com Kepler (*Harmonices Mundi*, 1619) e "mi-fá". Tocar 2 notas no piano, juntas ou em sequência, mostra o intervalo tocado.
- **Seção 14 · chladni — o som desenhado na areia.** Placa quadrada idealizada com 7 mil grãos: cada um leva um chute proporcional à vibração local e a areia se junta nas linhas nodais do modo (n,m)±. Aba *placa*: 18 modos pela frequência (f ∝ n² + m²: 1, 2, 4, 5, 8, 9… — inarmônica, sem o 3 e sem a quinta), a nota tocada no piano de baixo cai no modo mais próximo com o desvio em cents e a areia só se organiza em ressonância; `▶ varrer frequência` sobe uma senoide por quase 5 oitavas, parando em cada ressonância (46 s). Aba *intervalo* (didática): a razão p:q escolhe o modo (p,q). Movimento reduzido assenta a areia de uma vez. Modal `?` com Chladni (1787), Sophie Germain (1816) e Kirchhoff (1850). Primeira entrega das partículas adiadas da 28.6.

### fixed
- **Seções 13 e 14 respondem ao clique no piano**: valem as 2 últimas notas tocadas (na placa, a última), no piano de baixo e nos circulares; o botão de intervalo, céu ou modo clicado depois volta a mandar, e `CLEAR`/Esc esquece as notas. Fora de ressonância a placa lista as teclas que desenham.
- **Varredura da Chladni forma as figuras graves**: pausa em cada modo em vez de passar direto; nota tocada ou troca de tônica interrompe.

## [0.28.0] — 2026-11-21

### added
- **Intervalos melódicos e descendentes** (seção 12): três modos de ouvir, `▶ juntas` (harmônico), `▶ subindo ↑` e `▶ descendo ↓` (melódico, no tempo do console). Vale para as abas simples e compostas; no modo descendente a nota de baixo fica abaixo da tônica (C4 → F3) e as abas ganham `↑`/`↓`. A figura não muda (a razão é a mesma); mudam o rótulo, o som e o piano.
- **Metrônomo** no console de som: clique no tempo do `♩`, acento no 1º tempo, compasso 2/4 · 3/4 · 4/4, contador de tempo ao lado. Agendado no relógio do áudio (não atrasa com a página ocupada).
- **Créditos**: amostras do piano (Salamander Grand Piano · Alexander Holm · CC-BY 3.0), VexFlow (MIT) e o código (MIT). Referências ganham Lissajous/Bowditch, Heinichen e Rameau.

### changed
- **Seção 11 enxuta**: de 6 fileiras de botões para 2 (vista · notas por anel / teclas · rastro · luz). Ordem (cromática/quintas) e direção (grave na borda/no centro) viram ícones no canto do desenho; `⌫ rastro` só aparece com o rastro ligado. A fileira de 2 botões não ocupa mais 2/5 da largura.
- **O piano mostra tudo o que soa**: entram a tônica (seção 01), a série harmônica (parcial isolado, timbre e arpejo, na tecla mais próxima) e o lissajous (juntas ou nota a nota).
- **Escala da página**: largura máxima 840 → 1120 px, fonte-base 14 → 15 px, descrições 12,5 → 14 px, rótulos e abas maiores. Círculo e lissajous até 480 px, piano circular até 560 px; Tonnetz limitado a 760 px.
- Versão exibida: `v0.27.0` → `v0.28.0`.

### adiado
- **28.6 partículas e modo palco** passa para a v0.29.

## [0.27.0] — 2026-11-20

### added
- **Console de som** — uma faixa só, logo acima das teclas do piano, vale para a página inteira: `som` (piano · sintético), `♩` tempo 40–220 com `tap`, `A4` 415–466 Hz, afinação `igual`/`justa`, `vol` (ganho antes do limitador, salvo no navegador), modo do teclado (`livre`/`sustain`/`snap`), `tom` (transpor, `=tôn`) e `8ª`. No celular fica fechado em `⋯ console de som`, com o resumo do estado.
- **Chips só de leitura** nas seções 03, 06, 11 e 12 (`afinação igual · 12-TET · mudar no console do piano`): o clique abre o console no controle certo e destaca o grupo.
- **Hero** — piano circular de 3 oitavas girando devagar, nas cores da luz de cada nota. `toque uma nota` liga o som e toca um ii7–V7–I7M no piano (condução de vozes, tempo do console), acendendo as fatias e o piano de baixo; cada fatia toca a sua nota. Botão para pausar o giro.
- **Modo músico** (`?pro` no endereço): sem níveis, sem progresso e sem desafio do dia.
- **A4 no link compartilhado** (`a=442` quando ≠ 440).
- **Selos** `senoide · didático` (seção 02) e `figura em senoide · didático` (seção 12).

### changed
- **Primeira tela**: saem `SYS_AUDIO` e `doc · index.html`; o manual do topo vira uma frase de proposta. Barra do topo em português (`som desligado` / `som ligado`, botão `ligar som`, que some com o som ligado).
- Progresso e desafio do dia saem do topo e vão para o `≡ menu`.
- Boas-vindas não abrem mais sozinhas: ficam em `como funciona` e no `?` do hero.
- Tempo do console comanda padrões (1 nota por tempo), `play scale` (colcheias) e cadências (1 acorde a cada 2 tempos; antes era fixo em 0,95 s).
- A4 deixa de ser fixo: `tonicFreq`, `midiToFreq` e os nomes/cents da série harmônica seguem o diapasão do console.
- Saem os seletores duplicados: timbre (seção 11 e menu), temperamento (seções 03 e 12, menu) e BPM (seção 06).
- Textos de ajuda (boas-vindas, 01, 06, 11, piano, progresso) apontam para o console.
- Versão exibida: `v0.26.0` → `v0.27.0`.

### fixed
- **Acessibilidade**: foco visível (`:focus-visible`) em todos os controles; `prefers-reduced-motion` para o giro do hero, a vista 3D (começa parada), o lissajous (figura parada) e as rolagens suaves.
- Contraste: atalhos do teclado (eram 1,4:1) e oitava das teclas; laranja em texto pequeno passa a `--accent-deep` (info do lissajous, nota de cadência, intervalo detectado, parcial microtonal, nível 2, legenda do pentagrama).
- Legenda da seção 11 usava cores fixas e ficava errada no tema escuro.
- Pentagrama no tema escuro (fundo branco do VexFlow) agora segue o tema.

### rationale
Fase 2, etapa A do plano `docs/plano-v0.26-percepcao-de-valor.md` (itens 7, 8 e 10): o que muda a primeira impressão. Um lugar só para o som, uma primeira tela que toca em vez de explicar, e a base de acessibilidade.

## [0.26.0] — 2026-11-20

### added
- **Grafia por grau** — nos modos de 7 notas cada grau ganha a letra seguinte (dó menor = C D E♭ F G A♭ B♭, nunca D♯), em escala, campo harmônico, emprestados, dominantes secundárias, cadências, cifra detectada, círculo, tonnetz, piano circular e pentagrama. Tônica em tecla preta escolhe ♯/♭ pela grafia com menos acidentes (D♭ maior, C♯ menor); os botões de tônica mostram essa grafia. Pentatônicas, tom inteiro e diminuta seguem a letra do grau da escala-mãe; nelas, 𝄪/♭♭ e E♯/C♭ viram a nota simples. Fora da escala: grafia cromática relativa à tônica (♭2 ♭3 ♯4 ♭6 ♭7).
- **Cadências por função** — 16 cadências com qualidade fixa por acorde e versão maior/menor conforme a 3ª do modo: perfeita, imperfeita (V⁶), plagal, de engano, suspensiva, completa, ii-V-I, turnaround (I-vi-ii-V), doo-wop, axis, pop-alt, menor modal, dórica, mixolídia, andaluza (V maior), rock menor. Acorde fora do modo aparece como empréstimo no card. Tétrade usa a 7ª da função (V7, iim7, Imaj7, iiø7).
- **Condução de vozes** nas cadências: baixo perto de C3 e vozes de cima na inversão mais próxima do acorde anterior.
- **Detecção de acordes**: 6, m6, 7sus4, 6/9, 11, m11, 13, maj13.
- **Lissajous · quinta do lobo** — na afinação justa a razão vem das frequências reais (fração contínua até q ≤ 64): D–A em dó justo aparece como 40:27 (−21,5¢), com a explicação.
- **Bus master com limitador** (DynamicsCompressor, −6 dB, 20:1): acordes grandes no piano não clipam.

### changed
- **Piano de cauda é o timbre padrão**: pré-carrega ao ativar o áudio (sem rede, fica no sintetizado). Escolha manual no menu vence.
- Caudas naturais: piano solta com abafador de ~1,5 s em vez de cortar; synth do teclado decai (não sustenta como órgão); soltar nota usa `cancelAndHoldAtTime` (sem clique).
- `chordToRoman` compara raiz + conjunto de intervalos: Cm/C7/C+ não viram mais "I"; ø7 e m7♭5 são o mesmo acorde (cifra unificada em ø7). Desempate da detecção pelo baixo, raiz no modo e padrão mais comum (não favorece mais C).
- Intervalos pela grafia: 4ª aumentada ≠ 5ª diminuta, 10ª menor ≠ 9ª aumentada; torre de inversão mostra ♯5 no aumentado e ♭♭7 no dim7.
- Dominantes secundárias na caixa do alvo: V7/ii, V7/iv, V7/♭VI.
- **Numeração única**: chave e título de cada `?` = número da seção; jornada do welcome, `progresso`, modal do piano e README com as 12 seções na mesma ordem.
- Versão exibida no header: `v0.25.0` → `v0.26.0`.

### fixed
- **Lissajous**: a forma se repete a cada **1** batimento (o texto dizia q). Desenho `x = sin u`, `y = sin((p/q)u + φ(t))`, que sempre fecha; câmera lenta ×1/N acima de ~3 Hz. Temperado não "acha" mais razão falsa (2^(1/3) ≠ 63:50).
- Numerais romanos do campo apareciam em caixa-alta por CSS (iv virava IV).
- Aba "emprestados" listava também os acordes que já são do modo; V7/ii° aparecia nas dominantes secundárias.
- Textos de ajuda: L leva C à 5ª do Em; C→A♭ = PL; octatônico = PR; eixo da harmonia negativa entre 3m e 3M; parcial 13 ≈ +41¢ de A♭; 7º harmônico abaixo da 7m; nem toda fonte gera série harmônica (sinos, membranas, piano inarmônicos); Plomp-Levelt é sobre senoides; notas neutras do maqam; barbershop 4:5:6:7; Creep = iv menor; quíntade = 4 terças; sus2 ≠ add2; v° no frígio; lídio dominante e menor melódica na família certa; frígia dominante tem uma 2ª aumentada; 17 escalas; diminuta semitom-tom serve ao 7♭9; numerais romanos de Vogler/Weber; McCoy Tyner nas quartas; luz ≈ 2,05 (380–780 nm); piano de baixo tem 3 oitavas; saiu a piada Sklodowska.

### rationale
Fase 1 do plano `docs/plano-v0.26-percepcao-de-valor.md` (credibilidade): corrigir o que faria uma musicista profissional desconfiar do app no primeiro clique — grafia, harmonia, textos, som, a matemática do lissajous e a numeração.

## [0.25.0] — 2026-11-20

### added
- **Seção 11 · vista 3D** — o piano circular vira a *hélice de altura* (Drobisch/Shepard): cada tecla sobe conforme a nota fica mais aguda, uma volta por oitava. Velocidade de giro ajustável (−120…120 °/s; 0 para, negativo inverte), inclinação 0…88° (0° = idêntico ao 2D), arrastar gira, clique toca a tecla visível. Acordes, rastro, quintas e inversão funcionam igual.
- **Seção 11 · ordem · quintas (espiral de quintas)** — notas em volta pelo círculo das quintas: escala maior vira um arco contínuo, trítono no lado oposto, acordes compactos.
- **Seção 12 · lissajous · a forma de um intervalo** — duas notas como oscilações x/y: razão justa fecha a figura, temperamento faz girar no ritmo do batimento (|q·f₂ − p·f₁|). Intervalos simples e compostos (9ª, 10ª, 11ª, ♯11, 12ª, 13ª, 15ª); 2 notas seguradas no piano viram o intervalo exibido.
- **Tema escuro geral** — botão ◐ no topo e "tema" no menu; segue o sistema na 1ª visita e lembra a escolha.
- **Luz · espectro** — cada nota com a cor da sua luz (frequência dobrada até 400–800 THz: A4 × 2⁴⁰ ≈ 484 THz ≈ 620 nm; oitavas = mesma cor). No escuro, brilho e soma aditiva da luz (visual de espectrograma) no 2D, 3D, rastro e lissajous. Faixa "da nota à luz" + teoria (Newton, Castel, Scriabin, cromestesia — e a ressalva de que é analogia matemática).

### changed
- Rastro: memória 15 s / 60 s → **3 s / 5 s** (∞ mantido).
- Versão exibida no header: `v0.24.0` → `v0.25.0`.

### fixed
- Botões de intervalo sem caixa-alta forçada: `3m` (menor) ≠ `3M` (maior).
- Razões justas dos compostos simplificadas (9:4, não 18:8).

### rationale
A seção 11 provou que geometria ensina: a nota é o ângulo, a oitava é o raio. Esta versão empurra a ideia em três direções — a altura como terceira dimensão (3D), a consonância como vizinhança (quintas) e o intervalo como forma (lissajous) — e liga o som à luz pela mesma operação que define a oitava.

## [0.24.0] — 2026-11-19

### added
- **Seção 11 · piano circular** — as 88 teclas (A0 → C8) em anéis concêntricos: cada anel é uma oitava, cada fatia uma nota no mesmo ângulo (tônica no topo), então todas as oitavas de uma nota ficam alinhadas no mesmo raio. Click ou arraste (glissando) toca.
- **Cromático (12 por anel) ou notas do modo** (7 num diatônico, 5 numa pentatônica…) por anel.
- **Inverter** — grave na borda/agudo no centro ou grave no centro/agudo na borda.
- **Ligação do acorde** — notas soando juntas são ligadas (grave → agudo) num polígono, como os acordes do Tonnetz, e o nome do acorde aparece no centro. Cada tipo de acorde tem sempre a mesma forma, só girada.
- **Modo rastro** — teclas ocultas, cada ataque deixa um clique, um ponto que apaga devagar (15 s / 60 s / ∞) e uma linha até a nota anterior: a melodia desenha o próprio caminho.
- **Timbre global · piano de cauda** — no menu (`≡ → som · timbre`) e na seção 11: gravações do Salamander Grand Piano (Alexander Holm, CC-BY 3.0), uma a cada 3 semitons, carregadas sob demanda (~2 MB) e reafinadas respeitando afinação igual/justa. Vale pra notas, escalas, acordes, cadências, padrões, piano de baixo e círculo; série harmônica segue em senoides de propósito.
- **Transpositor** no piano de baixo — ±12 semitons (botões ou ←/→), `= tônica` põe a tônica na tecla T, oitava ±2 (botões ou ↑/↓).

### changed
- **Teclado do computador** — padrão dos pianos virtuais: `1 2 3 … 0 Q … P A … L Z … M` = as 36 teclas brancas do grave ao agudo (C2 → C7, T = C4), por posição física (QWERTY e ABNT2). `shift + tecla` = a preta à direita.
- **Sustain** saiu do shift e foi pra **barra de espaço** (pedal).
- O que é tocado no piano de baixo e nas outras seções também acende no piano circular.
- Versão exibida no header: `v0.23.2` → `v0.24.0`.

### fixed
- `highlightKey` restrito às teclas do piano de baixo (o seletor `[data-midi]` passaria a pegar a fatia do círculo).

### rationale
O piano linear esconde a equivalência de oitava; enrolado em anéis, ela vira geometria — a nota é o ângulo, a oitava é o raio. A partir daí o mesmo desenho serve pra ver acordes (formas que só giram entre tons) e melodias (o rastro). O timbre de piano e o teclado 1 → M aproximam o app de um instrumento de verdade.

## [0.23.2] — 2026-05-03

### added
- **Animação do pentagrama durante o play** — quando o usuário clica `play scale ↑`, cada nota acende em laranja vivo com pulso de escala (1.18×) sincronizado com o áudio (320ms por nota). Inclui a oitava ao final.
- **Animação ao clicar nota individual** — clicar uma célula da escala (ex: `D`) também faz a figura correspondente no pentagrama acender em laranja por 350ms.
- Helper `flashNotationNote(idx, ms)` — captura cor original (fill/stroke) das figuras, sobrescreve com `#e8451e`, aplica `transform: scale(1.18)` por 90ms, e restaura tudo após o tempo dado.
- `_scaleNoteEls` — cache global das referências `g.vf-stavenote` capturadas após cada `factory.draw()` no pentagrama, pra animar sem re-renderizar.

### rationale
Feedback do usuário foi cirúrgico: o pentagrama estático com tônica/característica em laranja já comunicava hierarquia, mas faltava o feedback dinâmico de "qual nota está soando agora". Sem isso, o pentagrama era um diagrama; com isso, vira instrumento — você lê e ouve sincronizados. É o mesmo efeito que a barra de tempo do Spotify mostrando posição da letra: o usuário não precisa pensar onde está, o sistema mostra.

## [0.23.1] — 2026-05-03

### added
- **Tônica em laranja-escuro** (`#c93a16`) e **nota característica em laranja** (`#e8451e`) no pentagrama — coerência visual com o resto do app, onde a tônica recebe o accent-deep e a nota característica recebe o accent regular em todas as outras seções.
- **Legenda do nome da nota** abaixo de cada figura no pentagrama (ex: D, E, F#, B♭) — permite que quem ainda não lê fluentemente notação consiga relacionar posição na pauta com nome da nota. Spelling segue a tonalidade (sharps default, flats em F/Bb/Eb/Ab/Db). Tônica e nota característica recebem label em **bold** + cor.

### changed
- Removida a *time signature* visual (`8/4`, `7/4` etc) do pentagrama — pedagogicamente irrelevante na escala didática e poluía visualmente. Voz interna ainda usa o time pra acomodar N notas.
- Hint do pentagrama atualizado: `escala ascendente · 1 oitava · clave de sol · tônica · nota característica` com legendinha colorida embutida explicando o código de cores.
- Versão exibida no header: `v0.23` → `v0.23.1`.

### rationale
Feedback do usuário foi certeiro em três pontos: (1) "notação simplificada" era redundante — pentagrama JÁ É a notação; (2) faltava o sistema de cores que o resto do app usa pra hierarquizar tônica vs característica vs demais; (3) sem nome da nota como legenda, o pentagrama virava decoração pra quem ainda não lê notação fluente. Os três ajustes transformam o pentagrama de "demonstração técnica" em ferramenta pedagógica integrada com o vocabulário visual do app.

## [0.23.0] — 2026-05-03

### added
- **Notação musical (VexFlow)** — botão "ver pentagrama" na seção Escala renderiza a escala atual em clave de sol como notação tradicional, ascendente em uma oitava. Time signature dinâmica (`N/4` onde N = quantidade de notas, pra acomodar pentatônicas, hexafônicas e octatônicas). Spelling de acidentes via sharps por padrão e flats pra tonalidades F/Bb/Eb/Ab/Db. Estado persistido em `localStorage.mscth.notation` — se ligar uma vez, fica ligado em retornos.
- **Desafio do dia (daily challenge)** — banner discreto abaixo da barra de progresso com uma combinação aleatória *determinística* de tônica + modo + cadência calculada a partir da data UTC do dia. Mesma data = mesmo desafio pra qualquer pessoa que abra o app. Botão "aplicar →" troca o estado pra a configuração sugerida e rola até a seção de cadências. Botão `×` dispensa pelo restante do dia (`localStorage.mscth.daily.dismissed.{seed}`).
- VexFlow 4.2.5 carregado via CDN com `defer`, sem bloquear o paint inicial. Função `renderScaleNotation()` faz polling (250ms) caso o script ainda não tenha terminado de carregar.
- Helper `spellNoteForVF(chrom)` — spelling enharmônico simplificado baseado no contexto da tônica.
- Função `dailyChallenge()` — RNG determinístico (LCG simples) sobre seed = `floor(Date.now() / 86400000)`, gerando 3 índices independentes (tônica, modo, cadência).
- CSS dedicado pra `.notation-toggle`, `.notation-wrap`, `.daily-banner` (com responsivo mobile).

### changed
- `renderAll()` agora chama `renderScaleNotation()` antes do `writeHashFromState()` — pentagrama fica em sync com qualquer mudança de estado.
- Init order: `renderDailyBanner()` roda após o primeiro `renderAll()` e antes do welcome modal.
- Versão exibida no header: `v0.22` → `v0.23`.

### rationale
Educadores e alunos de música têm a notação tradicional como vocabulário primário — sem pentagrama, o app fica útil mas com pegada "tech demo" em vez de "ferramenta pedagógica". A escolha de carregar VexFlow via CDN com `defer` quebra parcialmente o princípio "zero dependências em runtime", mas o trade-off é claro: ~250KB bem cacheados em troca de relevância pedagógica multiplicada pra o público-alvo. Se o usuário não abrir o pentagrama, o custo é praticamente zero (load assíncrono, não bloqueia).

O desafio do dia resolve o problema de retenção: hoje, depois de explorar o app uma ou duas vezes, não há gancho pra voltar. Com um prompt diário determinístico, o usuário tem motivo pra abrir de novo amanhã ("o que vai cair hoje?"). Determinístico significa: um professor pode dizer "abra o `mscth` hoje e me mostre o desafio do dia" sabendo que o aluno verá o mesmo prompt — isso transforma o app em rotina compartilhada.

## [0.22.0] — 2026-05-03

### added
- **URL hash state (deep linking)** — o estado essencial do app (tônica, modo, voicing, inversão, temperamento) agora vive na URL via fragment `#`. Compartilhar `https://adventurelabsbrasil.github.io/mscth/#t=D&m=dorian&v=ninth&i=2&u=just` abre direto em D dórico, voicing de 9ª, 2ª inversão, justa entonação. Antes, todo link abria sempre em C jônio padrão.
- **Botão "copiar link desta configuração"** no rodapé do drawer (`≡ menu`) — copia a URL atual (com hash sincronizado) pro clipboard. Feedback visual `copiado ✓` por 1.6s. Funciona via `navigator.clipboard.writeText` com fallback `execCommand('copy')` pra navegadores antigos.
- **Listener `hashchange`** — se o usuário colar uma nova URL com hash diferente (ou usar voltar/avançar do browser entre estados), o app re-aplica o estado e re-renderiza automaticamente.
- Funções `readHash()`, `applyHashToState()`, `writeHashFromState()` — leem/aplicam/escrevem o estado em `window.location.hash` usando `history.replaceState` (não polui histórico do navegador).

### changed
- `renderAll()` agora chama `writeHashFromState()` no fim — todo update de estado mantém URL sincronizada automaticamente.
- Init order: `applyHashToState()` roda **antes** do primeiro `renderAll()`, pra que o estado vindo da URL seja respeitado já no primeiro paint.
- Versão exibida no header: `v0.21` → `v0.22`.

### rationale
Combina perfeitamente com a feature anterior (Open Graph): o link compartilhado em rede social agora pode abrir direto numa configuração específica + capa rica. "Ouve esse Cmaj9 em lídio: [link]" passa de utopia pra ação de um clique. Educacionalmente, professores e alunos podem trocar links como exemplos auto-suficientes. Pedagogicamente, é a diferença entre apontar pro app e apontar pro <em>conceito</em> dentro do app.

A escolha de hash em vez de query string preserva a experiência de SPA estática (GitHub Pages) sem reload, e mantém compatibilidade total: URLs sem hash continuam funcionando exatamente como antes (C jônio padrão).

## [0.21.0] — 2026-05-03

### added
- **Open Graph + Twitter meta tags** — quando o link do `mscth` for compartilhado em Twitter, WhatsApp, Discord, Slack, Telegram etc., o preview agora mostra título, descrição e imagem dedicada (`og.png` 1200×630). Antes não havia preview, e o link aparecia "vazio" nas redes.
- **`og.png`** — capa de compartilhamento gerada via headless Chrome a partir de `og-source.html`. Identidade visual: preto + cream + accent laranja, com mini-Tonnetz hexagonal no lado direito como assinatura visual do projeto.
- **`favicon.svg`** — ícone vetorial mostrando triângulo de Tonnetz preto-com-laranja sobre fundo escuro.
- **`og-source.html`** — fonte HTML usada pra gerar a capa (versionada no repo pra reproduzibilidade).
- Meta tags adicionais: `description`, `author`, `keywords`, `theme-color`, `canonical`, `og:locale=pt_BR`.

### changed
- Versão exibida no header: `v0.20` → `v0.21`.

### rationale
Com o app já público e tendo passado pelo onboarding modal e pelas transformações neo-Riemann, o gargalo virou distribuição: compartilhar o link em rede social ou messenger não mostrava nada. Open Graph + Twitter Cards é o investimento mais barato e mais alavancado pra resolver isso. A capa visualmente carrega o conceito (Tonnetz como geometria da harmonia) já no preview, antes de o usuário sequer abrir o link.

## [0.20.0] — 2026-05-03

### added
- **Transformações neo-Riemann (P, L, R) no Tonnetz** — três botões abaixo da rede tonal aplicam as operações canônicas de Riemann/Lewin/Cohn ao último acorde clicado. **P** (parallel) troca a 3ª, **L** (leading-tone) desliza fundamental ou 5ª por semitom, **R** (relative) faz maior↔menor relativo. Cada operação é uma reflexão geométrica através de uma aresta do triângulo no Tonnetz.
- **Animação de seta na transformação** — ao aplicar P, L ou R, uma seta laranja com a letra da transformação anima do centróide do triângulo de origem ao de destino, com fade de ~1.1s.
- **Estado `nrCurrent`** — captura o último triângulo clicado no Tonnetz (col, row, type, name) e habilita os botões P/L/R. Mostra o nome do acorde atual ao lado dos botões. Reset automático ao re-renderizar o Tonnetz (ex: troca de tônica).
- **Modal `nr`** — explica P/L/R com ciclos hexatônico (P-L) e octatônico (L-R), princípio da parsimônia (voice leading suave), e referências (Riemann, Lewin, Cohn, Tymoczko, Collier, harmonia negativa).
- Refatoração do click handler do Tonnetz: lógica de tocar acorde + label + log foi extraída pra `nrPlayTri(col, row, type)` — uma fonte de verdade consumida tanto pelo clique direto quanto pelas transformações P/L/R.
- Helpers `tonRootChrom(col, row, type)` e `tonTriPts(col, row, type)` — abstraem a matemática de fundamental e vértices dos triângulos do Tonnetz.

### changed
- Polígonos do Tonnetz agora carregam `data-col` e `data-row` para localização programática durante transformações.
- Versão exibida no header: `v0.19` → `v0.20`.

### rationale
O Tonnetz já estava no app como visualização passiva de relações harmônicas — mas a maior parte do interesse teórico em redes tonais é justamente como elas tornam transformações cromáticas <em>geometricamente intuitivas</em>. P, L e R são as três operações fundamentais da teoria neo-Riemann, e cada uma corresponde a uma reflexão através de uma das arestas do triângulo do acorde. Visualizar isso como movimento literal — clicar `C`, depois `L`, e ver a seta animar pra `Em` — transforma o Tonnetz de figura ilustrativa em ferramenta de exploração harmônica.

A escolha de animar com seta + letra (em vez de só fazer o triângulo de destino piscar) torna o tipo de transformação aplicada visualmente legível mesmo pra quem não conhece a teoria — e abre porta pra futuros ciclos automatizados (P-L sequence pra hexatônico, L-R pra octatônico).

## [0.19.0] — 2026-05-02

### added
- **Modal de boas-vindas no primeiro acesso** — overlay automático na primeira visita explicando o que é o `mscth`, como ativar áudio, como interagir, como usar o `?` em cada seção, e como funciona o marcador de progresso. Usa `localStorage.mscth.onboarded.v1` pra mostrar uma única vez.
- **Tour da jornada pedagógica** — bloco com as 10 seções em ordem (tônica → tonnetz) dentro do modal de boas-vindas, com sugestão de fluxo pra iniciantes vs quem já sabe teoria.
- **Botão `?` no header** — ao lado da versão, reabre o modal de boas-vindas a qualquer momento (caso o usuário queira revisitar a introdução).
- Estilos `.welcome-cards`, `.welcome-journey`, `.welcome-cta`, `.meta-intro-btn` — componentes específicos do onboarding, integrados ao sistema de modais existente.

### changed
- Versão exibida no header: `v0.18` → `v0.19`.
- `MODAL_DOCS` ganha entrada `welcome` no topo do objeto, reutilizando o sistema de `openModal/closeModal` existente.

### rationale
A pergunta implícita era: "o que faz uma pessoa que abre o app pela primeira vez entender o que está vendo?" — sem onboarding, o usuário caía direto em 10 seções densas sem contexto. A solução escolhida (modal único de boas-vindas + flag em `localStorage`) preserva o espírito single-file do projeto sem fragmentar em landing page separada. O botão `?` no header garante reentrada quando o usuário quer revisitar a explicação.

## [0.18.0] — 2026-05-02

### added
- **Display de intervalo distinguindo 2ª de 9ª** — quando ambas as notas tocadas têm MIDI conhecido (ex: piano físico), o cálculo agora considera a oitava real. Tocar `C4` e `D5` mostra `9 · 9ª maior · 14 semitons ↑`, enquanto `C4` e `D4` mostra `2M · 2ª maior · 2 semitons ↑`. Antes, ambos os casos eram identificados igualmente como "2M"
- Função `compoundIntervalDescription(absSemitones)` com vocabulário estendido: 9m, 9M, #9, 10M, 11J, #11, 12J, ♭13, 13M, 14m, 14M, 15 (2 oitavas)
- **Quíntades (acordes com 9ª)** no campo harmônico — terceira opção no toggle de voicing além de tríade e tétrade. Empilha 5 terças sobre cada grau, formando `Cmaj9`, `Dm9`, `G9`, `Em7♭9`, `Bø9`, etc. Inversões expandidas até 4ª (5 inversões disponíveis)
- Lógica de naming para 9ªs em `chordOfDegree`: detecta automaticamente 9M, 9m e #9 conforme o modo, gerando os sufixos cifrados corretos (`maj9`, `9`, `m9`, `7♭9`, `7♯9`, `m(maj9)`, `°9`, `ø9`)
- Padrões adicionais de identificação de acordes no piano físico: `add9`, `m(add9)`, `7♭9`, `7♯9` (acorde do Hendrix), `m9♭5`, `°9`
- **Sub-seção "intervalos compostos"** dentro do campo harmônico — três cards comparativos (2ª↔9ª, 4ª↔11ª, 6ª↔13ª) com botões para ouvir cada lado isoladamente, e botão extra para ouvir o acorde completo (Cadd9, Cm11, C13). Cada card explica a diferença sonora e referências culturais

### changed
- Modal '05' (campo harmônico) ganha seção dedicada explicando 9ª vs 2ª, com referências (Bill Evans, Tom Jobim, Stevie Wonder, Bacharach, Beatles, Police), explicação da escolha cifrada (`add9` vs `sus2`), e ponteiro para a nova sub-seção comparativa
- `renderInversions` suporta até 4ª inversão quando voicing é ninth (5 notas → 5 estados de inversão possíveis)
- Hint do campo harmônico mostra "quíntade (com 9ª)" quando o voicing está ativo
- Estado base do `lastTonalNote` agora carrega MIDI quando disponível, permitindo que o cálculo de intervalo distinga oitavas

### rationale
A pergunta do usuário ("qual diferença entre 2ª e 9ª?") expôs uma limitação real do display de intervalo: ele estava usando `% 12` em todas as situações, ignorando oitavas. A correção é semântica — quando o sistema sabe a altura real (piano físico), respeita; quando só temos pitch class (cliques nas seções), continua mostrando o cálculo modular.

A adição das quíntades responde à demanda implícita: não basta explicar a diferença, é preciso ouvir e tocar com a 9ª de fato. Acordes como `Cmaj9`, `Dm9`, `G9` formam o vocabulário harmônico de jazz, bossa e pop sofisticado — e estavam ausentes do app.

A sub-seção comparativa é puramente pedagógica: três pares de botões A/B onde o usuário pode alternar a mesma nota em registros diferentes e perceber sonoramente o que muda. É a tradução do conceito teórico em experiência auditiva imediata.

## [0.17.0] — 2026-05-02

### added
- **Tétrades no Tonnetz** — toggle no topo da seção 10 alterna entre modo *tríades* (default) e *tétrades (com 7ª)*. Quando ativo:
  - Cada triângulo ganha overlay tracejado conectando o centróide à posição da 7ª no Tonnetz
  - Tríades maiores → 7M (formando `maj7`) com tracejado laranja
  - Tríades menores → 7m (formando `m7`) com tracejado preto
  - Marcador circular pequeno na posição da 7ª
  - Opacidade da linha sinaliza se o acorde está no modo (opaco) ou fora (pálido)
  - Ao clicar nesse modo, o som tocado é a tétrade completa (4 notas), e o nome do acorde inclui o sufixo (`Cmaj7`, `Am7`)
- **Nome do acorde flutuando dentro do triângulo** ao tocar — label SVG com fundo escuro arredondado e borda laranja aparece no centróide do triângulo, com fade-out após 1.2s
- **Display de intervalo entre notas tocadas** — nova linha no painel do piano (`kb-interval`):
  - Mostra distância em semitons + nome (ex: "C → G · **5J** 5ª justa (7 semitons ↑ ou 5 ↓)")
  - Atualizado a cada nota/acorde tocado em qualquer seção (escala, campo, círculo, Tonnetz, piano físico)
  - Janela de 8 segundos: depois disso, considera-se nova primeira nota
  - Mostra direção ascendente curta + descendente complementar (deixa o usuário escolher como interpretar)
- Função `intervalDescription(semitones)` retorna nome longo, abreviação, direção e oitavas extra
- Função `logTonalNote(chrom, name)` mantém estado da última nota e calcula intervalo
- Função `showTonnetzLabel(text, cx, cy)` cria label SVG flutuante temporária no centróide

### changed
- Modal `07` (Tonnetz) expandido com explicação detalhada do overlay de 7ªs e do clique-pra-ver-nome, incluindo nota matemática sobre a limitação do Tonnetz triangular para tétrades (Tymoczko propôs 4D)
- Legenda do Tonnetz ganha segunda linha que aparece apenas no modo tétrades, explicando o overlay
- Camada `seventhLayer` adicionada à hierarquia SVG entre `triLayer` e `nodeLayer`

### rationale
A pergunta do usuário tocou três pontos do mesmo problema: como aumentar a densidade informacional do Tonnetz sem comprometer sua clareza geométrica.

(1) Tétrades no Tonnetz é matematicamente delicado — o Tonnetz original é estritamente para tríades, porque 4 notas não fecham num triângulo. A solução adotada (overlay sobreposto à tríade base) preserva a geometria triangular canônica enquanto adiciona a informação da 7ª como anotação posicional. Geometricamente correto: a 7M cai exatamente em `(+1 quinta, +1 terça maior)` do root; a 7m em `(+2 quintas, −1 terça maior)`.

(2) Nome do acorde dentro do triângulo era um pedido natural — visualmente discreto antes, agora explicito. O fade-out automático evita poluir a visualização permanentemente.

(3) Display de intervalo é a peça pedagógica mais útil — quando o aluno toca duas notas em sequência, ele agora **vê** que de C pra G é uma 5J, ou que de E pra C é uma 6m subindo / 3M descendo. Esse feedback transforma click intuitivo em conhecimento articulado.

## [0.16.0] — 2026-05-02

### added
- Instagram handles nos créditos do rodapé:
  - `@ribasrodrigo91` (autor)
  - `@adventurelabsbrasil` (organização)
- README atualizado com mesma informação

### context
Em paralelo, durante a sessão o usuário compartilhou referências visuais sobre teoria musical — Knight's tour em grid 8×8, grafo de transformações neo-Riemannianas (P-L-R), Tonnetz dobrado em torus topológico, visualizadores interativos de tríades, "Music Theory Tree" circular. Todas reforçam o roadmap já existente, particularmente o passo neo-Riemann + harmonia negativa que continua como candidato natural para próxima versão maior.

## [0.15.0] — 2026-05-02

### added
- **Piano expandido para 3 oitavas** — agora vai de C4 (MIDI 60) até B6 (MIDI 95). Antes eram 2 oitavas (C4-B5)
- Indicador de oitava (subscript `4`, `5`, `6`) ao lado da letra `C` em cada oitava do teclado, ajudando orientação visual
- `pianoEchoMidiList(midiList, durationMs)` — função interna que mapeia MIDI absoluto pra teclas (com fallback se MIDI fora do range)

### changed
- **`pianoEchoChord` agora respeita oitavas reais dos intervals** — antes, ao tocar um acorde como A7 (intervals `[9,13,16,19]`), o algoritmo fazia `% 12` em cada nota, criando colisões: A4 + C#4 + E4 + G4 caíam todos na mesma oitava e se sobrepunham. Agora distribui corretamente em A4, C#5, E5, G5 — quatro teclas distintas
- Aplica-se especialmente para tétrades em estado fundamental (que se estendem além de 12 semitons) e dominantes secundárias (que partem de pitch classes mais altos)
- **Mapeamento QWERTY redesenhado** com 2 oitavas no teclado físico:
  - Fileira inferior `Z X C V B N M ,` = oitava 4 brancas; `S D G H J` = pretas da oitava 4
  - Fileira superior `Q W E R T Y U I` = oitava 5 brancas; `2 3 5 6 7` = pretas da oitava 5
  - Antes só uma oitava completa estava mapeada; agora duas em paralelo
- Modal `kb` atualizado com novo layout de atalhos
- Hint inline do piano atualizado: "qwerty: ZXCV (oitava grave) · QWER (aguda) · shift = sustain"
- Adicionada `transition: background 0.05s` nas teclas pra eco mais fluido visualmente

### fixed
- Bug onde notas mais agudas de acordes (ex: A7, B7 como dominantes secundárias) "rebobinavam" pra primeira oitava do piano causando notas que deveriam ser distintas a colidirem na mesma tecla
- O eco de tétrades em estado fundamental agora mostra fundamental + 3M + 5J + 7m em quatro teclas separadas

### rationale
O usuário observou que dominantes secundárias como A7 e B7 estavam aparentemente "pegando notas mais agudas" que deveriam — diagnóstico correto. O algoritmo anterior do `pianoEchoChord` pulverizava tudo em pitch classes (`% 12`), perdendo a oitava real. Com 3 oitavas no piano, agora há espaço pra distribuir cada nota em sua oitava natural sem colisões. Tétrades acima da 4ª oitava (ex: B°7 estendido) caem na oitava 5 ou 6 conforme apropriado.

## [0.14.0] — 2026-05-02

### added
- **Empréstimos modais (modal interchange)** na seção 07 — tab "emprestados ◯" mostra acordes do modo paralelo (mesmo tonic, modo oposto). Em C jônio aparecem `Cm`, `D°`, `E♭`, `Fm`, `Gm`, `A♭`, `B♭` — vocabulário pop/jazz/cinema. Marcador visual: borda inferior magenta sutil
- **Dominantes secundárias (acordes de preparação)** na seção 07 — tab "dominantes 2ª ⇒" mostra V7 apontando para cada grau diatônico (V7/V, V7/vi, etc.). Cada card exibe "→ alvo" indicando para onde resolve. Marcador visual: borda tracejada laranja
- **Visualização de inversões em torre** — clique em qualquer acorde diatônico para ver o empilhamento vertical das notas. Mostra fundamental, terça, quinta, sétima, com baixo destacado em preto e cada intervalo rotulado (1ª, 3M, 5J etc.). A torre se reorganiza ao trocar inversão no menu lateral
- Sub-seção `inversion-stack` com explicação semântica
- Função `chordFromScale(intervals, degreeIdx, voicing)` reutilizável para qualquer escala
- Função `getParallelScale()` retorna escala paralela do modo atual
- Função `getBorrowedChords()` filtra apenas acordes não-diatônicos
- Função `getSecondaryDominants()` gera os V7/X de cada grau não-diminuto
- Modal '05' expandido com seções dedicadas: formação, inversões com torre visual, empréstimos modais com referências culturais (Beatles, Radiohead, Coldplay, Hans Zimmer), dominantes secundárias (Bach, Bacharach, Jobim)

### changed
- **UX da seção 02 (série harmônica)**: parágrafo explicativo curto inline esclarecendo o que é "incluir parciais" e como funciona a síntese aditiva. Coluna renomeada de "incluir" para "+/− timbre". Quadrado de toggle redesenhado: maior (22×22), com transição visual clara (ponto preto cresce do centro), borda mais espessa
- **UX do botão init audio**: copy mais claro ("▶ ativar áudio" em vez de "init audio"), mensagens em português ("clique em 'ativar' para começar", "áudio ativo · pronto pra tocar")
- Classe CSS `.sec-desc` introduzida para textos explicativos curtos inline (entre sec-head e conteúdo)
- Hint do voicing agora aparece corretamente quando trocar de tab (renderChords sincronizado)

### rationale
Pedido do usuário para esclarecer "INIT AUDIO" e "INCLUIR" foi tratado em todos os pontos onde o copy era opaco. Empréstimos modais e dominantes secundárias completam o vocabulário harmônico funcional clássico — o aluno agora vê toda a paleta disponível: nativos do modo + emprestados do paralelo + preparações cromáticas. Visualização de torre torna o conceito abstrato de "inversão" geometricamente intuitivo.

## [0.13.0] — 2026-05-02

### added
- **Piano-eco cross-section** — quando você toca uma nota ou acorde em qualquer seção (escala, campo harmônico, círculo, Tonnetz, cadências, padrões, play scale ↑), as teclas correspondentes do piano se acendem com classe `kb-echo` (mais sutil que `active`)
- Função `pianoEcho(pcs, durationMs)` para acendimento individual de notas
- Função `pianoEchoChord(intervals, durationMs)` para acordes com conversão automática de intervalos para pitch classes
- **Toggle de exibição de frequências em Hz** no menu lateral (`≡ menu`) — mostra o valor exato em Hertz de cada nota da escala, calculado pelo temperamento atual (12-TET ou 5-limit). Útil para comparar afinação igual vs justa entonação visualmente, e como referência absoluta de altura

### changed
- Cross-section sync agora é bidirecional: piano → seções (já existia) e seções → piano (novo)
- `renderScale` adaptado para mostrar Hz e cents na mesma linha quando ambos ativos

### rationale
Faltava o feedback visual no piano quando o usuário interagia com outras seções. A página tem agora simetria bidirecional total: você toca uma nota em qualquer lugar, ela aparece em todos os outros lugares (escala, campo, círculo, Tonnetz, série harmônica) e nas teclas do piano. O sistema se mostra como rede de representações da mesma estrutura subjacente.

## [0.12.0] — 2026-05-02

### added
- **Sistema de progresso pessoal** — quatro níveis por seção: `○` (não vi), `◔` (explorei), `◕` (entendi), `●` (domino)
- **Barra de progresso global** sticky no topo, em porcentagem
- **Persistência via localStorage** — progresso preservado entre sessões
- **Botão de reset** com confirmação
- Modal `progress` explicando ordem pedagógica e sistema de níveis
- Cada seção ganha botão circular ao lado do `?` para ciclar entre níveis
- Seções nível ● (domino) ganham faixa lateral laranja como marcador visual

### changed
- **Reordenação pedagógica** das 10 seções — do concreto ao abstrato, do isolado ao integrado:
  1. tônica
  2. série harmônica · timbre (movida do último para o segundo)
  3. escala (era 04)
  4. modo (era 02)
  5. caráter do modo (era 03)
  6. padrões melódicos (era 08)
  7. campo harmônico (era 05)
  8. cadências (era 09)
  9. círculo das quintas (era 06)
  10. tonnetz · rede tonal (era 07)
- Cada `<section>` ganha `data-section-id` para identificação estável independente da ordem visual
- `data-help` mantém referências antigas (01-10) para preservar conteúdo dos modais sem refator
- Lede do header reescrito explicando ordem de aprendizado e níveis

### rationale
A página acumulou 10 seções densas. A ordem antiga era topológica (agrupamento conceitual). A nova é temporal-cognitiva — cada seção é pré-requisito da seguinte. Tônica → série harmônica explica *por que* há notas → escala é sequência de notas → modo é escala com tônica → caráter interpreta o modo → padrões internalizam → campo harmônico empilha terças → cadências sequenciam acordes → círculo de quintas relaciona tonalidades → Tonnetz formaliza geometricamente. O sistema de níveis evita gamificação compulsória (sem badges, sem streak) — apenas auto-avaliação reflexiva.

## [0.11.0] — 2026-05-02

### added
- **Sincronização cross-section** — quando piano toca uma nota, a página inteira acende em laranja:
  - célula da nota na escala (seção 04)
  - acordes cuja fundamental é tocada (seção 05)
  - nodes externos e internos no círculo de quintas (seção 06)
  - nodes no Tonnetz (seção 07)
  - linhas correspondentes na tabela de série harmônica (seção 10)
- **Nodes do Tonnetz clicáveis** — agora tocam a nota isolada (antes só os triângulos eram clicáveis para acordes)
- **Sistema de cores semânticas** com toggle no menu lateral:
  - **off** — paleta minimalista padrão
  - **distância tonal** — gradiente verde→amarelo→magenta baseado em quintas no círculo de quintas
  - **dissonância** — gradiente baseado em Plomp-Levelt (1965), psicoacústica pura
- 8 variáveis CSS de paleta semântica (`--consonant-1`, `--neutral-1`, `--tense-1` etc)
- `data-pc` adicionado a todos os nodes SVG para suportar cross-section highlighting
- `data-tone` em células de escala e campo harmônico
- Modal `kb` expandido cobrindo cores e cross-section sincronization

### changed
- `.t-node` deixa de ser `pointer-events:none` e ganha cursor pointer + hover effect
- `applyColorTints` separado de `applyColorTintsAndRerenderSvgs` para evitar recursão
- `kbStartNote`, `kbStopNote` e `kbClearAll` agora chamam `syncCrossSectionHighlights`
- Animação `kbPulse` 0.6s alternada para indicar notas ativas em outras seções

## [0.10.0] — 2026-05-02

### added
- **Piano interativo sticky** no rodapé — 2 oitavas (C4-B5), teclas brancas e pretas
- **Identificação de acordes em tempo real** — exibe nome (`Cmaj7/E`), inversão, qualidade, e numeral romano se for grau do campo harmônico
- **Mapeamento QWERTY** — `A S D F G H J K` para brancas, `W E T Y U` para pretas, oitava 2 em `Z X C V B N M ,`
- **Três modos de operação**: livre (default), sustain (acumula notas), snap ao modo (só permite notas do modo)
- **Atalhos**: Shift = sustain temporário, ESC = clear, ↑/↓ = transpor oitava
- **Destaques visuais** — teclas da escala marcadas (in-mode), tônica destacada, triângulos do Tonnetz acendem para tríades reconhecidas
- **Toggle de colapso** — botão `▾ piano` permite recolher para liberar espaço
- Modal de ajuda dedicado explicando uso, atalhos, e casos de exemplo

### changed
- Lede do header atualizado mencionando o piano
- `data-root` e `data-type` adicionados aos polígonos do Tonnetz para suportar destaque por acorde detectado
- Tonnetz ganha estilo `.kb-detected` (stroke laranja tracejado) diferenciado de `.playing` (preenchimento sólido)

## [0.9.0] — 2026-05-01

### added
- **Seção 10 · série harmônica + timbre** — 16 parciais clicáveis com nota, frequência, cents off (12-TET) e flag de microtonalidade (parciais 7, 11, 13, 14)
- Síntese aditiva — toggles individuais por parcial + presets (senoide, quadrada, serra, órgão, tudo)
- Player da série em arpejo ascendente
- Modal `?` com explicação completa: Fourier, Helmholtz, parciais 4-5-6 = acorde maior natural, microtonalidade do blues e maqamat
- Footer reorganizado em 3 blocos: categorias, referências, créditos
- Créditos: Rodrigo Ribas, Adventure Labs, contato@adventurelabs.com.br

### changed
- Projeto renomeado de `modos / campos harmônicos` para **`mscth`** com tagline `modos · campos · cadências · timbre`
- Filename `music_theory.html` → `index.html`
- Title `<title>` da página atualizado

## [0.8.0] — sessão anterior

### added
- **Seção 09 · cadências** — 13 progressões canônicas em 4 grupos:
  - clássicas: V-I, IV-I, V-vi, I-V, I-IV-V-I
  - jazz: ii-V-I, I-vi-ii-V (rhythm changes)
  - pop: I-vi-IV-V (doo-wop), I-V-vi-IV (axis), vi-IV-I-V
  - modal: i-iv-v-i, i-♭VII-♭VI-V (andaluza), i-♭VII-♭VI-♭VII (rock min)
- Cada cadência aplicada dinamicamente ao modo atual
- Modal `?` profundo cobrindo função expressiva de cada cadência

### changed
- Modal '05' (campo harmônico) expandido com formação completa de acordes — 4 tríades por intervalos empilhados (4+3, 3+4, 3+3, 4+4) e 6 tétrades canônicas
- Removido o botão `play cadence` da seção 04 (agora dedicada na seção 09)

## [0.7.0] — sessão anterior

### added
- **Seção 08 · padrões melódicos** — ascendente, descendente, ida-e-volta, terças, quartas, tetracordes
- BPM ajustável (60/90/120/160) + 1 ou 2 oitavas
- Visualização da nota tocando em tempo real (na escala e no display de padrões)
- Modal `?` com referências históricas: Coltrane, melódica menor tradicional vs jazz minor moderna

## [0.6.0] — sessão anterior

### added
- **Drawer lateral** (`≡ menu`) com todos os controles duplicados — tônica, categoria, modo, temperamento, voicing, inversão. Acesso rápido sem rolar a tela
- **Modais explicativos** (botão `?`) em cada seção 01-07, com profundidade teórica em pt-br
- **Círculo das quintas com 2 níveis** — anel externo (12 tons maiores) + anel interno (12 relativos menores), nodes clicáveis
- **Voicing toggle** — tríade (1·3·5) ou tétrade (1·3·5·7)
- **Inversões** — fundamental, 1ª, 2ª, 3ª (com display de slash chord, ex: `Cmaj7/E`)
- ESC fecha modal e drawer

### changed
- Numerais romanos do campo harmônico recalculados com prefix `♭`/`#` baseado em desvio da escala maior
- `chordOfDegree(deg, overrideInv)` aceita parâmetro de inversão para uso em cadências (sempre fundamental)

## [0.5.0] — sessão anterior

### added
- **5 categorias de modos** com 16 escalas totais:
  - gregos (7): jônio, dórico, frígio, lídio, mixolídio, eólio, lócrio
  - harmônicas (4): harmônica menor, frígia dominante, melódica menor, lídio dominante
  - exóticas (2): húngara menor, dupla harmônica
  - simétricas (2): tom inteiro (6n), diminuta H-W (8n)
  - pentatônicas (2): pent. maior, pent. menor
- Toggle de **temperamento**: igual (12-TET) vs justa entonação (5-limit) com cents off por nota
- Cálculo dinâmico de qualidade de acordes — suporta escalas com 5/6/7/8 notas
- Pentatônicas ocultam campo harmônico (sem tríades estáveis)

## [0.4.0] — sessão anterior

### added
- **Tonnetz interativo** (rede tonal de Euler/Riemann) — eixos +5J, +3M, -3m
- Triângulos clicáveis (▲ maiores, ▽ menores)
- Marcação de no-modo, tônica, e nota característica
- Tonnetz mostra acordes fora do modo também (exploração)

## [0.3.0] — sessão anterior

### changed
- Repaginação completa: estética tech/document monoespaçada (JetBrains Mono em tudo)
- Paleta restrita: black, white, accent orange (uso parcimonioso para nota característica)
- Áudio com timing absoluto via `AudioContext.currentTime` (resolveu glitches de iOS)
- Barra `SYS_AUDIO` sticky no topo com estado da Web Audio
- Contraste alto, hierarquia clara

## [0.2.0] — sessão anterior

### added
- Primeira versão funcional: 7 modos gregos, tônica selecionável, escala visual + áudio
- Campo harmônico com numerais romanos
- Círculo das quintas (1 nível)
- Cadência i-iv-v-i

### known issues
- Áudio não tocava em alguns navegadores
- Contraste fraco entre estados ativo/inativo
- Sem ciclo de quartas

## [0.1.0] — sessão inicial

### added
- Esboço inicial usando ferramenta de visualização
- Conceito validado, plano de iteração definido
