// Mãos sintéticas para os testes e para a verificação no navegador. Sem DOM. Não é um teste (o nome não termina em .test.js).
// Constrói os 21 pontos de uma mão a partir de onde cada dedo está (corda 1..6, casa), passando pelo braço "verdadeiro" G.
const Geo = require('../violao-camera/geometria.js');
const Formas = require('../violao-camera/formas.js');

// mulberry32 + Box-Muller: ruído repetível
function rng(seed){ let a = seed >>> 0; const u = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {u, n: () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u())}; }

// dedos: [{dedo, corda (1..6, pode ser fração), casa (inteiro = meio da casa, ou f contínuo se f:true), pestana?: {de, ate, ponta: 'aguda'|'grave'}}]
// Devolve 21 pontos {x, y} na tela. Dedo dobrado: nó e juntas fora da reta ponta→nó. Pestana: indicador reto atravessando as cordas.
function maoSintetica(G, dedos, {dx = {}, dy = {}} = {}){
  const P = Array.from({length: 21}, () => ({x: 0, y: 0})), pos = (d, i) => { const c = 6 - d.corda, f = d.f != null ? d.f : d.casa - 0.5, q = G.tela(c, f); return {x: q.x + (dx[i] || 0), y: q.y + (dy[i] || 0)}; };
  const base = G.tela(2.5, 1), lado = G.tela(0, 1), mm = G.escalaPx();
  // direção "para onde está a palma": do lado agudo para o grave, através do braço
  let ux = lado.x - G.tela(5, 1).x, uy = lado.y - G.tela(5, 1).y; const un = Math.hypot(ux, uy); ux /= un; uy /= un;
  const nx = -uy, ny = ux;   // perpendicular (ao longo do braço)
  const cab = [[1, 8, 5, 6, 7], [2, 12, 9, 10, 11], [3, 16, 13, 14, 15], [4, 20, 17, 18, 19]];
  // pulso e nós de quem não está apertando: mão aberta de lado
  const ctr = dedos.length ? dedos.reduce((a, d, i) => ({x: a.x + pos(d, i).x / dedos.length, y: a.y + pos(d, i).y / dedos.length}), {x: 0, y: 0}) : base;
  P[0] = {x: ctr.x + ux * 120 * mm / 3, y: ctr.y + uy * 120 * mm / 3};
  P[1] = P[2] = P[3] = P[4] = {x: P[0].x, y: P[0].y};
  for(const [dedo, it, im, ip, id] of cab){
    const i = dedos.findIndex(d => d.dedo === dedo), d = dedos[i], L = 30 * mm;   // 30 mm do nó até a ponta
    if(!d){ // dedo levantado e esticado, fora do braço: ponta bem longe do braço para o lado do pulso
      const mcp = {x: P[0].x + nx * (dedo - 2.5) * 9 * mm, y: P[0].y + ny * (dedo - 2.5) * 9 * mm}, tip = {x: mcp.x + ux * 1.2 * L * 2, y: mcp.y + uy * 1.2 * L * 2};
      P[im] = mcp; P[it] = tip; P[ip] = {x: mcp.x + (tip.x - mcp.x) * 0.4, y: mcp.y + (tip.y - mcp.y) * 0.4}; P[id] = {x: mcp.x + (tip.x - mcp.x) * 0.75, y: mcp.y + (tip.y - mcp.y) * 0.75}; continue; }
    const tip = pos(d, i); P[it] = tip;
    if(d.pestana){ // reta: da ponta (numa das pontas da pestana) até o nó, do outro lado
      const grave = d.pestana.ponta === 'grave', f = d.f != null ? d.f : d.casa - 0.5, a = G.tela(6 - (grave ? d.pestana.de : d.pestana.ate), f), b = G.tela(6 - (grave ? d.pestana.ate : d.pestana.de), f);
      const mcp = {x: b.x + (b.x - a.x) / Math.max(1, Math.abs(d.pestana.de - d.pestana.ate)), y: b.y + (b.y - a.y) / Math.max(1, Math.abs(d.pestana.de - d.pestana.ate))}; P[it] = a; P[im] = mcp;
      P[ip] = {x: a.x + (mcp.x - a.x) * 0.6, y: a.y + (mcp.y - a.y) * 0.6}; P[id] = {x: a.x + (mcp.x - a.x) * 0.3, y: a.y + (mcp.y - a.y) * 0.3}; continue; }
    // dobrado: o nó fica para o lado do pulso, e as juntas saem da reta (ponto de curvatura ao longo do braço)
    const mcp = {x: tip.x + ux * L, y: tip.y + uy * L};
    P[im] = mcp; P[ip] = {x: mcp.x + (tip.x - mcp.x) * 0.5 + nx * 0.35 * L, y: mcp.y + (tip.y - mcp.y) * 0.5 + ny * 0.35 * L}; P[id] = {x: mcp.x + (tip.x - mcp.x) * 0.8 + nx * 0.2 * L, y: mcp.y + (tip.y - mcp.y) * 0.8 + ny * 0.2 * L};
  }
  P[5] = P[5] || P[0]; return P;
}

// uma forma do dicionário → lista de dedos. Dedo 0 (sem dedo indicado) recebe o dedo livre mais próximo
function dedosDaForma(forma, {comPestana = true, ponta = 'aguda'} = {}){
  const cel = forma.cel.filter(x => !x.cob), usados = new Set(), out = [];
  const pest = comPestana && forma.pestana;
  for(const x of cel){ let d = x.dedo || 0; if(!d){ d = [1, 2, 3, 4].find(k => !usados.has(k)) || 1; }
    if(pest && x.barra){ if(usados.has(1)) continue; usados.add(1); out.push({dedo: 1, corda: 6 - (ponta === 'grave' ? forma.pestana.de : forma.pestana.ate), casa: x.n, pestana: {de: 6 - forma.pestana.de, ate: 6 - forma.pestana.ate, ponta}}); continue; }
    if(usados.has(d)) { d = [1, 2, 3, 4].find(k => !usados.has(k)); if(!d) continue; } usados.add(d); out.push({dedo: d, corda: 6 - x.c, casa: x.n}); }
  return out;
}
module.exports = {rng, maoSintetica, dedosDaForma, Geo, Formas};
