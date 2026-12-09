// faixas separadas de uma gravação (ex.: Demucs: vocals, drums, bass, other) viram instrumentos na constelação "trajeto".
// cada faixa é analisada como no modo áudio (36 faixas microtonais, volume, brilho, ataques) e vira os mesmos "quadros de som"
// do MIDI (12 notas, energia por oitava, grave ↔ agudo, volume, percussão), numa PCA só com todas: um caminho por faixa.
// o som são as próprias faixas, tocando juntas e em sincronia com a música (mudo/solo/volume da banda valem pra elas).
// carregado antes do script principal: só declara; usa ac, master, st, PARTS, LOOP, SONG, analyzeSignal, audMono, pcaN, trajHold…

const STEMS = {T: null, bufs: [], src: [], g: [], t0: 0, off0: 0, rate: 1, nome: ''};
const STEM_BPM = 120;   // a gravação não tem compasso: o túnel conta tempos a 120 (0,5 s), a faixa de tempo mostra o tempo real

// nome da faixa → instrumento (o som do menu muda só a forma; o áudio é sempre a própria faixa)
function stemPapel(nome){
  const n = nome.toLowerCase();
  if(/voc|voz|voice|sing/.test(n)) return {name: 'Vocals', prog: 52, fam: 'voz', vocal: true};
  if(/drum|bateria|perc/.test(n)) return {name: 'Drums', prog: -1, fam: 'bateria', drums: true};
  if(/bass|baixo/.test(n)) return {name: 'Bass', prog: 33, fam: 'baixo'};
  if(/piano|keys/.test(n)) return {name: 'Piano', prog: 0, fam: 'piano'};
  if(/guit/.test(n)) return {name: 'Guitar', prog: 29, fam: 'guitarra', drive: 0.6};
  return {name: 'Other (guitars, keys)', prog: 29, fam: 'guitarra', drive: 0.6};
}

// análise de uma faixa → quadros na grade do túnel (TRJ_HOP tempos a STEM_BPM)
function stemQuadros(A, dur, drums){
  const dt = TRJ_HOP * 60 / STEM_BPM, F = Math.max(2, Math.ceil(dur / dt) + 1), D = 23, X = [];
  const vol = new Float32Array(F), cen = new Float32Array(F), dom = new Int16Array(F).fill(-1);
  let fxm = 1e-9; for(let k = 0; k < A.F; k++) fxm = Math.max(fxm, A.flux[k]);
  for(let f = 0; f < F; f++){ const k = Math.min(A.F - 1, Math.round(f * dt / A.hopS)), x = new Float32Array(D);
    let c = 0; for(let b = 0; b < 36; b++){ const v = A.mic[k * 36 + b]; x[Math.floor(b / 3)] += v; c += v; }
    if(c > 0) for(let i = 0; i < 12; i++) x[i] /= c;
    const hz = A.cent[k], ob = hz > 0 ? Math.log2(hz / 32.7) : 0; let o = 0;
    for(let i = 0; i < 8; i++){ const w = Math.exp(-((i - ob) ** 2) / 0.72); x[12 + i] = w; o += w; }   // brilho: a energia em volta da oitava do centroide
    for(let i = 12; i < 20; i++) x[i] = o ? 0.7 * x[i] / o : 0;
    x[20] = hz > 0 ? 0.5 * Math.log2(hz / 262) / 3 : 0; x[21] = 0.6 * A.rms[k] / A.rmax; x[22] = 0.35 * Math.min(1.5, 2 * A.flux[k] / fxm) * (drums ? 1 : 0.4);
    X.push(x); vol[f] = A.rms[k]; cen[f] = drums ? 0 : hz; dom[f] = drums ? -1 : A.pc[k]; }
  const a = 0.35;   // suaviza no tempo, como no MIDI
  for(let f = 1; f < F; f++) for(let i = 0; i < D; i++) X[f][i] = X[f - 1][i] + a * (X[f][i] - X[f - 1][i]);
  for(let f = F - 2; f >= 0; f--) for(let i = 0; i < D; i++) X[f][i] = X[f + 1][i] + a * (X[f][i] - X[f + 1][i]);
  return {F, D, X, vol, vmax: A.rmax, cen, dom};
}

// ataques da faixa → nós (nota pela classe dominante + oitava pelo centroide; bateria: brilho decide prato × tambor)
function stemAtaques(A, drums){
  const dt = TRJ_HOP * 60 / STEM_BPM, out = [];
  A.on.forEach(k => { const f = Math.round(k * A.hopS / dt), hz = A.cent[k], v = Math.min(1, A.rms[k] / A.rmax * 1.3);
    if(drums){ const alt = hz > 0 ? 69 + 12 * Math.log2(hz / 440) : 50; out.push({f, m: -1, hz: Math.max(28, Math.min(100, alt - 24)), cym: hz > 3500, v, n: 1, fo: 'piano'}); return; }
    const pc = A.pc[k]; if(pc < 0) return; const alt = hz > 0 ? 69 + 12 * Math.log2(hz / 440) : 60, m = pc + 12 * Math.round((alt - pc) / 12);
    out.push({f, m: Math.max(24, Math.min(100, m)), v, n: 1}); });
  return out;
}

// a faixa vira notas para as outras views (túnel, piano, braço): a classe da nota vem da escuta; a oitava é estimada pelo papel
// (baixo grave, voz no meio-agudo), porque a análise ouve "qual nota", não "qual oitava". bateria: o brilho do golpe decide a peça
const STEM_REG = {baixo: 40, voz: 64};   // centro do registro (nota MIDI); o resto em volta de 57
// bumbo: a fração da energia abaixo de ~120 Hz nos primeiros 70 ms do golpe (o brilho médio não separa: o prato vaza em tudo)
function stemGraves(x, sr, A){
  const a = 2 * Math.PI * 120 / sr, W = Math.round(0.07 * sr), lo = new Float32Array(x.length); let y = 0;
  for(let i = 0; i < x.length; i++){ y += a * (x[i] - y); lo[i] = y; }
  return A.on.map(k => { const s0 = Math.round(k * A.hopS * sr); let e = 0, l = 0; for(let i = s0; i < Math.min(x.length, s0 + W); i++){ e += x[i] * x[i]; l += lo[i] * lo[i]; } return l / (e || 1); });
}
const STEM_BUMBO = 0.43;
function stemNotas(A, p, pi, graves){
  const b = STEM_BPM / 60;
  if(p.drums) return {drums: A.on.map((k, j) => { const hz = A.cent[k], g = graves ? graves[j] : 0; return {m: g > STEM_BUMBO ? 36 : hz > 3500 ? 42 : 38, s: k * A.hopS * b, v: Math.min(1, 0.35 + A.rms[k] / A.rmax)}; })};
  const W = Math.max(1, Math.round(0.05 / A.hopS)), th = Math.max(0.006, 0.08 * A.rmax), pcs = new Int16Array(A.F).fill(-1), on = new Set(A.on);
  for(let k = 0; k < A.F; k++){ if(A.rms[k] < th) continue; const c = new Array(12).fill(0);   // a nota que mais aparece em volta (a voz oscila)
    for(let j = Math.max(0, k - W); j <= Math.min(A.F - 1, k + W); j++) if(A.pc[j] >= 0) c[A.pc[j]]++;
    let best = -1, bc = 0; c.forEach((n, x) => { if(n > bc){ bc = n; best = x; } }); pcs[k] = best; }
  const C = STEM_REG[p.fam] || 57, role = p.vocal ? 'melodia' : p.fam === 'baixo' ? 'baixo' : 'acorde', out = [], minD = 0.09 / A.hopS;
  let k0 = -1, pc0 = -1, vm = 0;
  const fecha = k => { if(k0 >= 0 && k - k0 >= minD){ const m = pc0 + 12 * Math.round((C - pc0) / 12); out.push([m, k0 * A.hopS * b, (k - k0) * A.hopS * b, role, Math.min(1, 0.3 + vm / A.rmax), pi]); } k0 = -1; };
  for(let k = 0; k <= A.F; k++){ const pc = k < A.F ? pcs[k] : -1;
    if(pc !== pc0 || (pc >= 0 && on.has(k) && k - k0 >= minD)){ fecha(k); if(pc >= 0){ k0 = k; vm = 0; } pc0 = pc; }
    if(pc >= 0) vm = Math.max(vm, A.rms[k]); }
  return {notes: out};
}

function stemsMontar(faixas, nome){   // faixas: [{nome, buf}]
  stemsParar(); if(typeof audExit === 'function') audExit(); if(typeof stopLive === 'function') stopLive();
  const dur = Math.max(...faixas.map(s => s.buf.duration));
  PARTS = faixas.map((s, i) => { const r = stemPapel(s.nome); return Object.assign({id: 'stem' + i, gm: r.name, n: 0, mute: false, solo: false, drive: 0, stem: s.nome, gravada: true}, r); });   // gravada: o som é a faixa, as notas só desenham
  const pal = (typeof L !== 'undefined' && L.tema === 'rock') ? PART_COL_ROCK : PART_COL, parts = [], notas = [], batidas = [], ans = [];
  faixas.forEach((s, i) => { const p = PARTS[i], mono = audMono(s.buf), A = analyzeSignal(mono, s.buf.sampleRate), fr = stemQuadros(A, dur, !!p.drums), act = trajHold(fr, p.drums ? TRJ_CALA_BAT : TRJ_CALA);
    const gr = p.drums ? stemGraves(mono, s.buf.sampleRate, A) : null, nt = stemNotas(A, p, i, gr); ans.push({A, p, gr});
    if(nt.notes){ const dq = TRJ_HOP; fr.cen.fill(0); nt.notes.forEach(n => { const hz = 440 * Math.pow(2, (n[0] - 69) / 12); for(let f = Math.round(n[1] / dq); f < Math.min(fr.F, Math.round((n[1] + n[2]) / dq) + 1); f++) fr.cen[f] = hz; }); }   // altura = a nota ouvida (o brilho da faixa fica bem acima do fundamental)
    const pw = new Float32Array(fr.F); for(let f = 0; f < fr.F; f++){ const hz = fr.cen[f]; pw[f] = hz > 0 ? pitchW(69 + 12 * Math.log2(hz / 440)) : (p.drums ? 1.3 : 1); }
    p.n = A.on.length; if(nt.drums) batidas.push(...nt.drums); else notas.push(...nt.notes);
    const est = s.buf.numberOfChannels > 1 && typeof estereoQuadros === 'function' ? estereoQuadros(s.buf.getChannelData(0), s.buf.getChannelData(1), s.buf.sampleRate, TRJ_HOP * 60 / STEM_BPM, fr.F) : null;   // estéreo: balanço, abertura, ambiente
    const dt = TRJ_HOP * 60 / STEM_BPM, ALT = {36: 28, 38: 50, 42: 82};   // bateria: a peça vem do grave do golpe (o brilho médio engana)
    const onB = nt.drums ? nt.drums.map(d => ({f: Math.round(d.s * 60 / STEM_BPM / dt), m: -1, hz: ALT[d.m], cym: d.m === 42, pk: d.m === 36 ? 'kick' : d.m === 38 ? 'snare' : 'hh', v: d.v, n: 1, fo: 'piano'})) : null;
    parts.push({i, name: p.name, c: p.drums ? [232, 69, 30] : pal[i % pal.length], drums: !!p.drums, fo: p.drums ? 'bateria' : formaDe(p), fr, act, pw, est, on: onB || stemAtaques(A, false)}); });
  const stack = []; parts.forEach(q => { const k = Math.max(1, Math.floor(q.fr.F / 4000)); for(let f = 0; f < q.fr.F; f += k) if(q.act[f] > 0.5) stack.push(q.fr.X[f]); });
  const D = 23, pca = pcaN(stack.length >= 3 ? stack : parts[0].fr.X, D), sd = Math.sqrt(Math.max(pca.vals[0], 1e-9));
  parts.forEach(q => { const F = q.fr.F; q.pos = new Float32Array(F * 3);
    for(let f = 0; f < F; f++){ const x = q.fr.X[f]; for(let k = 0; k < 3; k++){ let y = 0; const w = pca.vecs[k]; for(let d = 0; d < D; d++) y += (x[d] - pca.mean[d]) * w[d]; q.pos[f * 3 + k] = y / sd; } } });
  const mags = []; parts.forEach(q => { for(let f = 0; f < q.fr.F; f += 2) if(q.act[f] > 0.3) mags.push(Math.max(Math.abs(q.pos[f * 3]), Math.abs(q.pos[f * 3 + 1]))); });
  mags.sort((a, b) => a - b);
  STEMS.T = {F: parts[0].fr.F, parts, lim: Math.max(1e-6, mags.length ? mags[Math.floor(mags.length * 0.95)] : 1), explained: pca.tot > 0 ? pca.vals.map(x => x / pca.tot) : [0, 0, 0], stems: true};
  STEMS.bufs = faixas.map(s => s.buf); STEMS.nome = nome;
  STEMS.pulso = stemsPulso(ans);
  // a música: sem notas MIDI; o túnel conta tempos a 120 e a duração é a da gravação
  notas.sort((a, b) => a[1] - b[1]); BASE_RAW = notas; BASE = notas.map(n => n.slice()); if(typeof setDrums === 'function') setDrums(batidas);
  BPB = 4; OFFSET = 0; LOOP = Math.ceil(dur * STEM_BPM / 60); MAXD = Math.max(0.05, ...notas.map(n => n[2]), 0.05);
  LOW = notas.length ? Math.min(...notas.map(n => n[0])) : 36; HIGH = notas.length ? Math.max(...notas.map(n => n[0])) : 84; if(HIGH - LOW < 24){ LOW = Math.min(LOW, 36); HIGH = Math.max(HIGH, 72); }
  $('bpm').value = STEM_BPM; $('bpm').oninput(); st.now = 0; schedUntil = 0;
  SONG = 'faixas · ' + nome; if(typeof afterLoad === 'function') afterLoad();
  $('fname').textContent = nome + ' · ' + faixas.length + ' faixas separadas · ' + Math.floor(dur / 60) + ':' + String(Math.round(dur % 60)).padStart(2, '0') + (STEMS.pulso ? ' · ~' + Math.round(STEMS.pulso.bpm) + ' bpm' : '');
  if(typeof renderBand === 'function') renderBand();
  if(typeof L !== 'undefined'){ L.constPos = 'trajeto'; } if(typeof setView === 'function') setView('constelacao');
}

// pulso da gravação: a força de ataque de todas as faixas (bateria e baixo pesam mais) dá o andamento; o bumbo (e o baixo) marcam o 1.
// os tempos saem em segundos e viram tempos do túnel (que conta a STEM_BPM)
const STEM_PESO_PULSO = {bateria: 2, baixo: 1, voz: 0.3};
function stemsPulso(ans){
  if(!ans.length || typeof pulsoDetecta !== 'function') return null;
  const hopS = ans[0].A.hopS, F = Math.min(...ans.map(a => a.A.F)), env = new Float32Array(F), fortes = new Float32Array(F);
  ans.forEach(({A, p, gr}) => { let m = 1e-9; for(let k = 0; k < F; k++) m = Math.max(m, A.flux[k]);
    const w = STEM_PESO_PULSO[p.fam] || 0.5; for(let k = 0; k < F; k++) env[k] += w * A.flux[k] / m;
    A.on.forEach((k, j) => { if(k >= F) return; if(gr && gr[j] > STEM_BUMBO) fortes[k] += A.rms[k] / A.rmax; else if(p.fam === 'baixo') fortes[k] += 0.4 * A.rms[k] / A.rmax; }); });
  const r = pulsoDetecta(env, hopS, {bpb: 4, fortes: fortes.some(v => v > 0) ? fortes : null});
  if(r.beats.length < 8) return null;
  return {bpm: r.bpm, down: r.down, bpb: 4, beats: r.beats.map(t => t * STEM_BPM / 60)};
}

function stemsCarrega(arquivos, nome){   // arquivos: [{nome, blob}] (ou File)
  initAudio();
  return Promise.all(arquivos.map(a => (a.blob || a).arrayBuffer().then(b => ac.decodeAudioData(b)).then(buf => ({nome: a.nome || a.name, buf}))))
    .then(fx => { const ordem = ['voc', 'drum', 'bass', 'oth']; fx.sort((a, b) => { const ia = ordem.findIndex(o => a.nome.toLowerCase().includes(o)), ib = ordem.findIndex(o => b.nome.toLowerCase().includes(o)); return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); });
      stemsMontar(fx, nome || 'gravação'); });
}

function stemsParar(){ STEMS.src.forEach(s => { if(s){ try { s.stop(); } catch(e){} s.disconnect(); } }); STEMS.src = []; }
function stemsSair(){ stemsParar(); STEMS.T = null; STEMS.bufs = []; }

// a cada quadro: liga, desliga e ressincroniza as faixas com o tempo da música (como a voz gravada)
function stemsSync(){
  if(!STEMS.T || !ac) return;
  if(!SONG.startsWith('faixas · ')){ stemsSair(); return; }
  const ativo = st.playing && st.sound && !LIVE;
  if(!ativo){ stemsParar(); return; }
  const alvo = vozAlvo(st.now, LOOP, STEM_BPM), rate = st.bpm / STEM_BPM;
  STEMS.bufs.forEach((b, i) => { if(!STEMS.g[i]){ STEMS.g[i] = ac.createGain(); STEMS.g[i].connect(master); }
    const p = PARTS[i]; STEMS.g[i].gain.value = (partOn(i) ? 1 : 0) * (p.vol == null ? 1 : p.vol) * 3.2; });   // a faixa passa pelo master da banda (0,22)
  const pos = STEMS.src.length ? STEMS.off0 + (ac.currentTime - STEMS.t0) * STEMS.rate : -1;
  if(STEMS.src.length && (Math.abs(pos - alvo) > 0.15 || Math.abs(rate - STEMS.rate) > 1e-3)) stemsParar();
  if(STEMS.src.length || alvo >= Math.max(...STEMS.bufs.map(b => b.duration))) return;
  const t = ac.currentTime + 0.03;
  STEMS.src = STEMS.bufs.map((b, i) => { const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(STEMS.g[i]); s.start(t, alvo); return s; });
  STEMS.t0 = t; STEMS.off0 = alvo; STEMS.rate = rate;
}

if(typeof module !== 'undefined') module.exports = {stemPapel, stemNotas, stemsPulso};
