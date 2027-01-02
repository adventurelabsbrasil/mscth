// Leitura da mão REAL pela câmera: das pontas dos 4 dedos ao acorde mais provável. Sem DOM. Nasceu de uma gravação com violão de verdade (01/01/2027).
// O que a gravação mostrou, e as mãos simuladas não:
//   - visto de frente, o dedo que aperta parece reto: "esticado" não quer dizer "no ar";
//   - os 4 dedos aparecem sempre, apertando ou não: dedo sobrando é normal e custa pouco;
//   - a casa sai certa, mas a ponta aparece deslocada para o lado grave, mais no indicador e no médio. O desvio é por dedo e se aprende.
// Limite: a corda tem erro de ~0,8 corda. Dá para escolher o acorde entre formas conhecidas; não dá para afirmar, só pela imagem, que um dedo está na corda vizinha.
// Saída no mesmo formato de leitor.js. `dedos` traz o lugar que a melhor forma pede, com a confiança de cada um.
(function(raiz){
  const Formas = typeof module !== 'undefined' ? require('./formas.js') : raiz.VCFormas, {FORMAS} = Formas, PONTAS = [8, 12, 16, 20];
  const DESVIO = {c: [-1.38, -1.51, -0.48, -0.28], f: 0.30};   // em cordas (negativo = para o grave) e em casas; ponto de partida, o "ensinar" ajusta
  const SC = 0.8, SF = 0.25, TROCA = 1, SOBRA = 2.2, MINDINHO = 0.5, PRIOR = 1.5;
  const PERM = []; (function go(a, l){ l.length ? l.forEach((x, i) => go([...a, x], l.filter((_, j) => j !== i))) : PERM.push(a); })([], [0, 1, 2, 3]);
  // o que cada forma pede da mão: uma posição por dedo; a pestana conta como um dedo, sem corda definida
  const PEDE = FORMAS.map(F => { const cel = F.cel.filter(x => !x.cob), b = cel.filter(x => x.barra); return b.length ? [{...b[0], livre: true}, ...cel.filter(x => !x.barra)] : cel; });
  const mediana = v => [...v].sort((a, b) => a - b)[v.length >> 1];

  function maoDoBraco(maos, G){ let m = null; for(const q of maos || []){ const c = PONTAS.map(i => q[i] && G.celula(q[i].x, q[i].y)); if(c.some(k => !k || !isFinite(k.f) || !isFinite(k.c))) continue;
      const perto = c.filter(k => k.f > -0.7 && k.f < 12 && k.c > -3.5 && k.c < 6.5).length; if(perto < 3) continue; const e = c.reduce((s, k) => s + Math.abs(k.c - 2.5), 0); if(!m || perto > m.perto || perto === m.perto && e < m.e) m = {perto, e, c: c.map(k => ({c: k.c, f: k.f}))}; } return m && m.c; }
  function custo(i, obs, dv){ const U = PEDE[i]; if(U.length > 4) return {v: 99, p: null}; let melhor = {v: Infinity, p: null};
    for(const p of PERM){ let v = (4 - U.length) * SOBRA, usaMindinho = false; for(let k = 0; k < U.length && v < melhor.v + 1; k++){ const h = U[k], d = p[k], q = obs[d]; if(d === 3) usaMindinho = true; if(!h.livre) v += 0.5 * ((q.c - dv.c[d] - h.c) / SC) ** 2; v += 0.5 * ((q.f - dv.f - h.f) / SF) ** 2; if(h.dedo && h.dedo - 1 !== d) v += TROCA; } if(U.length < 4 && !usaMindinho) v -= MINDINHO; if(v < melhor.v) melhor = {v, p}; } return melhor; }

  // amostras = [{rotulo, obs}] de acordes que a pessoa montou a pedido. Desvio = mediana do que se viu menos o lugar certo; poucos dados puxam para o ponto de partida
  function aprende(amostras, base = DESVIO){ const ID = {Am: 'x02210', C: 'x32010', G: ['320003', '320033'], Em: '022000', D: 'xx0232'}, c = [[], [], [], []], f = [];
    for(const rot of new Set(amostras.map(a => a.rotulo))){ const S = amostras.filter(a => a.rotulo === rot), ids = [].concat(ID[rot] || []), cand = FORMAS.map((F, i) => ({F, i})).filter(x => ids.includes(x.F.id)); if(S.length < 10 || !cand.length) continue;
      const obs = [0, 1, 2, 3].map(d => ({c: mediana(S.map(s => s.obs[d].c)), f: mediana(S.map(s => s.obs[d].f))})), {i, k} = cand.map(x => ({i: x.i, k: custo(x.i, obs, base)})).sort((a, b) => a.k.v - b.k.v)[0];
      if(k.v > 25) continue; PEDE[i].forEach((h, j) => { const d = k.p[j]; c[d].push(obs[d].c - h.c); f.push(obs[d].f - h.f); }); }
    if(f.length < 6) return null; const med = (v, b) => (v.reduce((x, y) => x + y, 0) + b) / (v.length + 1); return {c: c.map((v, d) => med(v, base.c[d])), f: med(f, base.f)}; }

  function criaLeitorMao(opc){ const o = {desvio: DESVIO, tau: 0.35, corteOk: 0.55, razao: 1.8, max: 11, soltaEm: 0.5, ...opc}; let G = null, dv = o.desvio, custos = null, tAnt = null, sumiu = null, pin = null, lider = null, obsS = null;
    const vazio = t => ({t, estado: 'vazio', dedos: [], nome: null, supostas: null, hipoteses: [], melhorForma: null, fixada: pin});
    function atualiza(maos, t){ const obs = G && maoDoBraco(maos, G); if(!obs){ sumiu ??= t; if(t - sumiu > 0.3){ custos = null; lider = null; obsS = null; } if(t - sumiu > o.soltaEm) pin = null; tAnt = t; return vazio(t); } sumiu = null;
      const dt = tAnt == null ? 0 : Math.min(0.2, Math.max(0, t - tAnt)), a = custos ? 1 - Math.exp(-dt / o.tau) : 1; tAnt = t; obsS = obsS ? obsS.map((q, d) => ({c: q.c + (obs[d].c - q.c) * a, f: q.f + (obs[d].f - q.f) * a})) : obs;
      const res = FORMAS.map((F, i) => custo(i, obs, dv)); custos = custos ? custos.map((v, i) => v + (res[i].v - v) * a) : res.map(r => r.v);
      const grupos = new Map(); let mn = Infinity; const tot = custos.map((v, i) => { const x = v - FORMAS[i].prior * PRIOR; if(x < mn) mn = x; return x; }); let Z = 0; tot.forEach((x, i) => { const F = FORMAS[i]; if(!F.rotulo) return; const p = Math.exp(mn - x); Z += p; const g = grupos.get(F.rotulo); if(!g) grupos.set(F.rotulo, {rotulo: F.rotulo, p, i, x}); else { g.p += p; if(x < g.x){ g.x = x; g.i = i; } } });
      const L = [...grupos.values()].sort((x, y) => y.p - x.p); L.forEach(g => { g.p /= Z; }); if(!lider || !grupos.has(lider) || grupos.get(lider).p * 1.3 < L[0].p) lider = L[0].rotulo; if(pin && (!grupos.has(pin) || grupos.get(pin).x > mn + 9)) pin = null;
      const g0 = grupos.get(pin || lider), ord = [g0, ...L.filter(g => g !== g0)], estado = pin ? 'fixada' : mn <= o.max && g0.p >= o.corteOk && g0.p / (ord[1] ? ord[1].p : 1e-9) >= o.razao ? 'ok' : 'incerto';
      const sup = F => ({soltas: F.soltas.map(c => 6 - c), abafadas: F.abafadas.map(c => 6 - c)}), hip = ord.slice(0, 4).map(g => { const F = FORMAS[g.i]; return {rotulo: g.rotulo, nome: F.nome, pontuacao: Math.round(g.p * 1000) / 1000, origem: 'forma', forma: F.id, custo: Math.round(g.x * 100) / 100, supostas: sup(F), divergencias: []}; });
      const k = custo(g0.i, obsS, dv), dedos = k.p ? PEDE[g0.i].map((h, j) => { const d = k.p[j], q = obsS[d], z = (h.livre ? 0 : ((q.c - dv.c[d] - h.c) / SC) ** 2) + ((q.f - dv.f - h.f) / SF) ** 2, F = FORMAS[g0.i]; return {dedo: d + 1, corda: 6 - h.c, casa: h.n, confianca: Math.round(Math.exp(-z / 6) * 100) / 100, ...(h.livre && F.pestana ? {pestana: {de: 6 - F.pestana.de, ate: 6 - F.pestana.ate}} : {})}; }).sort((x, y) => x.dedo - y.dedo) : [];
      return {t, estado, dedos, nome: hip[0].nome, supostas: hip[0].supostas, hipoteses: hip, melhorForma: {rotulo: hip[0].rotulo, forma: hip[0].forma, custo: hip[0].custo, pontuacao: hip[0].pontuacao, divergencias: []}, fixada: pin}; }
    return {definirGeometria(g){ G = g && !g.erro ? g : null; custos = null; pin = null; lider = null; obsS = null; }, atualiza, fixar(r){ pin = r; }, soltar(){ pin = null; }, definirDesvio(d){ dv = d || DESVIO; custos = null; }, get fixada(){ return pin; }}; }
  const api = {criaLeitorMao, maoDoBraco, aprende, DESVIO}; if(typeof module !== 'undefined') module.exports = api; else raiz.VCMao = api;
})(typeof window !== 'undefined' ? window : globalThis);
