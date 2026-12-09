# Pesquisa: descritores de timbre e bancos de sons isolados (#53)

Data: 2026-12-09. Refs #53. Método: fontes primárias (papers, páginas oficiais, texto de licença). O que não foi confirmado na fonte dona está marcado **NÃO CONFIRMADO**. Nenhum arquivo de som entrou no repo.

## Resumo (10 linhas)

1. Timbre medido numa nota isolada se descreve por poucos números: tempo de ataque (log-attack-time), centroide espectral, variação espectral no tempo e irregularidade espectral explicam as dimensões perceptivas de McAdams et al. (1995) [2]; a Timbre Toolbox [1] agrupa ~40 descritores em ~10 classes independentes.
2. Mínimo que a Timbre Toolbox recomenda [1]: uma medida central do espectro, uma de dispersão temporal do espectro, uma do envelope de energia e uma de periodicidade (F0 ou ruidosidade).
3. Cada descritor tem uma forma natural: parciais viram barras/raios, inarmonicidade vira esticamento, envelope vira perfil de largura no tempo, ruído vira grão, centroide vira brilho/posição, rugosidade vira tremor.
4. Redistribuição no repo público (MIT): **VSCO 2 CE (CC0)** e **Iowa MIS ("used for any projects, without restrictions")** são os caminhos limpos; Freesound só arquivos CC0 um a um.
5. **Não redistribuir:** Philharmonia (proíbe "as is"), Good-sounds e RWC (CC BY-NC), MUMS (produto comercial), NSynth (CC BY 4.0, mas amostras vêm de bibliotecas comerciais e é 16 kHz).
6. TinySOL tem licença contraditória entre Zenodo (CC BY 4.0) e o paper (não comercial): não usar até esclarecer.
7. Mesmo sem redistribuir, o experimento pode medir arquivos baixados à parte; o repo guarda só a ficha (números), não o som.
8. Primeiro experimento: piano (Iowa, Piano.mf.C4), violino (VSCO, LLVln_ArcoVib_A4_f), caixa (VSCO, Snare2-HitSN_v3_rr1). Separam-se por LAT, decaimento, inarmonicidade, HNR e centroide.
9. `tunel/audio-analysis.js` já tem FFT, RMS, centroide, fluxo e detecção de ataque; faltam F0/parciais, spread, HNR, LAT, decaimento, inarmonicidade e passo menor que 46 ms.
10. A ponte: a ficha medida vira parâmetros de `formaDe`/`trajMarca`; o evento MIDI dispara a forma, a ficha decide largura, textura, brilho e vida.

---

## 1. Descritores de timbre em uma nota isolada

Notação: `x(t)` sinal; `e(t)` envelope de energia; `a_k` amplitude do bin ou parcial k; `f_k` sua frequência; `p_k = a_k / soma(a_k)` (amplitude normalizada, tratada como probabilidade) [1].

| Descritor | Definição e fórmula | Unidade | O que revela / forma gráfica |
|---|---|---|---|
| Parciais e proporções (espectro harmônico) | Amplitudes `a_h` dos harmônicos h=1..H (H=20 na Timbre Toolbox) [1]. Energia harmônica `E_H = soma a_h²`. Proporção relativa `a_h / a_1`. | linear ou dB | Perfil de barras/raios por harmônico: quantos, quão fortes. Base de uma "roseta" ou de faixas paralelas (família tubo/órgão). |
| Pares e ímpares (OER) | `OER = soma(a_(2h-1)²) / soma(a_(2h)²)`, h=1..H/2 [1]. | razão | OER alto = só ímpares (clarinete, onda quadrada): simetria de 2 lobos; OER≈1 = espectro cheio (trompete) [1]. Sugere forma "vazada" vs "cheia". |
| Tristimulus | `T1 = a_1/soma a_h`; `T2 = (a_2+a_3+a_4)/soma`; `T3 = soma(a_5..a_H)/soma` [1]. | razão (0 a 1) | 3 números = ponto num triângulo: posição em mapa ternário, ou 3 anéis concêntricos (fundamental, médios, agudos). |
| Inarmonicidade | Timbre Toolbox: `inharmo = (2/f0) * soma((f_h - h f0) a_h²) / soma(a_h²)` [1]. Modelo da corda rígida: `f_n = n f0 sqrt(1 + B n²)`, `B = π² Y S κ² / (T L²)` (Fletcher 1964) [4]. | adimensional (B), ou cents por parcial | Parciais "esticados": raios que se afastam da grade regular. Piano: B > 0 faz o desenho abrir para os agudos; sino/placa: grade irregular (como a aba placa do chladni). |
| Envelope | Energia por quadro `e(t)`; segmentos de ataque, decaimento, sustentação e soltura. ADSR é convenção de síntese; na medição, o que existe são LAT, slope e decrease slope abaixo [1]. | s, dB | Perfil de largura do fio no tempo (silhueta): agulha (impulso), gota (corda), fuso (arco), retângulo (órgão). |
| Log-attack-time (LAT) | `LAT = log10(t_fim - t_ini)`, com início e fim do ataque pelo método "weakest effort" (limiares 10%..100% do máximo; a=3) [1]. Em McAdams (1995) a dimensão equivalente é log do tempo de subida [2]. | log10(s) | Nitidez do ataque: LAT muito negativo = ponto duro (caixa, piano), perto de -1 = entrada suave (arco, sopro). Controla o "ponto de impacto" e a rampa de entrada. |
| Slope de ataque | Média ponderada da inclinação da energia no ataque [1]. | energia/s | Ângulo do flanco de subida da silhueta. |
| Decaimento (decrease slope) | Modelo `e^(t) = A exp(-α (t - t_max))`, α por regressão linear no log da energia [1]. Constante de tempo `τ = 1/α`. | 1/s ou s | Separa não sustentado (pizzicato, percussão) de sustentado [1]. Comprimento da cauda do fio; velocidade com que a forma se apaga. |
| Centroide temporal e duração efetiva | `tc = soma(t e(t)) / soma(e(t))`, usando só quadros acima de 15% do máximo; duração efetiva = tempo acima de 40% do máximo [1]. | s | Onde fica o "peso" da nota: impulsivo (tc pequeno) vs contínuo. |
| Razão harmônico/ruído (HNR) | Boersma 1993: `HNR = 10 log10( r'(τmax) / (1 - r'(τmax)) )`, `r'` = pico da autocorrelação normalizada na lag do período [5]. Ex.: 99% periódico, 1% ruído = 20 dB; 0 dB = energia igual em harmônicos e ruído [6]. Variante da Timbre Toolbox: `noisiness = E_N/E_T`, `E_N = E_T - E_H` [1]. | dB (HNR); 0 a 1 (noisiness) | Quanto do som é grão: HNR alto = traço limpo; HNR baixo = textura granular/chiado (caixa, prato, sopro). Controla densidade de grãos ao redor do fio. |
| Centroide espectral | `μ1 = soma(f_k p_k)` [1]. | Hz (ou oitavas/ERB) | Brilho. Mapeia para luminosidade, nitidez de borda, posição no eixo "claro-escuro". 2ª dimensão de McAdams [2]. |
| Spread espectral | `μ2 = sqrt( soma((f_k - μ1)² p_k) )` [1]. | Hz | Largura da banda de energia: espectro estreito (flauta) vs espalhado (prato). Largura do halo/borrão em torno do ponto. |
| Fluxo (variação espectral) | Timbre Toolbox: `1 - soma(a_k(t-1) a_k(t)) / (sqrt(soma a_k(t-1)²) sqrt(soma a_k(t)²))`, i.e. 1 menos a correlação normalizada entre quadros [1]. (Atenção: a versão do app em `audio-analysis.js` soma só as diferenças positivas de magnitude, é outra definição.) | 0 a 1 | Quanto o espectro se move: instrumento "vivo" (violino com vibrato, sopro) vs estático. Controla tremor/rotação de textura. 3ª dimensão de McAdams [2]. |
| Irregularidade espectral | Krimphoff et al. 1994, descrita em [2]: log do desvio-padrão das amplitudes dos componentes em relação a um envelope espectral suave (média móvel de 3 harmônicos adjacentes). Na Timbre Toolbox: `HDEV = (1/H) soma(a_h - SE(f_h))`, `SE = (a_(h-1)+a_h+a_(h+1))/3` [1]. | log ou linear | Dentes no perfil de harmônicos: raios de comprimento alternado (OER alto aparece aqui). |
| Rugosidade (roughness) | Soma pelos pares de parciais (modelo adaptado de Vassilakis/Terhardt) [7]: `R = X^0.1 · 0.5 · Y^3.11 · Z`, `X = A_min A_max`, `Y = 2 A_min/(A_min+A_max)`, `Z = exp(-3.5 s Δf) - exp(-5.75 s Δf)`, `s = 0.24/(0.0207 f_min + 18.96)`, `Δf = f_max - f_min` [7]. Raiz em Plomp e Levelt (curva de dissonância) [8]. Valor absoluto arbitrário; só serve para comparar sinais com os mesmos parâmetros [7]. | adimensional | Aspereza/batimento: formas que trepidam, bordas serrilhadas, interferência (padrão moiré), em linha com o lissajous do app (batimento). |

Observação: o modelo pode ser aplicado aos parciais de uma só nota (rugosidade interna do timbre) ou aos parciais de um acorde; os dois usos são válidos [7][8], mas só o primeiro é "timbre".

### Os 3 a 5 descritores que mais explicam a percepção

1. **Tempo de subida / log-attack-time** (impulsivo vs contínuo): dimensão 1 em McAdams et al. 1995 (log do tempo de subida), que também correlaciona com a duração em que o envelope fica a 3 dB do máximo [2].
2. **Centroide espectral** (brilho): dimensão 2, a mais estável entre estudos; Grey e Gordon (1978), Iverson e Krumhansl (1993) e Krimphoff et al. (1994) a reencontram [2][1].
3. **Variação espectral no tempo (fluxo)**: dimensão 3 em McAdams (1995), mas "menos estável entre populações e conjuntos de estímulos" [2].
4. **Irregularidade espectral**: Krimphoff et al. (1994) mostraram que a 3ª dimensão do espaço de Krumhansl correlacionava (r = 0,85) com irregularidade, e não com fluxo como se supunha [2].
5. **Especificidades**: McAdams (1995) conclui que há atributos próprios de cada timbre que as dimensões comuns não explicam [2]. Isso justifica a ficha por instrumento além dos 3 números.

Sobre Grey (1977) [3]: o artigo (JASA 61:1270-7) usa escalonamento multidimensional de tons de instrumentos analisados e ressintetizados. A leitura direta do resumo **não foi possível** (o PubMed não traz o texto). O que McAdams (1995) [2] relata sobre Grey é: uma dimensão ligada ao centroide do espectro de amplitude, outra a propriedades do ataque, e a terceira a variações temporais do envelope espectral. Valor de segunda mão; **NÃO CONFIRMADO no original**.

Timbre Toolbox [1]: analisou mais de 6 mil sons da biblioteca McGill (MUMS) e estimou **dez classes de descritores relativamente independentes**. Recomenda no mínimo: (1) uma medida de tendência central dos descritores espectrais variantes no tempo; (2) uma de dispersão temporal deles; (3) uma do conteúdo energético e do envelope temporal; (4) uma de periodicidade (F0 ou noisiness) [1]. Os autores tratam o número 10 como estimativa de trabalho [1].

---

## 2. Bancos de sons isolados e licença

O repo é MIT (arquivo LICENSE). Redistribuir som aqui exige licença que permita copiar e republicar sem cláusula de uso não comercial e sem proibição de "as is".

| Banco | Licença (citação) | Pode redistribuir no repo? | Formato | Instrumentos / cobertura | Fonte |
|---|---|---|---|---|---|
| **VSCO 2 Community Edition** (Versilian) | Repositório com arquivo "CC0-1.0 license" [14]; GitHub classifica como CC0-1.0. O Readme diz: "You are permitted to use these samples for ANY purpose. We ask that you do not sell the samples directly" e pede crédito a Versilian Studios/Sam Gossner [14]. | **Sim, na prática** (CC0). O pedido de não vender "diretamente" e o crédito são pedidos, não condição CC0; manter o crédito. | WAV, 44,1 kHz, 16 bit, estéreo (conferido em LLVln_ArcoVib_A4_f.wav). Amostras por camada de dinâmica e round-robin. | Cordas (solo violino arco/pizz/trêmolo, viola, cello, contrabaixo, harpa, naipes), metais, madeiras, percussão (inclui caixa Snare2, bumbo, claves, sinos), teclas (piano vertical, órgão). Repo ~2,3 GB (API do GitHub); 3.138 amostras (v1.1.0) [14]. | [13][14][15] |
| **Univ. of Iowa EMS, Musical Instrument Samples (MIS)** | "may be downloaded and used for any projects, without restrictions." [9] A página não nomeia uma licença formal. | **Sim**, pelo texto literal da página (sem licença formal: **registrar o print/URL da página no commit** se algum dia entrar arquivo). | AIFF; pré-2011 16 bit/44,1 kHz; desde 2011 24 bit/96 kHz estéreo. Conferido: `Piano.mf.C4.aiff` = 2 canais, 44,1 kHz, 16 bit, 30,9 s, 5,4 MB. Violino pré-2012 vem em arquivos de **trechos de escala** (ex.: `Violin.arco.mf.sulA.A4B4.aiff`), não nota a nota. | Flautas, oboé, clarinetes, fagote, saxes, trompa, trompete, trombones, tuba, violino/viola/cello/contrabaixo, marimba, xilofone, vibrafone, sinos, címbalos, gongos, percussão manual (claves, castanholas, triângulos, blocos), piano, violão. **Sem caixa.** Tamanho total não informado. | [9] |
| **Freesound** | Três licenças atuais: CC0, CC BY, CC BY-NC (Sampling+ em desuso) [20]. "always mention the original creators" (CC BY) [20]. | **Só arquivo a arquivo**: CC0 sim; CC BY sim com crédito; CC BY-NC **não** (conflita com MIT/uso comercial). Conferir a licença de cada som. | Varia (wav, flac, mp3, aiff). | Qualquer, qualidade e isolamento variáveis (sem garantia de nota única). | [20] |
| **Salamander Grand Piano V3** (Alexander Holm) | "This work is licensed under a Creative Commons Attribution 3.0 Unported License." [21] | **Sim, com crédito** (CC BY 3.0). O app já credita o Salamander. | Gravado a 48 kHz/24 bit, 16 camadas de velocity; distribuído em FLAC (SFZ). Dois AKG c414 AB a ~12 cm das cordas [21]. | Só piano. | [21] |
| **TinySOL** (IRCAM) | Zenodo: "TinySOL is offered free of charge under the terms of the Creative Commons Attribution 4.0 International (CC BY 4.0) license" [17]. O paper OrchideaSOL diz: "TinySOL: a small subset of SOL ..., free for non-commercial usage" [18]. | **Indefinido: fontes primárias se contradizem.** Não usar até o IRCAM esclarecer. | WAV, 44,1 kHz, mono, 16 bit; 2 a 10 s por nota [17]. | 14 instrumentos (tuba, trompa, trombone, trompete, acordeão, contrabaixo, violino, viola, cello, fagote, clarinete, flauta, oboé, sax alto), 2.478 clipes, ~898 MB, só "ordinario" [17]. | [17][18] |
| **NSynth** (Google Magenta) | "The dataset is made available by Google Inc. under a Creative Commons Attribution 4.0 International (CC BY 4.0) license." [10] | **Licença permite, mas não recomendo**: o paper diz que as notas vêm de "1006 instruments from commercial sample libraries" [11]; a cadeia de direitos sobre essas bibliotecas **NÃO CONFIRMADO**. Também 16 kHz, 4 s: corta tudo acima de 8 kHz (inútil para centroide de caixa/prato). | WAV 16 bit, 16 kHz, mono, 4 s [10]. | 11 famílias, 1.006 instrumentos, 88 alturas × 5 velocities; 305.979 notas na página [10] (306.043 no paper [11]). Muitos são sintéticos/eletrônicos. Tamanho: **NÃO CONFIRMADO** (a página não informa). | [10][11] |
| **Philharmonia Orchestra** | "You are free to use these samples as you wish, including releasing them as part of a commercial work." mas "The only restriction is that they must not be sold or made available 'as is' (i.e. as samples or as a sampler instrument)." [12] | **Não.** Pôr os WAV num repo público é torná-los disponíveis "as is". Uso interno para medir é permitido. | A página não informa (ZIPs). | Orquestra, violão, bandolim, banjo, percussão. Cobertura de notas não informada na página. | [12] |
| **Good-sounds** (UPF/MTG) | "This work is licensed under the Creative Commons Attribution-NonCommercial 4.0 International License." [16] | **Não** (NC). | FLAC mono, 48 kHz, 32 bit por nota; 13,9 GB [16]. | 12 instrumentos: flauta, cello, clarinete, trompete, violino, 4 saxes, oboé, flautim, contrabaixo [16]. | [16] |
| **RWC Instruments** (AIST; reedição 2026) | "Creative Commons Attribution Non Commercial 4.0 International" [19]. Original (DVD) exigia pedido e compromisso, sem redistribuição não autorizada (resultado de busca; **NÃO CONFIRMADO** no texto original). | **Não** (NC). | WAV; 14,2 GB; 3.544 arquivos (~29,1 GB original) [19]. | 50 instrumentos, 3 variações cada, notas a cada semitom em 3 dinâmicas (página RWC). | [19] |
| **McGill MUMS** | Coleção comercial em CD/DVD; licença própria **NÃO CONFIRMADA** (não achei texto). Buscas indicam que não está mais à venda. | **Não** (sem licença livre confirmada). Foi o corpus da Timbre Toolbox [1]. | CD/DVD. | Quase toda a faixa de notas de cada instrumento orquestral. | [1][22] |

Conclusão sobre redistribuição: **podem entrar num repo público com segurança jurídica razoável apenas VSCO 2 CE (CC0) e Iowa MIS (uso sem restrições)**, mais Salamander (CC BY, com crédito) e Freesound CC0 arquivo a arquivo. Mesmo assim, a recomendação é **não pôr som no repo**: guardar só a ficha numérica e a URL/arquivo de origem, e o script que baixa e mede. Isso evita crescer o repo e dispensa cadeia de crédito por arquivo.

---

## 3. Primeiro experimento: 3 instrumentos contrastantes

Mantive a sugestão (piano, violino, caixa): cobrem inarmônico decaindo, sustentado por arco e impulso ruidoso, nos três cantos do espaço LAT x decaimento x HNR.

| Instrumento | Descritores que o separam | Arquivo |
|---|---|---|
| **Piano** (mf, C4, ~262 Hz) | Inarmonicidade B > 0 e parciais esticados (distintiva); decaimento exponencial com cauda longa; LAT bem negativo (martelo); HNR alto; centroide médio que cai no decaimento. | Iowa MIS: `https://theremin.music.uiowa.edu/sound%20files/MIS/Piano_Other/piano/Piano.mf.C4.aiff` (AIFF 44,1 kHz/16 bit/estéreo, 30,9 s; sala não anecoica [9]). |
| **Violino** (arco, vibrato, A4 = 440 Hz, forte) | Sustentação (decrease slope perto de 0, tc grande); LAT perto de -1 a -0,5 (arcada); fluxo espectral e modulação de amplitude (vibrato); OER/irregularidade típicos de corda arcada; HNR alto. | VSCO 2 CE: `Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_A4_f.wav` (WAV 44,1 kHz/16 bit/estéreo, 14,1 s). URL: `https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Strings/Solo%20Violin/Arco%20Vib/LLVln_ArcoVib_A4_f.wav`. |
| **Caixa** (hit, dinâmica média) | HNR muito baixo (noisiness perto de 1); spread e centroide altos; LAT o menor de todos; decaimento rápido; sem F0, logo sem parciais nem inarmonicidade (o experimento mostra o limite dos descritores harmônicos). | VSCO 2 CE: `Percussion/Snare2-HitSN_v3_rr1_Sum.wav` (458 KB). URL: `https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Percussion/Snare2-HitSN_v3_rr1_Sum.wav`. |

Observações de método: (a) as amostras são de biblioteca, com sala e microfones; o HNR e o decaimento medidos incluem reverberação; (b) usar a mesma nota (A4 ou C4) e a mesma dinâmica entre os instrumentos que têm altura, para não confundir timbre com altura (a Timbre Toolbox também analisou a variação por altura e dinâmica [1]); (c) baixei só 2 notas (piano e violino) num diretório isolado do scratchpad, apenas para conferir formato; nenhuma foi executada nem entrou no repo.

Alternativa de piano com crédito: Salamander (CC BY 3.0, 16 velocities) [21], que o app já usa. Alternativa de violino em notas isoladas com licença em dúvida: TinySOL [17] (ver conflito de licença).

---

## 4. Ponte com o app

Leitura de `tunel/audio-analysis.js`, `tunel/timbres.js`, `tunel/formas.js` e `tunel/trajeto.js`:

1. **Camada física = ficha por timbre** (JSON de ~10 números: LAT, slope de decaimento, tc, centroide, spread, fluxo, irregularidade, OER, B, HNR) medida offline por um script Node, que reusa o `analyzeSignal` (puro, sem DOM, já roda em Node/Worker/página (código lido)).
2. **Camada musical = evento MIDI** (nota, tempo, velocity, duração) continua mandando *onde* e *quando*. Hoje `formaDe(part)` decide a forma pela família GM (`fam`/`prog`); passaria a ler a ficha: a família vira só o *fallback* quando não há medição.
3. Mapeamento sugerido: LAT → nitidez do ataque (`trajMarca`: ponto duro vs entrada suave); decrease slope/tc → comprimento da cauda do fio; HNR/noisiness → densidade de grãos (hoje só `distorcida` tem grão); centroide → luminosidade/nitidez; spread → halo; fluxo → tremor; OER/irregularidade → alternância de raios; B → esticamento dos raios (piano).
4. Cuidado já registrado no cabeçalho de `formas.js`: texturas tremem por ponto do fio; não mudar a densidade de pontos nem dobrar o fio ao derivar formas, e verificar com print com e sem a camada nova.
5. **Reaproveitável em `audio-analysis.js`:** `audFFT` (radix-2), janela Hann, RMS por quadro (`rms`), centroide (`cent`), fluxo (`flux`, definição de diferenças positivas), cromagrama `pc`, as 36 faixas microtonais e a detecção de ataques por pico de fluxo (`on`); `audMono`; já exportado para Node (`module.exports`) e coberto por `tests/audio-analysis.test.js`.
6. **Falta:** F0 e extração de parciais (pico + interpolação) para OER, tristimulus, inarmonicidade e irregularidade; spread; HNR (autocorrelação, Boersma [5]); LAT e decrease slope (precisam de passo menor: hoje N=4096 e hop=2048 dão quadros de ~46 ms a 44,1 kHz, grosseiro para ataques de poucos ms, então o envelope deve vir do sinal no tempo); rugosidade [7]. O centroide atual soma todos os bins até Nyquist (as 36 faixas é que restringem a 80 Hz–5 kHz); para comparar com [1] convém padronizar.
7. **Ordem sugerida:** (i) script Node de medição com 3 amostras e ficha JSON, (ii) ficha vira desenho em uma vista de bancada ("ficha do timbre"), (iii) só então ligar a ficha em `formaDe`/`trajMarca`.

---

## NÃO CONFIRMADO

1. Abstract original de Grey (1977); as 3 dimensões vêm do relato de McAdams et al. (1995) [2].
2. Fórmula exata de Fletcher (1964) no artigo original: confirmada via página de Russell (Penn State), que cita Fletcher [4], não no PDF do JASA.
3. Licença e termos do MUMS (McGill); só consta como produto comercial em fontes secundárias.
4. Termos do pledge original do RWC (só via resultado de busca); a licença CC BY-NC da reedição foi lida no Zenodo [19].
5. Cadeia de direitos das bibliotecas comerciais por trás do NSynth, e o tamanho dos downloads do NSynth.
6. Licença efetiva do TinySOL (Zenodo CC BY 4.0 x paper "non-commercial").
7. Se a página do Iowa MIS tem termos adicionais além da frase citada; não há licença formal nomeada.
8. Texto original e formato do Philharmonia (a página não diz o formato).
9. Peeters (2004), relatório CUIDADO: o PDF não foi aberto; usei a Timbre Toolbox (2011) como fonte de fórmulas.
10. ADSR: não há fonte primária consultada para ADSR como medida; é convenção de síntese.
11. Duplo decaimento do piano (som imediato e residual): comum na literatura, **não verificado** em fonte primária aqui.
12. Formato do Philharmonia, tamanho do VSCO além do tamanho do repositório pela API do GitHub (~2,3 GB).

## Fontes

1. Peeters, Giordano, Susini, Misdariis, McAdams (2011), "The Timbre Toolbox", JASA 130(5):2902-2916, doi 10.1121/1.3642604. https://www.mcgill.ca/mpcl/files/mpcl/peeters_2011_jasa.pdf
2. McAdams, Winsberg, Donnadieu, De Soete, Krimphoff (1995), Psychological Research 58:177-192, doi 10.1007/BF00419633. https://three-mode.leidenuniv.nl/pdf/m/mcadams_etal1995pr.pdf
3. Grey (1977), "Multidimensional perceptual scaling of musical timbres", JASA 61:1270-7, doi 10.1121/1.381428, PMID 560400. https://pubmed.ncbi.nlm.nih.gov/560400/
4. Russell (Penn State), inarmonicidade e rigidez da corda, citando Fletcher (1964), JASA 36(1):203-209. https://www.acs.psu.edu/drussell/Demos/Stiffness-Inharmonicity/Stiffness-B.html
5. Boersma (1993), IFA Proceedings 17:97-110. https://www.fon.hum.uva.nl/archive/1993/Proc17Boersma.pdf
6. Praat, manual: Harmonicity. https://www.fon.hum.uva.nl/praat/manual/Harmonicity.html
7. Vassilakis, modelo de rugosidade. https://acousticslab.org/learnmoresra/moremodel.html
8. Sethares, curvas de dissonância (Plomp-Levelt). https://sethares.engr.wisc.edu/consemi.html
9. Univ. of Iowa EMS, Musical Instrument Samples. https://theremin.music.uiowa.edu/MIS.html (piano: https://theremin.music.uiowa.edu/MISpiano.html)
10. NSynth, Magenta. https://magenta.tensorflow.org/datasets/nsynth
11. Engel et al. (2017), NSynth, arXiv:1704.01279. https://arxiv.org/abs/1704.01279
12. Philharmonia Orchestra, sound samples. https://philharmonia.co.uk/resources/sound-samples/
13. VSCO 2 CE, repositório. https://github.com/sgossner/VSCO-2-CE
14. VSCO 2 CE, Readme.txt. https://github.com/sgossner/VSCO-2-CE/blob/master/Readme.txt
15. VSCO 2 CE, LICENSE (CC0 1.0 Universal). https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/LICENSE
16. Good-sounds, Zenodo. https://zenodo.org/records/820937
17. TinySOL, Zenodo. https://zenodo.org/records/3632193
18. OrchideaSOL, arXiv:2007.00763. https://arxiv.org/abs/2007.00763
19. RWC Instruments Database (reedição), Zenodo. https://zenodo.org/records/17170844
20. Freesound, FAQ. https://freesound.org/help/faq/
21. Salamander Grand Piano V3. https://github.com/sfzinstruments/SalamanderGrandPiano
22. MUMS (Opolko e Wapnick), referências secundárias: https://www.muzines.co.uk/articles/mcgill-university-master-samples/7368 e https://auditory.org/mhonarc/2015/msg00376.html
