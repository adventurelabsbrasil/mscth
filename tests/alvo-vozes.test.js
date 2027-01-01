const test = require('node:test'), assert = require('node:assert'), {readFileSync} = require('node:fs'), {join} = require('node:path');
// alvo.js é módulo de navegador; carrega por data: URL para testar só a escolha das vozes
const mod = import('data:text/javascript,' + encodeURIComponent(readFileSync(join(__dirname, '../tocando/alvo.js'), 'utf8')));
const horas = (a, b) => { const d = ((b - a) % 12 + 12) % 12; return Math.min(d, 12 - d); };
async function troca(de, para, fica = []){
  const {casa} = await mod, os = de.map(midi => ({midi, fica: fica.includes(midi)})), pares = [];
  for(const m of para) for(const o of os) pares.push({m, o, custo: horas(m, o.midi) + Math.abs(m - o.midi) / 24 + (o.fica ? 3 : 0)});
  return Object.fromEntries([...casa(para, pares)].map(([m, o]) => [m, o.midi]));
}
test('F/C → G/D: cada voz anda 2 semitons', async () => assert.deepStrictEqual(await troca([60,65,69], [62,67,71]), {62:60, 67:65, 71:69}));
test('F/C → G/B: as três descem, como a mão', async () => assert.deepStrictEqual(await troca([60,65,69], [59,62,67]), {59:60, 62:65, 67:69}));
test('origem que saiu serve a um destino só; a que ficou pode se dividir', async () => {
  assert.strictEqual(Object.keys(await troca([60], [60,64])).length, 1);
  assert.strictEqual(Object.keys(await troca([60], [62,64], [60])).length, 2); });
test('acorde cheio resolve rápido', async () => { const t = Date.now(); await troca([36,43,48,52,55,60,64,67,72,76], [41,48,53,57,60,65,69,72,77,81]); assert.ok(Date.now() - t < 60, `${Date.now() - t} ms`); });
