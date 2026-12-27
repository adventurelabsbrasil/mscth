// roda do acorde (constelação): as 12 notas num círculo sempre de frente, e o acorde da banda inteira como um polígono dentro dele.
// a forma é do acorde, não dos instrumentos: o mesmo acorde tem sempre o mesmo desenho; maior e menor são espelho, aumentado é triângulo perfeito.
// na troca, a nota comum fica parada e as outras deslizam pela roda até a nota mais próxima (acordeTroca, em tunel/acorde.js).
// usa ctx, col, rgba, nm, chordColor, chordDash do script principal; só desenha quando chamado.

const RODA = {pts: [], a: 0, key: '', ci: null};   // pts: {p: posição na roda (0..12, contínua), alvo}
const RODA_S = 0.16;   // constante do deslize em segundos: chega em ~0,5 s

// estado puro (testável): recebe o acorde de agora (ou null) e anda dt segundos. mov = false: vai direto (movimento reduzido)
function rodaPasso(R, tones, key, dt, mov){
  if(tones && tones.length && key !== R.key){
    const de = R.a > 0.05 ? [...new Set(R.pts.map(q => q.alvo))] : [];
    R.pts = de.length ? acordeTroca(de, tones).map(([x, y]) => { const o = R.pts.find(q => q.alvo === x), p = o.p; return {p, alvo: y, fim: p + dCirc(((p % 12) + 12) % 12, y)}; })
      : tones.map(t => ({p: t, alvo: t, fim: t}));
    R.key = key; }
  const k = mov === false ? 1 : 1 - Math.exp(-dt / RODA_S);
  R.pts.forEach(q => { q.p += (q.fim - q.p) * k; if(Math.abs(q.fim - q.p) < 0.004) q.p = q.fim; });
  if(R.pts.length > 1 && R.pts.every(q => q.p === q.fim)){ const v = new Set(); R.pts = R.pts.filter(q => !v.has(q.alvo) && v.add(q.alvo)); }   // pontas que se juntaram viram uma
  R.a += ((tones && tones.length ? 1 : 0) - R.a) * (1 - Math.exp(-dt / 0.25));
  return R;
}

const RODA_MOV = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
// cx, cy: centro na tela · r: raio da roda · px: escala do traço
function rodaDraw(ctx, cx, cy, r, px, ci, dt){
  if(ci) RODA.ci = ci;
  rodaPasso(RODA, ci && ci.tones, ci ? ci.root + ci.suf + '|' + ci.tones.join() : '', dt, !(RODA_MOV && RODA_MOV.matches));
  const c = RODA.ci, A = RODA.a, on = new Set(c && A > 0.3 ? c.tones : []), at = (p, R) => { const a = -Math.PI / 2 + p / 12 * 2 * Math.PI; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = px; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke();
  if(c && A > 0.01){
    const cor = chordColor(c), v = RODA.pts.map(q => ({...q, m: ((q.p % 12) + 12) % 12})).sort((a, b) => a.m - b.m).map(q => at(q.p, r));
    ctx.beginPath(); v.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
    ctx.fillStyle = rgba(cor, 0.09 * A); ctx.fill();
    ctx.setLineDash(chordDash(c).map(d => d * px)); ctx.strokeStyle = rgba(cor, 0.6 * A); ctx.lineWidth = 1.6 * px; ctx.stroke(); ctx.setLineDash([]);
    RODA.pts.forEach(q => { const [x, y] = at(q.p, r), fund = q.alvo === c.root;   // fundamental: ponta maior e cheia; as outras, menores
      ctx.fillStyle = col(q.alvo, A); ctx.beginPath(); ctx.arc(x, y, (fund ? 6 : 3.6) * px, 0, 7); ctx.fill();
      if(fund){ ctx.strokeStyle = col(q.alvo, 0.5 * A); ctx.lineWidth = px; ctx.beginPath(); ctx.arc(x, y, 9.5 * px, 0, 7); ctx.stroke(); } });
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for(let pc = 0; pc < 12; pc++){ const [x, y] = at(pc, r + 20 * px), s = on.has(pc);
    ctx.font = (s ? '600 ' : '') + Math.round((s ? 15 : 11) * px) + 'px ui-monospace,Menlo,monospace'; ctx.fillStyle = s ? col(pc, 0.4 + 0.6 * A) : 'rgba(255,255,255,0.3)'; ctx.fillText(nm(pc), x, y); }
  ctx.restore();
}

if(typeof module !== 'undefined'){ const m = require('./acorde.js'); globalThis.acordeTroca = m.acordeTroca; globalThis.dCirc = m.dCirc; module.exports = {rodaPasso}; }
