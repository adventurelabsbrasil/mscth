// constelação: ponto = só ataque. As marcas periódicas do fio nunca são ponto, e nenhum tracejado vira pontinho.
const test = require('node:test');
const assert = require('node:assert');
const { trajMarcaFio, TRJ_DASH } = require('../tunel/trajeto.js');

test('bateria: nenhuma marca periódica em nenhum quadro (a conta só existia por f % 2)', () => {
  for(let f = 0; f < 64; f++) assert.strictEqual(trajMarcaFio('bateria', f), null);
});
test('piano: risquinho a cada 4 quadros, nunca ponto', () => {
  const r = []; for(let f = 0; f < 16; f++) r.push(trajMarcaFio('piano', f));
  assert.deepStrictEqual(r.map(x => x === 'risco'), [...Array(16).keys()].map(f => f % 4 === 0));
  assert.ok(r.every(x => x !== 'ponto'));
});
test('outras famílias não ganham marca periódica', () => {
  for(const fo of ['corda', 'distorcida', 'baixo', 'contrabaixo', 'arco', 'sopro', 'tubo', 'voz', 'liso'])
    for(let f = 0; f < 16; f++) assert.strictEqual(trajMarcaFio(fo, f), null);
});
test('tracejado da memória: nenhum traço curto o bastante para parecer ponto', () => {
  for(const [fo, d] of Object.entries(TRJ_DASH)) for(let k = 0; k < d.length; k += 2) assert.ok(d[k] >= 4, fo + ' tem traço de ' + d[k] + 'px');
});
