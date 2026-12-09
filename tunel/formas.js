// forma pelo timbre: a altura da nota decide a grossura do fio (tunel.html, pitchW); o instrumento decide a FORMA.
// REGRA (aprendida na marra): as texturas daqui e do tunel.html (roughEdge, guitarNow, formaOndula, formaFio) tremem POR PONTO
// do fio. Mudar a densidade de pontos (hoje ~14 por tempo) ou dobrar o fio (bend) faz o tremor virar zigue-zague, que parece choque.
// Marca periódica (trança, onda) usa fase contínua no tempo absoluto: fase que recomeça a cada nota desenha "setinhas" nas notas curtas.
// Verifique sempre com print com e sem a camada nova.
// catálogo (uma família por forma):
//   piano       martelo: um nó brilhante no ataque que se espalha num anel (piano, percussão afinada, tímpano)
//   corda       violão, guitarra limpa, harpa, pizzicato: o fio vibra fino e rápido logo depois do ataque e se acalma
//   distorcida  guitarra com overdrive/distorção: raio (banda.js)
//   baixo       baixo elétrico: onda grossa e lenta (banda.js)
//   contrabaixo baixo acústico e contrabaixo: onda curta e pesada + fibras de madeira/crina
//   arco        violino, viola, cello, naipes de cordas: fibras como crina de arco, sem ataque duro
//   sopro       sopros, metais, palhetas, synth solo: o fio respira (a largura pulsa devagar, entra soprando)
//   tubo        órgão e pads: faixas paralelas, como tubos
//   voz         véu de vapor (tunel.html + banda.js)
// carregado antes do script principal: só declara; usa st, L, col, rgba, mix, COL na hora da chamada.

function formaDe(part){
  if(!part) return (typeof st !== 'undefined' && st.instr && st.instr !== 'piano') ? 'liso' : 'piano';   // MIDI de piano solo
  const f = part.fam, p = part.prog;
  if(part.vocal || f === 'voz') return 'voz';
  if(f === 'piano' || f === 'percussão cromática' || p === 47) return 'piano';
  if(f === 'guitarra') return part.drive >= 0.3 ? 'distorcida' : 'corda';
  if(f === 'baixo') return p === 32 ? 'contrabaixo' : 'baixo';
  if(p === 43) return 'contrabaixo';
  if(p === 45 || p === 46) return 'corda';   // pizzicato e harpa: corda beliscada
  if(f === 'cordas' || f === 'conjunto') return 'arco';
  if(f === 'metais' || f === 'palhetas' || f === 'sopros' || f === 'synth solo') return 'sopro';
  if(f === 'órgão' || f === 'synth pad') return 'tubo';
  return 'liso';
}

// desloca os pontos (na tela) numa onda perpendicular ao fio: amp(t) em px, cyc = ondas por tempo
function formaOndula(w, amp, cyc){
  const N = w.pts.length; if(N < 3) return;
  let nx = 0, ny = -1; const out = [];
  for(let i = 0; i < N; i++){
    const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if(l > 1e-6 && isFinite(l)){ nx = -dy / l; ny = dx / l; }
    const t = w.ts[i] - w.s, o = amp(i, t) * Math.sin(2 * Math.PI * cyc * t), p = w.pts[i];
    out.push([p[0] + nx * o, p[1] + ny * o, p[2]]);
  }
  w.pts = out;
}

// antes das normais: mexe nos pontos e na grossura
function formaAntes(w, HW, forma){
  if(forma === 'corda'){   // vibração de corda: fina, rápida, some em ~1 tempo
    const cyc = 7 * Math.pow(2, (w.m - 52) / 24);
    formaOndula(w, (i, t) => HW[i] * 0.45 * Math.exp(-t * 2.6), cyc); }
  else if(forma === 'contrabaixo'){   // onda curta e pesada, que assenta rápido
    const cyc = 1.1 * Math.pow(2, (w.m - 28) / 12);
    formaOndula(w, (i, t) => HW[i] * 1.1 * (0.2 + 0.8 * Math.exp(-t * 2.2)), cyc); }
  else if(forma === 'sopro'){   // respira: entra soprando e a largura pulsa devagar
    const cpb = 1.3 * 60 / st.bpm;
    for(let i = 0; i < HW.length; i++){ const t = w.ts[i] - w.s; HW[i] *= Math.min(1, 0.35 + t / 0.25) * (1 + 0.2 * Math.sin(2 * Math.PI * cpb * t)); } }
  else if(forma === 'arco'){   // arco: sem ataque duro (a fita cresce em vez de nascer grossa)
    for(let i = 0; i < HW.length; i++){ const t = w.ts[i] - w.s; HW[i] *= Math.min(1, 0.4 + t / 0.4); } }
}

// linha paralela ao fio, deslocada k × grossura (k de −1 a 1), com um tremor opcional
function formaFio(ctx, w, HW, NX, NY, k, jit){
  ctx.beginPath(); let on = false;
  for(let i = 0; i < w.pts.length; i++){ const p = w.pts[i]; if(!isFinite(p[0])){ on = false; continue; }
    const kk = k + (jit ? jit * Math.sin(i * 1.7 + k * 9) : 0), x = p[0] + NX[i] * HW[i] * kk, y = p[1] + NY[i] * HW[i] * kk;
    on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; }
  ctx.stroke();
}

// depois da fita: o desenho próprio de cada família
function formaDepois(ctx, w, HW, NX, NY, A, forma, NOW, SC){
  const N = w.pts.length; if(N < 2) return;
  let al = 0; for(let i = 0; i < N; i++) al += A[i]; al /= N; if(al < 0.03) return;
  const px = SC / 0.7;
  if(forma === 'arco' || forma === 'contrabaixo'){   // fibras: fios finos ao longo da fita, como crina
    ctx.lineWidth = 0.55 * px; ctx.strokeStyle = rgba(mix(COL[w.m % 12], [255, 255, 255], 0.45), 0.55 * al);
    [-0.7, -0.25, 0.2, 0.65].forEach(k => formaFio(ctx, w, HW, NX, NY, k, 0.06)); }
  else if(forma === 'tubo'){   // tubos: duas faixas claras nas bordas e um vão escuro no meio
    ctx.lineWidth = Math.max(0.6, 0.5 * px); ctx.strokeStyle = rgba(mix(COL[w.m % 12], [255, 255, 255], 0.55), 0.6 * al);
    [-0.75, 0.75].forEach(k => formaFio(ctx, w, HW, NX, NY, k, 0));
    ctx.strokeStyle = 'rgba(0,0,0,' + (0.35 * al).toFixed(3) + ')'; ctx.lineWidth = Math.max(0.6, 0.35 * px);
    const gc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; formaFio(ctx, w, HW, NX, NY, 0, 0); ctx.globalCompositeOperation = gc; }
  else if(forma === 'piano'){   // martelo: nó no ataque + anel que se espalha (~0,6 tempo)
    const p = w.pts[0]; if(!isFinite(p[0]) || w.ts[0] > w.s + 1e-6) return;
    const r0 = HW[0] * 1.25, age = NOW - w.s;
    ctx.fillStyle = rgba(mix(COL[w.m % 12], [255, 255, 255], 0.7), Math.min(1, 0.9 * A[0])); ctx.beginPath(); ctx.arc(p[0], p[1], r0, 0, 7); ctx.fill();
    if(age >= 0 && age < 0.6){ const u = age / 0.6;
      ctx.strokeStyle = col(w.m, 0.7 * (1 - u) * (1 - u)); ctx.lineWidth = (1.6 - u) * px; ctx.beginPath(); ctx.arc(p[0], p[1], r0 * (1.4 + 4 * u), 0, 7); ctx.stroke(); } }
}

// constelação: o marcador de cada nota tem a forma da família (r = raio do ponto)
function formaMarca(ctx, x, y, r, forma, cor, alpha){
  ctx.fillStyle = cor; ctx.strokeStyle = cor;
  if(forma === 'distorcida'){   // raiozinho discreto: um zigue-zague curto e fino, com um ponto no meio
    const h = r * 1.7, lw = Math.max(0.7, r * 0.32); ctx.lineWidth = lw; ctx.lineJoin = 'miter'; ctx.beginPath();
    ctx.moveTo(x + h * 0.25, y - h); ctx.lineTo(x - h * 0.2, y - h * 0.05); ctx.lineTo(x + h * 0.2, y + h * 0.05); ctx.lineTo(x - h * 0.25, y + h); ctx.stroke();
    ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 7); ctx.fill(); return; }
  if(forma === 'tubo'){ const s = r * 1.6; if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x - s / 2, y - s / 2, s, s, s * 0.25); ctx.fill(); } else ctx.fillRect(x - s / 2, y - s / 2, s, s); return; }
  if(forma === 'arco' || forma === 'contrabaixo'){ ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.75, 0, 0, 7); ctx.fill(); return; }   // traço de arco
  if(forma === 'sopro' || forma === 'voz'){ ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fill(); return; }   // nuvem de ar
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if(forma === 'corda' || forma === 'baixo'){ ctx.lineWidth = Math.max(0.6, r * 0.25); ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.stroke(); }   // anel de vibração
}

// ataque: cada família acende do seu jeito (antes era um clarão branco igual pra tudo, psicodélico com a banda inteira)
// age e FL em tempos; R0 = tamanho de referência em px. desenha em modo 'lighter'.
function formaAtaque(ctx, x, y, forma, m, age, FL, v, R0){
  const u = age / FL; if(u < 0 || u > 1) return; const c = COL[m % 12], vv = v == null ? 0.8 : v;
  const glow = (R, al, core) => { const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, rgba(core, al)); g.addColorStop(0.3, rgba(c, al * 0.45)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); };
  const ring = (R, al, lw) => { ctx.strokeStyle = rgba(c, al); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke(); };
  if(forma === 'piano'){ if(u > 0.6) return; const a = Math.pow(1 - u / 0.6, 2);   // martelo: faísca curta e pequena, branca no miolo
    glow(R0 * 0.35 * (0.6 + 0.4 * vv), 0.5 * a, mix(c, [255, 255, 255], 0.3)); return; }   // menor e quase sem branco
  if(forma === 'corda'){ const a = Math.pow(1 - u, 1.5);   // beliscada: dois anéis finos na cor da nota, sem branco
    ring(R0 * (0.15 + 0.5 * u), 0.7 * a, 1.2); ring(R0 * (0.1 + 0.3 * u), 0.45 * a, 0.8); return; }
  if(forma === 'baixo' || forma === 'contrabaixo'){ const a = Math.pow(1 - u, 1.2);   // grave: pulso largo e escuro, devagar
    glow(R0 * (0.5 + 0.5 * u), 0.35 * a * vv, mix(c, [40, 30, 30], 0.3)); ring(R0 * (0.3 + 0.6 * u), 0.3 * a, 2.4); return; }
  if(forma === 'sopro'){ const a = Math.sin(Math.PI * u);   // sopro: nuvem que incha e some (entra soprando, não estala)
    glow(R0 * (0.25 + 0.35 * u), 0.3 * a * vv, c); return; }
  if(forma === 'arco'){ const a = Math.sin(Math.PI * u) * 0.6;   // arco: o brilho cresce devagar, sem ataque
    glow(R0 * 0.3, 0.22 * a, c); return; }
  if(forma === 'distorcida' || forma === 'tubo' || forma === 'voz') return;   // raio, órgão e véu já têm o próprio começo
  const a = Math.pow(1 - u, 1.6); glow(R0 * 0.6, 0.6 * a, [255, 255, 255]);   // liso: o clarão de antes, menor
}

if(typeof module !== 'undefined') module.exports = {formaDe};
