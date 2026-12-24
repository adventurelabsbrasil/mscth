// desenho sonoro: ponto → nota do campo harmônico (desenho/mapa.js)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../desenho/mapa.js');

const JONIO = [0, 2, 4, 5, 7, 9, 11];
const DORICO = [0, 2, 3, 5, 7, 9, 10];
const PENT_MENOR = [0, 3, 5, 7, 10];
const geo = {cx: 500, cy: 500, rMin: 50, rMax: 450};
// ponto a uma volta (0 = em cima, sentido do relógio) e raio normalizado
const ponto = (volta, r) => {
  const d = geo.rMin + r * (geo.rMax - geo.rMin), a = volta * Math.PI * 2;
  return {x: geo.cx + Math.sin(a) * d, y: geo.cy - Math.cos(a) * d};
};
const cfgRoda = extra => Object.assign({forma: 'roda', tonica: 0, intervalos: JONIO, base: 48, oitavas: 3, filtro: 'escala', grau: 0}, extra);

test('grafia: uma letra por grau', () => {
  assert.deepStrictEqual(D.grafia(2, DORICO), ['D', 'E', 'F', 'G', 'A', 'B', 'C']);
  assert.deepStrictEqual(D.grafia(3, [0, 2, 3, 5, 7, 8, 10]), ['E♭', 'F', 'G♭', 'A♭', 'B♭', 'C♭', 'D♭']);
  assert.deepStrictEqual(D.grafia(9, PENT_MENOR), ['A', 'C', 'D', 'E', 'G']);
});

test('campo harmônico: cifra e romano do jônio', () => {
  assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6].map(g => D.cifra(0, JONIO, g)), ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  assert.deepStrictEqual([0, 1, 6].map(g => D.romano(JONIO, g)), ['I', 'ii', 'vii°']);
  assert.deepStrictEqual(D.acordeGraus(JONIO, 4, 4), [4, 6, 1, 3]);   // G7 = G B D F
});

test('roda: tônica em cima, graus no sentido do relógio, anel = oitava', () => {
  const cfg = cfgRoda();
  assert.strictEqual(D.le(ponto(0, 0.1), geo, cfg).midi, 48);          // C3 no anel de dentro
  assert.strictEqual(D.le(ponto(1 / 7, 0.1), geo, cfg).midi, 50);      // D3
  assert.strictEqual(D.le(ponto(4 / 7, 0.5), geo, cfg).midi, 55 + 12); // G4 no anel do meio
  assert.strictEqual(D.le(ponto(6 / 7, 0.9), geo, cfg).midi, 59 + 24); // B5 no anel de fora
});

test('roda: furo do meio e fora da roda não soam', () => {
  const cfg = cfgRoda();
  assert.strictEqual(D.le({x: geo.cx + 10, y: geo.cy}, geo, cfg), null);
  assert.strictEqual(D.le(ponto(0.3, 1.2), geo, cfg), null);
});

test('roda: filtro "acorde" deixa só as notas do acorde do grau', () => {
  const cfg = cfgRoda({filtro: 'acorde', grau: 1});   // Dm = D F A
  const notas = new Set();
  for(let v = 0; v < 1; v += 0.01) notas.add(D.le(ponto(v, 0.1), geo, cfg).midi % 12);
  assert.deepStrictEqual([...notas].sort((a, b) => a - b), [2, 5, 9]);
});

test('tom: tônica D dórico começa em D', () => {
  const cfg = cfgRoda({tonica: 2, intervalos: DORICO});
  assert.strictEqual(D.le(ponto(0, 0.1), geo, cfg).midi, 50);
  assert.strictEqual(D.le(ponto(2 / 7, 0.1), geo, cfg).midi, 53);   // F (3ª menor)
});

test('espiral: girando no mesmo sentido, a altura só sobe', () => {
  const cfg = cfgRoda({forma: 'espiral'});
  let ant = -1;
  for(let st = 0; st <= 36; st += 0.5){
    const p = D.pontoEspiral(st, geo, cfg);
    const n = D.le(p, geo, cfg);
    assert.ok(n, 'nota em ' + st);
    assert.ok(n.midi >= ant, 'subiu em ' + st + ': ' + n.midi + ' < ' + ant);
    ant = n.midi;
  }
  assert.strictEqual(ant, 48 + 36);
});

test('espiral: só notas da escala', () => {
  const cfg = cfgRoda({forma: 'espiral', tonica: 9, intervalos: PENT_MENOR, base: 36});
  const pcs = new Set(D.escala(9, PENT_MENOR));
  for(let st = 0; st <= 36; st += 0.25){
    const n = D.le(D.pontoEspiral(st, geo, cfg), geo, cfg);
    assert.ok(pcs.has(n.midi % 12), 'fora da escala: ' + n.midi);
  }
});

test('seguidor: tremor na fronteira não metralha notas', () => {
  const cfg = cfgRoda(), seg = D.seguidor(0.25);
  const fronteira = 0.5 / 7;   // entre C e D
  let novas = 0;
  for(let i = 0; i < 40; i++){
    const v = fronteira + (i % 2 ? 0.004 : -0.004);
    if(seg(ponto(v, 0.1), geo, cfg).nova) novas++;
  }
  assert.strictEqual(novas, 1);
  // passando de vez pra dentro de D, troca
  const r = seg(ponto(1 / 7, 0.1), geo, cfg);
  assert.strictEqual(r.nova, true);
  assert.strictEqual(r.nota.midi, 50);
});

test('seguidor: soltar a caneta e encostar de novo toca de novo', () => {
  const cfg = cfgRoda(), seg = D.seguidor();
  assert.strictEqual(seg(ponto(0, 0.1), geo, cfg).nova, true);
  assert.strictEqual(seg(ponto(0, 0.12), geo, cfg).nova, false);
  seg.solta();
  assert.strictEqual(seg(ponto(0, 0.12), geo, cfg).nova, true);
});

test('pinça com histerese', () => {
  const p = D.pinca(0.3, 0.45);
  assert.deepStrictEqual([0.6, 0.35, 0.29, 0.4, 0.44, 0.46, 0.35].map(p), [false, false, true, true, true, false, false]);
});

test('força pela velocidade fica entre 0.25 e 1', () => {
  assert.strictEqual(D.forca(0), 0.25);
  assert.strictEqual(D.forca(1e6), 1);
  assert.ok(D.forca(400) < D.forca(1600));
});

test('filtro 1€ converge para o valor parado', () => {
  const f = D.umEuro(1, 0.01);
  let y = 0;
  for(let t = 0; t < 2000; t += 16) y = f(t === 0 ? 0 : 100 + (t % 32 ? 1 : -1), t);
  assert.ok(Math.abs(y - 100) < 1.5, 'y = ' + y);
});

// ---- timbres (desenho/som.js) ----
const SOM = require('../desenho/som.js');
// frequência fundamental por autocorrelação num trecho já estável
function f0(x, sr, ini){
  const N = 4096, seg = x.subarray(ini, ini + N);
  let melhor = 0, lagM = 0;
  for(let lag = Math.floor(sr / 1200); lag < Math.floor(sr / 50); lag++){
    let s = 0; for(let i = 0; i + lag < N; i++) s += seg[i] * seg[i + lag];
    if(s > melhor){ melhor = s; lagM = lag; }
  }
  return sr / lagM;
}
const cents = (a, b) => 1200 * Math.log2(a / b);

for(const timbre of ['piano', 'guitarra']){
  test(timbre + ': amostra finita, sem estourar, afinada', () => {
    const sr = 44100;
    for(const m of [45, 60, 72]){
      const x = SOM[timbre](m, sr);
      let pico = 0, ok = true;
      for(const v of x){ if(!Number.isFinite(v)) ok = false; pico = Math.max(pico, Math.abs(v)); }
      assert.ok(ok, 'NaN em ' + m);
      assert.ok(pico > 0.1 && pico <= 1, 'pico ' + pico + ' em ' + m);
      const c = cents(f0(x, sr, Math.floor(sr * 0.25)), SOM.hz(m));
      assert.ok(Math.abs(c) < 30, timbre + ' ' + m + ' desafinado ' + c.toFixed(1) + ' cents');
    }
  });
}

test('timbres decaem (a nota morre sozinha)', () => {
  const sr = 22050;
  for(const timbre of ['piano', 'guitarra']){
    const x = SOM[timbre](60, sr);
    const rms = (a, b) => { let s = 0; for(let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
    assert.ok(rms(x.length - 2000, x.length) < rms(1000, 3000) * 0.25, timbre);
  }
});

// ---- forma "duas mãos" ----
const geo2 = {W: 1200, H: 800, cx: 600, cy: 400, rMin: 60, rMax: 360};
const Z = D.zonas(geo2);
const cfg2 = extra => Object.assign({forma: 'maos', tonica: 0, intervalos: JONIO, base: 48, oitavas: 2, filtro: 'escala', grau: 0}, extra);
const naEscada = (grau, inv) => ({x: Z.esq.x0 + (inv + 0.5) / 3 * (Z.esq.x1 - Z.esq.x0), y: Z.esq.y1 - (grau + 0.5) / 7 * (Z.esq.y1 - Z.esq.y0)});
const naTecla = (i, n) => ({x: Z.dir.x0 + (i + 0.5) / n * (Z.dir.x1 - Z.dir.x0), y: 400});

test('escada: grau de baixo pra cima, inversão pela largura', () => {
  assert.deepStrictEqual([0, 3, 6].map(g => D.leEscada(naEscada(g, 0), geo2, cfg2()).grau), [0, 3, 6]);
  assert.strictEqual(D.leEscada(naEscada(4, 2), geo2, cfg2()).inv, 2);
  assert.strictEqual(D.leEscada(naTecla(3, 15), geo2, cfg2()), null);   // na zona da direita não é escada
});

test('teclado: escala da esquerda pra direita, a altura da mão não muda a nota', () => {
  const ts = D.teclas(cfg2());
  assert.strictEqual(ts.length, 15);   // 2 oitavas de dó maior + o dó de cima
  assert.deepStrictEqual([0, 1, 7, 14].map(i => D.leTeclado(naTecla(i, 15), geo2, cfg2()).midi), [48, 50, 60, 72]);
  const p = naTecla(4, 15);
  assert.strictEqual(D.leTeclado({x: p.x, y: Z.dir.y0 + 5}, geo2, cfg2()).midi, D.leTeclado({x: p.x, y: Z.dir.y1 - 5}, geo2, cfg2()).midi);
});

test('teclado com filtro acorde: tecla fora do acorde cai na nota do acorde mais perto', () => {
  const c = cfg2({filtro: 'acorde', grau: 4});   // G = G B D
  const pcs = new Set();
  for(let i = 0; i < 15; i++) pcs.add(D.leTeclado(naTecla(i, 15), geo2, c).midi % 12);
  assert.deepStrictEqual([...pcs].sort((a, b) => a - b), [2, 7, 11]);
});

test('voicing: tríade fechada, inversões e baixo', () => {
  assert.deepStrictEqual(D.voicing(cfg2(), 0, 0, 48), [48, 52, 55]);   // C E G
  assert.deepStrictEqual(D.voicing(cfg2(), 0, 1, 48), [52, 55, 60]);   // E G C
  assert.deepStrictEqual(D.voicing(cfg2(), 1, 0, 48), [50, 53, 57]);   // D F A
  assert.deepStrictEqual(D.voicing(cfg2(), 6, 2, 48), [53, 59, 62]);   // B° 2ª inversão: F B D
  assert.strictEqual(D.baixo(cfg2({tonica: 2, intervalos: DORICO}), 4, 36), 45);   // v de ré dórico = A1
});

test('histerese genérica: tremor entre dois graus da escada não repete o acorde', () => {
  const c = cfg2(), h = D.histerese(p => D.leEscada(p, geo2, c), D.vizinhosEscada(geo2, c, 0.25));
  const fronteira = Z.esq.y1 - 1 / 7 * (Z.esq.y1 - Z.esq.y0);
  let novas = 0;
  for(let i = 0; i < 30; i++) if(h({x: naEscada(0, 0).x, y: fronteira + (i % 2 ? 2 : -2)}).nova) novas++;
  assert.strictEqual(novas, 1);
  assert.strictEqual(h(naEscada(2, 0)).nova, true);
});
