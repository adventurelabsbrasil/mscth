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
      if(!o || vv > o.v || hz < o.hz) on.set(f, {f, m: -1, hz, pk, cym: TRJ_PECA[pk] >= 5 || pk === 'tamb', v: Math.max(vv, o ? o.v : 0), fo: 'piano', n: (o ? o.n : 0) + 1}); else o.n++; });   // bateria: a peça mais grave do instante dá o tamanho
    else notes.forEach(([m, s, d, role, v, pi]) => { if(pi !== i) return; const f = Math.round(s / TRJ_HOP), vv = v == null ? 0.8 : v, o = on.get(f);
      if(!o){ on.set(f, {f, m, v: vv, n: 1, pcs: [m % 12]}); return; }
      o.n++; if(!o.pcs.includes(m % 12)) o.pcs.push(m % 12); if(vv > o.v || m < o.m){ o.v = Math.max(o.v, vv); if(m < o.m) o.m = m; } });   // acorde: guarda as notas; a mais grave dá o tamanho
    // espessura do caminho pela altura de cada instante (grave = mais grosso), a mesma regra do fio do túnel
    const pw = new Float32Array(fr.F); for(let f = 0; f < fr.F; f++){ const hz = fr.cen[f]; pw[f] = hz > 0 && typeof pitchW === 'function' ? pitchW(69 + 12 * Math.log2(hz / 440)) : (p.drums ? 1.3 : 1); }
    const fo = p.drums ? 'bateria' : typeof formaDe === 'function' ? formaDe(p) : 'liso';
    parts.push({i, name: p.name, c: p.drums ? [232, 69, 30] : pal[i % pal.length], drums: !!p.drums, fo, fr, act, pw, on: [...on.values()].sort((a, b) => a.f - b.f)});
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
// memória: 'orbita' = o passado gira e se afasta · 'rastro' = só os últimos 12 s · 'escultura' = tudo fica e solidifica;
// L.memAlpha (0–100%) regula o quanto a memória aparece. Orçamento de pontos por quadro: com muitos instrumentos a história
// fica mais espaçada (não trava), o presente continua inteiro.
const TRJ_ORC = 9000;
const jit = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x) - 0.5; };   // ruído determinístico (-0,5..0,5)
// ataque de cada família na constelação: o desenho do nó conta o timbre (não depende só da cor ou do número)
function trajNo(ctx, p, r, o, q, alpha, age, px){
  const cc = o.m >= 0 ? COL[o.m % 12] : q.c;
  if(q.drums){
    if(o.cym){   // prato: brilho metálico — um lampejo em cruz com pontas finas que cintilam
      const tw = 0.6 + 0.4 * Math.abs(Math.sin(age * 9 + o.f)), R = r * (1.8 + 0.6 * tw);
      ctx.strokeStyle = rgba(mix(q.c, [255, 245, 210], 0.7), alpha * tw); ctx.lineWidth = Math.max(0.5, r * 0.18);
      ctx.beginPath(); ctx.moveTo(p[0] - R, p[1]); ctx.lineTo(p[0] + R, p[1]); ctx.moveTo(p[0], p[1] - R); ctx.lineTo(p[0], p[1] + R);
      const d = R * 0.5; ctx.moveTo(p[0] - d, p[1] - d); ctx.lineTo(p[0] + d, p[1] + d); ctx.moveTo(p[0] - d, p[1] + d); ctx.lineTo(p[0] + d, p[1] - d); ctx.stroke();
      ctx.fillStyle = rgba([255, 250, 230], alpha); ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.35, 0, 7); ctx.fill(); return; }
    // tambor: bolha macia e elástica — achata e volta (mola amortecida) logo depois da batida
    const sq = age < 1.2 ? 0.35 * Math.exp(-age * 4) * Math.cos(age * 22) : 0, R = r * 1.25;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 1.3); g.addColorStop(0, rgba(mix(q.c, [255, 220, 200], 0.3), alpha * 0.9)); g.addColorStop(1, rgba(q.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], R * (1 + sq), R * (1 - sq), 0, 0, 7); ctx.fill(); return; }
  formaMarca(ctx, p[0], p[1], r, q.fo, rgba(cc, alpha));
  if(o.pcs && o.pcs.length >= 3 && age < 30){   // acorde: uma flor — cada nota do acorde é uma pétala na direção da nota (C em cima), na cor dela
    const k = Math.exp(-age / 5), L2 = r * (2.2 + 1.4 * k);
    o.pcs.forEach(pc => { const a = -Math.PI / 2 + pc / 12 * 2 * Math.PI, ex = p[0] + Math.cos(a) * L2, ey = p[1] + Math.sin(a) * L2;
      const g = ctx.createLinearGradient(p[0], p[1], ex, ey); g.addColorStop(0, rgba(COL[pc], 0.05)); g.addColorStop(1, rgba(COL[pc], alpha * (0.35 + 0.5 * k)));
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.6, r * 0.4); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(ex, ey); ctx.stroke(); }); }
}
// cor do caminho: a nota que o instrumento toca naquele instante (padrão) ou a cor do instrumento
function trajCor(q, f){ if(L.corCaminho === 'instrumento') return q.c; const pc = q.fr.dom[f]; return pc >= 0 ? COL[pc] : (q.drums ? q.c : [200, 200, 200]); }
// traço da memória longa: cada família com o seu tracejado (identidade mesmo sem cor)
const TRJ_DASH = {piano: [], corda: [7, 3], distorcida: [2, 2], baixo: [], contrabaixo: [10, 2, 2, 2], arco: [1, 3], sopro: [9, 5], tubo: [14, 3, 2, 3], voz: [], bateria: [2, 3], liso: []};
// textura do trecho recente: o instrumento se reconhece pelo traço — martelos, corda dupla, serra, onda, fibras, sopros, tubo, véu, batidas
function trajSeg(ctx, a, b, c, fo, w, cor, al, f, tNow){
  const m1x = (a[0] + b[0]) / 2, m1y = (a[1] + b[1]) / 2, m2x = (b[0] + c[0]) / 2, m2y = (b[1] + c[1]) / 2;
  let nx = -(c[1] - a[1]), ny = c[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const curva = (o, lw, alpha) => { ctx.strokeStyle = rgba(cor, alpha); ctx.lineWidth = lw; ctx.beginPath();
    ctx.moveTo(m1x + nx * o, m1y + ny * o); ctx.quadraticCurveTo(b[0] + nx * o, b[1] + ny * o, m2x + nx * o, m2y + ny * o); ctx.stroke(); };
  if(fo === 'bateria'){ curva(0, Math.max(0.8, w * 0.6), Math.min(1, al * 1.25));   // batidas: um fio contínuo com contas (o rastro da bateria fica visível)
    if(f % 2 === 0){ ctx.fillStyle = rgba(mix(cor, [255, 235, 210], 0.25), Math.min(1, al * 1.3)); ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(0.9, w * 0.75), 0, 7); ctx.fill(); } return; }
  if(fo === 'corda'){ const v = Math.sin(f * 1.7 + tNow * 30) * w * 0.12; curva(-w * 0.38 + v, Math.max(0.5, w * 0.3), al); curva(w * 0.38 - v, Math.max(0.5, w * 0.3), al); return; }   // corda dupla vibrando
  if(fo === 'distorcida'){ const z = (f % 2 ? 1 : -1) * w * 0.7; ctx.strokeStyle = rgba(cor, al); ctx.lineWidth = Math.max(0.6, w * 0.55); ctx.beginPath(); ctx.moveTo(m1x, m1y); ctx.lineTo(b[0] + nx * z, b[1] + ny * z); ctx.lineTo(m2x, m2y); ctx.stroke(); return; }   // serra
  if(fo === 'baixo' || fo === 'contrabaixo'){ const o = Math.sin(f * 0.55) * w * 0.9; curva(o, w * 1.15, al);   // onda grossa
    if(fo === 'contrabaixo'){ curva(o - w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); curva(o + w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); } return; }   // + fibras
  if(fo === 'arco'){ [-0.55, 0, 0.55].forEach(k => curva(w * k + Math.sin(f * 2.3 + k * 5) * w * 0.06, Math.max(0.4, w * 0.22), al)); return; }   // crina: fibras
  if(fo === 'sopro'){ if(f % 3 === 0) return; ctx.lineCap = 'round'; curva(0, w * (0.85 + 0.25 * Math.sin(f * 0.9)), al); return; }   // sopros: lufadas
  if(fo === 'tubo'){ curva(0, w * 1.4, al * 0.18); curva(-w * 0.5, Math.max(0.5, w * 0.28), al); curva(w * 0.5, Math.max(0.5, w * 0.28), al); return; }   // tubo: paredes
  if(fo === 'voz'){ curva(0, w * 2.4, al * 0.28); curva(0, Math.max(0.5, w * 0.4), al * 0.9); return; }   // véu de ar
  curva(0, w, al);
  if(fo === 'piano' && f % 4 === 0){ ctx.fillStyle = rgba(cor, al); ctx.beginPath(); ctx.arc(b[0], b[1], w * 0.85, 0, 7); ctx.fill(); }   // marteladas
}
function trajDraw(ctx, P, x, SC){
  const T = trajGet(); if(!T) return '';
  const K = 115, px = SC / 0.75, mem = L.constMem || 'orbita', esc = mem === 'escultura', orb = mem === 'orbita', MA = (L.memAlpha == null ? 100 : L.memAlpha) / 100;
  const i = Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))), secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(12 / secF), tNow = performance.now() / 1000;
  const vis = T.parts.filter(q => !(PARTS[q.i] && PARTS[q.i].hide));
  const hStep = Math.max(1, Math.ceil(vis.length * Math.max(0, i - REC) / TRJ_ORC));   // orçamento: história espaçada quando há muitos instrumentos
  const labs = [];
  vis.forEach(q => {
    // órbita: o passado gira em volta do eixo (uma volta a cada ORB_S s) e se afasta devagar: a memória vira anéis que preenchem o espaço
    const at = orb ? f => { const age = (i - f) * secF, th = age / ORB_S * 2 * Math.PI, gr = 1 + Math.min(0.9, age * 0.012), X = q.pos[f * 3] * K * gr, Z = q.pos[f * 3 + 2] * K * gr, c = Math.cos(th), sn = Math.sin(th);
        return P(X * c - Z * sn, q.pos[f * 3 + 1] * K, X * sn + Z * c); }
      : f => P(q.pos[f * 3] * K, q.pos[f * 3 + 1] * K, q.pos[f * 3 + 2] * K), vm = q.fr.vmax, elet = q.fo === 'distorcida', soando = q.fr.vol[i] > 0.05 * q.fr.vmax;
    // história
    const hA = (esc ? 0.16 : orb ? 0.09 : 0.035) * MA * (q.drums ? 1.8 : 1);   // a bateria pontilhada some fácil: memória mais forte
    if(hA > 0.003){ const CH = 40;
      ctx.setLineDash((TRJ_DASH[q.fo] || []).map(d => d * px));
      for(let c0 = 0; c0 <= i - REC; c0 += CH){ const age = (i - c0) * secF, al = orb ? hA * (0.35 + 0.65 * Math.exp(-age / 90)) : hA; ctx.strokeStyle = rgba(trajCor(q, Math.min(i, c0 + (CH >> 1))), al);
        ctx.lineWidth = (esc ? 1.1 : 0.8) * px * q.pw[c0]; ctx.beginPath(); let prev = null;
        for(let f = c0; f <= Math.min(c0 + CH, i - REC); f += hStep){ if(q.act[f] < 0.3){ prev = null; continue; } const p = at(f); if(!isFinite(p[0])){ prev = null; continue; }
          if(!prev) ctx.moveTo(p[0], p[1]); else ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2); prev = p; }
        ctx.stroke(); }
      ctx.setLineDash([]); }
    // os últimos 12 s: fortes, apagando; mais grosso no grave e quando o instrumento está forte
    for(let f = Math.max(1, i - REC); f < i; f++){ const ac = q.act[f]; if(ac < 0.05) continue; const a = at(f - 1), b = at(f), c = at(f + 1); if(!isFinite(a[0] + b[0] + c[0])) continue;
      const k = 1 - (i - f) / REC, lv = 0.4 + 0.6 * Math.min(1, q.fr.vol[f] / vm * 1.6), w = (0.6 + 1.8 * k * lv) * px * q.pw[f];
      trajSeg(ctx, a, b, c, q.fo, w, trajCor(q, f), Math.max(hA, (0.05 + 0.6 * k * k) * lv) * ac, f, tNow);
      if(elet && soando && (i - f) * secF < 0.7 && f % 2 === 0){   // distorção: o fio elétrico estala só enquanto a guitarra soa (no trecho de agora; a memória fica calma)
        const nx = -(c[1] - a[1]), ny = c[0] - a[0], nl = Math.hypot(nx, ny) || 1, amp = (2 + 6 * k) * px * q.pw[f], j1 = jit(f, Math.floor(tNow * 24)) * 2, j2 = jit(f + 7, Math.floor(tNow * 24)) * 2;
        ctx.strokeStyle = rgba(mix(q.c, [235, 240, 255], 0.6), 0.55 * k * ac); ctx.lineWidth = 0.6 * px; ctx.beginPath();
        ctx.moveTo(a[0], a[1]); ctx.lineTo((a[0] + b[0]) / 2 + nx / nl * amp * j1, (a[1] + b[1]) / 2 + ny / nl * amp * j1); ctx.lineTo(b[0] + nx / nl * amp * j2 * 0.6, b[1] + ny / nl * amp * j2 * 0.6); ctx.stroke(); } }
    // nós: o ataque de cada família (forma, prato que brilha, tambor que pula, flor do acorde); maiores no grave
    q.on.forEach(o => { if(o.f > i) return; const age = (i - o.f) * secF, rc = Math.exp(-age / 6);
      if(!esc && !orb && rc < 0.03) return; if(orb && age > 120) return; if(esc && age > 20 && o.f % hStep) return;
      const al = esc ? (0.22 * MA + 0.65 * rc) : orb ? (0.13 * MA + 0.75 * rc) : (0.1 * MA + 0.75 * rc); if(al < 0.02) return;
      const p = at(o.f); if(!isFinite(p[0])) return;
      const gw = typeof pitchW === 'function' ? pitchW(o.m >= 0 ? o.m : o.hz) : 1;
      const r = (0.8 + 1.6 * o.v + 0.3 * Math.min(4, o.n - 1)) * gw * (esc ? 0.45 + 0.9 * rc : 0.5 + 0.9 * rc) * p[3] * px; if(r < 0.4) return;
      trajNo(ctx, p, r, o, q, al, age, px); });
    // agora: a cabeça — na cor do instrumento (sem miolo branco) e com a forma dele
    const ac = q.act[i], h = at(i); if(ac < 0.1 || !isFinite(h[0])) return;
    const lv = Math.min(1, q.fr.vol[i] / vm * 1.4), R = (3 + 6 * lv) * h[3] * px * ac * q.pw[i];
    const hc = trajCor(q, i), G = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], R * 2.4); G.addColorStop(0, rgba(mix(hc, [255, 255, 255], 0.25), 0.55 * ac)); G.addColorStop(1, rgba(hc, 0));
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(h[0], h[1], R * 2.4, 0, 7); ctx.fill();
    if(q.drums) ctx.fillStyle = rgba(hc, 0.9 * ac), ctx.beginPath(), ctx.arc(h[0], h[1], R * 0.6, 0, 7), ctx.fill();
    else formaMarca(ctx, h[0], h[1], R * 0.6, q.fo, rgba(mix(hc, [255, 255, 255], 0.35), 0.95 * ac));
    labs.push([h[0] + R + 5, h[1] - R - 1, String(q.i + 1), q.c, ac]); });
  const gc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; ctx.font = Math.round(10 * px) + 'px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
  const put = []; labs.forEach(([lx, ly, t, c, a]) => { while(put.some(([X, Y]) => Math.abs(X - lx) < 14 && Math.abs(Y - ly) < 11 * px)) ly += 11 * px; put.push([lx, ly]);
    ctx.fillStyle = rgba(c, 0.85 * a); ctx.fillText(t, lx, ly); });
  ctx.globalCompositeOperation = gc;
  return 'trajeto · cada instrumento é um caminho no mesmo espaço (notas, oitavas, volume, percussão → PCA em 3D) · ' +
    T.explained.map((e, k) => 'PC' + (k + 1) + ' ' + Math.round(e * 100) + '%').join(' · ') + ' · memória: ' + (esc ? 'escultura' : orb ? 'órbita (o passado gira em volta)' : 'rastro');
}

// 2D de cada instrumento: um mini gráfico (PC1 × PC2) na linha dele no quadro da banda, todos na mesma escala;
// clicar num deles abre o painel grande, com todos lado a lado (e o clicado em destaque)
function trajMini2d(c2, w, h, T, q, i, REC, big){
  c2.fillStyle = '#0b0b0d'; c2.fillRect(0, 0, w, h); c2.strokeStyle = 'rgba(255,255,255,0.08)'; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(w / 2, 2); c2.lineTo(w / 2, h - 2); c2.moveTo(2, h / 2); c2.lineTo(w - 2, h / 2); c2.stroke();
  if(!q) return;
  const sx = (w / 2 - 4) / T.lim, sy = (h / 2 - 4) / T.lim, cl = (v, m) => Math.max(2, Math.min(m - 2, v)), X = f => cl(w / 2 + q.pos[f * 3] * sx, w), Y = f => cl(h / 2 - q.pos[f * 3 + 1] * sy, h);
  // a história toda, fraquinha — desenhada numa camada guardada e só refeita quando anda ~5 s (não a cada quadro)
  const ck = (big ? 'b' : 'm') + w + 'x' + h, cache = q.cache || (q.cache = {}); let cc = cache[ck]; const upto = Math.max(0, i - REC);
  if(!cc || Math.abs(upto - cc.upto) > 40){ const oc = cc ? cc.cv : document.createElement('canvas'); oc.width = w; oc.height = h; const o2 = oc.getContext('2d'); o2.clearRect(0, 0, w, h);
    o2.strokeStyle = rgba(q.c, big ? 0.16 : 0.12); o2.lineWidth = big ? 0.8 : 1; o2.beginPath(); let on = false;
    for(let f = 0; f < upto; f += big ? 2 : 3){ if(q.act[f] < 0.3){ on = false; continue; } on ? o2.lineTo(X(f), Y(f)) : o2.moveTo(X(f), Y(f)); on = true; }
    o2.stroke(); cc = cache[ck] = {cv: oc, upto}; }
  c2.drawImage(cc.cv, 0, 0);
  for(let f = Math.max(1, i - REC); f <= i; f++){ if(q.act[f] < 0.05) continue; const kk = 1 - (i - f) / REC;   // os últimos segundos, fortes
    c2.strokeStyle = rgba(q.c, (0.1 + 0.85 * kk) * q.act[f]); c2.lineWidth = (big ? 0.8 + 2.2 * kk : 0.6 + 1.2 * kk); c2.beginPath(); c2.moveTo(X(f - 1), Y(f - 1)); c2.lineTo(X(f), Y(f)); c2.stroke(); }
  if(q.act[i] > 0.1){ c2.fillStyle = rgba(mix(q.c, [255, 255, 255], 0.5), q.act[i]); c2.beginPath(); c2.arc(X(i), Y(i), big ? 3.5 : 2.2, 0, 7); c2.fill(); }
}
const BIG2D = {open: false, sel: -1};
function trajBigToggle(k){
  let box = document.getElementById('big2d');
  if(!box){ box = document.createElement('div'); box.id = 'big2d'; box.className = 'box'; document.body.appendChild(box);
    box.addEventListener('click', e => { if(e.target.closest('.x')){ BIG2D.open = false; box.style.display = 'none'; } }); }
  if(BIG2D.open && BIG2D.sel === k){ BIG2D.open = false; box.style.display = 'none'; return; }
  BIG2D.open = true; BIG2D.sel = k; box.style.display = ''; box.dataset.key = '';
}
function trajBig(T, i, secF){
  const box = document.getElementById('big2d'); if(!box || !BIG2D.open) return;
  const band = document.getElementById('band').getBoundingClientRect(), parts = T ? T.parts : [];
  const key = parts.map(q => q.i).join(',') + '|' + BIG2D.sel;
  if(box.dataset.key !== key){ box.dataset.key = key;
    const cols = parts.length > 6 ? 3 : 2;
    box.style.cssText = `position:fixed;z-index:6;top:${Math.round(band.top)}px;right:${Math.round(innerWidth - band.left + 10)}px;padding:8px;display:grid;grid-template-columns:repeat(${cols},auto);gap:6px;background:rgba(10,10,12,0.92)`;
    box.innerHTML = parts.map(q => `<div style="position:relative"><canvas id="big2d${q.i}" width="${q.i === BIG2D.sel ? 300 : 150}" height="${q.i === BIG2D.sel ? 190 : 95}" style="width:${q.i === BIG2D.sel ? 150 : 150}px;height:95px;border-radius:4px;border:1px solid ${q.i === BIG2D.sel ? rgba(q.c, 0.9) : 'var(--edge)'}"></canvas>` +
      `<span style="position:absolute;left:6px;top:3px;font:600 10px ui-monospace,Menlo,monospace;color:${rgba(q.c, 0.95)}">${q.i + 1} · ${q.name.trim().replace(/[<>&"]/g, '')}</span></div>`).join('') +
      `<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;font:10px ui-monospace,Menlo,monospace;color:var(--ink4)"><span>2D de cada instrumento · PC1 → · PC2 ↑ · mesma escala</span><button class="x" title="fechar">✕</button></div>`; }
  const REC = Math.round(10 / secF);
  parts.forEach(q => { const cv = document.getElementById('big2d' + q.i); if(cv) trajMini2d(cv.getContext('2d'), cv.width, cv.height, T, q, i, REC, true); });
}
function trajMinis(NOW){
  const box = document.getElementById('band'); if(!box || box.style.display === 'none') return;
  const T = (L.constPos === 'trajeto' || st.view !== 'constelacao') && BASE.length ? trajGet() : null;
  const x = ((NOW % LOOP) + LOOP) % LOOP, i = T ? Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))) : 0, secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(8 / secF);
  PARTS.forEach((p, k) => { const cv = document.getElementById('mini' + k); if(!cv) return;
    if(!cv.dataset.b){ cv.dataset.b = 1; cv.style.cursor = 'zoom-in'; cv.onclick = () => trajBigToggle(k); }
    trajMini2d(cv.getContext('2d'), cv.width, cv.height, T, T && T.parts.find(z => z.i === k), i, REC, false); });
  if(T) trajBig(T, i, secF);
}

if(typeof module !== 'undefined') module.exports = {trajFrames, drumFrames, trajHold, pcaN, TRJ_HOP};
