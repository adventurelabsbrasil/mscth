// piano acessível: nome falado da tecla e navegação por teclado (funções puras de index.html)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const s = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const bloco = s.slice(s.indexOf('const KB_PT_LETTER'), s.indexOf('function buildKeyboard()'));
const { kbAriaLabel, kbNavMidi, kbPickRove } = new Function(bloco + '; return { kbAriaLabel, kbNavMidi, kbPickRove };')();

test('nome falado: natural, sustenido e bemol com oitava', () => {
  assert.strictEqual(kbAriaLabel({ letter: 0, acc: 0 }, 60), 'Dó 4');
  assert.strictEqual(kbAriaLabel({ letter: 0, acc: 1 }, 61), 'Dó sustenido 4');
  assert.strictEqual(kbAriaLabel({ letter: 1, acc: -1 }, 61), 'Ré bemol 4');
  assert.strictEqual(kbAriaLabel({ letter: 5, acc: 0 }, 69), 'Lá 4');
  assert.strictEqual(kbAriaLabel({ letter: 6, acc: 0 }, 59), 'Si 3');
});

test('nome falado: a oitava segue a letra (Si sustenido 3 soa como Dó 4; Dó bemol 4 soa como Si 3)', () => {
  assert.strictEqual(kbAriaLabel({ letter: 6, acc: 1 }, 60), 'Si sustenido 3');
  assert.strictEqual(kbAriaLabel({ letter: 0, acc: -1 }, 59), 'Dó bemol 4');
});

test('nome falado: dobrados', () => {
  assert.strictEqual(kbAriaLabel({ letter: 3, acc: 2 }, 67), 'Fá dobrado sustenido 4');
  assert.strictEqual(kbAriaLabel({ letter: 2, acc: -2 }, 62), 'Mi dobrado bemol 4');
});

test('navegação: setas andam um semitom, com limite nas pontas', () => {
  assert.strictEqual(kbNavMidi(60, 'ArrowRight', 36, 96), 61);
  assert.strictEqual(kbNavMidi(60, 'ArrowLeft', 36, 96), 59);
  assert.strictEqual(kbNavMidi(96, 'ArrowRight', 36, 96), 96);
  assert.strictEqual(kbNavMidi(36, 'ArrowLeft', 36, 96), 36);
});

test('navegação: Home, End e oitava (PageUp/PageDown)', () => {
  assert.strictEqual(kbNavMidi(60, 'Home', 36, 96), 36);
  assert.strictEqual(kbNavMidi(60, 'End', 36, 96), 96);
  assert.strictEqual(kbNavMidi(60, 'PageUp', 36, 96), 72);
  assert.strictEqual(kbNavMidi(60, 'PageDown', 36, 96), 48);
  assert.strictEqual(kbNavMidi(90, 'PageUp', 36, 96), 96);
  assert.strictEqual(kbNavMidi(40, 'PageDown', 36, 96), 36);
});

test('navegação: outras teclas não são do piano', () => {
  ['ArrowUp', 'ArrowDown', 'a', 'Tab', 'Enter'].forEach(k => assert.strictEqual(kbNavMidi(60, k, 36, 96), null));
});

test('tecla com tabindex=0: a última focada, senão o dó central (ou a mais próxima)', () => {
  const midis = []; for (let m = 36; m <= 96; m++) midis.push(m);
  assert.strictEqual(kbPickRove(midis, null), 60);
  assert.strictEqual(kbPickRove(midis, 72), 72);
  assert.strictEqual(kbPickRove(midis, 20), 60); // saiu da faixa (a janela mudou de largura)
  const curto = []; for (let m = 72; m <= 84; m++) curto.push(m);
  assert.strictEqual(kbPickRove(curto, null), 72);
});
