// pedras (protótipo): cada acorde é uma pedra em 3D que nasce das próprias notas.
//   em volta = qual nota é (a mesma roda de 12) · para cima = altura do som · a pedra = o sólido entre as notas
// três notas dão uma lâmina, quatro com sétima um tetraedro, nonas e 13ªs uma pedra com mais lados. De cima, o contorno é o da
// roda do acorde (igual para fechado e aberto); de lado, vê-se como o acorde foi tocado. A pedra fica no centro e se transforma:
// a nota comum fica parada e cada ponta nova só anda quando a nota dela soa (o arpejo constrói a pedra).
// geometria sem DOM (roda no Node); o desenho usa o script principal. Precisa de acorde.js, melodia.js e roda.js antes.

const PED_R = 130, PED_CHAO = -105, PED_ST = 3.6;   // raio, chão e altura de um semitom, em unidades da cena
const pedY = m => PED_CHAO + 26 + (m - 36) * PED_ST;
function pedraPonto(p, m, R){ const a = -Math.PI / 2 + p / 12 * 2 * Math.PI, r = R || PED_R; return [r * Math.cos(a), pedY(m), r * Math.sin(a)]; }

const pSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], pDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pLen = a => Math.hypot(a[0], a[1], a[2]);
const pMed = v => v.reduce((s, q) => [s[0] + q[0] / v.length, s[1] + q[1] / v.length, s[2] + q[2] / v.length], [0, 0, 0]);

// sólido convexo entre os pontos, com cada lado lapidado em facetas (o meio do lado sai um pouco para fora).
// devolve {lados, facetas: [{v: [a, b, c], n: normal}], arestas: [[a, b]]}; lados = 1 quando os pontos cabem num plano
function pedraFaces(ptos){
  const V = []; ptos.forEach(p => { if(!V.some(q => pLen(pSub(p, q)) < 1)) V.push(p); });
  const out = {lados: 0, facetas: [], arestas: []}, N = V.length;
  if(N === 2) out.arestas.push([V[0], V[1]]);
  if(N < 3) return out;
  const faceta = (a, b, c, fora) => { let n = pCross(pSub(b, a), pSub(c, a)); const l = pLen(n); if(l < 1e-6) return; n = n.map(x => x / l); out.facetas.push({v: [a, b, c], n: pDot(n, fora) < 0 ? n.map(x => -x) : n}); };
  const C = pMed(V), faces = []; let plano = true, nP = null;
  for(let i = 0; i < N; i++) for(let j = i + 1; j < N; j++) for(let k = j + 1; k < N; k++){
    let n = pCross(pSub(V[j], V[i]), pSub(V[k], V[i])); const l = pLen(n); if(l < 1e-3) continue; n = n.map(x => x / l); nP = nP || n;
    let mais = 0, menos = 0; V.forEach((q, z) => { if(z === i || z === j || z === k) return; const d = pDot(pSub(q, V[i]), n); if(d > 0.5) mais++; else if(d < -0.5) menos++; });
    if(mais || menos) plano = false;
    if(!(mais && menos)) faces.push([[i, j, k], mais ? n.map(x => -x) : n]); }
  if(!nP) return out;
  if(plano){   // lâmina: um lado só, com corpo fino para os dois lados
    const u = pSub(V[0], C), ul = pLen(u) || 1, U = u.map(x => x / ul), W = pCross(nP, U), ord = V.slice().sort((a, b) => Math.atan2(pDot(pSub(a, C), W), pDot(pSub(a, C), U)) - Math.atan2(pDot(pSub(b, C), W), pDot(pSub(b, C), U)));
    out.lados = 1; [1, -1].forEach(s => { const f = nP.map(x => x * s), m = C.map((x, i) => x + f[i] * 13); ord.forEach((a, i) => faceta(a, ord[(i + 1) % N], m, f)); });
    ord.forEach((a, i) => out.arestas.push([a, ord[(i + 1) % N]])); return out; }
  out.lados = faces.length; const E = new Set();
  faces.forEach(([ix, n]) => { const [a, b, c] = ix.map(i => V[i]), m = pMed([a, b, c]), h = 0.05 * (pLen(pSub(a, b)) + pLen(pSub(b, c)) + pLen(pSub(c, a))) / 3, t = m.map((x, i) => x + n[i] * h);
    faceta(a, b, t, n); faceta(b, c, t, n); faceta(c, a, t, n);
    [[0, 1], [1, 2], [0, 2]].forEach(([x, y]) => { const k = ix[x] + '-' + ix[y]; if(!E.has(k)){ E.add(k); out.arestas.push([V[ix[x]], V[ix[y]]]); } }); });
  return out;
}

const p12 = x => ((x % 12) + 12) % 12;
// notas da pedra de um trecho {t0, t1, ms}: a mais grave de cada nota do acorde e o tempo em que ela soa pela primeira vez no trecho
function pedraNotas(seg, notes){
  const low = new Map(); seg.ms.forEach(m => { const pc = p12(m); if(!low.has(pc) || m < low.get(pc)) low.set(pc, m); });
  return [...low].map(([pc, m]) => { let s = Infinity, sM = Infinity;   // a melodia só conta se ninguém mais toca a nota
    notes.forEach(n => { if(p12(n[0]) !== pc || n[1] >= seg.t1 || n[1] + n[2] <= seg.t0 + 0.02) return; const x = Math.max(seg.t0, n[1]); if(n[3] === 'melodia') sM = Math.min(sM, x); else s = Math.min(s, x); });
    return {pc, m, s: isFinite(s) ? s : isFinite(sM) ? sM : seg.t0}; });
}

// estado da pedra do centro: pts {p: posição na roda (contínua), h: altura em midi, pc, m, s, fim}
const pedraNova = () => ({pts: [], key: '', t: null, a: 0});
function pedraPasso(R, alvos, key, t, dt, mov){
  const pulo = R.t == null || t < R.t - 1e-6 || t - R.t > 2; R.t = t;
  R.a += ((alvos ? 1 : 0) - R.a) * (mov === false || pulo ? 1 : 1 - Math.exp(-dt / 0.3));
  if(!alvos || !alvos.length) return R;
  if(key !== R.key || pulo){ R.key = key;
    if(pulo || !R.pts.length || R.a < 0.05){ const b = alvos.reduce((x, y) => y.s < x.s || (y.s === x.s && y.m < x.m) ? y : x);   // nasce na primeira nota
      R.pts = alvos.map(q => { const ja = q.s <= t; return {p: ja ? q.pc : b.pc, h: ja ? q.m : b.m, pc: q.pc, m: q.m, s: q.s}; }); }
    else { const de = [...new Set(R.pts.map(q => q.pc))];
      R.pts = acordeTroca(de, alvos.map(q => q.pc)).map(([x, y]) => { const o = R.pts.find(q => q.pc === x), n = alvos.find(q => q.pc === y); return {p: o.p, h: o.h, pc: y, m: n.m, s: n.s}; }); }
    R.pts.forEach(q => { q.fim = q.p + dCirc(p12(q.p), q.pc); }); }
  const k = mov === false ? 1 : 1 - Math.exp(-dt / 0.1);
  R.pts.forEach(q => { if(t < q.s - 1e-6 && mov !== false) return; q.p += (q.fim - q.p) * k; q.h += (q.m - q.h) * k; if(Math.abs(q.fim - q.p) < 0.004) q.p = q.fim; if(Math.abs(q.m - q.h) < 0.02) q.h = q.m; });
  const v = new Set(); if(R.pts.every(q => q.p === q.fim && q.h === q.m)) R.pts = R.pts.filter(q => !v.has(q.pc) && v.add(q.pc));
  return R;
}

if(typeof module !== 'undefined'){ const m = require('./acorde.js'); globalThis.acordeTroca = m.acordeTroca; globalThis.dCirc = m.dCirc; module.exports = {pedraPonto, pedraFaces, pedraNotas, pedraPasso, pedraNova}; }
