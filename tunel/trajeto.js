// constelação "trajeto": a música vira um caminho no espaço, como no modo áudio (estilo Lucio Arese).
// a cada 1/8 de tempo o MIDI vira um "quadro de som": cromagrama (12 notas, com quinta e terça como harmônicos),
// energia por oitava (8 faixas: o brilho), centroide (grave ↔ agudo), volume e percussão — cada nota com o seu envelope
// (corda morre depois do ataque; sopro, arco, órgão e voz sustentam). Os quadros são suavizados no tempo e uma PCA
// resume tudo em 3 eixos: cada instante é um ponto; sons parecidos ficam perto, mas o caminho anda com a música
// (a mesma nota num contexto diferente cai noutro lugar). Memória: o caminho todo fraquinho, os últimos 12 s fortes.
// carregado antes do script principal: só declara; usa BASE, LOOP, DRUMS, PARTS, SUSTAIN_FAM, st, col, rgba, mix, COL.

const TRJ = {key: '', T: null};
const TRJ_HOP = 0.125;   // tempos por quadro
const ORB_S = 40;        // memória em órbita: o passado dá uma volta completa a cada 40 s

function pcaN(X, D){   // PCA genérica: covariância D×D, 3 autovetores por iteração de potência com deflação
  const n = X.length, mean = new Array(D).fill(0);
  X.forEach(x => { for(let i = 0; i < D; i++) mean[i] += x[i] / n; });
  const C = []; for(let i = 0; i < D; i++) C.push(new Array(D).fill(0));
  X.forEach(x => { for(let i = 0; i < D; i++){ const a = x[i] - mean[i]; if(!a) continue; for(let j = i; j < D; j++) C[i][j] += a * (x[j] - mean[j]) / n; } });
  for(let i = 0; i < D; i++) for(let j = 0; j < i; j++) C[i][j] = C[j][i];
  let tot = 0; for(let i = 0; i < D; i++) tot += C[i][i];
  const vecs = [], vals = [];
  for(let k = 0; k < 3; k++){
    let v = []; for(let i = 0; i < D; i++) v.push(1 + 0.37 * ((i * 7 + k * 5) % D) / D);
    let lam = 0;
    for(let it = 0; it < 150; it++){ const w = new Array(D).fill(0); for(let i = 0; i < D; i++){ let s = 0; for(let j = 0; j < D; j++) s += C[i][j] * v[j]; w[i] = s; }
      const l = Math.hypot(...w); if(l < 1e-12){ lam = 0; break; } lam = l; v = w.map(x => x / l); }
    vecs.push(v); vals.push(lam);
    for(let i = 0; i < D; i++) for(let j = 0; j < D; j++) C[i][j] -= lam * v[i] * v[j];
  }
  return {mean, vecs, vals, tot};
}

// quadros de som a partir das notas (puro: testável no node)
// notes: [m, s, d, role, v, partIdx] · drums: [m, s, v] · fams: família de cada parte · L: comprimento em tempos
function trajFrames(notes, drums, fams, Lb, sustain){
  const F = Math.max(2, Math.ceil(Lb / TRJ_HOP) + 1), D = 12 + 8 + 3;
  const X = []; for(let f = 0; f < F; f++) X.push(new Float32Array(D));
  const vol = new Float32Array(F), cen = new Float32Array(F), dom = new Int16Array(F).fill(-1), domE = new Float32Array(F);
  notes.forEach(([m, s, d, role, v, pi]) => {
    const fam = pi != null ? fams[pi] : null, sus = sustain && sustain[fam], vv = v == null ? 0.8 : v;
    const f0 = Math.max(0, Math.floor(s / TRJ_HOP)), f1 = Math.min(F - 1, Math.ceil((s + d + 0.25) / TRJ_HOP));
    const pc = ((m % 12) + 12) % 12, ob = Math.max(0, Math.min(7, Math.floor(m / 12) - 1)), hz = 440 * Math.pow(2, (m - 69) / 12);
    for(let f = f0; f <= f1; f++){ const t = f * TRJ_HOP - s; if(t < 0) continue;
      const rel = t > d ? Math.exp(-(t - d) / 0.08) : 1, env = (sus ? 0.85 : Math.exp(-1.1 * t) * 0.85 + 0.15) * rel * vv; if(env < 1e-3) continue;
      const x = X[f]; x[pc] += env; x[(pc + 7) % 12] += 0.3 * env; x[(pc + 4) % 12] += 0.15 * env; x[12 + ob] += env;
      vol[f] += env; cen[f] += hz * env;
      if(env > domE[f]){ domE[f] = env; dom[f] = pc; } }
  });
  const perc = new Float32Array(F);
  drums.forEach(([m, s, v]) => { const f0 = Math.max(0, Math.floor(s / TRJ_HOP)); for(let k = 0; k < 4 && f0 + k < F; k++) perc[f0 + k] += (v == null ? 0.8 : v) * Math.exp(-k * 0.9); });
  let vmax = 1e-6; for(let f = 0; f < F; f++) vmax = Math.max(vmax, vol[f]);
  for(let f = 0; f < F; f++){ const x = X[f]; let c = 0, o = 0; for(let i = 0; i < 12; i++) c += x[i]; for(let i = 12; i < 20; i++) o += x[i];
    for(let i = 0; i < 12; i++) x[i] = c ? x[i] / c : 0;   // forma do acorde (independe do volume)
    for(let i = 12; i < 20; i++) x[i] = o ? 0.7 * x[i] / o : 0;   // brilho: em que oitavas está a energia
    cen[f] = vol[f] ? cen[f] / vol[f] : 0;
    x[20] = cen[f] ? 0.5 * Math.log2(cen[f] / 262) / 3 : 0; x[21] = 0.6 * vol[f] / vmax; x[22] = 0.35 * Math.min(1.5, perc[f]); }
  // suaviza no tempo (o som não pula de um quadro pro outro): média exponencial ida e volta
  const a = 0.35;
  for(let f = 1; f < F; f++) for(let i = 0; i < D; i++) X[f][i] = X[f - 1][i] + a * (X[f][i] - X[f - 1][i]);
  for(let f = F - 2; f >= 0; f--) for(let i = 0; i < D; i++) X[f][i] = X[f + 1][i] + a * (X[f][i] - X[f + 1][i]);
  return {F, D, X, vol, vmax, cen, dom};
}

// bateria: cada peça numa faixa (grave → prato), em vez das notas; o caminho dela anda pelo que a bateria está fazendo
const TRJ_PECA = {kick:0, floor2:1, floor:1, tom2:2, tom1:2, snare:3, clap:3, sticks:3, cow:4, tamb:4, hh:5, ride:6, splash:7, china:7, crash:7, crash2:7};
function drumFrames(drums, Lb, kit){
  const F = Math.max(2, Math.ceil(Lb / TRJ_HOP) + 1), D = 23, X = []; for(let f = 0; f < F; f++) X.push(new Float32Array(D));
  const vol = new Float32Array(F), dom = new Int16Array(F).fill(-1), cen = new Float32Array(F);
  drums.forEach(([m, s, v]) => { const p = kit ? kit[m] : null, b = TRJ_PECA[p] != null ? TRJ_PECA[p] : 3, cym = b >= 5, f0 = Math.max(0, Math.floor(s / TRJ_HOP)), vv = v == null ? 0.8 : v;
    for(let k = 0; k < (cym ? 10 : 4) && f0 + k < F; k++){ const e = vv * Math.exp(-k * (cym ? 0.35 : 0.9)); X[f0 + k][12 + b] += e; vol[f0 + k] += e; } });
  let vmax = 1e-6; for(let f = 0; f < F; f++) vmax = Math.max(vmax, vol[f]);
  for(let f = 0; f < F; f++){ const x = X[f]; let o = 0; for(let i = 12; i < 20; i++) o += x[i]; for(let i = 12; i < 20; i++) x[i] = o ? 0.7 * x[i] / o : 0;
    x[21] = 0.6 * vol[f] / vmax; x[22] = 0.35 * Math.min(1.5, vol[f]); }
  return {F, D, X, vol, vmax, cen, dom};
}

// silêncio: o caminho não despenca pro "nada" — segura o último lugar e só apaga; atividade 0..1 suavizada
function trajHold(fr){
  const act = new Float32Array(fr.F), th = 0.03 * fr.vmax; let last = null;
  for(let f = 0; f < fr.F; f++){ if(fr.vol[f] > th){ act[f] = 1; last = fr.X[f]; } else if(last){ fr.X[f] = Float32Array.from(last); } }
  let first = -1; for(let f = 0; f < fr.F; f++) if(act[f]){ first = f; break; }
  if(first > 0) for(let f = 0; f < first; f++) fr.X[f] = Float32Array.from(fr.X[first]);
  for(let f = 1; f < fr.F; f++) act[f] = Math.max(act[f], act[f - 1] * 0.9);   // apaga devagar depois de calar
  return act;
}

// um caminho por instrumento, todos no MESMO espaço (uma PCA só, com os quadros de todos): dançam juntos, cada um com a sua história
function trajBuild(){
  const fams = PARTS.map(p => p.fam), notes = BASE.filter(n => n[1] < LOOP), sus = typeof SUSTAIN_FAM !== 'undefined' ? SUSTAIN_FAM : null;
  const pal = (typeof L !== 'undefined' && L.tema === 'rock') ? PART_COL_ROCK : PART_COL, parts = [];
  PARTS.forEach((p, i) => { if(typeof partOn === 'function' && !partOn(i)) return;
    let fr;
    if(p.drums){ if(!DRUMS.length) return; fr = drumFrames(DRUMS.filter(d => d[1] < LOOP), LOOP, typeof GM_KIT !== 'undefined' ? GM_KIT : null); }
    else { const mine = notes.filter(n => n[5] === i); if(!mine.length) return; fr = trajFrames(mine, [], fams, LOOP, sus); }
    const act = trajHold(fr), on = new Map();
    if(p.drums) DRUMS.forEach(([m, s, v]) => { if(s >= LOOP) return; const f = Math.round(s / TRJ_HOP), o = on.get(f), vv = v == null ? 0.8 : v, pk = typeof GM_KIT !== 'undefined' ? GM_KIT[m] : null, hz = pk === 'kick' ? 28 : typeof drumFreq === 'function' ? drumFreq(m, pk) : 60;   // altura equivalente (nota MIDI): bumbo lá embaixo
      if(!o || vv > o.v || hz < o.hz) on.set(f, {f, m: -1, hz, v: Math.max(vv, o ? o.v : 0), fo: 'piano', n: (o ? o.n : 0) + 1}); else o.n++; });   // bateria: a peça mais grave do instante dá o tamanho (bumbo gordo, chimbal miúdo)
    else notes.forEach(([m, s, d, role, v, pi]) => { if(pi !== i) return; const f = Math.round(s / TRJ_HOP), vv = v == null ? 0.8 : v, o = on.get(f);
      if(!o || vv > o.v) on.set(f, {f, m, v: vv, fo: typeof formaDe === 'function' ? formaDe(p) : 'liso', n: (o ? o.n : 0) + 1}); else o.n++; });
    parts.push({i, name: p.name, c: p.drums ? [232, 69, 30] : pal[i % pal.length], drums: !!p.drums, fr, act, on: [...on.values()].sort((a, b) => a.f - b.f)});
  });
  if(!parts.length) return null;
  const stack = []; parts.forEach(q => { const k = Math.max(1, Math.floor(q.fr.F / 4000)); for(let f = 0; f < q.fr.F; f += k) if(q.act[f] > 0.5) stack.push(q.fr.X[f]); });
  const D = 23, pca = pcaN(stack.length >= 3 ? stack : parts[0].fr.X, D), sd = Math.sqrt(Math.max(pca.vals[0], 1e-9));
  parts.forEach(q => { const F = q.fr.F; q.pos = new Float32Array(F * 3);
    for(let f = 0; f < F; f++){ const x = q.fr.X[f]; for(let k = 0; k < 3; k++){ let y = 0; const w = pca.vecs[k]; for(let d = 0; d < D; d++) y += (x[d] - pca.mean[d]) * w[d]; q.pos[f * 3 + k] = y / sd; } } });
  const mags = []; parts.forEach(q => { for(let f = 0; f < q.fr.F; f += 2) if(q.act[f] > 0.3) mags.push(Math.max(Math.abs(q.pos[f * 3]), Math.abs(q.pos[f * 3 + 1]))); });
  mags.sort((a, b) => a - b); const lim = Math.max(1e-6, mags.length ? mags[Math.floor(mags.length * 0.95)] : 1);   // 95%: um ponto fora da curva não encolhe os outros
  return {F: parts[0].fr.F, parts, lim, explained: pca.tot > 0 ? pca.vals.map(x => x / pca.tot) : [0, 0, 0]};
}

function trajGet(){
  const key = SONG + '|' + BASE.length + '|' + LOOP + '|' + (L.tema || '') + '|' + PARTS.map(p => (p.mute ? 'm' : '') + (p.solo ? 's' : '')).join('');
  if(key !== TRJ.key){ TRJ.key = key; TRJ.T = BASE.length || DRUMS.length ? trajBuild() : null; }
  return TRJ.T;
}

// desenho (dentro da constelação, já em modo 'lighter'): x = posição na música em tempos; P = projeção
// memória: 'rastro' = os últimos 12 s fortes e o resto quase some · 'escultura' = tudo fica, a forma vai se solidificando
function trajDraw(ctx, P, x, SC){
  const T = trajGet(); if(!T) return '';
  const K = 115, px = SC / 0.75, mem = L.constMem || 'orbita', esc = mem === 'escultura', orb = mem === 'orbita';
  const i = Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))), secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(12 / secF);
  const labs = [];
  T.parts.forEach(q => {
    // órbita: o passado não fica parado em cima do presente — gira em volta do eixo (uma volta a cada ORB_S segundos) e se afasta devagar,
    // então a memória vira anéis que orbitam e preenchem o espaço, em vez de se empilhar no mesmo lugar
    const at = orb ? f => { const age = (i - f) * secF, th = age / ORB_S * 2 * Math.PI, gr = 1 + Math.min(0.9, age * 0.012), X = q.pos[f * 3] * K * gr, Z = q.pos[f * 3 + 2] * K * gr, c = Math.cos(th), sn = Math.sin(th);
        return P(X * c - Z * sn, q.pos[f * 3 + 1] * K, X * sn + Z * c); }
      : f => P(q.pos[f * 3] * K, q.pos[f * 3 + 1] * K, q.pos[f * 3 + 2] * K), vm = q.fr.vmax;
    // história: rastro quase some; escultura fica sólida (somando luz onde o caminho passa de novo); órbita apaga devagar enquanto gira
    const hA = esc ? 0.16 : orb ? 0.09 : 0.035, step = esc ? 1 : orb ? Math.max(2, Math.floor(i / 2000)) : Math.max(1, Math.floor(i / 2500));
    if(orb){ ctx.lineWidth = 0.8 * px; const CH = 40;   // trechos de 40 quadros: cada um com o alfa da sua idade
      for(let c0 = 0; c0 <= i - REC; c0 += CH){ const age = (i - c0) * secF, al = hA * (0.35 + 0.65 * Math.exp(-age / 90)); ctx.strokeStyle = rgba(q.c, al); ctx.beginPath(); let prev = null;
        for(let f = c0; f <= Math.min(c0 + CH, i - REC); f += step){ if(q.act[f] < 0.3){ prev = null; continue; } const p = at(f); if(!isFinite(p[0])){ prev = null; continue; }
          if(!prev) ctx.moveTo(p[0], p[1]); else ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2); prev = p; }
        ctx.stroke(); } }
    else { ctx.lineWidth = (esc ? 1.1 : 0.7) * px; ctx.strokeStyle = rgba(q.c, hA); ctx.beginPath(); let prev = null;
    for(let f = 0; f <= i - REC; f += step){ if(q.act[f] < 0.3){ prev = null; continue; } const p = at(f); if(!isFinite(p[0])){ prev = null; continue; }
      if(!prev) ctx.moveTo(p[0], p[1]); else ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2); prev = p; }
    ctx.stroke(); }
    // os últimos 12 s: fortes, apagando; mais grosso quando o instrumento está forte
    for(let f = Math.max(1, i - REC); f < i; f++){ const ac = q.act[f]; if(ac < 0.05) continue; const a = at(f - 1), b = at(f), c = at(f + 1); if(!isFinite(a[0] + b[0] + c[0])) continue;
      const k = 1 - (i - f) / REC, lv = 0.4 + 0.6 * Math.min(1, q.fr.vol[f] / vm * 1.6);
      ctx.strokeStyle = rgba(q.c, Math.max(hA, (0.05 + 0.6 * k * k) * lv) * ac); ctx.lineWidth = (0.6 + 1.8 * k * lv) * px;
      ctx.beginPath(); ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); ctx.stroke(); }
    // nós: ataques com a forma do instrumento; rastro: os antigos somem · escultura: ficam pequenos e acesos
    q.on.forEach(o => { if(o.f > i) return; const age = (i - o.f) * secF, rc = Math.exp(-age / 6); if(!esc && !orb && rc < 0.03) return; if(orb && age > 120) return;
      const p = at(o.f); if(!isFinite(p[0])) return;
      const gw = typeof pitchW === 'function' ? pitchW(o.m >= 0 ? o.m : o.hz) : 1;   // quanto mais grave, mais gordo (a mesma regra do fio do túnel)
      const r = (0.8 + 1.6 * o.v + 0.3 * Math.min(4, o.n - 1)) * gw * (esc ? 0.45 + 0.9 * rc : 0.5 + 0.9 * rc) * p[3] * px, cc = o.m >= 0 ? COL[o.m % 12] : q.c;
      formaMarca(ctx, p[0], p[1], r, o.fo, rgba(cc, esc ? 0.22 + 0.65 * rc : orb ? 0.13 + 0.75 * rc : 0.1 + 0.75 * rc)); });
    // agora: a cabeça de cada instrumento, com o nome
    const ac = q.act[i], h = at(i); if(ac < 0.1 || !isFinite(h[0])) return;
    const lv = Math.min(1, q.fr.vol[i] / vm * 1.4), R = (3 + 7 * lv) * h[3] * px * ac;
    const G = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], R * 2.6); G.addColorStop(0, rgba(mix(q.c, [255, 255, 255], 0.6), 0.85 * ac)); G.addColorStop(0.35, rgba(q.c, 0.4 * ac)); G.addColorStop(1, rgba(q.c, 0));
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(h[0], h[1], R * 2.6, 0, 7); ctx.fill();
    labs.push([h[0] + R + 5, h[1] - R - 1, String(q.i + 1), q.c, ac]); });   // só o número: o nome fica na legenda (quadro da banda)
  const gc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; ctx.font = Math.round(10 * px) + 'px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
  const put = []; labs.forEach(([lx, ly, t, c, a]) => { while(put.some(([X, Y]) => Math.abs(X - lx) < 14 && Math.abs(Y - ly) < 11 * px)) ly += 11 * px; put.push([lx, ly]);
    ctx.fillStyle = rgba(c, 0.85 * a); ctx.fillText(t, lx, ly); });
  ctx.globalCompositeOperation = gc;
  return 'trajeto · cada instrumento é um caminho no mesmo espaço (notas, oitavas, volume, percussão → PCA em 3D) · ' +
    T.explained.map((e, k) => 'PC' + (k + 1) + ' ' + Math.round(e * 100) + '%').join(' · ') + ' · memória: ' + (esc ? 'escultura' : orb ? 'órbita (o passado gira em volta)' : 'rastro');
}

// 2D de cada instrumento: um mini gráfico (PC1 × PC2) na linha dele no quadro da banda, todos na mesma escala
function trajMinis(NOW){
  const box = document.getElementById('band'); if(!box || box.style.display === 'none') return;
  const T = (L.constPos === 'trajeto' || st.view !== 'constelacao') && BASE.length ? trajGet() : null;
  const x = ((NOW % LOOP) + LOOP) % LOOP, i = T ? Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))) : 0, secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(8 / secF);
  PARTS.forEach((p, k) => { const cv = document.getElementById('mini' + k); if(!cv) return; const c2 = cv.getContext('2d'), w = cv.width, h = cv.height;
    c2.fillStyle = '#0b0b0d'; c2.fillRect(0, 0, w, h); c2.strokeStyle = 'rgba(255,255,255,0.08)'; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(w / 2, 2); c2.lineTo(w / 2, h - 2); c2.moveTo(2, h / 2); c2.lineTo(w - 2, h / 2); c2.stroke();
    const q = T && T.parts.find(z => z.i === k); if(!q) return;
    const sx = (w / 2 - 3) / T.lim, sy = (h / 2 - 3) / T.lim, cl = (v, m) => Math.max(2, Math.min(m - 2, v)), X = f => cl(w / 2 + q.pos[f * 3] * sx, w), Y = f => cl(h / 2 - q.pos[f * 3 + 1] * sy, h);
    c2.strokeStyle = rgba(q.c, 0.12); c2.beginPath(); let on = false;   // a história toda, fraquinha
    for(let f = 0; f < i - REC; f += 3){ if(q.act[f] < 0.3){ on = false; continue; } on ? c2.lineTo(X(f), Y(f)) : c2.moveTo(X(f), Y(f)); on = true; }
    c2.stroke();
    for(let f = Math.max(1, i - REC); f <= i; f++){ if(q.act[f] < 0.05) continue; const kk = 1 - (i - f) / REC;   // os últimos 8 s, fortes
      c2.strokeStyle = rgba(q.c, (0.1 + 0.85 * kk) * q.act[f]); c2.lineWidth = 0.6 + 1.2 * kk; c2.beginPath(); c2.moveTo(X(f - 1), Y(f - 1)); c2.lineTo(X(f), Y(f)); c2.stroke(); }
    if(q.act[i] > 0.1){ c2.fillStyle = rgba(mix(q.c, [255, 255, 255], 0.5), q.act[i]); c2.beginPath(); c2.arc(X(i), Y(i), 2.2, 0, 7); c2.fill(); } });
}

if(typeof module !== 'undefined') module.exports = {trajFrames, drumFrames, trajHold, pcaN, TRJ_HOP};
