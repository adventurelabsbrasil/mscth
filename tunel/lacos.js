// laços (constelação, na roda do acorde): cada instrumento dança no próprio caminho e, quando toca uma nota do acorde,
// um fio fino o liga a essa nota na forma do acorde. Quando três notas diferentes do acorde estão ligadas, juntas ou num
// arpejo que vai se completando, o acorde "fecha": os fios e a forma acendem de leve. Nota fora do acorde fica solta.
// lacosEm não usa DOM (roda no Node); o desenho usa col, rgba, mix e trajCor. Precisa de tunel/acorde.js antes.

const LACO_ENTRA = 0.1, LACO_SAI = 0.45, LACO_MIN = 0.04;   // segundos (entrar, soltar) e o corte do fio que já sumiu

// notes = [[m, início, duração, papel, força, parte]] · ci = acorde de agora · t em tempos · seg = segundos por tempo
// fios: {parte, pc, papel, s: início em tempos, a: 0..1} · fecha: 0..1, a presença da 3ª nota mais presente do acorde
function lacosEm(notes, ci, t, seg){
  const d = ci && acordeDef(ci.suf, ci.q); if(!d) return {fios: [], fecha: 0};
  const F = new Map();
  notes.forEach(([m, s, dur, papel, , parte]) => { if(s > t) return; const pc = m % 12; if(!d[1].includes((pc - ci.root + 12) % 12)) return;
    const a = Math.min(1, (t - s) * seg / LACO_ENTRA) * Math.exp(-Math.max(0, t - s - dur) * seg / LACO_SAI); if(a < LACO_MIN) return;
    const p = parte == null ? 0 : parte, k = p + '|' + pc, o = F.get(k);
    if(!o) F.set(k, {parte: p, pc, papel, s, a}); else { o.a = Math.max(o.a, a); if(s > o.s){ o.s = s; o.papel = papel; } } });
  const fios = [...F.values()], por = {}; fios.forEach(f => { por[f.pc] = Math.max(por[f.pc] || 0, f.a); });
  const v = Object.values(por).sort((a, b) => b - a), q = Math.min(3, d[1].length);
  return {fios, fecha: v.length >= q ? v[q - 1] : 0};
}

// cabeca(parte) → {p: [x, y], c: cor} na tela, ou null · mesmos cx, cy, r, px da rodaDraw
function lacosDraw(ctx, cx, cy, r, px, R, cabeca, cor, t, seg, mov){
  if(!R.fios.length) return;
  const at = pc => { const a = -Math.PI / 2 + pc / 12 * 2 * Math.PI; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }, z = R.fecha;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.setLineDash([]);
  if(z > 0.02){ const pcs = [...new Set(R.fios.map(f => f.pc))].sort((a, b) => a - b);   // a forma que fechou
    ctx.fillStyle = rgba(cor, 0.1 * z); ctx.beginPath(); pcs.forEach((pc, i) => { const q = at(pc); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill(); }
  const dil = 1 / Math.sqrt(Math.max(1, R.fios.length / 6));   // banda cheia: cada fio pesa menos
  R.fios.forEach(f => { const h = cabeca(f.parte); if(!h) return;
    const b = at(f.pc), mel = f.papel === 'melodia', al = (0.14 + 0.3 * z) * (mel ? 1.4 : 1) * f.a * dil;
    const c = [(h.p[0] + b[0]) / 2 * 0.8 + cx * 0.2, (h.p[1] + b[1]) / 2 * 0.8 + cy * 0.2];   // curva para o centro
    const g = ctx.createLinearGradient(h.p[0], h.p[1], b[0], b[1]); g.addColorStop(0, rgba(h.c, al * 0.6)); g.addColorStop(1, col(f.pc, al));
    ctx.strokeStyle = g; ctx.lineWidth = (0.9 + 0.9 * z) * (mel ? 1.25 : 1) * px; ctx.beginPath(); ctx.moveTo(h.p[0], h.p[1]); ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]); ctx.stroke();
    const u = (t - f.s) * seg / 0.28;   // no ataque, uma gota de luz corre do instrumento até a nota
    if(mov && u < 1){ const v = 1 - u, X = v * v * h.p[0] + 2 * u * v * c[0] + u * u * b[0], Y = v * v * h.p[1] + 2 * u * v * c[1] + u * u * b[1];
      ctx.fillStyle = col(f.pc, 0.8 * dil * (1 - u * 0.4)); ctx.beginPath(); ctx.arc(X, Y, 2.2 * px, 0, 7); ctx.fill(); }
  });
  ctx.restore();
}

if(typeof module !== 'undefined'){ globalThis.acordeDef = require('./acorde.js').acordeDef; module.exports = {lacosEm}; }
