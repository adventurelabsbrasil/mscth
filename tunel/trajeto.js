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

// pesos da feature (camada "fluidez", só instrumentos com nota): sem opt = o de sempre, idêntico.
// fluido: volume e percussão pesam menos na posição, os harmônicos fantasma (5ª e 3ª) misturam menos as notas,
// o envelope de corda decai mais devagar e a suavização no tempo é mais forte. A densidade de quadros (1/8 de tempo) não muda.
function trajPesos(fluido){
  return fluido ? {quinta: 0.1, terca: 0.05, vol: 0.15, perc: 0.08, decai: 0.45, piso: 0.4, a: 0.2}
                : {quinta: 0.3, terca: 0.15, vol: 0.6, perc: 0.35, decai: 1.1, piso: 0.15, a: 0.35};
}
// quadros de som a partir das notas (puro: testável no node)
// notes: [m, s, d, role, v, partIdx] · drums: [m, s, v] · fams: família de cada parte · L: comprimento em tempos · opt: {fluido}
function trajFrames(notes, drums, fams, Lb, sustain, opt){
  const W = trajPesos(opt && opt.fluido);
  const F = Math.max(2, Math.ceil(Lb / TRJ_HOP) + 1), D = 12 + 8 + 3;
  const X = []; for(let f = 0; f < F; f++) X.push(new Float32Array(D));
  const vol = new Float32Array(F), cen = new Float32Array(F), dom = new Int16Array(F).fill(-1), domE = new Float32Array(F);
  notes.forEach(([m, s, d, role, v, pi]) => {
    const fam = pi != null ? fams[pi] : null, sus = sustain && sustain[fam], vv = v == null ? 0.8 : v;
    const f0 = Math.max(0, Math.floor(s / TRJ_HOP)), f1 = Math.min(F - 1, Math.ceil((s + d + 0.25) / TRJ_HOP));
    const pc = ((m % 12) + 12) % 12, ob = Math.max(0, Math.min(7, Math.floor(m / 12) - 1)), hz = 440 * Math.pow(2, (m - 69) / 12);
    for(let f = f0; f <= f1; f++){ const t = f * TRJ_HOP - s; if(t < 0) continue;
      const rel = t > d ? Math.exp(-(t - d) / 0.08) : 1, env = (sus ? 0.85 : Math.exp(-W.decai * t) * (1 - W.piso) + W.piso) * rel * vv; if(env < 1e-3) continue;
      const x = X[f]; x[pc] += env; x[(pc + 7) % 12] += W.quinta * env; x[(pc + 4) % 12] += W.terca * env; x[12 + ob] += env;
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
    x[20] = cen[f] ? 0.5 * Math.log2(cen[f] / 262) / 3 : 0; x[21] = W.vol * vol[f] / vmax; x[22] = W.perc * Math.min(1.5, perc[f]); }
  // suaviza no tempo (o som não pula de um quadro pro outro): média exponencial ida e volta
  const a = W.a;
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
function trajHold(fr, cala){
  const act = new Float32Array(fr.F), th = 0.03 * fr.vmax; let last = null;
  for(let f = 0; f < fr.F; f++){ if(fr.vol[f] > th){ act[f] = 1; last = fr.X[f]; } else if(last){ fr.X[f] = Float32Array.from(last); } }
  let first = -1; for(let f = 0; f < fr.F; f++) if(act[f]){ first = f; break; }
  if(first > 0) for(let f = 0; f < first; f++) fr.X[f] = Float32Array.from(fr.X[first]);
  for(let f = 1; f < fr.F; f++) act[f] = Math.max(act[f], act[f - 1] * (cala || TRJ_CALA));   // calou: a cabeça some em ~meio tempo e o caminho abre um vão
  return act;
}
const TRJ_CALA = 0.72, TRJ_CALA_BAT = 0.88;   // por quadro (1/8 de tempo): em 4 quadros fica abaixo de 0,3 (o traço quebra), em 7 some; a bateria segura ~1 tempo entre batidas
// parada seca: quando TODOS calam juntos, a memória também recua (o silêncio da banda aparece como vazio, não como desenho parado).
// 0 = alguém soa; sobe até 1 em ~3 quadros de silêncio da banda inteira; volta a 0 no primeiro som
function trajVazio(parts){
  const F = Math.max(0, ...parts.map(q => q.fr.F)), v = new Float32Array(F);
  for(let f = 0; f < F; f++){ const soa = parts.some(q => f < q.fr.F && q.act[f] > 0.4);
    v[f] = soa ? 0 : Math.min(1, (f ? v[f - 1] : 1) + 0.34); }
  return v;
}

// um caminho por instrumento, todos no MESMO espaço (uma PCA só, com os quadros de todos): dançam juntos, cada um com a sua história
function trajBuild(){
  const fams = PARTS.map(p => p.fam), notes = BASE.filter(n => n[1] < LOOP), sus = typeof SUSTAIN_FAM !== 'undefined' ? SUSTAIN_FAM : null;
  const pal = (typeof L !== 'undefined' && L.tema === 'rock') ? PART_COL_ROCK : PART_COL, parts = [];
  PARTS.forEach((p, i) => { if(typeof partOn === 'function' && !partOn(i)) return;
    let fr;
    if(p.drums){ if(!DRUMS.length) return; fr = drumFrames(DRUMS.filter(d => d[1] < LOOP), LOOP, typeof GM_KIT !== 'undefined' ? GM_KIT : null); }
    else { const mine = notes.filter(n => n[5] === i); if(!mine.length) return; fr = trajFrames(mine, [], fams, LOOP, sus, {fluido: typeof L !== 'undefined' && !!L.fluido}); }
    const act = trajHold(fr, p.drums ? TRJ_CALA_BAT : TRJ_CALA), on = new Map();
    if(p.drums) DRUMS.forEach(([m, s, v]) => { if(s >= LOOP) return; const f = Math.round(s / TRJ_HOP), o = on.get(f), vv = v == null ? 0.8 : v, pk = typeof GM_KIT !== 'undefined' ? GM_KIT[m] : null, hz = pk === 'kick' ? 28 : typeof drumFreq === 'function' ? drumFreq(m, pk) : 60;   // altura equivalente (nota MIDI): bumbo lá embaixo
      if(!o || vv > o.v || hz < o.hz) on.set(f, {f, m: -1, hz, pk, cym: TRJ_PECA[pk] >= 5 || pk === 'tamb', v: Math.max(vv, o ? o.v : 0), fo: 'piano', n: (o ? o.n : 0) + 1}); else o.n++; });   // bateria: a peça mais grave do instante dá o tamanho
    else notes.forEach(([m, s, d, role, v, pi]) => { if(pi !== i) return; const f = Math.round(s / TRJ_HOP), vv = v == null ? 0.8 : v, o = on.get(f);
      if(!o){ on.set(f, {f, m, v: vv, n: 1, pcs: [m % 12]}); return; }
      o.n++; if(!o.pcs.includes(m % 12)) o.pcs.push(m % 12); if(vv > o.v || m < o.m){ o.v = Math.max(o.v, vv); if(m < o.m) o.m = m; } });   // acorde: guarda as notas; a mais grave dá o tamanho
    // espessura do caminho pela altura de cada instante (grave = mais grosso), a mesma regra do fio do túnel
    // técnicas (só MIDI): quanto a nota está dobrada em cada quadro (semitons) e se está abafada
    let bend = null, abaf = null;
    if(!p.drums) notes.forEach(n => { if(n[5] !== i || !n[6]) return; const x = n[6], f0 = Math.round(n[1] / TRJ_HOP), f1 = Math.min(fr.F - 1, Math.round((n[1] + n[2]) / TRJ_HOP));
      if(x.bend){ bend = bend || new Float32Array(fr.F); for(let f = f0; f <= f1; f++){ const b = typeof tecValor === 'function' ? tecValor(x.bend, f * TRJ_HOP - n[1]) : 0; if(Math.abs(b) > Math.abs(bend[f])) bend[f] = b; } }
      if(x.abaf){ abaf = abaf || new Uint8Array(fr.F); for(let f = f0; f <= f1; f++) abaf[f] = 1; } });
    const pw = new Float32Array(fr.F); for(let f = 0; f < fr.F; f++){ const hz = fr.cen[f]; pw[f] = hz > 0 && typeof pitchW === 'function' ? pitchW(69 + 12 * Math.log2(hz / 440)) : (p.drums ? 1.3 : 1); }
    const fo = p.drums ? 'bateria' : typeof formaDe === 'function' ? formaDe(p) : 'liso';
    const fm = fo === 'corda' && (p.prog === 24 || p.prog === 26) ? 'quente' : fo;   // marca: jazz e náilon soam redondos
    parts.push({i, name: p.name, c: p.drums ? [232, 69, 30] : pal[i % pal.length], drums: !!p.drums, fo, fm, fr, act, pw, bend, abaf, on: [...on.values()].sort((a, b) => a.f - b.f)});
  });
  if(!parts.length) return null;
  const stack = []; parts.forEach(q => { const k = Math.max(1, Math.floor(q.fr.F / 4000)); for(let f = 0; f < q.fr.F; f += k) if(q.act[f] > 0.5) stack.push(q.fr.X[f]); });
  const D = 23, pca = pcaN(stack.length >= 3 ? stack : parts[0].fr.X, D), sd = Math.sqrt(Math.max(pca.vals[0], 1e-9));
  parts.forEach(q => { const F = q.fr.F; q.pos = new Float32Array(F * 3);
    for(let f = 0; f < F; f++){ const x = q.fr.X[f]; for(let k = 0; k < 3; k++){ let y = 0; const w = pca.vecs[k]; for(let d = 0; d < D; d++) y += (x[d] - pca.mean[d]) * w[d]; q.pos[f * 3 + k] = y / sd; } } });
  const mags = []; parts.forEach(q => { for(let f = 0; f < q.fr.F; f += 2) if(q.act[f] > 0.3) mags.push(Math.max(Math.abs(q.pos[f * 3]), Math.abs(q.pos[f * 3 + 1]))); });
  mags.sort((a, b) => a - b); const lim = Math.max(1e-6, mags.length ? mags[Math.floor(mags.length * 0.95)] : 1);   // 95%: um ponto fora da curva não encolhe os outros
  const R = trajOrienta(trajAmostrasAltura(parts));   // camada A: base girada com o agudo em cima (usada só se L.orient)
  return {F: parts[0].fr.F, parts, lim, R, explained: pca.tot > 0 ? pca.vals.map(x => x / pca.tot) : [0, 0, 0]};
}

function trajGet(){
  if(typeof STEMS !== 'undefined' && STEMS.T && SONG.startsWith('faixas · ')){   // gravação separada em faixas: a forma segue o menu do instrumento
    STEMS.T.parts.forEach(q => { const p = PARTS[q.i]; if(p && !p.drums){ q.fo = formaDe(p); q.fm = q.fo === 'corda' && (p.prog === 24 || p.prog === 26) ? 'quente' : q.fo; } }); return STEMS.T; }
  const key = SONG + '|' + BASE.length + '|' + LOOP + '|' + (L.tema || '') + '|' + (L.fluido ? 'f' : '') + '|' + PARTS.map(p => (p.mute ? 'm' : '') + (p.solo ? 's' : '')).join('');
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
// marca do ataque: pequena, no gesto do instrumento (dir = direção do caminho na tela)
//   jazz e náilon: ponto macio com halo quente · aço e limpa: ponto nítido com anel fino · distorcida: ponto com grãos · piano: ponto (martelo)
//   arco: traço curto ao longo do caminho (a arcada) · sopro: argola fina · tubo: quadradinho · voz: ponto macio
function trajMarca(ctx, p, r, fo, cc, alpha, dir){
  const [dx, dy] = dir, nx = -dy, ny = dx;
  ctx.fillStyle = rgba(cc, alpha); ctx.strokeStyle = rgba(cc, alpha); ctx.lineCap = 'round';
  if(fo === 'quente'){   // jazz e náilon: ponto macio com halo quente (timbre redondo)
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 1.8); g.addColorStop(0, rgba(cc, alpha)); g.addColorStop(0.45, rgba(cc, alpha * 0.5)); g.addColorStop(1, rgba(cc, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 1.8, 0, 7); ctx.fill(); return; }
  if(fo === 'corda'){   // aço e guitarra limpa: ponto nítido com um anel fino colado (o brilho da corda)
    ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.6, 0, 7); ctx.fill(); ctx.lineWidth = Math.max(0.4, r * 0.18); ctx.strokeStyle = rgba(cc, alpha * 0.6); ctx.beginPath(); ctx.arc(p[0], p[1], r * 1.15, 0, 7); ctx.stroke(); return; }
  if(fo === 'distorcida'){   // distorção: grão — um ponto e alguns grãos espalhados em volta (a "sujeira" da saturação)
    ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.55, 0, 7); ctx.fill(); const sd = (p[0] * 7.13 + p[1] * 3.7) | 0;
    for(let k = 0; k < 4; k++){ const a = (sd * 0.61 + k * 1.9) % 6.283, d = r * (1.0 + 0.6 * ((sd + k * 37) % 10) / 10);
      ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d, Math.max(0.4, r * 0.2), 0, 7); ctx.fill(); } return; }
  if(fo === 'arco' || fo === 'contrabaixo'){ const h = r * 1.5; ctx.lineWidth = Math.max(0.6, r * 0.45); ctx.beginPath(); ctx.moveTo(p[0] - dx * h, p[1] - dy * h); ctx.lineTo(p[0] + dx * h, p[1] + dy * h); ctx.stroke(); return; }
  if(fo === 'sopro'){ ctx.lineWidth = Math.max(0.5, r * 0.3); ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.9, 0, 7); ctx.stroke(); return; }
  if(fo === 'tubo'){ const h = r * 0.75; ctx.fillRect(p[0] - h, p[1] - h, h * 2, h * 2); return; }
  if(fo === 'voz'){ const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 1.3); g.addColorStop(0, rgba(cc, alpha)); g.addColorStop(1, rgba(cc, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 1.3, 0, 7); ctx.fill(); return; }
  ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.8, 0, 7); ctx.fill();
}
function trajNo(ctx, p, r, o, q, alpha, age, px, dir){
  const cc = o.m >= 0 ? COL[o.m % 12] : q.c;
  if(q.drums){
    const qc = trajCorAtaque(q, o);
    if(o.cym){   // prato: brilho metálico — um lampejo em cruz com pontas finas que cintilam
      const tw = 0.6 + 0.4 * Math.abs(Math.sin(age * 9 + o.f)), R = r * (1.8 + 0.6 * tw);
      ctx.strokeStyle = rgba(mix(qc, [255, 245, 210], 0.7), alpha * tw); ctx.lineWidth = Math.max(0.5, r * 0.18);
      ctx.beginPath(); ctx.moveTo(p[0] - R, p[1]); ctx.lineTo(p[0] + R, p[1]); ctx.moveTo(p[0], p[1] - R); ctx.lineTo(p[0], p[1] + R);
      const d = R * 0.5; ctx.moveTo(p[0] - d, p[1] - d); ctx.lineTo(p[0] + d, p[1] + d); ctx.moveTo(p[0] - d, p[1] + d); ctx.lineTo(p[0] + d, p[1] - d); ctx.stroke();
      ctx.fillStyle = rgba([255, 250, 230], alpha); ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.35, 0, 7); ctx.fill(); return; }
    // tambor: bolha macia e elástica — achata e volta (mola amortecida) logo depois da batida
    const sq = age < 1.2 ? 0.35 * Math.exp(-age * 4) * Math.cos(age * 22) : 0, R = r * 1.25;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R * 1.3); g.addColorStop(0, rgba(mix(qc, [255, 220, 200], 0.3), alpha * 0.9)); g.addColorStop(1, rgba(qc, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], R * (1 + sq), R * (1 - sq), 0, 0, 7); ctx.fill(); return; }
  trajMarca(ctx, p, r, q.fm || q.fo, cc, alpha, dir);
  if((q.fm || q.fo) === 'distorcida' && age < 0.35){   // choque: no ataque, faíscas curtas saem do ponto e somem em ~0,3 s (a memória fica só com os grãos)
    const k = 1 - age / 0.35, t = Math.floor(performance.now() / 45), L2 = r * (2.2 + 1.2 * k);
    ctx.strokeStyle = rgba(mix(cc, [235, 240, 255], 0.6), alpha * k); ctx.lineWidth = Math.max(0.5, r * 0.2); ctx.lineJoin = 'miter';
    for(let b = 0; b < 3; b++){ const a0 = (o.f * 1.7 + b * 2.09) % 6.283; let x0 = p[0], y0 = p[1]; ctx.beginPath(); ctx.moveTo(x0, y0);
      for(let s2 = 1; s2 <= 3; s2++){ const d = L2 * s2 / 3, jj = jit(o.f + b * 11 + s2, t) * r * 1.2, aa = a0 + jj / L2;
        ctx.lineTo(p[0] + Math.cos(aa) * d - Math.sin(a0) * jj, p[1] + Math.sin(aa) * d + Math.cos(a0) * jj); }
      ctx.stroke(); } }
  if(o.pcs && o.pcs.length >= 3 && age < 8){   // acorde: uma flor — cada nota do acorde é uma pétala na direção da nota (C em cima), na cor dela
    const k = Math.exp(-age / 2.5), L2 = r * (1.3 + 0.9 * k);   // flor curta e passageira
    o.pcs.forEach(pc => { const a = -Math.PI / 2 + pc / 12 * 2 * Math.PI, ex = p[0] + Math.cos(a) * L2, ey = p[1] + Math.sin(a) * L2;
      const g = ctx.createLinearGradient(p[0], p[1], ex, ey); g.addColorStop(0, rgba(COL[pc], 0.05)); g.addColorStop(1, rgba(COL[pc], alpha * 0.6 * k));
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.5, r * 0.28); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(ex, ey); ctx.stroke(); }); }
}
// cor do caminho: a nota que o instrumento toca naquele instante (padrão) ou a cor do instrumento
// bateria não tem nota: no modo "cor da nota" ela ganha cor pela peça (o timbre). A peça vem do que o app já classifica (GM_KIT no MIDI, o grave do golpe nas faixas): `pk` de cada ataque.
// bumbo laranja · caixa dourada · pratos dourado-claro (mais pálido e brilhante) · tambores num laranja-âmbar entre o bumbo e a caixa
const TRJ_COR_PECA = {kick: [232, 69, 30], snare: [240, 190, 52], clap: [240, 190, 52], tom1: [238, 128, 42], tom2: [238, 128, 42], floor: [238, 128, 42], floor2: [238, 128, 42],
  hh: [255, 232, 160], ride: [255, 232, 160], crash: [255, 232, 160], crash2: [255, 232, 160], splash: [255, 232, 160], china: [255, 232, 160], tamb: [255, 232, 160]};
function trajPecaCor(pk, fallback){ return TRJ_COR_PECA[pk] || fallback; }
// peça do último golpe em cada quadro (segura até o próximo, como a altura na gravidade); antes do primeiro golpe fica null
function trajPecaQuadros(on, F){
  const pk = new Array(F).fill(null); let j = 0, cur = null; const o = on.slice().sort((a, b) => a.f - b.f);
  for(let f = 0; f < F; f++){ while(j < o.length && o[j].f <= f){ cur = o[j].pk || cur; j++; } pk[f] = cur; }
  return pk;
}
function trajCor(q, f){ if(L.corCaminho === 'instrumento') return q.c;
  if(q.drums){ if(!q._pk) q._pk = trajPecaQuadros(q.on, q.fr.F); return trajPecaCor(q._pk[f], q.c); }
  const pc = q.fr.dom[f]; return pc >= 0 ? COL[pc] : [200, 200, 200]; }
// cor do ataque da bateria (lampejo do prato, bolha do tambor)
function trajCorAtaque(q, o){ return L.corCaminho === 'instrumento' ? q.c : trajPecaCor(o.pk, q.c); }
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
  if(fo === 'corda'){ const v = Math.sin(f * 1.7 + tNow * 30) * w * 0.06; curva(-w * 0.28 + v, Math.max(0.45, w * 0.22), al); curva(w * 0.28 - v, Math.max(0.45, w * 0.22), al * 0.7); return; }   // corda dupla fina, vibrando de leve
  if(fo === 'distorcida'){ const z = (f % 2 ? 1 : -1) * w * 0.28; ctx.strokeStyle = rgba(cor, al); ctx.lineWidth = Math.max(0.5, w * 0.5); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(m1x, m1y); ctx.lineTo(b[0] + nx * z, b[1] + ny * z); ctx.lineTo(m2x, m2y); ctx.stroke(); return; }   // grão: a borda áspera da distorção, sem serrote
  if(fo === 'baixo' || fo === 'contrabaixo'){ const o = Math.sin(f * 0.55) * w * 0.9; curva(o, w * 1.15, al);   // onda grossa
    if(fo === 'contrabaixo'){ curva(o - w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); curva(o + w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); } return; }   // + fibras
  if(fo === 'arco'){ [-0.55, 0, 0.55].forEach(k => curva(w * k + Math.sin(f * 2.3 + k * 5) * w * 0.06, Math.max(0.4, w * 0.22), al)); return; }   // crina: fibras
  if(fo === 'sopro'){ if(f % 3 === 0) return; ctx.lineCap = 'round'; curva(0, w * (0.85 + 0.25 * Math.sin(f * 0.9)), al); return; }   // sopros: lufadas
  if(fo === 'tubo'){ curva(0, w * 1.4, al * 0.18); curva(-w * 0.5, Math.max(0.5, w * 0.28), al); curva(w * 0.5, Math.max(0.5, w * 0.28), al); return; }   // tubo: paredes
  if(fo === 'voz'){ curva(0, w * 2.4, al * 0.28); curva(0, Math.max(0.5, w * 0.4), al * 0.9); return; }   // véu de ar
  curva(0, w, al);
  if(fo === 'piano' && f % 4 === 0){ ctx.fillStyle = rgba(cor, al); ctx.beginPath(); ctx.arc(b[0], b[1], w * 0.85, 0, 7); ctx.fill(); }   // marteladas
}
// gravidade: a direção de cada instante vem da PCA (os caminhos seguem dançando), a distância do centro é a altura do som.
// grave no miolo, compacto (baixo, bumbo, tambores); agudo longe e espalhado (guitarra, voz, pratos). altura de cada quadro:
// melodia pelo centro de altura das notas; bateria pela peça do último golpe (bumbo 28, caixa ~50, pratos 84+), segurando até o próximo
const GRAV_LO = 28, GRAV_HI = 96;
function trajAltura(q){
  const F = q.fr.F, h = new Float32Array(F);
  if(q.drums){ const on = []; q.on.forEach(o => on.push(o)); on.sort((a, b) => a.f - b.f); let j = 0, cur = on.length ? (on[0].cym ? Math.max(84, on[0].hz) : on[0].hz) : 40;
    for(let f = 0; f < F; f++){ while(j < on.length && on[j].f <= f){ cur = on[j].cym ? Math.max(84, on[j].hz) : on[j].hz; j++; } h[f] = cur; } return h; }
  let last = -1; for(let f = 0; f < F; f++){ const hz = q.fr.cen[f]; if(hz > 0) last = 69 + 12 * Math.log2(hz / 440); h[f] = last; }
  let first = 60; for(let f = 0; f < F; f++) if(h[f] >= 0){ first = h[f]; break; } for(let f = 0; f < F && h[f] < 0; f++) h[f] = first;
  return h;
}
function trajGrav(q, lim, pos0){
  const F = q.fr.F, g = new Float32Array(F * 3), h = trajAltura(q), d = [0, 0, 0], piso = 0.4 * lim, pp = pos0 || q.pos;
  for(let f = 0; f < F; f++){ for(let k = 0; k < 3; k++) d[k] = f ? d[k] + 0.3 * (pp[f * 3 + k] - d[k]) : pp[k];   // direção suavizada: perto do centro não vira de lado bruscamente
    const n = Math.hypot(d[0], d[1], d[2]), fr = Math.max(0, Math.min(1, (h[f] - GRAV_LO) / (GRAV_HI - GRAV_LO))), r = lim * (0.15 + 1.1 * fr) / Math.max(n, piso);
    for(let k = 0; k < 3; k++) g[f * 3 + k] = d[k] * r; }
  return g;
}
// ---- camada A · agudo em cima (&orient=1) -------------------------------------------------------------------------------------
// o sinal e a ordem dos eixos da PCA são arbitrários: o agudo podia cair embaixo. Depois da PCA, gira-se a base 3D (rotação mínima,
// determinística) para que a direção do espaço mais correlacionada com a altura (centroide, x[20]) aponte para CIMA na tela (+y).
// amostras: [[x, y, z, altura em semitons], …] · devolve R (3×3, por linhas): p' = R·p; identidade se a altura não varia com a posição
function trajOrienta(amostras){
  const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], n = amostras.length; if(n < 3) return I;
  const m = [0, 0, 0, 0]; amostras.forEach(s => { for(let k = 0; k < 4; k++) m[k] += s[k] / n; });
  const cv = [0, 0, 0], va = [0, 0, 0];
  amostras.forEach(s => { const dh = s[3] - m[3]; for(let k = 0; k < 3; k++){ const d = s[k] - m[k]; cv[k] += d * dh / n; va[k] += d * d / n; } });
  const g = cv.map((c, k) => va[k] > 1e-12 ? c / va[k] : 0), gl = Math.hypot(g[0], g[1], g[2]);   // regressão da altura nos eixos (a PCA os deixa sem correlação)
  if(!(gl > 1e-9)) return I;
  const u = g.map(x => x / gl), c = u[1];
  if(c > 1 - 1e-9) return I;
  if(c < -1 + 1e-9) return [[1, 0, 0], [0, -1, 0], [0, 0, -1]];   // de cabeça pra baixo: meia-volta em torno de x
  const v = [-u[2], 0, u[0]], k = 1 / (1 + c);   // v = u × (0,1,0); Rodrigues: I + [v]× + [v]×²/(1+c)
  const vx = [[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]], R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for(let a = 0; a < 3; a++) for(let b = 0; b < 3; b++){ let s2 = 0; for(let j = 0; j < 3; j++) s2 += vx[a][j] * vx[j][b]; R[a][b] = I[a][b] + vx[a][b] + s2 * k; }
  return R;
}
function trajGira(pos, R){
  const o = new Float32Array(pos.length);
  for(let i = 0; i < pos.length; i += 3){ const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    for(let a = 0; a < 3; a++) o[i + a] = R[a][0] * x + R[a][1] * y + R[a][2] * z; }
  return o;
}
// altura de cada quadro (semitons) das partes com nota, juntas
function trajAmostrasAltura(parts){
  const out = []; parts.forEach(q => { if(q.drums) return; const F = q.fr.F, k = Math.max(1, Math.floor(F / 3000));
    for(let f = 0; f < F; f += k){ const hz = q.fr.cen[f]; if(!(hz > 0) || q.act[f] < 0.5) continue; out.push([q.pos[f * 3], q.pos[f * 3 + 1], q.pos[f * 3 + 2], 69 + 12 * Math.log2(hz / 440)]); } });
  return out;
}
// gravidade com a altura na vertical: a altura vira o eixo y (agudo em cima), a PCA só decide o plano horizontal (x, z); o raio deixa de ser a altura.
// pos: posições já orientadas (agudo em cima). h: altura por quadro (trajAltura)
function trajGravV(pos, h, lim){
  const F = h.length, g = new Float32Array(F * 3), d = [0, 0];
  for(let f = 0; f < F; f++){ d[0] = f ? d[0] + 0.3 * (pos[f * 3] - d[0]) : pos[0]; d[1] = f ? d[1] + 0.3 * (pos[f * 3 + 2] - d[1]) : pos[2];
    const fr = Math.max(0, Math.min(1, (h[f] - GRAV_LO) / (GRAV_HI - GRAV_LO)));
    g[f * 3] = d[0]; g[f * 3 + 1] = lim * (-0.8 + 1.6 * fr); g[f * 3 + 2] = d[1]; }
  return g;
}

// ---- camada C · partículas de ataque por timbre (&part=1) -------------------------------------------------------------------
// a cada ataque nasce um efeito curto (vida ≤ 0,5 s) que mora só na tela: não entra no caminho nem na memória. Tamanho pelo volume do ataque.
const PART_VIDA_MAX = 0.5, PART_ORC = 260, PART_POR_QUADRO = 10, PART_POR_TIPO = 3;   // orçamento: soma de grãos vivos · ataques novos por quadro
const PART_TIPOS = {piano: 'faisca', corda: 'po', quente: 'po', distorcida: 'estalo', baixo: 'onda', contrabaixo: 'onda', arco: 'seda', sopro: 'fumaca', tubo: 'nevoa', voz: 'halo', liso: 'faisca'};
const PART_PECA = {kick: 'anel', snare: 'estilhaco', clap: 'estilhaco', sticks: 'estilhaco', cow: 'estilhaco', tom1: 'anel', tom2: 'anel', floor: 'anel', floor2: 'anel',
  hh: 'glitter', ride: 'glitter', crash: 'glitter', crash2: 'glitter', splash: 'glitter', china: 'glitter', tamb: 'glitter'};
function partTipo(fo, pk){ return fo === 'bateria' ? (PART_PECA[pk] || 'estilhaco') : (PART_TIPOS[fo] || 'faisca'); }
const PART_N = {faisca: 5, po: 8, estalo: 1, onda: 5, anel: 2, estilhaco: 8, glitter: 7, fumaca: 3, seda: 4, nevoa: 1, halo: 1, flash: 1};
const PART_VIDA = {faisca: 0.28, po: 0.5, estalo: 0.16, onda: 0.5, anel: 0.45, estilhaco: 0.3, glitter: 0.5, fumaca: 0.5, seda: 0.5, nevoa: 0.5, halo: 0.5, flash: 0.18};
const partRnd = (s, k) => { const x = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };   // 0..1 determinístico
// especificação de uma partícula: tipo, vida, tamanho (pelo volume do ataque, 0..1) e os grãos {a: ângulo 0..1, s: alcance 0..1, f: fase 0..1}
function partNasce(tipo, vel, seed, reduzido){
  const v = Math.max(0, Math.min(1, vel == null ? 0.8 : vel)), t = reduzido ? 'flash' : (PART_N[tipo] ? tipo : 'faisca'), n = PART_N[t], g = [];
  for(let k = 0; k < n; k++) g.push({a: partRnd(seed, k * 3 + 1), s: partRnd(seed, k * 3 + 2), f: partRnd(seed, k * 3 + 3)});
  return {tipo: t, vida: Math.min(PART_VIDA_MAX, PART_VIDA[t]), n, g, tam: 0.6 + 1.1 * v};
}
// estado no instante age (s): null quando morreu; u = progresso 0..1; a = opacidade (o flash do reduced-motion é estático: só some)
function partEstado(spec, age){
  if(!(age >= 0) || age >= spec.vida) return null;
  const u = age / spec.vida;
  return {u, a: spec.tipo === 'flash' ? 0.9 * (1 - u * u * u) : (1 - u) * (1 - u)};
}
// piscina com orçamento: o custo é o número de grãos vivos; ao estourar, as mais velhas saem primeiro
function partPool(max){ return {max: max || PART_ORC, list: [], custo: 0}; }
function partPoda(pool, t){ let c = 0; pool.list = pool.list.filter(p => { const vivo = t - p.t0 < p.spec.vida; if(vivo) c += p.spec.n; return vivo; }); pool.custo = c; return pool; }
function partAdd(pool, p){
  while(pool.list.length && pool.custo + p.spec.n > pool.max){ pool.custo -= pool.list.shift().spec.n; }
  pool.list.push(p); pool.custo += p.spec.n; return pool;
}
// ataques novos entre o quadro anterior (last) e o de agora (i): on é ordenado por f. Salto (seek, volta do loop, passo grande) não dispara nada
function partEventos(on, last, i, salto){
  if(last == null || last < 0 || i < last || i - last > (salto || 8)) return [];
  let lo = 0, hi = on.length; while(lo < hi){ const m = (lo + hi) >> 1; if(on[m].f <= last) lo = m + 1; else hi = m; }
  const out = []; for(let j = lo; j < on.length && on[j].f <= i; j++) out.push(on[j]); return out;
}
// desenho de uma partícula (já em 'lighter'); px = escala da tela; a posição vive em p.x/p.y (tela), sem relação com o caminho
function partDesenha(ctx, p, t, px){
  const sp = p.spec, age = t - p.t0, e = partEstado(sp, age); if(!e) return;
  const {u, a} = e, R0 = 4.2 * px * sp.tam, cx = p.x, cy = p.y, cor = p.cor, tp = sp.tipo, TAU = 6.283;
  const br = mix(cor, [255, 255, 255], 0.55), line = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  ctx.lineCap = 'round'; ctx.fillStyle = rgba(cor, a); ctx.strokeStyle = rgba(br, a);
  if(tp === 'flash'){ ctx.beginPath(); ctx.arc(cx, cy, R0 * 1.5, 0, TAU); ctx.fill(); return; }   // reduced-motion: clarão estático e curto
  if(tp === 'faisca'){ ctx.lineWidth = Math.max(0.5, 0.7 * px);   // piano: faísca de brilho curta
    sp.g.forEach(g => { const an = g.a * TAU, r1 = R0 * (0.4 + 0.5 * u), r2 = R0 * (0.9 + 2.2 * Math.sqrt(u)) * (0.6 + 0.8 * g.s); line(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1, cx + Math.cos(an) * r2, cy + Math.sin(an) * r2); });
    ctx.fillStyle = rgba([255, 255, 255], a); ctx.beginPath(); ctx.arc(cx, cy, R0 * 0.3 * (1 - u), 0, TAU); ctx.fill(); return; }
  if(tp === 'po'){   // violão e guitarra limpa: pó dourado que vibra e assenta
    const ouro = mix(cor, [255, 205, 110], 0.55); ctx.fillStyle = rgba(ouro, a * 0.9);
    sp.g.forEach(g => { const an = g.a * TAU, d = R0 * (1.2 + 2.6 * g.s) * Math.sqrt(u), vib = Math.sin(age * 60 + g.f * 6) * R0 * 0.25 * (1 - u), cai = R0 * 3 * u * u;
      ctx.beginPath(); ctx.arc(cx + Math.cos(an) * d + vib, cy + Math.sin(an) * d * 0.7 + cai, Math.max(0.4, px * 0.9 * (0.6 + 0.6 * g.f) * (1 - 0.4 * u)), 0, TAU); ctx.fill(); }); return; }
  if(tp === 'estalo'){   // distorcida: um estalo elétrico mínimo
    const g = sp.g[0], an = g.a * TAU, L2 = R0 * 3.2, flick = age < 0.08 ? 1 : 0.55; ctx.lineWidth = Math.max(0.5, 0.9 * px); ctx.lineJoin = 'miter'; ctx.strokeStyle = rgba(mix(cor, [235, 240, 255], 0.65), a * flick);
    ctx.beginPath(); ctx.moveTo(cx, cy); for(let s2 = 1; s2 <= 3; s2++){ const d = L2 * s2 / 3, jj = (partRnd(p.seed, s2 * 5) - 0.5) * R0 * 1.6;
      ctx.lineTo(cx + Math.cos(an) * d - Math.sin(an) * jj, cy + Math.sin(an) * d + Math.cos(an) * jj); } ctx.stroke(); return; }
  if(tp === 'onda'){   // baixo e contrabaixo: onda de poeira grave, baixa e larga
    const ry = R0 * (0.8 + 3 * u) * 0.32, rx = R0 * (1.5 + 7 * u), y0 = cy + R0 * 0.8; ctx.strokeStyle = rgba(mix(cor, [120, 110, 100], 0.3), a * 0.6); ctx.lineWidth = Math.max(0.6, 1.4 * px * (1 - u));
    ctx.beginPath(); ctx.ellipse(cx, y0, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(mix(cor, [150, 140, 125], 0.4), a * 0.5); sp.g.forEach((g, k) => { if(k > 3) return; const sd = k % 2 ? 1 : -1, d = rx * (0.4 + 0.6 * g.s);
      ctx.beginPath(); ctx.arc(cx + sd * d, y0 - ry * 0.2 * g.f - u * R0 * 0.8, Math.max(0.5, px * 1.1 * (1 - u * 0.5)), 0, TAU); ctx.fill(); }); return; }
  if(tp === 'anel'){   // bumbo e tambores: trovão — um anel de pressão que expande
    const k = 1 - (1 - u) * (1 - u); ctx.strokeStyle = rgba(mix(cor, [255, 230, 200], 0.35), a); ctx.lineWidth = Math.max(0.5, px * (2.4 * (1 - u) + 0.4));
    ctx.beginPath(); ctx.arc(cx, cy, R0 * (1 + 6.5 * k), 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(cor, a * 0.45); ctx.lineWidth = Math.max(0.4, px * 0.8 * (1 - u)); ctx.beginPath(); ctx.arc(cx, cy, R0 * (0.6 + 3.6 * k), 0, TAU); ctx.stroke(); return; }
  if(tp === 'estilhaco'){   // caixa: grãos rápidos pros lados
    ctx.lineWidth = Math.max(0.5, 0.9 * px); const k = 1 - (1 - u) * (1 - u);
    sp.g.forEach(g => { const side = g.f < 0.5 ? -1 : 1, an = (side > 0 ? 0 : Math.PI) + (g.a - 0.5) * 0.9, d = R0 * (1.5 + 7 * g.s) * k, l = R0 * 0.9 * (1 - u * 0.6);
      line(cx + Math.cos(an) * (d - l), cy + Math.sin(an) * (d - l), cx + Math.cos(an) * d, cy + Math.sin(an) * d); }); return; }
  if(tp === 'glitter'){   // pratos: glitter que cintila e cai
    const dourado = mix(cor, [255, 245, 210], 0.6); ctx.lineWidth = Math.max(0.4, 0.6 * px);
    sp.g.forEach(g => { const an = g.a * TAU, d = R0 * (1 + 2.5 * g.s) * Math.sqrt(u), X = cx + Math.cos(an) * d, Y = cy + Math.sin(an) * d * 0.8 + R0 * 4 * u * u, tw = 0.35 + 0.65 * Math.abs(Math.sin(age * 38 + g.f * 17)), l = R0 * 0.5 * tw;
      ctx.strokeStyle = rgba(dourado, a * tw); line(X - l, Y, X + l, Y); line(X, Y - l, X, Y + l); ctx.fillStyle = rgba([255, 250, 230], a * tw); ctx.beginPath(); ctx.arc(X, Y, Math.max(0.4, px * 0.6), 0, TAU); ctx.fill(); }); return; }
  if(tp === 'fumaca'){   // sopros e metais: sopro de fumaça
    const fu = mix(cor, [200, 200, 205], 0.45);
    sp.g.forEach(g => { const X = cx + (g.a - 0.5) * R0 * 2 * u, Y = cy - R0 * 3.5 * u * (0.6 + 0.7 * g.f), r = R0 * (1.6 + 2.6 * u) * (0.8 + 0.5 * g.s), G = ctx.createRadialGradient(X, Y, 0, X, Y, r);
      G.addColorStop(0, rgba(fu, a * 0.32)); G.addColorStop(1, rgba(fu, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); }); return; }
  if(tp === 'seda'){   // cordas de arco: fios de seda arrastados ao longo do caminho
    const [dx, dy] = p.dir, nx = -dy, ny = dx; ctx.lineWidth = Math.max(0.4, 0.6 * px);
    sp.g.forEach(g => { const o = (g.a - 0.5) * R0 * 2.2, L2 = R0 * (1 + 7 * u) * (0.7 + 0.5 * g.s), sx = cx + nx * o - dx * L2, sy = cy + ny * o - dy * L2, hx = sx + dx * R0 * 3.5 * (1 - u * 0.5), hy = sy + dy * R0 * 3.5 * (1 - u * 0.5), w = R0 * 0.5 * Math.sin(g.f * 6 + u * 4);
      ctx.strokeStyle = rgba(mix(cor, [255, 255, 255], 0.4), a * 0.7); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2 + nx * w, (sy + hy) / 2 + ny * w, hx, hy); ctx.stroke(); }); return; }
  if(tp === 'nevoa'){   // órgão e pads: névoa que se abre
    const r = R0 * (2 + 5 * u), G = ctx.createRadialGradient(cx, cy, 0, cx, cy, r), nv = mix(cor, [255, 255, 255], 0.3); G.addColorStop(0, rgba(nv, a * 0.3)); G.addColorStop(1, rgba(nv, 0));
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); return; }
  if(tp === 'halo'){   // voz: halo de respiração (abre e recolhe devagar)
    ctx.strokeStyle = rgba(mix(cor, [255, 255, 255], 0.3), a * 0.55); ctx.lineWidth = Math.max(0.6, px * (3 * (1 - u) + 0.5)); ctx.beginPath(); ctx.arc(cx, cy, R0 * (1.5 + 2.2 * Math.sin(u * Math.PI)), 0, TAU); ctx.stroke(); }
}
let TRJ_PART = null, TRJ_RM = null;
// nasce o que atacou desde o último desenho e desenha o que está vivo; devolve o custo vivo (grãos), para medir
function trajPartes(ctx, T, vis, i, px, tNow){
  if(!TRJ_PART || TRJ_PART.T !== T){ TRJ_PART = {T, pool: partPool(PART_ORC)}; vis.forEach(q => { q._pl = null; }); }
  if(TRJ_RM == null) TRJ_RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : false;
  const rm = !!(TRJ_RM && TRJ_RM.matches), pool = TRJ_PART.pool; partPoda(pool, tNow);
  let novos = 0; const porTipo = {};   // teto por quadro também por tipo: 8 guitarras no mesmo golpe não viram 8 estalos
  vis.forEach(q => { const evs = partEventos(q.on, q._pl, i); q._pl = i; if(!evs.length || !q._at) return;
    evs.forEach(o => { if(novos >= PART_POR_QUADRO) return; const tp0 = partTipo(q.fm || q.fo, o.pk); if((porTipo[tp0] || 0) >= PART_POR_TIPO) return; porTipo[tp0] = (porTipo[tp0] || 0) + 1; const p0 = q._at(o.f); if(!p0 || !isFinite(p0[0] + p0[1])) return; novos++;
      const pa = q._at(Math.max(0, o.f - 1)), pb = q._at(Math.min(q.fr.F - 1, o.f + 1)); let dx = pb[0] - pa[0], dy = pb[1] - pa[1]; const dl = Math.hypot(dx, dy);
      const dir = dl > 1e-6 && isFinite(dl) ? [dx / dl, dy / dl] : [1, 0], seed = o.f * 7.31 + q.i * 3.17, spec = partNasce(partTipo(q.fm || q.fo, o.pk), o.v, seed, rm), cor = q.drums ? trajCorAtaque(q, o) : trajCor(q, o.f);
      partAdd(pool, {spec, t0: tNow, x: p0[0], y: p0[1], cor, dir, seed}); }); });
  pool.list.forEach(p => partDesenha(ctx, p, tNow, px));
  return pool.custo;
}
// camada B: suaviza o caminho NO DESENHO (filtro 1-2-1 entre vizinhos, sem criar nem tirar pontos; o índice f das texturas não muda).
// Junto com a curva por pontos médios que o traço já usa (B-spline quadrática), o resultado é uma curva suave sem o tremor de ponto a ponto.
function trajSuave(at, F){
  const m = new Map();
  return f => { let r = m.get(f); if(r) return r;
    const a = at(Math.max(0, f - 1)), b = at(f), c = at(Math.min(F - 1, f + 1));
    r = isFinite(a[0] + b[0] + c[0] + a[1] + b[1] + c[1]) ? [0.25 * a[0] + 0.5 * b[0] + 0.25 * c[0], 0.25 * a[1] + 0.5 * b[1] + 0.25 * c[1], b[2], b[3]] : b; m.set(f, r); return r; };
}
function trajDraw(ctx, P, x, SC){
  const T = trajGet(); if(!T) return '';
  const K = 115, px = SC / 0.75, mem = L.constMem || 'orbita', esc = mem === 'escultura', orb = mem === 'orbita', MA = (L.memAlpha == null ? 100 : L.memAlpha) / 100;
  const i = Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))), secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(12 / secF), tNow = performance.now() / 1000;
  const vis = T.parts.filter(q => !(PARTS[q.i] && PARTS[q.i].hide));
  const hStep = Math.max(1, Math.ceil(vis.length * Math.max(0, i - REC) / TRJ_ORC));   // orçamento: história espaçada quando há muitos instrumentos
  const labs = [];
  if(!T.vaz) T.vaz = trajVazio(T.parts);
  const vz = T.vaz[i] || 0, MV = 1 - 0.85 * vz;   // parada seca: memória quase some enquanto a banda inteira cala
  const grav = L.espaco === 'gravidade' || L.espaco === 'gravvert', gv = L.espaco === 'gravvert', FLU = !!L.fluido;
  // posição de cada quadro conforme as camadas: orient = base com o agudo em cima; gravvert = altura na vertical (a PCA só define o plano horizontal)
  const posDe = q => { const po = (L.orient || gv) ? (q.posO || (q.posO = trajGira(q.pos, T.R))) : q.pos; if(!grav) return po;
    const k = gv ? 'v' : L.orient ? 'o' : 'p', c = q._gc || (q._gc = {}); return c[k] || (c[k] = gv ? trajGravV(po, trajAltura(q), T.lim) : trajGrav(q, T.lim, po)); };
  // repetição: o trecho de agora já tocou antes → o caminho da vez anterior reaparece fraco, no lugar onde nasceu ("você já esteve aqui").
  // vem desde ~12 s atrás até 2 tempos à frente do ponto equivalente; entra e sai devagar (2 tempos) nas viradas do trecho
  const SEC = typeof L !== 'undefined' && L.secoes && typeof secoesDe === 'function' ? secoesDe(T) : null, se = SEC ? secaoEm(SEC, i) : null;
  let secTxt = '';
  if(se){ const sg = SEC.seg[se.k], vez = SEC.seg.slice(0, se.k + 1).filter(z => z.lab === sg.lab).length; secTxt = ' · trecho ' + String.fromCharCode(65 + sg.lab % 26) + (vez > 1 ? ' (' + vez + 'ª vez)' : '');
    if(se.j >= 0){ const pv = SEC.seg[sg.prev], env = Math.min(1, (i - sg.a) / 16, (sg.b - i) / 16) * MV * MA;
      if(env > 0.02) vis.forEach(q => { const pos = posDe(q), g = f => P(pos[f * 3] * K, pos[f * 3 + 1] * K, pos[f * 3 + 2] * K);
        const f0 = Math.max(pv.a, se.j - REC), f1 = Math.min(pv.b - 1, se.j + 16), cor = mix(q.c, [255, 255, 255], 0.45);
        ctx.lineCap = 'round';
        for(let f = f0 + 1; f <= f1; f++){ if(q.act[f] < 0.3 || q.act[f - 1] < 0.3) continue; const a = g(f - 1), b = g(f); if(!isFinite(a[0] + b[0])) continue;
          const d = f <= se.j ? 1 - (se.j - f) / REC : 0.5 * (1 - (f - se.j) / 16);
          ctx.strokeStyle = rgba(cor, 0.22 * env * d * q.act[f]); ctx.lineWidth = 0.9 * px * q.pw[f]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        if(q.act[se.j] > 0.3){ const h = g(se.j); if(isFinite(h[0])){ ctx.strokeStyle = rgba(cor, 0.4 * env); ctx.lineWidth = 0.8 * px; ctx.beginPath(); ctx.arc(h[0], h[1], 3.2 * px * h[3], 0, 7); ctx.stroke(); } } }); } }
  vis.forEach(q => {
    const pos = posDe(q);
    // órbita: o passado gira em volta do eixo (uma volta a cada ORB_S s) e se afasta devagar: a memória vira anéis que preenchem o espaço
    const at = orb ? f => { const age = (i - f) * secF, th = age / ORB_S * 2 * Math.PI, gr = 1 + Math.min(0.9, age * 0.012), X = pos[f * 3] * K * gr, Z = pos[f * 3 + 2] * K * gr, c = Math.cos(th), sn = Math.sin(th);
        return P(X * c - Z * sn, pos[f * 3 + 1] * K, X * sn + Z * c); }
      : f => P(pos[f * 3] * K, pos[f * 3 + 1] * K, pos[f * 3 + 2] * K), vm = q.fr.vmax, elet = q.fo === 'distorcida', soando = q.fr.vol[i] > 0.05 * q.fr.vmax;
    // história
    const hA = (esc ? 0.16 : orb ? 0.09 : 0.035) * MA * MV * (q.drums ? 1.8 : 1);   // a bateria pontilhada some fácil: memória mais forte
    if(hA > 0.003){ const CH = 40;
      ctx.setLineDash((TRJ_DASH[q.fo] || []).map(d => d * px));
      for(let c0 = 0; c0 <= i - REC; c0 += CH){ const age = (i - c0) * secF, al = orb ? hA * (0.35 + 0.65 * Math.exp(-age / 90)) : hA; ctx.strokeStyle = rgba(trajCor(q, Math.min(i, c0 + (CH >> 1))), al);
        ctx.lineWidth = (esc ? 1.1 : 0.8) * px * q.pw[c0]; ctx.beginPath(); let prev = null;
        for(let f = c0; f <= Math.min(c0 + CH, i - REC); f += hStep){ if(q.act[f] < 0.3){ prev = null; continue; } const p = at(f); if(!isFinite(p[0])){ prev = null; continue; }
          if(!prev) ctx.moveTo(p[0], p[1]); else ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + p[0]) / 2, (prev[1] + p[1]) / 2); prev = p; }
        ctx.stroke(); }
      ctx.setLineDash([]); }
    // técnicas: o bend empurra o caminho para o lado (5 px por semitom) — bend vira curva, vibrato ondula, slide desliza; abafada fica fina
    const TQ = typeof L !== 'undefined' && L.tecnicas, BK = 5 * px;
    const atB = TQ && q.bend ? f => { const p = at(f), b = q.bend[f]; if(!b || !isFinite(p[0])) return p; const a = at(Math.max(0, f - 1)), c = at(Math.min(q.fr.F - 1, f + 1));
        const nx = -(c[1] - a[1]), ny = c[0] - a[0], l = Math.hypot(nx, ny) || 1; return [p[0] + nx / l * b * BK, p[1] + ny / l * b * BK, p[2], p[3]]; } : at;
    const abf = f => TQ && q.abaf && q.abaf[f];
    // estéreo (gravação): o caminho anda para o lado do balanço (esquerda/direita da TELA, gire como girar); aberto = dois fios; ambiente = halo
    const ES = typeof L !== 'undefined' && L.estereo && q.est, PK = 60 * px;
    const atS0 = ES ? f => { const p = atB(f); return isFinite(p[0]) ? [p[0] + q.est.pan[f] * PK, p[1], p[2], p[3]] : p; } : atB;
    const atS = FLU && !q.drums ? trajSuave(atS0, q.fr.F) : atS0;   // fluidez: o traço e a cabeça usam o caminho suavizado
    const lado = (p, o) => [p[0] + o, p[1], p[2], p[3]];
    // os últimos 12 s: fortes, apagando; mais grosso no grave e quando o instrumento está forte
    for(let f = Math.max(1, i - REC); f < i; f++){ const ac = q.act[f]; if(ac < 0.05) continue; if(abf(f) && f % 3 === 0) continue; const a = atS(f - 1), b = atS(f), c = atS(f + 1); if(!isFinite(a[0] + b[0] + c[0])) continue;
      const k = 1 - (i - f) / REC, lv = 0.4 + 0.6 * Math.min(1, q.fr.vol[f] / vm * 1.6), w = (0.6 + 1.8 * k * lv) * px * q.pw[f] * (abf(f) ? 0.5 : 1);
      const al0 = Math.max(hA, (0.05 + 0.6 * k * k) * lv) * ac * (0.35 + 0.65 * MV) * (abf(f) ? 0.55 : 1), lg = ES ? Math.min(1, Math.max(0, (q.est.larg[f] - 0.12) / 0.6)) : 0;
      if(lg > 0){ const o = (3 + 12 * lg) * px;   // aberto: o fio se divide em dois, um para cada lado
        trajSeg(ctx, lado(a, -o), lado(b, -o), lado(c, -o), q.fo, w * 0.55, trajCor(q, f), al0 * (0.45 + 0.35 * lg), f, tNow);
        trajSeg(ctx, lado(a, o), lado(b, o), lado(c, o), q.fo, w * 0.55, trajCor(q, f), al0 * (0.45 + 0.35 * lg), f, tNow); }
      if(lg < 1) trajSeg(ctx, a, b, c, q.fo, w, trajCor(q, f), al0 * (1 - lg), f, tNow);
      if(elet && soando && (i - f) * secF < 0.7 && f % 2 === 0){   // distorção: o fio elétrico estala só enquanto a guitarra soa (no trecho de agora; a memória fica calma)
        const nx = -(c[1] - a[1]), ny = c[0] - a[0], nl = Math.hypot(nx, ny) || 1, amp = (1 + 2.5 * k) * px * q.pw[f], j1 = jit(f, Math.floor(tNow * 24)) * 2, j2 = jit(f + 7, Math.floor(tNow * 24)) * 2;
        ctx.strokeStyle = rgba(mix(trajCor(q, f), [235, 240, 255], 0.5), 0.3 * k * ac); ctx.lineWidth = 0.45 * px; ctx.beginPath();
        ctx.moveTo(a[0], a[1]); ctx.lineTo((a[0] + b[0]) / 2 + nx / nl * amp * j1, (a[1] + b[1]) / 2 + ny / nl * amp * j1); ctx.lineTo(b[0] + nx / nl * amp * j2 * 0.6, b[1] + ny / nl * amp * j2 * 0.6); ctx.stroke(); } }
    // nós: o ataque de cada família (forma, prato que brilha, tambor que pula, flor do acorde); maiores no grave
    q.on.forEach(o => { if(o.f > i) return; const age = (i - o.f) * secF, rc = Math.exp(-age / 6);
      if(!esc && !orb && rc < 0.03) return; if(orb && age > 120) return; if(esc && age > 20 && o.f % hStep) return;
      const al = (esc ? (0.22 * MA + 0.65 * rc) : orb ? (0.13 * MA + 0.75 * rc) : (0.1 * MA + 0.75 * rc)) * MV; if(al < 0.02) return;
      const p = at(o.f); if(!isFinite(p[0])) return;
      const gw = typeof pitchW === 'function' ? pitchW(o.m >= 0 ? o.m : o.hz) : 1;
      const r = (0.6 + 1.0 * o.v + 0.2 * Math.min(4, o.n - 1)) * gw * (esc ? 0.45 + 0.7 * rc : 0.5 + 0.7 * rc) * p[3] * px; if(r < 0.4) return;   // marca pequena: a escala que funcionou no baixo e na bateria
      const pa = at(Math.max(0, o.f - 1)), pb = at(Math.min(q.fr.F - 1, o.f + 1)); let dx = pb[0] - pa[0], dy = pb[1] - pa[1]; const dl = Math.hypot(dx, dy) || 1;
      trajNo(ctx, p, r, o, q, al, age, px, [dx / dl, dy / dl]); });
    // agora: a cabeça — na cor do instrumento (sem miolo branco) e com a forma dele
    q._at = atS;   // para as dobras (depois do laço)
    const ac = q.act[i], h = atS(i); if(ac < 0.1 || !isFinite(h[0])) return;
    if(ES && q.est.amb[i] > 0.04){ const am = q.est.amb[i], RH = (10 + 40 * am) * px * h[3], GH = ctx.createRadialGradient(h[0], h[1], RH * 0.15, h[0], h[1], RH);   // ambiente: halo da cauda do reverb
      GH.addColorStop(0, rgba(mix(q.c, [255, 255, 255], 0.3), 0.16 * am * ac)); GH.addColorStop(1, rgba(q.c, 0)); ctx.fillStyle = GH; ctx.beginPath(); ctx.arc(h[0], h[1], RH, 0, 7); ctx.fill(); }
    const lv = Math.min(1, q.fr.vol[i] / vm * 1.4), R = (2.4 + 3.6 * lv) * h[3] * px * ac * q.pw[i];   // presente discreto (como o do baixo)
    const hc = trajCor(q, i), G = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], R * 1.9); G.addColorStop(0, rgba(mix(hc, [255, 255, 255], 0.2), 0.4 * ac)); G.addColorStop(1, rgba(hc, 0));
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(h[0], h[1], R * 1.9, 0, 7); ctx.fill();
    if(q.drums) ctx.fillStyle = rgba(hc, 0.9 * ac), ctx.beginPath(), ctx.arc(h[0], h[1], R * 0.6, 0, 7), ctx.fill();
    else { const ha = at(Math.max(0, i - 2)); let dx = h[0] - ha[0], dy = h[1] - ha[1]; const dl = Math.hypot(dx, dy) || 1; trajMarca(ctx, h, R * 0.55, q.fm || q.fo, mix(hc, [255, 255, 255], 0.3), 0.9 * ac, [dx / dl, dy / dl]); }
    labs.push([h[0] + R + 5, h[1] - R - 1, String(q.i + 1), q.c, ac]); });
  if(L.part) trajPartes(ctx, T, vis, i, px, tNow);   // camada C: partículas de ataque por timbre (vida ≤ 0,5 s, só na tela)
  // dobras: enquanto duas partes tocam a mesma linha, um fio trançado (as duas cores) liga os dois caminhos ponto a ponto
  const DR = typeof L !== 'undefined' && L.dobras && typeof dobrasDe === 'function' ? dobrasDe() : null; let dobTxt = '';
  if(DR){ const x0 = i * TRJ_HOP; DR.runs.forEach(r => { if(x0 < r.t0 || x0 >= r.t1) return; const qa = vis.find(z => z.i === r.a), qb = vis.find(z => z.i === r.b); if(!qa || !qb || !qa._at || !qb._at) return;
    const f0 = Math.max(Math.round(r.t0 / TRJ_HOP), i - REC), env = Math.min(1, (x0 - r.t0) / 2, (r.t1 - x0) / 2) * MV;
    [[qa.c, 1], [qb.c, -1]].forEach(([c, sg]) => { ctx.strokeStyle = rgba(c, 0.32 * env); ctx.lineWidth = 0.9 * px; ctx.beginPath(); let on = false;
      for(let f = f0; f <= i; f++){ if(qa.act[f] < 0.3 || qb.act[f] < 0.3){ on = false; continue; } const A = qa._at(f), B = qb._at(f); if(!isFinite(A[0] + B[0])){ on = false; continue; }
        const u = 0.5 + 0.5 * sg * Math.sin(2 * Math.PI * f * TRJ_HOP), k = (f - (i - REC)) / REC, X = A[0] + (B[0] - A[0]) * u, Y = A[1] + (B[1] - A[1]) * u;
        if(k < 0.02){ on = false; continue; } on ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); on = true; }
      ctx.stroke(); }); });
    dobTxt = typeof dobraAgora === 'function' ? dobraAgora(x0) : ''; }
  const gc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'source-over'; ctx.font = Math.round(10 * px) + 'px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
  const put = []; labs.forEach(([lx, ly, t, c, a]) => { while(put.some(([X, Y]) => Math.abs(X - lx) < 14 && Math.abs(Y - ly) < 11 * px)) ly += 11 * px; put.push([lx, ly]);
    ctx.fillStyle = rgba(c, 0.85 * a); ctx.fillText(t, lx, ly); });
  ctx.globalCompositeOperation = gc;
  return 'trajeto · cada instrumento é um caminho no mesmo espaço (notas, oitavas, volume, percussão → PCA em 3D) · ' +
    T.explained.map((e, k) => 'PC' + (k + 1) + ' ' + Math.round(e * 100) + '%').join(' · ') + (gv ? ' · gravidade, altura na vertical: o agudo sobe, o raio deixa de ser a altura' : grav ? ' · gravidade: grave no centro, agudo na borda' : '') + (L.orient ? ' · agudo em cima' : '') + ' · memória: ' + (esc ? 'escultura' : orb ? 'órbita (o passado gira em volta)' : 'rastro') + secTxt + dobTxt;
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
  const T = (L.constPos === 'trajeto' || st.view !== 'constelacao') && (BASE.length || (typeof STEMS !== 'undefined' && STEMS.T)) ? trajGet() : null;
  const x = ((NOW % LOOP) + LOOP) % LOOP, i = T ? Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))) : 0, secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(8 / secF);
  PARTS.forEach((p, k) => { const cv = document.getElementById('mini' + k); if(!cv) return;
    if(!cv.dataset.b){ cv.dataset.b = 1; cv.style.cursor = 'zoom-in'; cv.onclick = () => trajBigToggle(k); }
    trajMini2d(cv.getContext('2d'), cv.width, cv.height, T, T && T.parts.find(z => z.i === k), i, REC, false); });
  if(T) trajBig(T, i, secF);
}

if(typeof module !== 'undefined') module.exports = {trajPesos, trajOrienta, trajGira, trajAmostrasAltura, trajGravV, trajAltura, trajSuave, PART_VIDA_MAX, PART_ORC, PART_TIPOS, PART_PECA, partTipo, partNasce, partEstado, partPool, partPoda, partAdd, partEventos, trajPecaCor, trajPecaQuadros, TRJ_COR_PECA, trajFrames, drumFrames, trajHold, trajVazio, trajGrav, pcaN, TRJ_HOP};
