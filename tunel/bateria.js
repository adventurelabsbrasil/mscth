// bateria vista de cima: as peças acendem na batida (canal 10 do MIDI), som sintetizado por Web Audio.
// carregado antes do script principal: só declara; usa ac, master, st, LOOP, L, $ na hora da chamada.
let DRUMS = [];            // [[nota GM, início em tempos, força 0..1]] ordenado pelo início
let DRUM_MAXT = 0;         // maior intervalo útil pra procurar batidas antigas (em tempos)
const DRUM_LIVE = {};      // peça → {t: performance.now() em s, v} das batidas ao vivo (clique ou MIDI)

// General MIDI, canal 10 → peça do kit
const GM_KIT = {35:'kick',36:'kick',37:'snare',38:'snare',39:'snare',40:'snare',41:'floor',43:'floor',45:'tom2',47:'tom2',48:'tom1',50:'tom1',
  42:'hh',44:'hh',46:'hh',49:'crash',52:'crash',55:'crash',57:'crash',51:'ride',53:'ride',59:'ride'};
// posição normalizada no quadro (x pela largura, y e raio pela altura); o baterista fica embaixo
const KIT = [
  {id:'crash', lab:'crash',    x:.17, y:.24, r:.19, cym:true, gm:49},
  {id:'ride',  lab:'condução', x:.84, y:.26, r:.19, cym:true, gm:51},
  {id:'hh',    lab:'chimbal',  x:.09, y:.64, r:.14, cym:true, gm:42},
  {id:'kick',  lab:'bumbo',    rect:[.36,.14,.28,.42],         gm:36},
  {id:'tom1',  lab:'tom 1',    x:.40, y:.32, r:.12,            gm:48},
  {id:'tom2',  lab:'tom 2',    x:.60, y:.32, r:.13,            gm:45},
  {id:'snare', lab:'caixa',    x:.29, y:.74, r:.14,            gm:38},
  {id:'floor', lab:'surdo',    x:.75, y:.72, r:.17,            gm:41},
];
// anel no eixo do tempo do túnel: [raio, espessura, cor] — tudo dentro do cone das notas (raio mínimo 42)
const RING_STYLE = {kick:[30,2.6,[232,69,30]], snare:[20,1.7,[240,236,225]], tom1:[24,1.3,[236,130,70]], tom2:[25,1.3,[236,130,70]], floor:[27,1.4,[236,130,70]],
  hh:[9,1,[240,192,64]], ride:[12,1,[240,192,64]], crash:[38,1.3,[240,192,64]]};
const KIT_DECAY = {crash:.45, ride:.3, hh:.12, kick:.14, snare:.14, tom1:.16, tom2:.16, floor:.18};   // quanto o brilho dura (s)

function setDrums(list){
  DRUMS = (list || []).map(d => [d.m, d.s, d.v]).sort((a, b) => a[1] - b[1]);
  if(DRUMS.length) ensureDrumSamples();
  DRUM_MAXT = 0;
}
function drumsIn(a, b){   // batidas com início em [a, b), respeitando o loop
  const out = []; if(!DRUMS.length) return out;
  for(let k = Math.max(0, Math.floor(a / LOOP) - 1); k <= Math.floor(b / LOOP); k++){
    const lo = a - k * LOOP, hi = b - k * LOOP;
    let i0 = 0, i1 = DRUMS.length; while(i0 < i1){ const md = (i0 + i1) >> 1; if(DRUMS[md][1] < lo) i0 = md + 1; else i1 = md; }
    for(let i = i0; i < DRUMS.length && DRUMS[i][1] < hi; i++){ const [m, s, v] = DRUMS[i]; out.push([m, k * LOOP + s, v]); }
  }
  return out;
}

// ---------- som ----------
let DRUM_BUS = null, NOISE_BUF = null;
function drumBus(){ if(!DRUM_BUS){ DRUM_BUS = ac.createGain(); DRUM_BUS.gain.value = 2.2; DRUM_BUS.connect(master); } return DRUM_BUS; }
function noiseBuf(){
  if(NOISE_BUF) return NOISE_BUF;
  const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for(let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return NOISE_BUF = b;
}
function dEnv(g, t, peak, dec){ g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); }
function dTone(t, f0, f1, dec, peak, type){
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec * 0.6);
  dEnv(g, t, peak, dec); o.connect(g); g.connect(drumBus()); o.start(t); o.stop(t + dec + 0.05);
}
function dNoise(t, type, freq, q, dec, peak){
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  dEnv(g, t, peak, dec); s.connect(f); f.connect(g); g.connect(drumBus()); s.start(t, Math.random() * 1.5); s.stop(t + dec + 0.05);
}
// ---------- amostras gravadas: Virtuosity Drums (Versilian Studios · Karoryfer Samples, CC0) ----------
// microfone "mid", 2 a 3 camadas de força por peça, 2 gravações alternadas nas peças mais batidas; tom 2 = tom 1 reafinado.
const SAMPLE_DIR = 'tunel/bateria/';
const SAMPLE_SET = {kick:[['kick_1a','kick_1b'],['kick_2a','kick_2b'],['kick_3a','kick_3b']], snare:[['snare_1a','snare_1b'],['snare_2a','snare_2b'],['snare_3a','snare_3b']],
  stick:[['stick_1a']], hhc:[['hhc_1a','hhc_1b'],['hhc_2a','hhc_2b'],['hhc_3a','hhc_3b']], hho:[['hho_1a'],['hho_2a']], hhp:[['hhp_1a']],
  tom1:[['tom1_1a'],['tom1_2a']], floor:[['floor_1a'],['floor_2a']], crash:[['crash_1a'],['crash_2a']], ride:[['ride_1a'],['ride_2a']]};
const GM_SAMPLE = {35:['kick',1],36:['kick',1],37:['stick',1],38:['snare',1],40:['snare',1],42:['hhc',1],44:['hhp',1],46:['hho',1],
  48:['tom1',1],50:['tom1',1.06],45:['tom1',.84],47:['tom1',.9],41:['floor',.92],43:['floor',1],49:['crash',1],57:['crash',.94],52:['crash',.8],55:['crash',1.25],51:['ride',1],59:['ride',.96],53:['ride',1]};
const SMP = {raw:{}, buf:{}, state:'idle', rr:{}};   // state: idle → loading → ok | fail
let HH_OPEN = null;   // chimbal aberto que ainda soa: o fechado ou o pedal cortam
function ensureDrumSamples(){
  if(SMP.state === 'idle'){
    SMP.state = 'loading'; drumSrcLabel();
    const names = [].concat(...Object.values(SAMPLE_SET).map(l => [].concat(...l)));
    Promise.all(names.map(n => fetch(SAMPLE_DIR + n + '.mp3').then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { SMP.raw[n] = b; })))
      .then(() => { SMP.state = 'fetched'; decodeDrumSamples(); }).catch(() => { SMP.state = 'fail'; drumSrcLabel(); });
  } else if(SMP.state === 'fetched') decodeDrumSamples();
}
function decodeDrumSamples(){
  if(!ac || SMP.state !== 'fetched') return; SMP.state = 'decoding';
  Promise.all(Object.keys(SMP.raw).map(n => ac.decodeAudioData(SMP.raw[n]).then(b => { SMP.buf[n] = b; })))
    .then(() => { SMP.state = 'ok'; SMP.raw = {}; drumSrcLabel(); }).catch(() => { SMP.state = 'fail'; drumSrcLabel(); });
}
function drumSrcLabel(){ const el = document.getElementById('drumSrc'); if(!el) return;
  el.textContent = SMP.state === 'ok' ? 'som gravado' : SMP.state === 'fail' ? 'som sintetizado' : 'carregando…';
  el.title = SMP.state === 'ok' ? 'Virtuosity Drums, de Versilian Studios e Karoryfer Samples, domínio público (CC0)' : ''; }
function drumSample(m, when, vel){
  const map = GM_SAMPLE[m]; if(!map || SMP.state !== 'ok') return false;
  const [piece, rate] = map, layers = SAMPLE_SET[piece], v = vel == null ? 0.8 : vel;
  const li = Math.min(layers.length - 1, Math.floor(v * layers.length * 0.999)), alts = layers[li];
  const k = piece + li; SMP.rr[k] = ((SMP.rr[k] || 0) + 1) % alts.length;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = SMP.buf[alts[SMP.rr[k]]]; src.playbackRate.value = rate;
  const pos = (v * layers.length) % 1;   // dentro da camada, a força ainda mexe um pouco no volume
  g.gain.value = 0.62 * (0.75 + 0.25 * (li === layers.length - 1 ? v : pos));
  src.connect(g); g.connect(drumBus()); src.start(when);
  if(piece === 'hhc' || piece === 'hhp'){ if(HH_OPEN){ HH_OPEN.gain.cancelScheduledValues(when); HH_OPEN.gain.setTargetAtTime(0, when, 0.03); HH_OPEN = null; } }
  if(piece === 'hho') HH_OPEN = g;
  return true;
}
function drumVoice(m, when, vel){
  if(!ac || !st.sound) return;
  ensureDrumSamples(); if(drumSample(m, when, vel)) return;
  const v = 0.35 + 0.65 * (vel == null ? 0.8 : vel), t = when, p = GM_KIT[m];
  if(p === 'kick'){ dTone(t, 160, 45, 0.42, 1.0 * v); dNoise(t, 'lowpass', 900, 0.7, 0.02, 0.25 * v); }
  else if(p === 'snare'){ dTone(t, 230, 170, 0.12, 0.45 * v, 'triangle'); dNoise(t, 'highpass', 1500, 0.7, m === 37 ? 0.05 : 0.2, (m === 37 ? 0.25 : 0.6) * v); }
  else if(p === 'hh'){ const open = m === 46; dNoise(t, 'highpass', 7500, 0.8, open ? 0.38 : (m === 44 ? 0.035 : 0.055), (m === 44 ? 0.2 : 0.32) * v); }
  else if(p === 'crash'){ dNoise(t, 'highpass', 4500, 0.5, 1.5, 0.42 * v); dNoise(t, 'bandpass', 9000, 0.8, 0.9, 0.2 * v); }
  else if(p === 'ride'){ dNoise(t, 'bandpass', 9000, 1.4, 0.8, 0.3 * v); dTone(t, 3400, 3300, 0.6, 0.05 * v); }
  else if(p === 'tom1' || p === 'tom2' || p === 'floor'){ const f = p === 'tom1' ? 210 : p === 'tom2' ? 160 : 105;
    dTone(t, f * 1.5, f, 0.38, 0.8 * v); dNoise(t, 'lowpass', 1800, 0.7, 0.05, 0.15 * v); }
  else dNoise(t, 'bandpass', 3000, 1, 0.08, 0.3 * v);   // percussão fora do kit (pandeiro, cowbell…): um estalo curto
}
// batida ao vivo: soa agora e acende a peça
function drumHit(m, vel){
  if(typeof initAudio === 'function') initAudio();
  if(ac && ac.state === 'suspended') ac.resume();
  drumVoice(m, ac.currentTime, vel);
  const p = GM_KIT[m]; if(p) DRUM_LIVE[p] = {t: performance.now() / 1000, v: vel == null ? 0.8 : vel};
  if(LIVE) DRUMS.push([m, st.now, vel == null ? 0.8 : vel]);   // ao vivo: a batida fica no túnel (o som já saiu agora, não é reagendado)
  DRUM_SEEN = true;
}
let DRUM_SEEN = false;   // ao vivo, o quadro aparece na primeira batida

// ---------- quadro ----------
const drumc = () => document.getElementById('drumc');
let DRUMG = null;   // geometria do último desenho, pro clique
function drumShown(){ return !!(L.bateria && (DRUMS.length || (LIVE && DRUM_SEEN))); }
function drawDrums(NOW){
  const box = document.getElementById('drum'), on = drumShown(); box.style.display = on ? '' : 'none'; if(!on) return;
  const cv = drumc(), X = cv.getContext('2d');
  const w = Math.round(typeof boxW === 'function' ? Math.min(boxW(Math.min(340, innerWidth * 0.26)), innerHeight * (innerHeight <= 500 ? 0.42 : 0.26) / 0.6) : Math.min(340, innerWidth * 0.26)), h = Math.round(w * 0.6), dpr = 2;   // no celular, larga mas sem passar de ~1/4 da altura
  if(cv.width !== w * dpr || cv.height !== h * dpr){ cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  X.setTransform(dpr, 0, 0, dpr, 0, 0); X.fillStyle = '#050506'; X.fillRect(0, 0, w, h);
  // brilho de cada peça: a batida mais recente da música + a mais recente ao vivo
  const glow = {}, secPerBeat = 60 / st.bpm, win = 1.6 / secPerBeat;
  drumsIn(NOW - win, NOW + 1e-6).forEach(([m, S, v]) => { const p = GM_KIT[m]; if(!p) return;
    const age = (NOW - S) * secPerBeat, g = v * Math.exp(-age / KIT_DECAY[p]); if(g > (glow[p] || 0)) glow[p] = g; });
  const nowS = performance.now() / 1000;
  Object.keys(DRUM_LIVE).forEach(p => { const e = DRUM_LIVE[p], g = e.v * Math.exp(-(nowS - e.t) / KIT_DECAY[p]); if(g > (glow[p] || 0)) glow[p] = g; });
  DRUMG = {w, h};
  X.textAlign = 'center'; X.textBaseline = 'middle';
  KIT.forEach(k => {
    const g = Math.min(1, (glow[k.id] || 0) * 1.3), hot = k.cym ? [240, 192, 64] : [232, 69, 30];
    const fillA = `rgb(${Math.round(22 + (hot[0] - 22) * g)},${Math.round(22 + (hot[1] - 22) * g)},${Math.round(26 + (hot[2] - 26) * g)})`;
    if(k.rect){
      const [rx, ry, rw, rh] = k.rect, x = rx * w, y = ry * h, ww = rw * w, hh = rh * h;
      X.fillStyle = fillA; rrect(X, x, y, ww, hh, 5);
      X.strokeStyle = '#3a3a42'; X.lineWidth = 1; X.strokeRect(x + .5, y + .5, ww - 1, hh - 1);
      X.fillStyle = g > .5 ? '#0b0b0d' : '#8a8a82'; X.font = '11px ui-monospace,Menlo,monospace'; X.fillText(k.lab, x + ww / 2, y + 9);
      if(LIVE && KBMODE === 'drum'){ X.fillStyle = g > .5 ? '#0b0b0d' : '#e8451e'; X.font = '9px ui-monospace,Menlo,monospace'; X.fillText(DRUM_KEYCAP[k.id], x + ww / 2, y + hh - 8); }
      return;
    }
    const x = k.x * w, y = k.y * h, r = k.r * h;
    if(g > .05){ const G = X.createRadialGradient(x, y, r * .6, x, y, r * 1.9);   // clarão em volta
      G.addColorStop(0, `rgba(${hot[0]},${hot[1]},${hot[2]},${.45 * g})`); G.addColorStop(1, `rgba(${hot[0]},${hot[1]},${hot[2]},0)`);
      X.fillStyle = G; X.beginPath(); X.arc(x, y, r * 1.9, 0, 7); X.fill(); }
    X.fillStyle = fillA; X.beginPath(); X.arc(x, y, r, 0, 7); X.fill();
    if(k.cym){ X.strokeStyle = g > .4 ? 'rgba(11,11,13,.35)' : '#3a3424'; X.lineWidth = 1;
      [.35, .62, .88].forEach(f => { X.beginPath(); X.arc(x, y, r * f, 0, 7); X.stroke(); }); }
    else { X.strokeStyle = '#4a4a52'; X.lineWidth = 2.5; X.beginPath(); X.arc(x, y, r - 1.2, 0, 7); X.stroke();
      X.fillStyle = '#4a4a52'; for(let i = 0; i < 6; i++){ const a = i / 6 * 2 * Math.PI + .3; X.beginPath(); X.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.8, 0, 7); X.fill(); } }
    X.fillStyle = g > .5 ? '#0b0b0d' : '#b9b9b2'; X.font = '11px ui-monospace,Menlo,monospace'; X.fillText(k.lab, x, y);
    if(LIVE && KBMODE === 'drum'){ X.fillStyle = g > .5 ? '#0b0b0d' : '#e8451e'; X.font = '9px ui-monospace,Menlo,monospace'; X.fillText(DRUM_KEYCAP[k.id], x, y + 12); }
  });
}
function drumPick(px, py){
  if(!DRUMG) return null; const {w, h} = DRUMG;
  for(let i = KIT.length - 1; i >= 0; i--){ const k = KIT[i];
    if(k.rect){ const [rx, ry, rw, rh] = k.rect; if(px >= rx * w && px <= (rx + rw) * w && py >= ry * h && py <= (ry + rh) * h) return k; }
    else if(Math.hypot(px - k.x * w, py - k.y * h) <= k.r * h) return k; }
  return null;
}
function bindDrumPads(){
  drumc().addEventListener('pointerdown', e => { const r = drumc().getBoundingClientRect(), k = drumPick(e.clientX - r.left, e.clientY - r.top);
    if(k){ e.preventDefault(); drumHit(k.gm, 0.85); } });
}

// groove de exemplo (4 compassos, rock 4/4 com virada no fim) — escrito aqui, sem direito autoral de terceiros
function grooveRock(){
  const d = [], hit = (m, s, v) => d.push({m, s, v});
  for(let b = 0; b < 4; b++){ const o = b * 4, fill = b === 3;
    for(let i = 0; i < 8; i++){ const s = o + i / 2; if(fill && s >= o + 2) break;
      if(b === 0 && i === 0) hit(49, s, .95); else hit(42, s, i % 2 ? .55 : .8); }
    hit(36, o, .95); hit(36, o + 2, .9); hit(36, o + 2.5, .75);
    hit(38, o + 1, .9); if(!fill) hit(38, o + 3, .9);
    if(fill){ [[48, 2], [48, 2.25], [48, 2.5], [48, 2.75], [45, 3], [45, 3.25], [41, 3.5], [41, 3.75]].forEach(([m, s]) => hit(m, o + s, .85)); hit(36, o + 3, .8); }
  }
  return d;
}

// ---------- teclado do computador: modo piano ou modo bateria (Tab alterna, só ao vivo) ----------
// no modo bateria as teclas imitam o kit, com as duas mãos na fileira do meio; o piano não muda no modo dele.
let KBMODE = 'piano';
const DRUM_KEYS = {Space:36, KeyF:38, KeyJ:38, KeyD:42, KeyE:46, KeyS:44, KeyG:48, KeyH:45, KeyK:41, KeyR:49, KeyU:51};
const DRUM_KEYCAP = {kick:'espaço', snare:'F J', hh:'D · E · S', tom1:'G', tom2:'H', floor:'K', crash:'R', ride:'U'};
const PIANO_HINT = 'toque: 1 … / são as brancas (T = dó central) · Caps Lock ou Shift = pretas · ↑↓ oitava · espaço = pedal · Tab = bateria';
const DRUM_HINT = 'bateria: espaço = bumbo · F J = caixa · D = chimbal · E = aberto · S = pedal · G H = tons · K = surdo · R = crash · U = condução · Tab = piano';
function setKbMode(mode){
  KBMODE = mode;
  const b = document.getElementById('kbMode'); if(b){ b.textContent = mode === 'drum' ? '🥁 teclado: bateria' : '🎹 teclado: piano'; b.classList.toggle('on', mode === 'drum'); }
  if(mode === 'drum'){ DRUM_SEEN = true; ensureDrumSamples(); }   // o kit aparece já, pra ver onde bater
  if(LIVE) document.getElementById('fname').textContent = mode === 'drum' ? DRUM_HINT : PIANO_HINT;
}

// ── pratos no túnel: "explosão metálica" ───────────────────────────────────────
// tambor = anel liso e sólido (pele); prato = muitos fios finos e irregulares tremendo + riscos e gotas que espirram na batida.
// R raio · k fios · amp aspereza · sp gotas · ri riscos · dist alcance do espirro · life duração do espirro (tempos) · ping brilho no centro
const CYM_FX = {
  49:{R:40, k:11, amp:.17, sp:90, ri:34, dist:1.0, life:1.8},           // ataque: largo e longo
  57:{R:40, k:11, amp:.17, sp:90, ri:34, dist:1.0, life:1.8},
  52:{R:42, k:12,amp:.26, sp:110,ri:44, dist:1.2, life:1.5},           // china: o mais áspero
  55:{R:30, k:9, amp:.17, sp:55, ri:20, dist:.8,  life:1.0},           // splash: menor e rápido
  51:{R:16, k:4, amp:.07, sp:12, ri:3,  dist:.5,  life:.8, ping:1},    // condução: contido, com "ping" no centro
  59:{R:16, k:4, amp:.07, sp:12, ri:3,  dist:.5,  life:.8, ping:1},
  53:{R:15, k:3, amp:.05, sp:8,  ri:0,  dist:.4,  life:.6, ping:1.6},  // cúpula da condução
  42:{R:10, k:3, amp:.10, sp:6,  ri:2,  dist:.5,  life:.35},           // chimbal fechado: seco
  44:{R:9,  k:2, amp:.05, sp:0,  ri:0,  dist:0,   life:0},             // chimbal no pedal: quase liso
  46:{R:11, k:7, amp:.24, sp:34, ri:12,  dist:.9,  life:1.0},           // chimbal aberto: chiado espalhado
};
const cymH = n => { n = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return n - Math.floor(n); };   // ruído fixo por batida
// ruído suave em volta do círculo (fecha a volta): u em [0,1), freq pontos de controle
function cymNoise(seed, u, freq){ const x = ((u % 1) + 1) % 1 * freq, i = Math.floor(x), f = x - i, w = f * f * (3 - 2 * f);
  return cymH(seed + i) * (1 - w) + cymH(seed + (i + 1) % freq) * w - 0.5; }
const CYM_SPARK = [255, 244, 214];
// desenha o prato da batida (m, S, v) no ponto x do eixo; age em tempos desde a batida. false = não é prato (fica o anel liso)
function drawCymbal(ctx, P, near, x, m, S, v, age, f, hot, c, SC){
  const fx = CYM_FX[m]; if(!fx) return false;
  const seed = m * 7.13 + S * 31.7, R = fx.R * (1 + 0.2 * hot), px = SC / 0.7;
  const shake = Math.exp(-age / Math.max(0.3, fx.life)), drift = age * 0.35, N = 96;   // vibração amortecendo; a textura escorre devagar
  const base = (0.16 + 0.55 * f) * (0.55 + 0.45 * v) + 0.6 * hot;
  const col = [0, 1, 2].map(i => c[i] + (CYM_SPARK[i] - c[i]) * Math.min(1, hot * 1.3));   // na batida o metal fica branco-quente
  const pt = (xx, r, a) => { const q = P(xx, -r * Math.sin(a), r * Math.cos(a)); return (!isFinite(q[0]) || near(q)) ? null : q; };
  for(let j = 0; j < fx.k; j++){
    const sj = seed + j * 101.3, off = (cymH(sj) - 0.5) * 0.12, amp = fx.amp * (0.4 + 0.6 * shake);
    ctx.strokeStyle = rgba(col, Math.min(1, base * (0.35 + 0.65 * cymH(sj + 2.9))));
    ctx.lineWidth = (0.4 + 0.9 * cymH(sj + 4.4) * cymH(sj + 5.5)) * (1 + 1.2 * hot) * px;
    ctx.beginPath(); let ok = false;
    for(let i = 0; i <= N; i++){
      const u = i / N, a = u * 2 * Math.PI;
      const n = 0.55 * cymNoise(sj, u + drift * 0.3, 7) + 0.3 * cymNoise(sj + 17, u - drift * 0.5, 19) + 0.15 * cymNoise(sj + 41, u + drift, 47) + 0.12 * (cymH(sj + (i % N) * 0.37) - 0.5) * (0.5 + shake);   // grão fino
      const q = pt(x, R * (1 + off + amp * 2 * n), a);
      if(!q){ ok = false; continue; } if(ok) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); ok = true;
    }
    ctx.stroke();
  }
  if(age < fx.life && (fx.sp || fx.ri)){
    const life = age / fx.life, out = 1 - Math.exp(-age * 12 / fx.life), fade = (1 - life) * (0.45 + 0.55 * v);
    // riscos: fios curtos que saem do anel pra fora, como respingo
    ctx.strokeStyle = rgba(CYM_SPARK, fade * 0.8); ctx.lineWidth = (0.5 + 0.6 * (1 - life)) * px;
    for(let k = 0; k < fx.ri; k++){
      const a = cymH(seed + k * 9.7) * 6.283, len = (0.15 + 0.5 * cymH(seed + k * 4.1)) * fx.dist * out, r0 = R * (1 + 0.04 + len * 0.25);
      const p0 = pt(x, r0, a), p1 = pt(x + (cymH(seed + k * 3.3) - 0.5) * R * 0.3 * out, R * (1 + len), a + (cymH(seed + k * 8.8) - 0.5) * 0.12);
      if(p0 && p1){ ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); }
    }
    // gotas: espirram pra fora e um pouco pro lado do tempo, e somem
    ctx.fillStyle = rgba(CYM_SPARK, fade);
    const n = Math.round(fx.sp * (0.4 + 0.6 * v));
    for(let k = 0; k < n; k++){
      const a = cymH(seed + k * 2.3) * 6.283, spd = Math.pow(cymH(seed + k * 3.9), 1.6), r = R * (1 + 0.03 + fx.dist * spd * out);
      const q = pt(x + (cymH(seed + k * 5.1) - 0.5) * R * 0.5 * out, r, a); if(!q) continue;
      const s = (0.6 + 1.8 * cymH(seed + k * 6.7) * (1 - spd * 0.6)) * (1 - 0.6 * life) * px;
      ctx.beginPath(); ctx.arc(q[0], q[1], s, 0, 6.283); ctx.fill();
    }
  }
  if(fx.ping && hot > 0.03){   // condução: o "ping" brilha no centro
    const q = P(x, 0, 0); if(isFinite(q[0]) && !near(q)){
      ctx.fillStyle = rgba(CYM_SPARK, Math.min(1, hot * 0.8 * fx.ping));
      ctx.beginPath(); ctx.arc(q[0], q[1], (2 + 3 * hot) * px, 0, 6.283); ctx.fill(); }
  }
  return true;
}
