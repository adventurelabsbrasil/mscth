# Sons em canais

Painel que mostra e toca, em canais separados, os sons de uma gravação. Faz parte do mscth. Duas cenas: floresta e cidade.
Abrir: duplo clique em `index.html` (sem servidor nem internet). `#cidade` no endereço abre direto na cena. Tema escuro é o padrão.

| Cena | Gravação | Trecho | Como foi separada |
|---|---|---|---|
| Floresta | "Dawn in the Amazonian Rainforest", Felix Blume, CC0, freesound 408048 | 6:10–8:10 | `separar.py`: moldes da forma de cada canto, ajustados para este trecho |
| Cidade | "Street ambience and Mosteiro de São Bento's bell", abomfim, CC BY 4.0, freesound 256330 | 0:10–2:10 | `separar_cidade.py`: linhas = sinos e apitos, riscos em pé = estalos, resto por região |

Em todas, os canais somados reconstroem a gravação original.

- `ferramentas/exportar.py cena pasta_wav .` gera texturas, mp3 e a frequência por instante (`audio/<cena>/`, `dados/<cena>.js`). Textos e cores: `dados/cenas.js`.
- **Frequência:** componente mais forte do canal a cada 0,1 s (voz e baixo: fundamental por pYIN). `≈` = ruído, sem altura definida. A nota só aparece a até 20 cents da afinação (Lá4 = 440 Hz; dó central = Dó4). Em acorde, é só a nota mais forte.
- **Espécies na floresta:** só vissiá e tucano foram identificados (BirdNET). Os outros nomes são descritivos.

Dependências: ffmpeg; Python 3.11 com numpy, scipy, soundfile, librosa, pillow; Demucs só para música nova.

## Músicas

A página aceita cenas de música (voz, baixo, bateria, guitarra, piano em canais), mas nenhuma vem no repositório, que é público. Para usar uma sua: separe com o Demucs, passe por `separar_musica.py` (ou `separar_regioes.py`, para um instrumento só), `exportar.py` e `mapa.py`, e descreva a cena em `dados/locais.js`. O `.gitignore` deixa cena nova de fora por padrão.

## Vista "No lago" (`lago.js`)

Cada canal é uma luz na água; a altura da água à distância `r` da luz é o som daquele canal há `r / VEL` segundos (7 s de memória), somada entre os canais. Largura do anel = altura do som, comprimida para caber na tela (não é o comprimento de onda real). Graves à esquerda, agudos à direita; "fundo"/"resto" não tem luz, vira a brisa na superfície. Endereço direto: `#floresta/lago`. Precisa de WebGL2; sem ele, o botão some.

## Vista "Viagem" (`viagem.js`, fonte em `viagem/fonte.js`)

A gravação vira um caminho em 3D que se percorre no tempo. Regra: **a forma diz quem toca, a cor diz a nota** (na mata e na cidade, a cor é a do canal). O que está à frente ainda vai soar.

- Do túnel do tempo (`../tunel.html`): a cor-luz de cada nota, o círculo das notas (ângulo = nota, distância = oitava) e o polígono do acorde (menor é tracejado).
- Novo aqui, nas músicas: voz = fita com cabeça; baixo = rio no chão; bumbo = domos que afundam; caixa = lajes que estilhaçam; pratos = discos; guitarra = lâminas que vibram; piano = martelos; cordas = fusos; montanhas = volume; sol de doze raios = harmonia do instante; a câmera muda de lugar quando a música muda de parte.
- Endereço direto: `#floresta/viagem`.
- Os dados vêm de `ferramentas/mapa.py cena pasta_wav .`, que grava `dados/<cena>-mapa.js` (batidas, acordes, partes, notas pelo basic-pitch, melodia por pYIN). Precisa de `librosa`, `basic-pitch` e `onnxruntime`.
- **É estimativa.** Acordes só como maior ou menor, partes por semelhança de som, notas de guitarra com erros. Na mata e na cidade a posição dos corpos é escolha visual, não localização real.
- Depois de mexer na fonte: `bash viagem/gera.sh` (junta com three.js 0.188, licença MIT em `viagem/LICENCA-three.txt`).
