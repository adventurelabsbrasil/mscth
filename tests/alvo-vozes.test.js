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
test('acorde cheio cabe num quadro da tela', async () => { await mod; let ms = Infinity;   // melhor de 5: uma medida só pega a máquina ocupada
  for(let i = 0; i < 5; i++){ const t = performance.now(); await troca([36,43,48,52,55,60,64,67,72,76], [41,48,53,57,60,65,69,72,77,81]); ms = Math.min(ms, performance.now() - t); }
  assert.ok(ms < 16, `${ms} ms`); });
test('com muitas origens, valem as mais recentes', async () => { const {casa} = await mod, os = Array.from({length: 15}, (_, i) => ({midi: i}));
  assert.strictEqual(casa([99], os.map((o, i) => ({m: 99, o, custo: i}))).get(99).midi, 0); });

const acha = async (...ms) => (await mod).encontros(ms.map(midi => ({midi, b: 1})));
test('harmônicos: dó e sol dividem o mesmo sol, quase exato', async () => { const e = (await acha(60, 67)).find(x => Math.round(x.f) === 79); assert.ok(e && e.desvio < 0.03, JSON.stringify(e)); });
test('harmônicos: dó e mi se encontram com erro audível', async () => { const e = (await acha(60, 64)).find(x => Math.round(x.f) === 88); assert.ok(e && e.desvio > 0.1 && e.desvio < 0.2, JSON.stringify(e)); });
test('harmônicos: semitom não se encontra em lugar nenhum', async () => { assert.deepStrictEqual(await acha(60, 61), []); assert.deepStrictEqual(await acha(64, 65), []); });
test('harmônicos: nota ainda apagada não gera faísca inválida', async () => assert.deepStrictEqual((await mod).encontros([{midi: 60, b: 0}, {midi: 67, b: 0}]), []));
