# Protótipo · trilhas 2D (#57, #49)

Cada instrumento de um MIDI numa linha: tempo × altura (escala log, linhas de Dó, cor = nota pela luz espectro, brilho = força), com uma ficha numérica por trilha e a "disputa de faixa" (quem briga pela mesma região). Serve de material para o grill de desenho da #57 e é o "simplificado" da #49.

- `index.html`: a página. Abre um MIDI pelo botão, arrastando, ou por `#midi=/teste/midis/<arquivo>.mid` no servidor de teste (`tools/serve-teste.sh`, que serve os MIDIs locais de uso pessoal sem colocá-los no repo).
- `ficha.js`: a ficha, sem DOM (roda no Node): partes por trilha × canal, extensão, notas por segundo, ocupação, polifonia, duração típica, repete / passo / salto / salto grande na linha de cima, e um papel sugerido (heurística).

- `jingle-bells-banda.mid` + `gera-jingle-banda.js`: Jingle Bells (James Lord Pierpont, 1857, domínio público) num arranjo do mscth com um instrumento por papel (flauta = melodia, baixo acústico, cordas = harmonia sustentada, piano = figura, bateria leve com sininho). Gerado a partir do arranjo de 3 trilhas de `tunel/jingle-bells.js`; peça e arquivo livres. Regerar: `node prototipos/trilhas-2d/gera-jingle-banda.js`.

Usa `tunel/midi-parse.js` e os nomes General MIDI de `tunel/banda.js`. O som é um sintetizador simples por família, só para acompanhar o desenho.
