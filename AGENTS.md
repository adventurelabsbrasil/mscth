# AGENTS.md · mscth

Ponteiros para agentes. Estado e histórico: [README.md](./README.md) e [CHANGELOG.md](./CHANGELOG.md). O [HANDOFF.md](./HANDOFF.md) é histórico (v0.18). Vocabulário do projeto: [GLOSSARY.md](./GLOSSARY.md). Termo novo do mscth entra aqui, não no glossário geral do `ssot`.

## Testar

- **Testes:** `node --test`, sem argumento (acha `tests/*.test.js`). `node --test tests/` falha: é falso negativo.
- **Análise:** cada análise mora num módulo puro em `tunel/` (sem DOM, `module.exports` no fim) com teste em `tests/`.
- **Cache:** toda mudança num `tunel/*.js` exige subir o `?v=` da tag `<script>` correspondente em `tunel.html`.

## Ver no navegador

- **Servidor:** `tools/serve-teste.sh` sobe um servidor sem cache, numa porta livre e com PID próprio. Ele imprime os links. Para desligar: `tools/serve-teste.sh --parar`, nunca `pkill`, que derruba o servidor de outra sessão.
- **Link pronto:** ao pedir que um humano teste, mande o link já carregado: `tunel.html?r=N#midi=/teste/midis/<arquivo>.mid`, com `&view=constelacao` para a constelação. Trocar o `r` força a recarga do JS.
- **Faixas gravadas** (`.wav` separados): pelo 📂 da página, ou `stemsCarrega([{nome, blob}, …], 'nome')` no console.
- **Áudio:** só começa com um clique real no ▶.
- **MIDIs no repo:** só peças em domínio público com o arquivo também livre, em [`midis/`](./midis/README.md), com a fonte e a licença anotadas lá. Link: `tunel.html#midi=midis/<arquivo>.mid`.
- **Uso local e pessoal:** qualquer MIDI ou gravação pode ser usado para testar na própria máquina, por `/teste/midis/` e `/teste/audio/` do servidor de teste. Esses arquivos não entram no repo, que é público.

## Desenho do túnel

- **Fios:** as texturas dos fios dependem do **índice do ponto**. Não mude a densidade de pontos de um fio nem desenhe marca periódica com fase que recomeça a cada nota. Detalhe no topo de [`tunel/formas.js`](./tunel/formas.js).
- **Camada nova:** liga/desliga em ⚙ › cena (`L.<chave>` com padrão em `DEF`).
- **Verificação:** print com e sem a camada, e console sem erros.
