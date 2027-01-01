const test = require('node:test'), assert = require('node:assert'), {readFileSync} = require('node:fs'), {join} = require('node:path');
const mod = import('data:text/javascript,' + encodeURIComponent(readFileSync(join(__dirname, '../tocando/relevo.js'), 'utf8')));
const {parseMidi} = require('../tunel/midi-parse.js');
const palco = (historia, liga = {}) => ({historia, mem: {}, agora: 999, preta: m => [1,3,6,8,10].includes(m % 12), cor: () => 'hsla(120,95%,55%,1)', ve: id => liga[id] ?? (id !== 'caminha')});
function ode(){ const b = readFileSync(join(__dirname, '../midis/ode-alegria.mid')), q = parseMidi(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  return q.notes.map(n => ({midi: n.m, vel: 0.6, t0: 1 + n.s * 0.6, t1: 1 + (n.s + n.d) * 0.6})).sort((a, b) => a.t0 - b.t0); }
// altura do terreno em volta do lugar de uma nota, somando as oitavas
async function serras(h){ const {terreno, lugar} = await mod, P = palco(h, {erosao: false}), S = terreno(P), cel = 2 * S.box.r / 199, v = [];
  for(let pc = 0; pc < 12; pc++){ let mx = 0; for(let o = 3; o <= 6; o++){ const [x, y] = lugar(pc + 12 * o, P.preta(pc)), i = Math.round((x - S.box.x + S.box.r) / cel), j = Math.round((y - S.box.y + S.box.r) / cel); mx = Math.max(mx, S.F[j * 200 + i] || 0); } v.push(mx); } return v; }

test('acorde com notas no mesmo instante entra inteiro', async () => { const {terreno} = await mod; assert.strictEqual(terreno(palco([60, 64, 67].map(midi => ({midi, vel: 1, t0: 5, t1: 6})))).D.length, 3); });
test('Ode à Alegria: as 238 notas entram e as duas maiores serras são sol e ré', async () => { const {terreno} = await mod, h = ode(); assert.strictEqual(terreno(palco(h)).D.length, 238);
  const v = await serras(h), ordem = v.map((x, pc) => [x, pc]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(x => x[1]).sort((a, b) => a - b); assert.deepStrictEqual(ordem, [2, 7]); });
test('andando, a mesma música ocupa um terreno maior', async () => { const {terreno} = await mod; assert.ok(terreno(palco(ode(), {caminha: true})).box.r > 1.3 * terreno(palco(ode())).box.r); });
test('a energia da nota só cresce e vai desacelerando', async () => { const {energia} = await mod, e = [0, 1, 2, 4].map(d => energia(60, 0.8, d)); assert.ok(e[0] === 0 && e[1] > 0 && e[2] - e[1] < e[1] && e[3] > e[2]); });
