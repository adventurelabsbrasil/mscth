// acorde: um nome só nas duas páginas, função no tom, simetria e troca de notas
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = require('../tunel/acorde.js');
const S = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], nm = p => S[((p % 12) + 12) % 12];
const ci = (root, suf, bass) => { const d = A.acordeDef(suf); return {root, suf, q: d[2], bass: bass == null ? root : bass}; };
const Am = {tonic: 9, mode: 'menor'}, G = {tonic: 7, mode: 'maior'}, C = {tonic: 0, mode: 'maior'};

const html = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function doApp(){   // identifyChord da página principal
  const s = html('index.html'), i = s.indexOf('const KB_CHORD_PATTERNS'), j = s.indexOf('// Determina se o acorde identificado corresponde');
  return new Function('ACORDES_TODOS', 'cifraBR', 'pcName', 'modeContainsChrom', s.slice(i, j) + ';return identifyChord')(A.ACORDES_TODOS, A.cifraBR, nm, () => -1);
}
function doTunel(){   // chordInfo + chordName do túnel
  const s = html('tunel.html'), i = s.indexOf('function chordInfo(ms){'), j = s.indexOf('const chordNotes=');
  return new Function('TPL', 'TPL_VIVO', 'nm', s.slice(i, j) + ';return ms=>chordName(chordInfo(ms))')(A.ACORDES, A.ACORDES_TODOS, nm);
}

test('o mesmo acorde tem o mesmo nome no app e no túnel, nas 12 fundamentais e em toda inversão (duas notas são intervalo, não acorde)', () => {
  const app = doApp(), tunel = doTunel();
  const dif = new Set();
  for(const [suf, iv] of A.ACORDES_TODOS.filter(a => a[1].length > 2)) for(let r = 0; r < 12; r++) for(const b of iv){
    const bass = (r + b) % 12, ms = [36 + bass, ...iv.filter(x => x !== b).map(x => 60 + (r + x) % 12)];
    const t = tunel(ms), a = app(ms.map(m => m % 12), bass).displayName; if(t !== a) dif.add(t + ' × ' + a); }
  assert.deepStrictEqual([...dif], []);
});

test('cifra brasileira: sufixo, nome inteiro e baixo', () => {
  assert.strictEqual(A.cifraBR('Cmaj7'), 'C7M'); assert.strictEqual(A.cifraBR('Bø7'), 'Bm7(♭5)');
  assert.strictEqual(A.cifraBR('B♭maj7/D'), 'B♭7M/D'); assert.strictEqual(A.cifraBR('C6/9'), 'C6(9)');
  assert.strictEqual(A.cifraBR('Am/C'), 'Am/C'); assert.strictEqual(A.cifraBR('C7M'), 'C7M');
  assert.strictEqual(A.cifraBR('Dm9'), 'Dm7(9)'); assert.strictEqual(A.cifraBR('Bø♭9'), 'Bm7(♭5,♭9)');
});

test('por extenso e intervalos', () => {
  assert.strictEqual(A.acordeExtenso(ci(4, '7'), nm), 'mi maior com sétima menor');
  assert.strictEqual(A.acordeExtenso(ci(9, 'm', 0), nm), 'lá menor, com dó no baixo');
  assert.deepStrictEqual(A.acordeIntervalos(ci(4, '7')), ['1', '3M', '5J', '7m']);
  assert.deepStrictEqual(A.acordeIntervalos(ci(0, '°7')), ['1', '3m', '5dim', '7dim']);
});

test('função no tom', () => {
  const f = (c, k) => A.acordeFuncao(c, k).nome;
  assert.deepStrictEqual([['Em', ci(4, 'm')], ['C', ci(0, '')], ['G', ci(7, '')], ['D', ci(2, '')]].map(([, c]) => f(c, G)), ['tônica relativa', 'subdominante', 'tônica', 'dominante']);
  assert.strictEqual(f(ci(4, '7'), Am), 'dominante'); assert.strictEqual(f(ci(9, 'm'), Am), 'tônica');
  assert.strictEqual(f(ci(2, '7'), C), 'dominante secundária'); assert.strictEqual(A.acordeFuncao(ci(2, '7'), C).alvo, 7);
  assert.strictEqual(f(ci(1, '7'), C), 'dominante substituta'); assert.strictEqual(f(ci(5, 'm'), C), 'subdominante emprestada do modo menor');
  assert.strictEqual(f(ci(11, 'm7(♭5)'), C), 'dominante'); assert.strictEqual(f(ci(6, 'm'), C), 'fora do tom');
});

test('resolução: E7 em lá menor e G7 em dó maior', () => {
  assert.strictEqual(A.acordeResolve(ci(4, '7'), A.acordeFuncao(ci(4, '7'), Am), nm), 'pede Am: G♯ sobe pra A, D desce pra C');
  assert.strictEqual(A.acordeResolve(ci(7, '7'), A.acordeFuncao(ci(7, '7'), C), nm), 'pede C: B sobe pra C, F desce pra E');
  assert.strictEqual(A.acordeResolve(ci(0, ''), A.acordeFuncao(ci(0, ''), C), nm), '');
});

test('simetria: aumentado, diminuto, espelhos', () => {
  const s = suf => A.acordeSimetria(A.acordeDef(suf)[1]);
  assert.deepStrictEqual([s('+').giros, s('+').versoes, s('+').passos], [3, 4, [4, 4, 4]]);
  assert.deepStrictEqual([s('°7').giros, s('°7').versoes], [4, 3]);
  assert.ok(s('7M').espelho && s('m7').espelho && !s('').espelho && !s('7').espelho);
  assert.strictEqual(s('').par, 'm'); assert.strictEqual(s('7').par, 'm7(♭5)');
  assert.match(A.acordeSimetriaTxt(ci(0, '°7'), nm), /D♯°7, F♯°7, A°7/);
});

test('troca: notas comuns ficam, as outras andam o mínimo', () => {
  const t = (a, b) => A.acordeTroca(a, b).map(p => p.join('>')).sort();
  assert.deepStrictEqual(t([4, 7, 11], [0, 4, 7]), ['11>0', '4>4', '7>7']);            // Em → C
  assert.deepStrictEqual(t([0, 4, 7], [7, 11, 2]), ['0>11', '4>2', '7>7']);            // C → G
  assert.deepStrictEqual(t([7, 11, 2], [2, 6, 9]), ['11>9', '2>2', '7>6']);            // G → D
  assert.strictEqual(A.acordeTroca([0, 4, 7], [0, 4, 7, 11]).length, 4);               // ganha a sétima: uma ponta se divide
  assert.strictEqual(A.acordeTroca([0, 4, 7, 10], [0, 7]).length, 4);                  // perde notas: pontas se juntam
  assert.deepStrictEqual(A.acordeTroca([], [0]), []);
});
