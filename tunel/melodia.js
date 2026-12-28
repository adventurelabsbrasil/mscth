// melodia sobre o acorde (constelação, na roda do acorde): a harmonia é o campo, a melodia é um corpo que anda por ele.
// cada nota tem um papel no acorde que soa embaixo dela:
//   acorde   encaixa na ponta da forma (repouso)
//   extensao flutua por fora da roda (6ª, 7ª, 9ª, 11ª, 13ª: cor, sem pedir nada)
//   atrito   treme, presa por um elástico à nota do acorde que a puxa: meio tom acima de uma nota do acorde (Fá sobre Dó),
//            ou nota de fora do tom meio tom abaixo de uma (Ré♯ → Mi em Für Elise)
//   solta    não há acorde embaixo
// quando o atrito chega na nota do acorde, resolve: uma onda quente se abre ali. O papel é do ouvido, não da onda sonora:
// a mesma nota muda de papel quando o acorde muda.
// as análises não usam DOM (rodam no Node); o desenho usa col, rgba e nm do script principal. Precisa de tunel/acorde.js antes.

const MEL_TOM = {maior: [0,2,4,5,7,9,11], menor: [0,2,3,5,7,8,9,10,11]};   // menor com a 6ª e a 7ª das três formas
const mel12 = x => ((x % 12) + 12) % 12;

function melodiaNota(pc, ci, key){
  const d = ci && acordeDef(ci.suf, ci.q); if(!d) return {tipo: 'solta', alvo: null};
  const tem = x => d[1].includes(mel12(x - ci.root));   // pelo modelo do acorde, não pelo que soa: a 5ª omitida continua sendo do acorde
  if(tem(pc)) return {tipo: 'acorde', alvo: null};
  if(tem(pc - 1)) return {tipo: 'atrito', alvo: mel12(pc - 1)};
  if(tem(pc + 1) && !MEL_TOM[key.mode === 'menor' ? 'menor' : 'maior'].includes(mel12(pc - key.tonic))) return {tipo: 'atrito', alvo: mel12(pc + 1)};
  return {tipo: 'extensao', alvo: null};
}

// notes = [[m, início, duração, papel…]] · TL = [{t0, t1, ci}]. Devolve os trechos em ordem (a nota se divide na troca de acorde)
// e as resoluções [{t, de, para}] (pitch classes; de = para quando é o acorde que muda por baixo da nota segurada)
function melodiaAnalisa(notes, TL, key){
  const top = [], seg = [], res = [], E = 1e-6;
  notes.filter(n => n[3] === 'melodia').sort((a, b) => a[1] - b[1] || b[0] - a[0]).forEach(n => { const l = top[top.length - 1]; if(!l || n[1] - l[1] > E) top.push(n); });   // voz de cima
  const ac = TL.slice().sort((a, b) => a.t0 - b.t0); let k0 = 0;
  top.forEach((n, i) => {
    const fim = Math.min(n[1] + n[2], i + 1 < top.length ? top[i + 1][1] : Infinity), pc = mel12(n[0]);
    const poe = (t0, t1, ci) => { if(t1 - t0 > E) seg.push(Object.assign({t0, t1, m: n[0], pc, ci}, melodiaNota(pc, ci, key))); };
    while(k0 < ac.length && ac[k0].t1 <= n[1] + E) k0++;
    let t = n[1];
    for(let k = k0; k < ac.length && ac[k].t0 < fim - E; k++){ poe(t, ac[k].t0, null); t = Math.max(t, ac[k].t0); poe(t, Math.min(fim, ac[k].t1), ac[k].ci); t = Math.max(t, Math.min(fim, ac[k].t1)); }
    poe(t, fim, null);
  });
  for(let i = 1; i < seg.length; i++){ const a = seg[i - 1], b = seg[i];
    if(a.tipo === 'atrito' && b.tipo === 'acorde' && b.t0 - a.t1 <= 1 && Math.abs(dCirc(a.pc, b.pc)) <= 2) res.push({t: b.t0, de: a.pc, para: b.pc}); }
  return {seg, res};
}

// último item com início ≤ t (busca binária)
function melAntes(arr, t, ini){ let a = 0, b = arr.length; while(a < b){ const m = (a + b) >> 1; if(arr[m][ini] <= t + 1e-6) a = m + 1; else b = m; } return arr[a - 1] || null; }
function melodiaEm(M, t){ const s = M && melAntes(M.seg, t, 't0'); return s && t < s.t1 ? s : null; }

// estado do corpo: p = posição na roda (contínua) · fora = 0 na roda, 1 flutuando · a = presença. mov = false: vai direto
function melodiaPasso(R, s, dt, mov){
  const k = tau => mov === false ? 1 : 1 - Math.exp(-dt / tau);
  if(s){
    if(R.p == null || R.a < 0.02){ R.p = s.pc; R.fora = s.tipo === 'extensao' ? 1 : 0; }   // depois do silêncio nasce na nota
    R.p += dCirc(mel12(R.p), s.pc) * k(0.05);   // rápido: a melodia corre mais que o acorde
    R.fora += ((s.tipo === 'extensao' ? 1 : 0) - R.fora) * k(0.09);
  }
  R.a += ((s ? 1 : 0) - R.a) * k(s ? 0.04 : 0.25);
  return R;
}

const MEL_INT = ['1', '♭9', '9', '♯9', '3M', '11', '♯11', '5', '♭13', '13', '7m', '7M'];
const melodiaGrau = s => s.ci ? MEL_INT[mel12(s.pc - s.ci.root)] : '';
function melodiaTexto(s, nm){
  if(!s) return '';
  if(s.tipo === 'acorde') return nm(s.pc) + ' encaixa no acorde';
  if(s.tipo === 'atrito') return nm(s.pc) + ' atrita, pede ' + nm(s.alvo);
  return s.tipo === 'extensao' ? nm(s.pc) + ' flutua (' + melodiaGrau(s) + ')' : nm(s.pc) + ' sem acorde embaixo';
}

const MELC = {p: null, fora: 0, a: 0, ant: null, rastro: []};
const MEL_RASTRO = 0.9;   // segundos
// mesmos cx, cy, r, px da rodaDraw · t = tempo na volta, em tempos · bpm · dt em segundos (0 parado: nada treme)
function melodiaDraw(ctx, cx, cy, r, px, M, t, bpm, dt, tocando, mov){
  const s = melodiaEm(M, t), C = MELC, seg = 60 / bpm;
  if(C.ant != null && (t < C.ant - 1e-6 || t - C.ant > 2)) C.rastro = [];   // volta do loop ou pulo: o rastro não atravessa
  C.ant = t; melodiaPasso(C, s, dt, mov);
  const at = (p, R) => { const a = -Math.PI / 2 + p / 12 * 2 * Math.PI; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  const treme = s && s.tipo === 'atrito' && tocando && mov, T = t * seg;
  const pos = at(C.p == null ? 0 : C.p + (treme ? 0.1 * Math.sin(T * 2 * Math.PI * 11) : 0), r + 42 * px * C.fora);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([]);

  // rastro de cometa: na cor de cada nota, afinando
  C.rastro.forEach(q => { q.i += dt; }); C.rastro = C.rastro.filter(q => q.i < MEL_RASTRO);
  if(s && dt > 0 && tocando) C.rastro.push({p: C.p, f: C.fora, pc: s.pc, i: 0});
  if(mov) for(let i = 1; i < C.rastro.length; i++){ const a = C.rastro[i - 1], b = C.rastro[i]; if(a.i - b.i > 0.12 || Math.abs(b.p - a.p) > 3) continue;
    const u = 1 - b.i / MEL_RASTRO, q0 = at(a.p, r + 42 * px * a.f), q1 = at(b.p, r + 42 * px * b.f);
    ctx.strokeStyle = col(b.pc, 0.5 * u * u); ctx.lineWidth = (0.8 + 4 * u) * px; ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.stroke(); }

  // resolução: onda quente na nota onde o atrito pousou
  const e = M && melAntes(M.res, t, 't'), ie = e ? (t - e.t) * seg : 9;
  if(ie < 0.8){ const u = ie / 0.8, q = at(e.para, r); ctx.strokeStyle = 'rgba(255,232,196,' + 0.85 * (1 - u) * (1 - u) + ')'; ctx.lineWidth = (3 - 2 * u) * px;
    ctx.beginPath(); ctx.arc(q[0], q[1], (9 + (mov ? 40 * Math.sqrt(u) : 12)) * px, 0, 7); ctx.stroke(); }

  if(s){
    if(s.tipo === 'atrito'){   // elástico serrilhado até a nota que puxa: passa por dentro da roda
      const b = at(s.alvo, r), dx = b[0] - cx, dy = b[1] - cy, n = 9, N = [];
      const m = [(pos[0] + b[0]) / 2, (pos[1] + b[1]) / 2], g = Math.hypot(m[0] - cx, m[1] - cy) || 1, c = [m[0] - (m[0] - cx) / g * 34 * px, m[1] - (m[1] - cy) / g * 34 * px];
      for(let i = 0; i <= n; i++){ const u = i / n, v = 1 - u, x = v * v * pos[0] + 2 * u * v * c[0] + u * u * b[0], y = v * v * pos[1] + 2 * u * v * c[1] + u * u * b[1];
        const z = i && i < n ? (i % 2 ? 1 : -1) * (3 + (treme ? 1.6 * Math.sin(T * 60 + i) : 0)) * px : 0, h = Math.hypot(dx, dy) || 1; N.push([x + dx / h * z, y + dy / h * z]); }
      ctx.strokeStyle = 'rgba(255,190,150,0.9)'; ctx.lineWidth = 1.6 * px; ctx.beginPath(); N.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
      ctx.strokeStyle = col(s.alvo, 0.7); ctx.lineWidth = 1.2 * px; ctx.setLineDash([3 * px, 4 * px]); ctx.beginPath(); ctx.arc(b[0], b[1], 11 * px, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    const dura = (t - s.t0) * seg;
    if(tocando && mov && dura > 0.35 && s.tipo !== 'atrito'){ const u = ((dura - 0.35) / 0.9) % 1;   // nota segurada: estaciona e solta ondas
      ctx.strokeStyle = col(s.pc, 0.45 * (1 - u)); ctx.lineWidth = 1.3 * px; ctx.beginPath(); ctx.arc(pos[0], pos[1], (9 + 22 * u) * px, 0, 7); ctx.stroke(); }
  }
  if(C.a > 0.02 && C.p != null){ const pc = s ? s.pc : mel12(Math.round(C.p)), enc = s && s.tipo === 'acorde', R = (s && s.tipo === 'solta' ? 4 : enc ? 8.5 : 6.5) * px;
    ctx.fillStyle = col(pc, (enc ? 0.3 : 0.16) * C.a); ctx.beginPath(); ctx.arc(pos[0], pos[1], R * (enc ? 2.6 : 2), 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,255,255,' + 0.95 * C.a + ')'; ctx.beginPath(); ctx.arc(pos[0], pos[1], R * 0.62, 0, 7); ctx.fill();
    ctx.strokeStyle = col(pc, C.a); ctx.lineWidth = 2.2 * px; ctx.beginPath(); ctx.arc(pos[0], pos[1], R, 0, 7); ctx.stroke();
    if(s && s.tipo === 'extensao'){ const l = at(C.p, r + 42 * px * C.fora + 20 * px); ctx.font = '600 ' + Math.round(11 * px) + 'px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,' + 0.75 * C.a + ')'; ctx.fillText(melodiaGrau(s), l[0], l[1]); }
  }
  ctx.restore();
}

if(typeof module !== 'undefined'){ const m = require('./acorde.js'); globalThis.acordeDef = m.acordeDef; globalThis.dCirc = m.dCirc; module.exports = {melodiaNota, melodiaAnalisa, melodiaEm, melodiaPasso, melodiaTexto}; }
