# GLOSSARY · mscth

Vocabulário próprio do mscth. O glossário geral da Adventure ([`ssot/GLOSSARY.md`](https://github.com/adventurelabsbrasil/ssot/blob/main/GLOSSARY.md)) só aponta para este arquivo; os termos do projeto moram aqui.

Colunas: `termo | categoria | status | canonical_term | notas`. Os valores de **categoria** e de **status** seguem o cabeçalho do glossário geral. `canonical_term` só é preenchido em `alias`; nos outros, `—`.

## Termos

| termo | categoria | status | canonical_term | notas |
|-------|-----------|--------|----------------|-------|
| Camada musical | Produto | proposed | — | O que a música *diz*, lido do MIDI: nota, tempo, força, harmonia, ritmo e forma. Ver #53. |
| Camada física | Produto | proposed | — | Como cada instrumento *soa*, medido em som natural isolado: parciais, inarmonicidade, envelope, ruído e brilho. Alimenta a forma gráfica do timbre. Ver #53 e `docs/pesquisa-timbre-2026-12-09.md`. |
| Gravidade · altura na vertical | Produto | active | — | Espaço da constelação (`&espaco=gravvert`) em que o eixo vertical é a altura do som, em escala logarítmica: grave embaixo, agudo em cima. É a vista mais fiel à frequência (#55). |
| Ponto = só ataque | Produto | active | — | Regra de desenho da constelação: um ponto na linha significa que uma nota começou ali. Texturas de fio não usam ponto (#56). |
| Roving tabindex | Dev | active | — | Padrão de acessibilidade em que um grupo de controles é uma única parada no Tab e as setas andam dentro dele. É como o piano funciona pelo teclado (#52). |
| Protótipo (`prototype/`) | Processo | active | — | Código descartável que responde a uma pergunta de desenho. Fica numa branch `prototype/<nome>`, sem PR, como registro, e o que se aprende entra no código real por PR próprio. |
