// Tremor crescente nas pontas dos dedos: quanto o leitor acerta com mãos SINTÉTICAS. Não é medida com violão real.
// Modelo: cada ponta anda em torno do lugar certo (AR(1), rho 0.8, 30 quadros/s, 1 s de leitura) com desvio-padrão em mm no plano do braço.
const test = require('node:test'), assert = require('node:assert/strict');
const S = require('./violao-sintetico.js'), {Geo, Formas} = S, L = require('../violao-camera/leitor.js');
const W = 1280, H = 720, persp = [{x: 210, y: 260}, {x: 205, y: 390}, {x: 1010, y: 430}, {x: 1020, y: 230}];
const G = Geo.criaGeometria(persp), forma = id => Formas.FORMAS.find(f => f.id === id);
// as formas que um iniciante monta: abertas e com pestana
const COMUNS = ['x32010', 'x02220', '320003', 'xx0232', '022100', 'x02210', '022000', 'xx0231', 'x02020', 'x21202', 'x32310', 'xx0212', '020100', '320001', 'x02010', 'x32000', 'E@1', 'Am@2', 'Am@3', 'E@3', 'Em@5'];

function ruidosa(dedos, sig, r, est){
  return dedos.map((d, i) => { const e = est[i] ||= {a: 0, b: 0, vis: 0}; const rho = 0.8, q = Math.sqrt(1 - rho * rho);
    e.a = rho * e.a + q * sig * r.n(); e.b = rho * e.b + q * sig * r.n();
    const c0 = 6 - d.corda, s0 = Geo.pos(d.casa - 0.5), t0 = Geo.cordaT(c0, s0), s = Math.max(1, s0 + e.a), t = t0 + (d.pestana ? 0 : e.b), f = Geo.casaDe(s), c = t / Geo.espac(s) + 2.5;
    return {...d, corda: 6 - c, f}; });
}
function roda(id, sig, semente){
  const f = forma(id), dedos = S.dedosDaForma(f), r = S.rng(semente), est = [], lt = L.criaLeitor(); lt.definirGeometria(G); let res;
  for(let k = 0; k < 30; k++) res = lt.atualiza([S.maoSintetica(G, ruidosa(dedos, sig, r, est))], k / 30);
  return {f, res};
}
function varredura(sigs, tentativas){
  const tab = {}, conf = {};
  for(const sig of sigs){ let n = 0, top1 = 0, top2 = 0, firmeOk = 0, firme = 0, firmeErrado = 0, incerto = 0;
    for(const id of COMUNS) for(let k = 0; k < tentativas; k++){ const {f, res} = roda(id, sig, 1000 * sig + 17 * k + COMUNS.indexOf(id) * 7919 + 1); n++;
      const certo = res.nome && res.nome.cifra === f.rotulo, nos2 = res.hipoteses.slice(0, 2).some(h => h.rotulo === f.rotulo);
      top1 += certo; top2 += nos2; if(res.estado === 'incerto') incerto++; else { firme++; if(certo) firmeOk++; else firmeErrado++; }
      if(!certo && sig >= 2){ const m = conf[f.rotulo + ' → ' + (res.nome ? res.nome.cifra || res.nome.titulo : '—')] = (conf[f.rotulo + ' → ' + (res.nome ? res.nome.cifra || res.nome.titulo : '—')] || 0) + 1; } }
    tab[sig] = {n, top1: top1 / n, top2: top2 / n, incerto: incerto / n, firmeErrado: firmeErrado / n, acertoQuandoFirme: firme ? firmeOk / firme : 1}; }
  return {tab, conf};
}

test('tremor crescente: o acerto cai devagar e o "incerto" sobe antes do erro firme', () => {
  const sigs = [0, 1, 2, 3, 4, 6, 8], {tab, conf} = varredura(sigs, 8), pct = x => (100 * x).toFixed(0).padStart(3) + '%';
  console.log('\n  tremor(mm)  acerta(1ª)  acerta(entre as 2)  incerto  errou com certeza  acerto quando firme   [n=' + tab[0].n + ' por linha, 21 formas comuns, mãos sintéticas]');
  for(const s of sigs){ const t = tab[s]; console.log(`  ${String(s).padStart(5)}       ${pct(t.top1)}        ${pct(t.top2)}             ${pct(t.incerto)}      ${pct(t.firmeErrado)}               ${pct(t.acertoQuandoFirme)}`); }
  const pares = Object.entries(conf).sort((a, b) => b[1] - a[1]).slice(0, 12); console.log('  confusões mais comuns (tremor >= 2 mm): ' + pares.map(([k, v]) => `${k} (${v})`).join(' · '));
  assert.ok(tab[0].top1 >= 0.95, 'sem tremor: ' + tab[0].top1); assert.equal(tab[0].firmeErrado, 0);
  assert.ok(tab[1].top1 >= 0.9, '1 mm: ' + tab[1].top1);
  assert.ok(tab[2].top1 >= 0.7, '2 mm: ' + tab[2].top1);
  assert.ok(tab[2].top2 >= 0.85, '2 mm entre as duas: ' + tab[2].top2);
  // o erro firme (errou sem avisar) fica pequeno até 3 mm
  assert.ok(tab[3].firmeErrado <= 0.15, 'errou com certeza a 3 mm: ' + tab[3].firmeErrado);
  // monotonia grosseira: mais tremor nunca melhora o acerto de forma clara
  for(let i = 1; i < sigs.length; i++) assert.ok(tab[sigs[i]].top1 <= tab[sigs[i - 1]].top1 + 0.06, `sig ${sigs[i]}`);
  assert.ok(tab[8].top1 < tab[0].top1);
});
test('a 2 mm de tremor ainda dá para ler a casa certa quase sempre', () => {
  let n = 0, ok = 0; for(const id of ['x32010', 'x02210', '022000', 'xx0232']) for(let k = 0; k < 10; k++){ const {f, res} = roda(id, 2, 99 + k); const esp = S.dedosDaForma(f).map(d => d.casa).sort(), lido = res.dedos.map(d => d.casa).sort(); n++; ok += esp.join() === lido.join(); }
  assert.ok(ok / n >= 0.85, 'casas certas: ' + ok / n);
});
