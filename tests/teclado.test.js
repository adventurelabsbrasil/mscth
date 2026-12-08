// mapa do teclado do computador: o mesmo do Virtual Piano (virtualpiano.net), igual na página principal e no túnel
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
function extrai(arquivo, reCodes, reFn){
  const s = fs.readFileSync(path.join(root, arquivo), 'utf8');
  const codes = eval(s.match(reCodes)[1]);
  const fn = new Function('KB_STEPS', 'KB_WHITE_STEPS', 'return ' + s.match(reFn)[1])([0,2,4,5,7,9,11], [0,2,4,5,7,9,11]);
  return { codes, fn };
}
const app = extrai('index.html', /const KB_WHITE_CODES = (\[[\s\S]*?\]);/, /(function kbWhiteMidi\(i\)\{[^\n]*?\})/);
const tunel = extrai('tunel.html', /const KB_CODES=(\[[\s\S]*?\]);/, /const kbWhite=(i=>[^;]*);/);
const nota = (m, codes, fn) => fn(codes.indexOf(m));

test('36 teclas brancas, 1234567890 qwertyuiop asdfghjkl zxcvbnm', () => {
  const seq = app.codes.map(c => c.replace(/^(Digit|Key)/, '').toLowerCase()).join('');
  assert.strictEqual(seq, '1234567890qwertyuiopasdfghjklzxcvbnm');
});

test('mesmas notas do Virtual Piano: 1 = C2, t = C4, a = B4, m = C7', () => {
  const { codes, fn } = app;
  assert.strictEqual(nota('Digit1', codes, fn), 36);
  assert.strictEqual(nota('Digit8', codes, fn), 48);
  assert.strictEqual(nota('KeyT', codes, fn), 60);
  assert.strictEqual(nota('KeyA', codes, fn), 71);
  assert.strictEqual(nota('KeyM', codes, fn), 96);
});

test('túnel usa exatamente o mesmo mapa', () => {
  assert.deepStrictEqual(tunel.codes, app.codes);
  app.codes.forEach((c, i) => assert.strictEqual(tunel.fn(i), app.fn(i), c));
});
