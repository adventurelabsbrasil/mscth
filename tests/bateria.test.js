const test = require('node:test');
const assert = require('node:assert');
const B = require('../desenho/bateria.js');

// trajetória: lista de y por quadro (33 ms), régua 100 px; devolve as batidas
function roda(det, ys, tam){
  const out = []; ys.forEach((y, i) => { const r = det(y, i * 33, tam || 100); if(r.bate) out.push(Object.assign({i}, r.bate)); }); return out;
}
const parado = (y, n) => Array(n).fill(y);

test('batida: descida rápida que para dispara uma vez', () => {
  const ys = [...parado(300, 5), 320, 360, 410, 450, 465, 467, ...parado(467, 6)];
  const b = roda(B.golpe(), ys);
  assert.strictEqual(b.length, 1);
  assert.ok(b[0].i >= 8 && b[0].i <= 10, 'dispara na freada, não depois: ' + b[0].i);
  assert.ok(b[0].vel > 0.3 && b[0].vel <= 1);
});

test('batida: mão descendo devagar, subindo, ou parada não toca', () => {
  const devagar = Array.from({length: 30}, (_, i) => 300 + i * 1.5);
  assert.strictEqual(roda(B.golpe(), devagar).length, 0);
  const sobe = [...parado(470, 4), 450, 410, 360, 320, 305, 300, ...parado(300, 4)];
  assert.strictEqual(roda(B.golpe(), sobe).length, 0);
  assert.strictEqual(roda(B.golpe(), parado(300, 20)).length, 0);
});

test('batida: duas batidas seguidas contam duas; batida mais forte dá volume maior', () => {
  const uma = [320, 360, 410, 450, 465, 467, 467, 440, 380, 320, 300, 300];
  const ys = [...parado(300, 3), ...uma, ...uma];
  assert.strictEqual(roda(B.golpe(), ys).length, 2);
  const fraca = roda(B.golpe(), [...parado(300, 3), 310, 330, 355, 375, 385, 386, ...parado(386, 4)]);
  const forte = roda(B.golpe(), [...parado(300, 3), 340, 420, 500, 560, 575, 577, ...parado(577, 4)]);
  assert.strictEqual(fraca.length, 1); assert.strictEqual(forte.length, 1);
  assert.ok(forte[0].vel > fraca[0].vel);
});

test('batida: salto de leitura (mão trocada num quadro) não toca', () => {
  const ys = [...parado(300, 5), 600, 300, ...parado(300, 5)];
  assert.strictEqual(roda(B.golpe(), ys).length, 0);
});

test('kit: a peça mais perto do ponto, e nada longe de todas', () => {
  const K = B.kit(1600, 800), caixa = K.find(p => p.id === 'caixa');
  assert.strictEqual(B.pecaEm({x: caixa.cx + 10, y: caixa.cy - 5}, K), 'caixa');
  assert.strictEqual(B.pecaEm({x: 0.26 * 1600, y: 0.52 * 800}, K), 'chimbal');
  assert.strictEqual(B.pecaEm({x: 800, y: 20}, K, 1.2), null);
});

test('boca aberta com histerese', () => {
  const rosto = abre => { const lm = []; lm[10] = {x: 0, y: 0}; lm[152] = {x: 0, y: 1}; lm[13] = {x: 0, y: 0.7}; lm[14] = {x: 0, y: 0.7 + abre}; return lm; };
  const b = B.boca();
  assert.strictEqual(b(rosto(0.02)).aberta, false);
  assert.strictEqual(b(rosto(0.15)).aberta, true);
  assert.strictEqual(b(rosto(0.09)).aberta, true);    // entre os limiares: continua aberta
  assert.strictEqual(b(rosto(0.05)).aberta, false);
});

test('aceno de cabeça: descida curta e rápida do nariz dispara; balanço lento não', () => {
  // régua = altura do rosto, 200 px; aceno de ~0,15 rosto em 100 ms
  const ac = roda(B.aceno(), [...parado(400, 4), 408, 420, 430, 432, ...parado(432, 4)], 200);
  assert.strictEqual(ac.length, 1);
  const lento = roda(B.aceno(), Array.from({length: 30}, (_, i) => 400 + i * 1), 200);
  assert.strictEqual(lento.length, 0);
});

test('batida: salto lateral de leitura (mão pulando de peça) não toca', () => {
  const det = B.golpe(); let n = 0;
  [[300, 300], [300, 300], [300, 300], [420, 700], [420, 700], [420, 700]].forEach(([y, x], i) => { if(det(y, i * 33, 100, x).bate) n++; });
  assert.strictEqual(n, 0);
});

test('batida a 15 quadros por segundo (câmera lenta): batida forte em 2 quadros ainda toca', () => {
  const det = B.golpe(), ys = [300, 300, 300, 300, 390, 465, 467, 467, 467]; let n = 0;
  ys.forEach((y, i) => { if(det(y, i * 66, 100, 500).bate) n++; });
  assert.strictEqual(n, 1);
});
