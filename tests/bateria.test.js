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

// corpo de frente, espelhado: ombros em x 400 e 600 (y 300), quadris em 420/580 (y 600)
function corpo(){ const lm = Array.from({length: 33}, () => ({x: 500, y: 500}));
  lm[11] = {x: 400, y: 300}; lm[12] = {x: 600, y: 300}; lm[23] = {x: 420, y: 600}; lm[24] = {x: 580, y: 600};
  lm[25] = {x: 420, y: 750}; lm[26] = {x: 580, y: 750}; lm[27] = {x: 420, y: 950}; lm[28] = {x: 580, y: 950}; return lm; }

test('longe: kit em volta do corpo acompanha os ombros', () => {
  const R = B.regua(corpo()); assert.strictEqual(R.ombros, 200); assert.strictEqual(R.tronco, 300);
  const K = B.kitCorpo(R), cx = K.find(p => p.id === 'caixa'), ch = K.find(p => p.id === 'chimbal');
  assert.ok(cx.cx < 500 && cx.cy > 300 + 0.5 * 300, 'caixa à esquerda do meio, abaixo do peito');
  assert.ok(ch.cx < cx.cx, 'chimbal mais pra fora que a caixa');
  const lm2 = corpo().map(p => ({x: p.x + 100, y: p.y}));
  assert.strictEqual(B.kitCorpo(B.regua(lm2)).find(p => p.id === 'caixa').cx, cx.cx + 100);
  assert.strictEqual(B.reguaPe(corpo(), 'dir'), 100);
});

test('pedal do chimbal: ponta levantada abre, apoiada fecha; o repouso não sobe junto com o pé', () => {
  const ped = B.pedalChimbal(); let r;
  for(let i = 0; i < 10; i++) r = ped(950, i * 33, 100);
  assert.strictEqual(r.aberto, false);
  for(let i = 10; i < 40; i++) r = ped(920, i * 33, 100);   // levantou 0,3 régua e segurou 1 s
  assert.strictEqual(r.aberto, true);
  r = ped(948, 40 * 33, 100); assert.strictEqual(r.aberto, false);
});

test('pisada: ponta do pé descendo rápido e parando toca o bumbo; pé parado não', () => {
  const det = B.pisada(); let n = 0;
  [950, 950, 950, 925, 925, 925, 925, 940, 960, 975, 976, 976, 976].forEach((y, i) => { if(det(y, i * 40, 100).bate) n++; });
  assert.strictEqual(n, 1);
  const p2 = B.pisada(); let m = 0; for(let i = 0; i < 30; i++) if(p2(950 + (i % 2), i * 40, 100).bate) m++;
  assert.strictEqual(m, 0);
});

test('batida: andar na diagonal até outra peça não toca; descida reta toca', () => {
  const diag = B.golpe(); let n = 0;
  [[300, 500], [300, 500], [300, 500], [330, 540], [370, 590], [410, 640], [440, 680], [450, 692], [450, 692], [450, 692]].forEach(([y, x], i) => { if(diag(y, i * 40, 100, x).bate) n++; });
  assert.strictEqual(n, 0);
  const reta = B.golpe(); let m = 0;
  [[300, 500], [300, 500], [300, 500], [340, 505], [400, 510], [450, 512], [462, 512], [462, 512], [462, 512]].forEach(([y, x], i) => { if(reta(y, i * 40, 100, x).bate) m++; });
  assert.strictEqual(m, 1);
});

test('kit calibrado: peça vai pra mediana das batidas e o raio não sobrepõe a vizinha', () => {
  const K = B.kitCalibrado({caixa: [{dx: -0.6, dy: 1.3}, {dx: -0.62, dy: 1.25}, {dx: -0.5, dy: 1.4}, {dx: -0.7, dy: 1.3}], surdo: [{dx: 0.9, dy: 1.4}, {dx: 1, dy: 1.5}]}, 1.4);
  const cx = K.find(p => p.id === 'caixa'), su = K.find(p => p.id === 'surdo');
  assert.deepStrictEqual([cx.dx, cx.dy], [-0.6, 1.3]);
  assert.deepStrictEqual([su.dx, su.dy], [1, 1.5]);
  for(const p of K){ assert.ok(p.r >= 0.22 && p.r <= 0.45); }
  assert.strictEqual(K.find(p => p.id === 'tom1').dx, B.PECAS_CORPO.find(p => p.id === 'tom1').dx);   // sem calibração: fica no padrão
});

test('juiz de tempo: certo, quase, fora, e cada nota só vale uma vez', () => {
  const es = [{t: 1000, peca: 'caixa'}, {t: 2000, peca: 'caixa'}, {t: 1500, peca: 'bumbo'}];
  assert.strictEqual(B.julga(1050, 'caixa', es).nota, 'certo');
  assert.strictEqual(B.julga(1060, 'caixa', es).nota, 'fora');      // a nota de 1000 já foi
  assert.strictEqual(B.julga(1690, 'bumbo', es).nota, 'quase');
  assert.strictEqual(B.julga(2000, 'surdo', es).nota, 'fora');      // peça errada
  const r = B.julga(1900, 'caixa', es); assert.strictEqual(r.nota, 'certo'); assert.strictEqual(r.erro, -100);
});

test('mira: aprende a correção afim (câmera de lado, longe e girada) e acerta os alvos', () => {
  // a "câmera" vê a mão escalada 0,6, girada 15°, deslocada: os alvos de verdade ficam em `para`
  const th = 15 * Math.PI / 180, ve = p => ({x: 0.6 * (Math.cos(th) * p.x - Math.sin(th) * p.y) + 300, y: 0.6 * (Math.sin(th) * p.x + Math.cos(th) * p.y) - 80});
  const alvos = [{x: 400, y: 500}, {x: 700, y: 300}, {x: 1100, y: 520}, {x: 900, y: 650}, {x: 500, y: 250}];
  const pares = alvos.map(a => ({de: ve(a), para: a}));
  const A = B.ajustaAfim(pares);
  assert.ok(B.erroAfim(A, pares) < 0.5);
  const novo = {x: 820, y: 410}, r = B.aplicaAfim(A, ve(novo));
  assert.ok(Math.hypot(r.x - novo.x, r.y - novo.y) < 0.5, 'ponto fora da calibração também corrige');
  assert.strictEqual(B.ajustaAfim(pares.slice(0, 2)), null);                       // 2 pares não bastam
  assert.strictEqual(B.ajustaAfim([{de: {x: 0, y: 0}, para: {x: 1, y: 1}}, {de: {x: 1, y: 1}, para: {x: 2, y: 2}}, {de: {x: 2, y: 2}, para: {x: 3, y: 3}}]), null);   // em linha
});
