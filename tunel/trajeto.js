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

// ataques por quadro (os nós do caminho)
function trajOnBat(drums, kit){   // bateria: a peça mais grave do instante dá o tamanho
  const on = new Map();
  drums.forEach(([m, s, v]) => { const f = Math.round(s / TRJ_HOP), o = on.get(f), vv = v == null ? 0.8 : v, pk = kit ? kit[m] : null, hz = pk === 'kick' ? 28 : typeof drumFreq === 'function' ? drumFreq(m, pk) : 60;   // altura equivalente (nota MIDI): bumbo lá embaixo
    if(!o || vv > o.v || hz < o.hz) on.set(f, {f, m: -1, hz, pk, cym: TRJ_PECA[pk] >= 5 || pk === 'tamb', v: Math.max(vv, o ? o.v : 0), fo: 'piano', n: (o ? o.n : 0) + 1}); else o.n++; });
  return [...on.values()].sort((a, b) => a.f - b.f);
}
function trajOnNotas(notes){   // acorde: guarda as notas; a mais grave dá o tamanho
  const on = new Map();
  notes.forEach(([m, s, d, role, v]) => { const f = Math.round(s / TRJ_HOP), vv = v == null ? 0.8 : v, o = on.get(f);
    if(!o){ on.set(f, {f, m, v: vv, n: 1, pcs: [m % 12]}); return; }
    o.n++; if(!o.pcs.includes(m % 12)) o.pcs.push(m % 12); if(vv > o.v || m < o.m){ o.v = Math.max(o.v, vv); if(m < o.m) o.m = m; } });
  return [...on.values()].sort((a, b) => a.f - b.f);
}
function trajPw(fr, drums){
  const pw = new Float32Array(fr.F); for(let f = 0; f < fr.F; f++){ const hz = fr.cen[f]; pw[f] = hz > 0 && typeof pitchW === 'function' ? pitchW(69 + 12 * Math.log2(hz / 440)) : (drums ? 1.3 : 1); }
  return pw;
}

// um caminho por instrumento, todos no MESMO espaço (uma PCA só, com os quadros de todos): dançam juntos, cada um com a sua história
function trajBuild(){
  const fams = PARTS.map(p => p.fam), notes = BASE.filter(n => n[1] < LOOP), sus = typeof SUSTAIN_FAM !== 'undefined' ? SUSTAIN_FAM : null;
  const pal = (typeof L !== 'undefined' && L.tema === 'rock') ? PART_COL_ROCK : PART_COL, parts = [];
  PARTS.forEach((p, i) => { if(typeof partOn === 'function' && !partOn(i)) return;
    let fr;
    if(p.drums){ if(!DRUMS.length) return; fr = drumFrames(DRUMS.filter(d => d[1] < LOOP), LOOP, typeof GM_KIT !== 'undefined' ? GM_KIT : null); }
    else { const mine = notes.filter(n => n[5] === i); if(!mine.length) return; fr = trajFrames(mine, [], fams, LOOP, sus); }
    const act = trajHold(fr, p.drums ? TRJ_CALA_BAT : TRJ_CALA), on = p.drums ? trajOnBat(DRUMS.filter(d => d[1] < LOOP), typeof GM_KIT !== 'undefined' ? GM_KIT : null) : trajOnNotas(notes.filter(n => n[5] === i));
    // espessura do caminho pela altura de cada instante (grave = mais grosso), a mesma regra do fio do túnel
    // técnicas (só MIDI): quanto a nota está dobrada em cada quadro (semitons) e se está abafada
    let bend = null, abaf = null;
    if(!p.drums) notes.forEach(n => { if(n[5] !== i || !n[6]) return; const x = n[6], f0 = Math.round(n[1] / TRJ_HOP), f1 = Math.min(fr.F - 1, Math.round((n[1] + n[2]) / TRJ_HOP));
      if(x.bend){ bend = bend || new Float32Array(fr.F); for(let f = f0; f <= f1; f++){ const b = typeof tecValor === 'function' ? tecValor(x.bend, f * TRJ_HOP - n[1]) : 0; if(Math.abs(b) > Math.abs(bend[f])) bend[f] = b; } }
      if(x.abaf){ abaf = abaf || new Uint8Array(fr.F); for(let f = f0; f <= f1; f++) abaf[f] = 1; } });
    const pw = trajPw(fr, p.drums);
    const fo = p.drums ? 'bateria' : typeof formaDe === 'function' ? formaDe(p) : 'liso';
    const fm = fo === 'corda' && (p.prog === 24 || p.prog === 26) ? 'quente' : fo;   // marca: jazz e náilon soam redondos
    parts.push({i, name: p.name, c: p.drums ? [232, 69, 30] : pal[i % pal.length], drums: !!p.drums, fo, fm, fr, act, pw, bend, abaf, on});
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

// ao vivo: não há lista de instrumentos nem fim da música (LOOP = 1e9), então o que se toca vira um caminho só (mais o da bateria),
// montado até AGORA, numa janela que anda. S guarda o estado entre chamadas.
// Os eixos nascem de uma referência fixa (cada nota do C2 ao C7, uma por vez), senão a 1ª nota não teria variação nem lugar;
// o que se toca vai pesando mais, a PCA se refaz a cada 2 tempos e os eixos deslizam até ela (nada pula nem vira de lado).
const VIVO_JAN = 320;   // tempos de história: passou disso, o começo anda metade
let VIVO_REF = null;
function trajVivo(S, notes, drums, now, kit){
  if(!notes.length && !drums.length) return null;
  if(!VIVO_REF){ const ref = []; for(let k = 0; k <= 60; k++) ref.push([36 + k, k, 1, 'acorde', 0.75]); VIVO_REF = trajFrames(ref, [], [], 61, null).X.filter((x, f) => f % 4 === 2); }
  if(S.t0 == null || now < S.now) Object.assign(S, {t0: 0, eixo: null, alvo: null, fit: -1e9});
  S.now = now; while(now - S.t0 > VIVO_JAN) S.t0 += VIVO_JAN / 2;
  const D = 23, t0 = S.t0, i = Math.max(0, Math.floor((now - t0) / TRJ_HOP)), Lb = i * TRJ_HOP;   // o último quadro é o de agora: o futuro vazio não puxa a cabeça
  const cai = (n, fim) => { if(fim < t0) return null; const c = n.slice(); c[1] = Math.max(0, Math.floor((n[1] - t0) / TRJ_HOP) * TRJ_HOP); return c; };   // o ataque vale já no quadro em que saiu
  const mine = notes.map(n => { const c = cai(n, n[1] + n[2]); if(c) c[2] = n[1] + n[2] - t0 - c[1]; return c; }).filter(Boolean), bat = drums.map(d => cai(d, d[1])).filter(Boolean), parts = [];
  if(mine.length){ const fr = trajFrames(mine, [], [], Lb, null); parts.push({i: 0, name: 'piano', c: [240, 240, 235], drums: false, fo: 'piano', fm: 'piano', fr, act: trajHold(fr, TRJ_CALA), pw: trajPw(fr), on: trajOnNotas(mine)}); }
  if(bat.length){ const fr = drumFrames(bat, Lb, kit); parts.push({i: 1, name: 'bateria', c: [232, 69, 30], drums: true, fo: 'bateria', fm: 'bateria', fr, act: trajHold(fr, TRJ_CALA_BAT), pw: trajPw(fr, true), on: trajOnBat(bat, kit)}); }
  if(!parts.length) return null;
  if(!S.eixo || now - S.fit >= 2){ S.fit = now;
    const stack = VIVO_REF.slice(); parts.forEach(q => { const k = Math.max(1, Math.floor(q.fr.F / 1000)); for(let f = 0; f < q.fr.F; f += k) if(q.act[f] > 0.5) stack.push(q.fr.X[f]); });
    const pca = pcaN(stack, D), sd = Math.sqrt(Math.max(pca.vals[0], 1e-9));
    if(S.eixo) pca.vecs.forEach((w, k) => { if(w.reduce((a, x, d) => a + x * S.eixo.vecs[k][d], 0) < 0) pca.vecs[k] = w.map(x => -x); });
    const mags = stack.map(x => Math.max(...[0, 1].map(k => Math.abs(pca.vecs[k].reduce((y, w, d) => y + (x[d] - pca.mean[d]) * w, 0) / sd)))).sort((a, b) => a - b);
    S.alvo = {mean: pca.mean, vecs: pca.vecs, sd, lim: Math.max(1e-6, mags[Math.floor(mags.length * 0.95)]), explained: pca.vals.map(x => x / pca.tot)}; }
  const A = S.alvo, E = S.eixo, ir = (a, b) => a + 0.08 * (b - a);
  S.eixo = !E ? A : {mean: E.mean.map((x, d) => ir(x, A.mean[d])), sd: ir(E.sd, A.sd), lim: ir(E.lim, A.lim), explained: A.explained,
    vecs: E.vecs.map((w, k) => { const v = w.map((x, d) => ir(x, A.vecs[k][d])), l = Math.hypot(...v) || 1; return v.map(x => x / l); })};
  const {mean, vecs, sd, lim, explained} = S.eixo;
  parts.forEach(q => { const F = q.fr.F; q.pos = new Float32Array(F * 3);
    for(let f = 0; f < F; f++){ const x = q.fr.X[f]; for(let k = 0; k < 3; k++){ let y = 0; const w = vecs[k]; for(let d = 0; d < D; d++) y += (x[d] - mean[d]) * w[d]; q.pos[f * 3 + k] = y / sd; } } });
  return {F: parts[0].fr.F, parts, lim, explained, t0, vivo: true, soa: [...new Set(notes.filter(n => n[1] + n[2] >= now - 0.03).map(n => n[0]))].sort((a, b) => a - b)};
}
// refaz só quando o quadro anda ou entra nota/batida; improviso novo (outra lista de notas) recomeça do zero
const VIVO = {S: {}, base: null, key: '', T: null};
function trajVivoGet(){
  if(VIVO.base !== BASE_RAW){ VIVO.base = BASE_RAW; VIVO.S = {}; VIVO.key = ''; }
  const key = Math.floor(st.now / TRJ_HOP) + '|' + BASE_RAW.length + '|' + DRUMS.length + '|' + Object.keys(HELD).length;
  if(key !== VIVO.key){ VIVO.key = key; VIVO.T = trajVivo(VIVO.S, BASE_RAW, DRUMS, st.now, typeof GM_KIT !== 'undefined' ? GM_KIT : null); }
  return VIVO.T;
}

function trajGet(){
  if(LIVE) return trajVivoGet();
  if(typeof STEMS !== 'undefined' && STEMS.T && SONG.startsWith('faixas · ')){   // gravação separada em faixas: a forma segue o menu do instrumento
    STEMS.T.parts.forEach(q => { const p = PARTS[q.i]; if(p && !p.drums){ q.fo = formaDe(p); q.fm = q.fo === 'corda' && (p.prog === 24 || p.prog === 26) ? 'quente' : q.fo; } }); return STEMS.T; }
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
// REGRA: ponto = só ataque. Nenhum traço pode ser curto a ponto de virar pontinho (traço >= 4, ou vazio); os pontos da tela são os nós de trajNo/trajMarca.
const TRJ_DASH = {piano: [], corda: [7, 3], distorcida: [5, 2], baixo: [], contrabaixo: [10, 2, 4, 2], arco: [6, 3], sopro: [9, 5], tubo: [14, 3, 4, 3], voz: [], bateria: [], liso: []};
// marca periódica no fio, presa ao ÍNDICE f do ponto (a densidade e a fase não mudam). Nunca devolve 'ponto': ponto é só ataque.
function trajMarcaFio(fo, f){ return fo === 'piano' && f % 4 === 0 ? 'risco' : null; }
// textura do trecho recente: o instrumento se reconhece pelo traço — martelos, corda dupla, serra, onda, fibras, sopros, tubo, véu, batidas
function trajSeg(ctx, a, b, c, fo, w, cor, al, f, tNow){
  const m1x = (a[0] + b[0]) / 2, m1y = (a[1] + b[1]) / 2, m2x = (b[0] + c[0]) / 2, m2y = (b[1] + c[1]) / 2;
  let nx = -(c[1] - a[1]), ny = c[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  const curva = (o, lw, alpha) => { ctx.strokeStyle = rgba(cor, alpha); ctx.lineWidth = lw; ctx.beginPath();
    ctx.moveTo(m1x + nx * o, m1y + ny * o); ctx.quadraticCurveTo(b[0] + nx * o, b[1] + ny * o, m2x + nx * o, m2y + ny * o); ctx.stroke(); };
  if(fo === 'bateria'){ curva(0, Math.max(0.8, w * 0.6), Math.min(1, al * 1.25));   // batidas: um fio contínuo e liso (o rastro da bateria fica visível; os golpes são os nós)
    return; }   // sem conta periódica: ponto = só ataque (o golpe é o nó de trajNo, na cor da peça)
  if(fo === 'corda'){ const v = Math.sin(f * 1.7 + tNow * 30) * w * 0.06; curva(-w * 0.28 + v, Math.max(0.45, w * 0.22), al); curva(w * 0.28 - v, Math.max(0.45, w * 0.22), al * 0.7); return; }   // corda dupla fina, vibrando de leve
  if(fo === 'distorcida'){ const z = (f % 2 ? 1 : -1) * w * 0.28; ctx.strokeStyle = rgba(cor, al); ctx.lineWidth = Math.max(0.5, w * 0.5); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(m1x, m1y); ctx.lineTo(b[0] + nx * z, b[1] + ny * z); ctx.lineTo(m2x, m2y); ctx.stroke(); return; }   // grão: a borda áspera da distorção, sem serrote
  if(fo === 'baixo' || fo === 'contrabaixo'){ const o = Math.sin(f * 0.55) * w * 0.9; curva(o, w * 1.15, al);   // onda grossa
    if(fo === 'contrabaixo'){ curva(o - w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); curva(o + w * 0.45, Math.max(0.4, w * 0.15), al * 0.8); } return; }   // + fibras
  if(fo === 'arco'){ [-0.55, 0, 0.55].forEach(k => curva(w * k + Math.sin(f * 2.3 + k * 5) * w * 0.06, Math.max(0.4, w * 0.22), al)); return; }   // crina: fibras
  if(fo === 'sopro'){ if(f % 3 === 0) return; ctx.lineCap = 'round'; curva(0, w * (0.85 + 0.25 * Math.sin(f * 0.9)), al); return; }   // sopros: lufadas
  if(fo === 'tubo'){ curva(0, w * 1.4, al * 0.18); curva(-w * 0.5, Math.max(0.5, w * 0.28), al); curva(w * 0.5, Math.max(0.5, w * 0.28), al); return; }   // tubo: paredes
  if(fo === 'voz'){ curva(0, w * 2.4, al * 0.28); curva(0, Math.max(0.5, w * 0.4), al * 0.9); return; }   // véu de ar
  curva(0, w, al);
  if(trajMarcaFio(fo, f) === 'risco'){ const h = w * 1.0; ctx.strokeStyle = rgba(cor, al * 0.8); ctx.lineWidth = Math.max(0.35, w * 0.22); ctx.lineCap = 'butt';   // marteladas: risquinho fino transversal (não é ponto: ponto = ataque)
    ctx.beginPath(); ctx.moveTo(b[0] - nx * h, b[1] - ny * h); ctx.lineTo(b[0] + nx * h, b[1] + ny * h); ctx.stroke(); }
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
function trajGrav(q, lim){
  const F = q.fr.F, g = new Float32Array(F * 3), h = trajAltura(q), d = [0, 0, 0], piso = 0.4 * lim;
  for(let f = 0; f < F; f++){ for(let k = 0; k < 3; k++) d[k] = f ? d[k] + 0.3 * (q.pos[f * 3 + k] - d[k]) : q.pos[k];   // direção suavizada: perto do centro não vira de lado bruscamente
    const n = Math.hypot(d[0], d[1], d[2]), fr = Math.max(0, Math.min(1, (h[f] - GRAV_LO) / (GRAV_HI - GRAV_LO))), r = lim * (0.15 + 1.1 * fr) / Math.max(n, piso);
    for(let k = 0; k < 3; k++) g[f * 3 + k] = d[k] * r; }
  return g;
}
// gravidade com a altura na vertical (espaço "gravvert"): a altura (a mesma de trajAltura, em semitons: escala logarítmica da frequência) vira o eixo y
// da tela, grave embaixo e agudo em cima; a PCA só decide o plano horizontal (x, z). O raio deixa de ser a altura.
// pos: posições da PCA (3 por quadro) · h: altura por quadro (trajAltura) · lim: escala do espaço
function trajGravV(pos, h, lim){
  const F = h.length, g = new Float32Array(F * 3), d = [0, 0];
  for(let f = 0; f < F; f++){ d[0] = f ? d[0] + 0.3 * (pos[f * 3] - d[0]) : pos[0]; d[1] = f ? d[1] + 0.3 * (pos[f * 3 + 2] - d[1]) : pos[2];   // mesma suavização horizontal da gravidade
    const fr = Math.max(0, Math.min(1, (h[f] - GRAV_LO) / (GRAV_HI - GRAV_LO)));
    g[f * 3] = d[0]; g[f * 3 + 1] = lim * (-0.8 + 1.6 * fr); g[f * 3 + 2] = d[1]; }
  return g;
}
// bateria no gravvert: cada peça fica na sua altura, então o fio não pode ligar uma peça à outra (traço vertical bumbo→prato = "cortina").
// pk: peça por quadro (trajPecaQuadros). Devolve true se o segmento do quadro f encosta numa troca de peça: o quadro f só é pulado no desenho,
// nenhum ponto é criado nem tirado, e o índice f das texturas não muda.
function trajQuebraPeca(pk, f){ const a = f > 0 ? pk[f - 1] : pk[f], b = pk[f], c = f + 1 < pk.length ? pk[f + 1] : pk[f]; return a !== b || b !== c; }
function trajDraw(ctx, P, x, SC){
  const T = trajGet(); if(!T) return LIVE ? 'trajeto · toque: cada nota vira um ponto do caminho' : '';
  if(T.t0) x -= T.t0;   // ao vivo: o quadro 0 é o começo da janela
  const K = 115, px = SC / 0.75, mem = L.constMem || 'orbita', esc = mem === 'escultura', orb = mem === 'orbita', MA = (L.memAlpha == null ? 100 : L.memAlpha) / 100;
  const i = Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))), secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(12 / secF), tNow = performance.now() / 1000;
  const vis = T.parts.filter(q => !(PARTS[q.i] && PARTS[q.i].hide));
  const hStep = Math.max(1, Math.ceil(vis.length * Math.max(0, i - REC) / TRJ_ORC));   // orçamento: história espaçada quando há muitos instrumentos
  const labs = [];
  if(!T.vaz) T.vaz = trajVazio(T.parts);
  const vz = T.vaz[i] || 0, MV = 1 - 0.85 * vz;   // parada seca: memória quase some enquanto a banda inteira cala
  const grav = L.espaco === 'gravidade' || L.espaco === 'gravvert', gv = L.espaco === 'gravvert';
  const posDe = q => grav ? (gv ? (q.gvpos || (q.gvpos = trajGravV(q.pos, trajAltura(q), T.lim))) : (q.gpos || (q.gpos = trajGrav(q, T.lim)))) : q.pos;
  const quebra = q => gv && q.drums ? (q._pk || (q._pk = trajPecaQuadros(q.on, q.fr.F))) : null;   // gravvert: bateria sem ligar uma peça à outra
  // repetição: o trecho de agora já tocou antes → o caminho da vez anterior reaparece fraco, no lugar onde nasceu ("você já esteve aqui").
  // vem desde ~12 s atrás até 2 tempos à frente do ponto equivalente; entra e sai devagar (2 tempos) nas viradas do trecho
  const SEC = typeof L !== 'undefined' && L.secoes && typeof secoesDe === 'function' ? secoesDe(T) : null, se = SEC ? secaoEm(SEC, i) : null;
  let secTxt = '';
  if(se){ const sg = SEC.seg[se.k], vez = SEC.seg.slice(0, se.k + 1).filter(z => z.lab === sg.lab).length; secTxt = ' · trecho ' + String.fromCharCode(65 + sg.lab % 26) + (vez > 1 ? ' (' + vez + 'ª vez)' : '');
    if(se.j >= 0){ const pv = SEC.seg[sg.prev], env = Math.min(1, (i - sg.a) / 16, (sg.b - i) / 16) * MV * MA;
      if(env > 0.02) vis.forEach(q => { const pos = posDe(q), qb = quebra(q), g = f => P(pos[f * 3] * K, pos[f * 3 + 1] * K, pos[f * 3 + 2] * K);
        const f0 = Math.max(pv.a, se.j - REC), f1 = Math.min(pv.b - 1, se.j + 16), cor = mix(q.c, [255, 255, 255], 0.45);
        ctx.lineCap = 'round';
        for(let f = f0 + 1; f <= f1; f++){ if(q.act[f] < 0.3 || q.act[f - 1] < 0.3 || (qb && trajQuebraPeca(qb, f))) continue; const a = g(f - 1), b = g(f); if(!isFinite(a[0] + b[0])) continue;
          const d = f <= se.j ? 1 - (se.j - f) / REC : 0.5 * (1 - (f - se.j) / 16);
          ctx.strokeStyle = rgba(cor, 0.22 * env * d * q.act[f]); ctx.lineWidth = 0.9 * px * q.pw[f]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        if(q.act[se.j] > 0.3){ const h = g(se.j); if(isFinite(h[0])){ ctx.strokeStyle = rgba(cor, 0.4 * env); ctx.lineWidth = 0.8 * px; ctx.beginPath(); ctx.arc(h[0], h[1], 3.2 * px * h[3], 0, 7); ctx.stroke(); } } }); } }
  vis.forEach(q => {
    const pos = posDe(q), QB = quebra(q);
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
        for(let f = c0; f <= Math.min(c0 + CH, i - REC); f += hStep){ if(q.act[f] < 0.3 || (QB && trajQuebraPeca(QB, f))){ prev = null; continue; } const p = at(f); if(!isFinite(p[0])){ prev = null; continue; }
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
    const atS = ES ? f => { const p = atB(f); return isFinite(p[0]) ? [p[0] + q.est.pan[f] * PK, p[1], p[2], p[3]] : p; } : atB;
    const lado = (p, o) => [p[0] + o, p[1], p[2], p[3]];
    // os últimos 12 s: fortes, apagando; mais grosso no grave e quando o instrumento está forte
    for(let f = Math.max(1, i - REC); f < i; f++){ const ac = q.act[f]; if(ac < 0.05 || (QB && trajQuebraPeca(QB, f))) continue; if(abf(f) && f % 3 === 0) continue; const a = atS(f - 1), b = atS(f), c = atS(f + 1); if(!isFinite(a[0] + b[0] + c[0])) continue;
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
    labs.push([h[0] + R + 5, h[1] - R - 1, T.vivo ? (q.drums || !L.nomes ? '' : T.soa.map(m => nm(m % 12) + (Math.floor(m / 12) - 1)).join(' ')) : String(q.i + 1), T.vivo ? hc : q.c, ac]); });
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
  return 'trajeto · ' + (T.vivo ? 'o que você toca' : 'cada instrumento') + ' é um caminho no mesmo espaço (notas, oitavas, volume, percussão → PCA em 3D) · ' +
    T.explained.map((e, k) => 'PC' + (k + 1) + ' ' + Math.round(e * 100) + '%').join(' · ') + (gv ? ' · gravidade, altura na vertical: o agudo sobe, o raio deixa de ser a altura' : grav ? ' · gravidade: grave no centro, agudo na borda' : '') + ' · memória: ' + (esc ? 'escultura' : orb ? 'órbita (o passado gira em volta)' : 'rastro') + secTxt + dobTxt;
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
  const T = !LIVE && (L.constPos === 'trajeto' || st.view !== 'constelacao') && (BASE.length || (typeof STEMS !== 'undefined' && STEMS.T)) ? trajGet() : null;
  const x = ((NOW % LOOP) + LOOP) % LOOP, i = T ? Math.max(0, Math.min(T.F - 1, Math.floor(x / TRJ_HOP))) : 0, secF = TRJ_HOP * 60 / st.bpm, REC = Math.round(8 / secF);
  PARTS.forEach((p, k) => { const cv = document.getElementById('mini' + k); if(!cv) return;
    if(!cv.dataset.b){ cv.dataset.b = 1; cv.style.cursor = 'zoom-in'; cv.onclick = () => trajBigToggle(k); }
    trajMini2d(cv.getContext('2d'), cv.width, cv.height, T, T && T.parts.find(z => z.i === k), i, REC, false); });
  if(T) trajBig(T, i, secF);
}

if(typeof module !== 'undefined') module.exports = {trajMarcaFio, TRJ_DASH, trajPecaCor, trajPecaQuadros, TRJ_COR_PECA, trajFrames, drumFrames, trajHold, trajVazio, trajVivo, trajGrav, trajGravV, trajAltura, trajQuebraPeca, pcaN, TRJ_HOP};
