// bateria vista de cima: as peças acendem na batida (canal 10 do MIDI), som sintetizado por Web Audio.
// carregado antes do script principal: só declara; usa ac, master, st, LOOP, L, $ na hora da chamada.
let DRUMS = [];            // [[nota GM, início em tempos, força 0..1]] ordenado pelo início
let DRUM_MAXT = 0;         // maior intervalo útil pra procurar batidas antigas (em tempos)
const DRUM_LIVE = {};      // peça → {t: performance.now() em s, v} das batidas ao vivo (clique ou MIDI)

// General MIDI, canal 10 → peça do kit
// 31 baquetas (contagem) · 37 baqueta no aro da caixa (cross-stick) · 40 caixa eletrônica (GM: é uma caixa — muito MIDI de rock usa como caixa principal) · 54 meia-lua · 56 cowbell
// RIM (127, fora do GM) = aro e pele juntos (rimshot): só o teclado (B) e os exemplos do app geram
const RIM = 127;
// 90 chimbal meio aberto: fora do General MIDI (mesma tecla do Virtuosity), só pelo teclado do computador
const GM_KIT = {31:'sticks',35:'kick',36:'kick',37:'snare',38:'snare',39:'clap',40:'snare',127:'snare',41:'floor2',43:'floor',45:'tom2',47:'tom2',48:'tom1',50:'tom1',
  42:'hh',44:'hh',46:'hh',90:'hh',49:'crash',57:'crash2',52:'china',55:'splash',51:'ride',53:'ride',59:'ride',54:'tamb',56:'cow'};
// posição normalizada no quadro (x pela largura, y e raio pela altura); o baterista fica embaixo
const KX = X => X / 1.667;
const KIT = [
  {id:'china',  lab:'china',    x:KX(.10), y:.13, r:.10, cym:true, gm:52},
  {id:'crash',  lab:'ataque',   x:KX(.36), y:.20, r:.15, cym:true, gm:49},
  {id:'splash', lab:'splash',   x:KX(.62), y:.08, r:.08, cym:true, gm:55},
  {id:'cow',    lab:'cowbell',  x:KX(.83), y:.10, r:.07,           gm:56, small:true},
  {id:'crash2', lab:'ataque 2', x:KX(1.16),y:.14, r:.13, cym:true, gm:57},
  {id:'ride',   lab:'condução', x:KX(1.45),y:.30, r:.18, cym:true, gm:51},
  {id:'tamb',   lab:'meia-lua', x:KX(.13), y:.40, r:.08, cym:true, gm:54, small:true},
  {id:'hh',     lab:'chimbal',  x:KX(.17), y:.66, r:.14, cym:true, gm:42},
  {id:'kick',   lab:'bumbo',    rect:[KX(.62),.18,KX(.43),.42],    gm:36},
  {id:'tom1',   lab:'tom 1',    x:KX(.71), y:.32, r:.12,           gm:48},
  {id:'tom2',   lab:'tom 2',    x:KX(.97), y:.33, r:.13,           gm:45},
  {id:'snare',  lab:'caixa',    x:KX(.50), y:.74, r:.14,           gm:38},
  {id:'floor',  lab:'surdo',    x:KX(1.08),y:.77, r:.15,           gm:43},
  {id:'floor2', lab:'surdo 2',  x:KX(1.40),y:.76, r:.16,           gm:41},
  {id:'sticks', lab:'baquetas', x:KX(.80), y:.92, r:.065,          gm:31, small:true, labUp:true},
];
// anel no eixo do tempo do túnel: [raio, espessura, cor] — tudo dentro do cone das notas (raio mínimo 42)
const RING_STYLE = {kick:[30,2.6,[232,69,30]], snare:[20,1.7,[240,236,225]], tom1:[23,1.3,[236,130,70]], tom2:[25,1.3,[236,130,70]], floor:[27,1.4,[236,130,70]],
  floor2:[29,1.5,[236,130,70]], hh:[9,1,[240,192,64]], ride:[12,1,[240,192,64]], crash:[38,1.3,[240,192,64]], crash2:[44,1.3,[250,214,120]],
  splash:[30,1.2,[240,192,64]], china:[50,1.3,[226,170,70]], tamb:[13,1,[236,222,170]], cow:[7,1.6,[205,205,215]], sticks:[5,1.2,[214,190,150]], clap:[17,1,[240,236,225]]};
// por nota, quando a articulação muda o desenho dentro da mesma peça
const NOTE_RING = {37:[13,0.9,[240,236,225]], 127:[21,2.6,[255,255,255]]};   // cross-stick: anel pequeno e fino · rimshot: caixa mais grossa e branca
const KIT_DECAY = {crash:.45, crash2:.45, splash:.3, china:.5, ride:.3, hh:.12, kick:.14, snare:.14, tom1:.16, tom2:.16, floor:.18, floor2:.2,
  tamb:.18, cow:.15, sticks:.08, clap:.1};   // quanto o brilho dura (s)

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
// canal da bateria: ganho → limitador → saída. Bumbo + caixa + 2 pratos na mesma hora somam alto; o limitador segura o pico sem esmagar o resto
// canal da bateria: peças → (bumbo e caixa com EQ próprio) → ganho → [seco + compressão em paralelo + sala] → limitador → saída.
// "rock" (padrão): bumbo com grave e clique, caixa com corpo e estalo, compressão em paralelo (a cópia esmagada somada ao original,
// o soco das baterias de rock) e uma sala curta. "natural": só o kit como foi gravado (um kit de jazz, microfone de ambiente).
const DRUM_FX = {};
function drumRock(){ return (typeof L === 'undefined' || L.somBateria !== 'natural'); }
// nível da bateria na banda (volume do canal 10 no arquivo × o controle do quadro banda)
function setDrumLevel(){ if(DRUM_BUS) DRUM_BUS.gain.value = 2.2 * (typeof drumLevel === 'function' ? drumLevel() : 1); }
function drumBus(){ if(!DRUM_BUS){ DRUM_BUS = ac.createGain(); DRUM_BUS.gain.value = 2.2 * (typeof drumLevel === 'function' ? drumLevel() : 1);
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12;
  const dry = ac.createGain(), par = ac.createGain(), comp = ac.createDynamicsCompressor(), room = ac.createConvolver(), roomG = ac.createGain();
  comp.threshold.value = -34; comp.knee.value = 4; comp.ratio.value = 10; comp.attack.value = 0.003; comp.release.value = 0.1;
  { const n = Math.round(ac.sampleRate * 0.55), ir = ac.createBuffer(2, n, ac.sampleRate);   // sala curta: ruído que decai, mais escuro no fim
    for(let c = 0; c < 2; c++){ const d = ir.getChannelData(c); let lp = 0; for(let i = 0; i < n; i++){ const t = i / n, k = 0.15 + 0.85 * (1 - t); lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * (i < 40 ? i / 40 : 1); } }
    room.buffer = ir; }
  DRUM_BUS.connect(dry); dry.connect(lim);
  DRUM_BUS.connect(comp); comp.connect(par); par.connect(lim);
  DRUM_BUS.connect(room); room.connect(roomG); roomG.connect(lim);
  lim.connect(master); Object.assign(DRUM_FX, {dry, par, roomG}); applyDrumTone(); }
  return DRUM_BUS; }
function applyDrumTone(){ if(!DRUM_FX.par) return; const rock = drumRock();
  DRUM_FX.par.gain.value = rock ? 1.6 : 0; DRUM_FX.roomG.gain.value = rock ? 0.22 : 0; DRUM_FX.dry.gain.value = 1;
  Object.keys(PIECE_BUS).forEach(k => PIECE_BUS[k].set(rock && drumKitId() === 'jazz')); }
// EQ por peça (só bumbo e caixa; o resto vai direto)
const PIECE_BUS = {};
function pieceBus(piece){
  if(piece !== 'kick' && piece !== 'snare' && piece !== 'rim') return drumBus();
  const key = piece === 'rim' ? 'snare' : piece; if(PIECE_BUS[key]) return PIECE_BUS[key].in;
  const f = key === 'kick' ? [['peaking', 86, 1.6, -4], ['peaking', 480, 1.4, -3], ['peaking', 4000, 1.4, 3]]   // segura o "bum" de jazz (86 Hz) + tira o "papelão"; o grave de rock vem da camada (kickLayer)
                           : [['peaking', 210, 1.1, 4], ['peaking', 900, 1.2, -2], ['highshelf', 5200, 0, 4]];   // corpo + estalo
  const nodes = f.map(([type, fr, q]) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = fr; if(q) b.Q.value = q; return b; });
  const out = ac.createGain(), boost = key === 'kick' ? 1.35 : 1.1;   // no rock o bumbo vem pra frente
  nodes.reduce((a, b) => (a.connect(b), b)); nodes[nodes.length - 1].connect(out); out.connect(drumBus());
  PIECE_BUS[key] = {in: nodes[0], set: rock => { nodes.forEach((b, i) => { b.gain.value = rock ? f[i][3] : 0; }); out.gain.value = rock ? boost : 1; }};
  PIECE_BUS[key].set(drumRock() && drumKitId() === 'jazz'); return nodes[0];
}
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
// bumbo de rock em camadas: a gravação é um bumbo de jazz (fundamental ~85 Hz, quase nada abaixo de 80 Hz e sem clique —
// medido nas 3 camadas). Equalizar não cria o que não está gravado, então no som "rock" somamos o que falta, como se faz em estúdio:
// um soco grave (senoide que cai de 120 pra 52 Hz em ~45 ms, constante de queda 60 ms) e o clique da baqueta (ruído em 3,5 kHz, ~12 ms).
function kickLayer(t, v){
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.045);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, 0.06);
  o.connect(g); g.connect(drumBus()); o.start(t); o.stop(t + 0.45);
  dNoise(t, 'bandpass', 3500, 0.9, 0.012, 0.5 * v);
  // calibrado simulando a soma: fundamental 84 → 52 Hz, energia abaixo de 80 Hz 3% → 55% (sobra 44% de corpo em 80–250 Hz), clique +7 dB
}
// ---------- amostras gravadas: Virtuosity Drums (Versilian Studios · Karoryfer Samples, CC0) ----------
// microfone "mid", 2 a 3 camadas de força por peça, 2 gravações alternadas nas peças mais batidas; tom 2 = tom 1 reafinado.
const SAMPLE_DIR = 'tunel/bateria/';
const SAMPLE_SET_JAZZ = {kick:[['kick_1a','kick_1b'],['kick_2a','kick_2b'],['kick_3a','kick_3b']], snare:[['snare_1a','snare_1b'],['snare_2a','snare_2b'],['snare_3a','snare_3b']],
  stick:[['stick_0a'],['stick_1a']], hhc:[['hhc_1a','hhc_1b'],['hhc_2a','hhc_2b'],['hhc_3a','hhc_3b']], hho:[['hho_1a'],['hho_2a']], hhp:[['hhp_1a']],
  tom1:[['tom1_1a'],['tom1_2a']], floor:[['floor_1a'],['floor_2a']], crash:[['crash_1a'],['crash_2a']], ride:[['ride_1a'],['ride_2a']],
  rim:[['rim_1a'],['rim_2a'],['rim_3a']], hhh:[['hhh_1a','hhh_1b'],['hhh_2a']], bell:[['bell_1a'],['bell_2a']], crash2:[['crash2_1a'],['crash2_2a']],
  china:[['china_1a'],['china_2a']], tamb:[['tamb_1a','tamb_1b','tamb_1c']], cow:[['cow_1a'],['cow_2a']]};
// kit "estúdio": SM Drums (Scott McLean, Tod Stillwell, Suleiman Ali; domínio público), em tunel/bateria/estudio/.
// escolhido medindo o "Classic Drumset" do virtualdrumming como referência: bumbo fundo (83% abaixo de 80 Hz), caixa e chimbal
// brilhantes (centro em 3,3 e 11,4 kHz) — o kit jazz fica em 3%, 0,9 e 4,2 kHz. meia-lua e cowbell vêm do kit jazz (o SM não tem).
const SAMPLE_SET_ESTUDIO = {kick:[['kick_1a','kick_1b'],['kick_2a','kick_2b'],['kick_3a','kick_3b']], snare:[['snare_1a','snare_1b'],['snare_2a','snare_2b'],['snare_3a','snare_3b']],
  stick:[['stick_1a'],['stick_2a']], hhc:[['hhc_1a','hhc_1b'],['hhc_2a','hhc_2b'],['hhc_3a','hhc_3b']], hho:[['hho_1a'],['hho_2a']], hhp:[['hhp_1a']],
  tom1:[['tom1_1a'],['tom1_2a']], floor:[['floor_1a'],['floor_2a']], crash:[['crash_1a'],['crash_2a']], ride:[['ride_1a'],['ride_2a']],
  rim:[['rim_1a'],['rim_2a'],['rim_3a']], hhh:[['hhh_1a'],['hhh_2a']], bell:[['bell_1a'],['bell_2a']], crash2:[['crash2_1a'],['crash2_2a']],
  china:[['china_1a'],['china_2a']], tamb:[['../tamb_1a','../tamb_1b','../tamb_1c']], cow:[['../cow_1a'],['../cow_2a']]};
const DRUM_KITS = {estudio:{dir:SAMPLE_DIR + 'estudio/', set:SAMPLE_SET_ESTUDIO, credit:'SM Drums, de Scott McLean, Tod Stillwell e Suleiman Ali, domínio público · meia-lua e cowbell: Virtuosity Drums (CC0)'},
  jazz:{dir:SAMPLE_DIR, set:SAMPLE_SET_JAZZ, credit:'Virtuosity Drums, de Versilian Studios e Karoryfer Samples, domínio público (CC0)'}};
function drumKitId(){ return (typeof L !== 'undefined' && DRUM_KITS[L.kitBateria]) ? L.kitBateria : 'estudio'; }
let SAMPLE_SET = DRUM_KITS[drumKitId()].set;
// trocar de kit: esquece as amostras do outro e carrega as novas (o ▶ seguinte já usa)
function setDrumKit(id){ if(!DRUM_KITS[id]) return; L.kitBateria = id; SAMPLE_SET = DRUM_KITS[id].set;
  Object.assign(SMP, {raw:{}, buf:{}, state:'idle', rr:{}, last:{}}); HH_OPEN = null; applyDrumTone(); ensureDrumSamples(); }
// [amostra, velocidade de leitura]: os 6 tons do GM saem de 2 tons gravados, afinados; o splash é o ataque mais agudo;
// o china é o "sizzle" (prato com rebites) um pouco mais grave — não é um china de verdade
const GM_SAMPLE = {35:['kick',1],36:['kick',1],37:['stick',1],38:['snare',1],40:['snare',1.04],127:['rim',1],42:['hhc',1],44:['hhp',1],46:['hho',1],90:['hhh',1],
  50:['tom1',1.08],48:['tom1',1],47:['tom1',.9],45:['tom1',.84],43:['floor',1],41:['floor',.86],
  49:['crash',1],57:['crash2',1],52:['china',.86],55:['crash',1.3],51:['ride',1],59:['ride',.96],53:['bell',1],54:['tamb',1],56:['cow',1]};
const SMP = {raw:{}, buf:{}, state:'idle', rr:{}, last:{}};   // state: idle → loading → ok | fail
let HH_OPEN = null;   // chimbal aberto que ainda soa: o fechado ou o pedal cortam
function ensureDrumSamples(){
  if(SMP.state === 'idle'){
    SMP.state = 'loading'; drumSrcLabel();
    const kit = drumKitId(), dir = DRUM_KITS[kit].dir; SMP.kit = kit; SAMPLE_SET = DRUM_KITS[kit].set;   // as preferências (L) chegam depois deste arquivo
    const names = [].concat(...Object.values(SAMPLE_SET).map(l => [].concat(...l)));
    Promise.all(names.map(n => fetch(dir + n + '.mp3').then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { SMP.raw[n] = b; })))
      .then(() => { if(SMP.kit !== drumKitId()) return; SMP.state = 'fetched'; decodeDrumSamples(); }).catch(() => { if(SMP.kit === drumKitId()){ SMP.state = 'fail'; drumSrcLabel(); } });   // trocou de kit no meio: ignora
  } else if(SMP.state === 'fetched') decodeDrumSamples();
}
function decodeDrumSamples(){
  if(!ac || SMP.state !== 'fetched') return; SMP.state = 'decoding';
  Promise.all(Object.keys(SMP.raw).map(n => ac.decodeAudioData(SMP.raw[n]).then(b => { SMP.buf[n] = b; })))
    .then(() => { SMP.state = 'ok'; SMP.raw = {}; drumSrcLabel(); }).catch(() => { SMP.state = 'fail'; drumSrcLabel(); });
}
function drumSrcLabel(){ const el = document.getElementById('drumSrc'); if(!el) return;
  el.textContent = SMP.state === 'ok' ? 'som gravado' : SMP.state === 'fail' ? 'som sintetizado' : SMP.state === 'fetched' ? '' : 'carregando…';   // baixado e esperando o ▶: sem aviso
  el.title = SMP.state === 'ok' ? DRUM_KITS[drumKitId()].credit : ''; }
function drumSample(m, when, vel){
  const map = GM_SAMPLE[m]; if(!map || SMP.state !== 'ok') return false;
  const [piece, rate] = map, layers = SAMPLE_SET[piece], v = vel == null ? 0.8 : vel;
  const li = Math.min(layers.length - 1, Math.floor(v * layers.length * 0.999)), alts = layers[li];
  const k = piece + li; SMP.rr[k] = ((SMP.rr[k] || 0) + 1) % alts.length;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = SMP.buf[alts[SMP.rr[k]]]; src.playbackRate.value = rate;
  const pos = (v * layers.length) % 1;   // dentro da camada, a força ainda mexe um pouco no volume
  g.gain.value = 0.62 * (0.75 + 0.25 * (li === layers.length - 1 ? v : pos));
  src.connect(g); g.connect(pieceBus(piece)); src.start(when);
  if(piece === 'kick' && drumRock() && drumKitId() === 'jazz') kickLayer(when, 0.55 + 0.45 * v);   // só o kit jazz precisa do soco extra
  if(piece === 'hhc' || piece === 'hhp'){ if(HH_OPEN){ HH_OPEN.gain.cancelScheduledValues(when); HH_OPEN.gain.setTargetAtTime(0, when, 0.03); HH_OPEN = null; } }
  if(piece === 'hho' || piece === 'hhh') HH_OPEN = g;
  return true;
}
function drumVoice(m, when, vel){
  if(!ac || !st.sound) return;
  const prev = SMP.last[m]; if(prev != null && Math.abs(prev - when) < 0.006) return; SMP.last[m] = when;   // a mesma peça não bate duas vezes no mesmo instante
  if(m === 31){ const v = 0.4 + 0.6 * (vel == null ? 0.8 : vel);   // baquetas uma na outra: estalo de madeira seco
    dTone(when, 2600, 2300, 0.035, 0.35 * v); dTone(when, 1150, 1050, 0.05, 0.22 * v, 'triangle'); dNoise(when, 'bandpass', 3800, 2.5, 0.03, 0.5 * v); return; }
  if(m === 39){ const v = 0.4 + 0.6 * (vel == null ? 0.8 : vel);   // palma: três estalos colados + cauda
    [0, 0.011, 0.023].forEach((o, i) => dNoise(when + o, 'bandpass', 1300, 1.2, i < 2 ? 0.012 : 0.14, 0.55 * v)); return; }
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
  const SMALL_LABELS = [];
  KIT.forEach(k => {
    const g = Math.min(1, (glow[k.id] || 0) * 1.3), hot = k.cym ? [240, 192, 64] : [232, 69, 30];
    const fillA = `rgb(${Math.round(22 + (hot[0] - 22) * g)},${Math.round(22 + (hot[1] - 22) * g)},${Math.round(26 + (hot[2] - 26) * g)})`;
    if(k.rect){
      const [rx, ry, rw, rh] = k.rect, x = rx * w, y = ry * h, ww = rw * w, hh = rh * h;
      X.fillStyle = fillA; rrect(X, x, y, ww, hh, 5);
      X.strokeStyle = '#3a3a42'; X.lineWidth = 1; X.strokeRect(x + .5, y + .5, ww - 1, hh - 1);
      X.fillStyle = g > .5 ? '#0b0b0d' : '#8a8a82'; X.font = '11px ui-monospace,Menlo,monospace'; X.fillText(k.lab, x + ww / 2, y + hh - 9);
      if(LIVE && KBMODE === 'drum'){ X.fillStyle = g > .5 ? '#0b0b0d' : (typeof ACC !== 'undefined' ? rgba(ACC, 1) : '#e8451e'); X.font = '9px ui-monospace,Menlo,monospace'; X.fillText(DRUM_KEYCAP[k.id], x + ww / 2, y + hh - 21); }
      return;
    }
    const x = k.x * w, y = k.y * h, r = k.r * h;
    if(g > .05){ const G = X.createRadialGradient(x, y, r * .6, x, y, r * 1.9);   // clarão em volta
      G.addColorStop(0, `rgba(${hot[0]},${hot[1]},${hot[2]},${.45 * g})`); G.addColorStop(1, `rgba(${hot[0]},${hot[1]},${hot[2]},0)`);
      X.fillStyle = G; X.beginPath(); X.arc(x, y, r * 1.9, 0, 7); X.fill(); }
    X.fillStyle = fillA; X.beginPath(); X.arc(x, y, r, 0, 7); X.fill();
    if(k.cym && !k.small){ X.strokeStyle = g > .4 ? 'rgba(11,11,13,.35)' : '#3a3424'; X.lineWidth = 1;
      [.35, .62, .88].forEach(f => { X.beginPath(); X.arc(x, y, r * f, 0, 7); X.stroke(); }); }
    else if(k.small){ X.strokeStyle = k.cym ? '#5a5030' : '#4a4a52'; X.lineWidth = 1.2; X.beginPath(); X.arc(x, y, r - .6, 0, 7); X.stroke(); }
    else { X.strokeStyle = '#4a4a52'; X.lineWidth = 2.5; X.beginPath(); X.arc(x, y, r - 1.2, 0, 7); X.stroke();
      X.fillStyle = '#4a4a52'; for(let i = 0; i < 6; i++){ const a = i / 6 * 2 * Math.PI + .3; X.beginPath(); X.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.8, 0, 7); X.fill(); } }
    const fs = Math.max(7.5, Math.min(11, r * (k.small ? 0.62 : 0.5)));
    X.fillStyle = g > .5 ? '#0b0b0d' : '#b9b9b2'; X.font = fs + 'px ui-monospace,Menlo,monospace';
    if(k.small) SMALL_LABELS.push([k, x, y, r, fs, g]); else X.fillText(k.lab, x, y);
    if(LIVE && KBMODE === 'drum' && DRUM_KEYCAP[k.id]){ X.fillStyle = g > .5 ? '#0b0b0d' : (typeof ACC !== 'undefined' ? rgba(ACC, 1) : '#e8451e'); X.font = '9px ui-monospace,Menlo,monospace'; X.fillText(DRUM_KEYCAP[k.id], x, k.small ? y + 1 : y + 12); }
  });
  SMALL_LABELS.forEach(([k, x, y, r, fs]) => {   // peça pequena: o nome fica fora dela (embaixo, ou em cima se não couber), por cima das outras
    X.font = fs + 'px ui-monospace,Menlo,monospace'; X.fillStyle = '#b9b9b2';
    X.fillText(k.lab, x, k.labUp ? y - r - fs * 0.7 : y + r + fs * 0.75); });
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

// ---------- teclado do computador: modo piano ou modo bateria (a tecla à esquerda do 1 alterna, só ao vivo; Tab fica pra navegar) ----------
// no modo bateria as teclas imitam o kit, com as duas mãos na fileira do meio; o piano não muda no modo dele.
let KBMODE = 'piano';
const DRUM_KEYS = {Space:36, KeyF:38, KeyJ:38, KeyV:37, KeyB:RIM, KeyD:42, KeyE:46, KeyA:90, KeyS:44, KeyG:48, KeyH:45, KeyK:43, KeyL:41,
  KeyQ:52, KeyR:49, KeyT:55, KeyY:57, KeyU:51, KeyI:53, KeyW:54, KeyC:56, KeyZ:31, KeyX:39};
const DRUM_KEYCAP = {kick:'espaço', snare:'F J · V B', hh:'D E A S', tom1:'G', tom2:'H', floor:'K', floor2:'L', china:'Q', crash:'R', splash:'T', crash2:'Y', ride:'U · I', tamb:'W', cow:'C', sticks:'Z'};
const PIANO_HINT = 'toque: 1 … m são as brancas (t = dó central, mapa do Virtual Piano) · Shift = pretas · ↑↓ oitava · espaço = pedal · tecla à esquerda do 1 = bateria';
const DRUM_HINT = 'bateria: espaço = bumbo · F J = caixa · V = no aro · B = rimshot · D E A S = chimbal fechado/aberto/meio/pé · G H K L = tons · R Y = ataques · T = splash · Q = china · U I = condução/cúpula · W = meia-lua · C = cowbell · Z = baquetas · X = palma · tecla à esquerda do 1 = piano';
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
  57:{R:46, k:11, amp:.15, sp:80, ri:30, dist:.9,  life:1.9},           // ataque 2: um pouco maior e mais liso (outro prato, outro anel)
  52:{R:50, k:12,amp:.28, sp:110,ri:44, dist:1.2, life:1.5},           // china: o maior e o mais áspero
  55:{R:30, k:9, amp:.17, sp:55, ri:20, dist:.8,  life:1.0},           // splash: menor e rápido
  51:{R:16, k:4, amp:.07, sp:12, ri:3,  dist:.5,  life:.8, ping:1},    // condução: contido, com "ping" no centro
  59:{R:16, k:4, amp:.07, sp:12, ri:3,  dist:.5,  life:.8, ping:1},
  53:{R:15, k:3, amp:.05, sp:8,  ri:0,  dist:.4,  life:.6, ping:1.6},  // cúpula da condução
  42:{R:10, k:3, amp:.10, sp:6,  ri:2,  dist:.5,  life:.35},           // chimbal fechado: seco
  44:{R:9,  k:2, amp:.05, sp:0,  ri:0,  dist:0,   life:0},             // chimbal no pedal: quase liso
  46:{R:11, k:7, amp:.24, sp:34, ri:12,  dist:.9,  life:1.0},           // chimbal aberto: chiado espalhado
  90:{R:10, k:5, amp:.16, sp:16, ri:5,  dist:.7,  life:.6},            // chimbal meio aberto
  54:{R:13, k:5, amp:.30, sp:20, ri:0,  dist:.6,  life:.7},            // meia-lua: as platinelas chacoalham
};
const cymH = n => { n = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return n - Math.floor(n); };   // ruído fixo por batida
// ruído suave em volta do círculo (fecha a volta): u em [0,1), freq pontos de controle
function cymNoise(seed, u, freq){ const x = ((u % 1) + 1) % 1 * freq, i = Math.floor(x), f = x - i, w = f * f * (3 - 2 * f);
  return cymH(seed + i) * (1 - w) + cymH(seed + (i + 1) % freq) * w - 0.5; }
const CYM_SPARK = [255, 244, 214];
// desenha o prato da batida (m, S, v) no ponto x do eixo; age em tempos desde a batida. false = não é prato (fica o anel liso)
function drawCymbal(ctx, P, near, x, m, S, v, age, f, hot, c, SC, scale){
  const fx = CYM_FX[m]; if(!fx) return false;
  const seed = m * 7.13 + S * 31.7, R = fx.R * (scale || 1) * (1 + 0.2 * hot), px = SC / 0.7;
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

// ── batidas juntas: onda de impacto ─────────────────────────────────────────────
// hits = [[nota, início, força]] visíveis; quando 3+ peças diferentes batem no mesmo instante, ou bumbo + prato (o "acento" clássico),
// sai uma onda larga que se abre e some em ~meio tempo. Quanto mais peças, maior e mais forte.
const IMPACT_CYM = {crash:1, crash2:1, china:1, splash:1, ride:1};
function drawImpacts(ctx, P, near, hits, NOW, SX, headX, SC){
  const groups = new Map();
  hits.forEach(([m, S, v]) => { const p = GM_KIT[m]; if(!p || NOW - S > 0.8) return; const key = Math.round(S * 48);
    let g = groups.get(key); if(!g){ g = {S, ps:new Set(), v:0}; groups.set(key, g); } g.ps.add(p); g.v = Math.max(g.v, v); });
  groups.forEach(g => {
    const n = g.ps.size, acc = g.ps.has('kick') && [...g.ps].some(p => IMPACT_CYM[p]); if(n < 3 && !acc) return;
    const age = NOW - g.S, life = 0.8, k = age / life; if(k < 0 || k > 1) return;
    const x = (g.S - NOW) * SX + headX, R = (46 + 10 * Math.min(4, n)) * (1 + 1.4 * (1 - Math.exp(-age * 6))), a = (1 - k) * (1 - k) * (0.35 + 0.15 * Math.min(4, n)) * (0.6 + 0.4 * g.v);
    [[1, 2.2], [0.82, 1]].forEach(([f, lw]) => {
      ctx.strokeStyle = rgba([255, 240, 220], a * (f < 1 ? 0.5 : 1)); ctx.lineWidth = lw * (1 + 2 * (1 - k)) * SC / 0.7;
      ctx.beginPath(); let ok = false;
      for(let i = 0; i <= 48; i++){ const t = i / 48 * 2 * Math.PI, q = P(x, -R * f * Math.sin(t), R * f * Math.cos(t));
        if(!isFinite(q[0]) || near(q)){ ok = false; continue; } if(ok) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); ok = true; }
      ctx.stroke(); });
  });
}

// groove do kit completo (8 compassos de 4/4, escrito aqui): contagem nas baquetas → verso com cross-stick e meia-lua →
// refrão na condução com cúpula e cowbell → china → virada nos 6 tons → final com os dois ataques juntos (onda de impacto)
function grooveKit(){
  const d = [], hit = (m, s, v) => d.push({m, s, v});
  [0, 1, 2, 3].forEach(b => hit(31, b, b === 3 ? .95 : .8));                                   // 1: contagem
  for(let bar = 1; bar <= 2; bar++){ const o = bar * 4;                                        // 2–3: verso
    for(let i = 0; i < 8; i++){ const s = o + i / 2; if(bar === 2 && i === 7) hit(90, s, .75); else hit(42, s, i % 2 ? .5 : .75); }
    hit(36, o, .9); hit(36, o + 2.5, .75); hit(37, o + 1, .85); hit(37, o + 3, .85); hit(54, o + 1, .7); hit(54, o + 3, .7); }
  for(let bar = 3; bar <= 4; bar++){ const o = bar * 4;                                        // 4–5: refrão
    hit(bar === 3 ? 49 : 55, o, .95); hit(36, o, .95);
    for(let i = 0; i < 8; i++){ const s = o + i / 2; if(bar === 3 && i === 0) continue; hit(i % 2 ? 51 : 53, s, i % 2 ? .6 : .8); }
    [0, 1, 2, 3].forEach(b => hit(56, o + b, .6));
    hit(38, o + 1, .9); hit(bar === 4 ? RIM : 38, o + 3, .95); hit(36, o + 2, .9); hit(36, o + 2.5, .75); }
  { const o = 20; hit(52, o, .95); hit(36, o, .95); hit(52, o + 2, .9); hit(36, o + 2, .9);  // 6: china e chimbal abrindo
    [0.5, 1.5, 2.5, 3.5].forEach(b => hit(46, o + b, .7)); [1, 3].forEach(b => hit(44, o + b, .6)); hit(RIM, o + 1, .95); hit(RIM, o + 3, .95); hit(36, o + 2.5, .75); }
  { const o = 24; [0, .5, 1, 1.5].forEach((b, i) => hit(38, o + b, .55 + .1 * i));               // 7: virada descendo os 6 tons
    [[50, 2], [48, 2.25], [47, 2.5], [45, 2.75], [43, 3], [43, 3.25], [41, 3.5], [41, 3.75]].forEach(([m, b]) => hit(m, o + b, .85)); hit(36, o + 2, .8); hit(36, o + 3, .8); }
  { const o = 28; [49, 57, 36, 38].forEach(m => hit(m, o, 1));                                   // 8: dois ataques + bumbo + caixa juntos
    hit(52, o + 2, .9); hit(36, o + 2, .9); [1, 2, 3].forEach(b => hit(44, o + b, .55)); }
  return d;
}

// ── percussão em volta da órbita ─────────────────────────────────────────────────
// ângulo = onde a peça fica no kit visto de cima (o mesmo desenho do quadro: fundo do kit em cima, baterista embaixo);
// distância = frequência do corpo do som, como nas notas (grave por fora). Gira com a órbita, como as notas.
// o bumbo, no centro do kit, continua anel no eixo: é o pulso que segura tudo.
const DRUM_FREQ = {sticks:88, clap:76, snare:57, tom1:53, tom2:49, floor:44, floor2:40, hh:101, ride:95, crash:92, crash2:90, splash:98, china:88, tamb:97, cow:73};   // altura equivalente (nota MIDI)
const NOTE_FREQ = {37:70, 127:60, 53:99, 44:96, 90:100};   // articulação muda o corpo: no aro é mais agudo, cúpula brilha mais
let KIT_ANG = null;
function kitAngle(p){
  if(!KIT_ANG){ KIT_ANG = {}; KIT.forEach(k => { if(k.rect) return; KIT_ANG[k.id] = Math.atan2(k.x * 1.667 - 0.833, -(k.y - 0.5)); }); KIT_ANG.clap = KIT_ANG.snare; }
  return KIT_ANG[p];
}
function drumFreq(m, p){ return NOTE_FREQ[m] != null ? NOTE_FREQ[m] : DRUM_FREQ[p] != null ? DRUM_FREQ[p] : 70; }
function drumBand(m, p){ const b = Math.max(0, Math.min(1, (104 - drumFreq(m, p)) / 66)); return (typeof L !== 'undefined' && L.inverter) ? 1 - b : b; }   // 0 = dentro · 1 = fora; normal: grave fora, invertido: grave dentro (igual às notas)

// diâmetro típico de cada peça (polegadas) → tamanho na constelação, proporcional ao real (caixa de 14" = 1)
const DRUM_DIAM = {kick:22, snare:14, clap:14, tom1:10, tom2:12, floor:14, floor2:16, hh:14, ride:21, crash:17, crash2:18, splash:9, china:18, tamb:10, cow:6, sticks:4};
const drumSize = p => Math.sqrt((DRUM_DIAM[p] || 12) / 14) * ((DRUM_DIAM[p] || 12) / 14);   // ~ diâmetro^1,5: o grande fica bem maior, o pequeno não some
const CONST_KIT_R = 270;   // raio do cilindro da bateria (antes 200): mais espaço entre as peças e longe das notas
// constelação: cada peça é uma estrela fixa num cilindro em volta da hélice das notas (ângulo = lugar no kit, altura = frequência);
// acende e explode na batida e fica acesa fraquinho enquanto a música usa. O bumbo é o chão: um disco embaixo da hélice.
function drawConstDrums(ctx, P, NOW, SC){
  if(!DRUMS.length) return;
  const used = new Set(DRUMS.map(d => GM_KIT[d[0]]).filter(Boolean)), last = {};
  drumsIn(NOW - st.mem, NOW + 1e-6).forEach(([m, S, v]) => { const p = GM_KIT[m]; if(p && (!last[p] || S >= last[p].S)) last[p] = {m, S, v}; });
  const px = SC / 0.75;
  used.forEach(p => {
    const e = last[p], age = e ? NOW - e.S : 99, hot = Math.exp(-age * 60 / st.bpm / 0.15), m = e ? e.m : (KIT.find(k => k.id === p) || {}).gm;
    const [R0, lw, c] = NOTE_RING[m] || RING_STYLE[p];
    if(p === 'kick'){   // bumbo: disco no chão da constelação, pulsa
      ctx.strokeStyle = rgba(c, 0.12 + 0.75 * hot); ctx.lineWidth = (1 + 2.5 * hot) * px; ctx.beginPath(); let ok = false;
      const R = 120 + 60 * hot;
      for(let i = 0; i <= 64; i++){ const a = i / 64 * 2 * Math.PI, q = P(R * Math.cos(a), (24 - 64.5) * 3.8 - 40, R * Math.sin(a)); if(!isFinite(q[0])){ ok = false; continue; } ok ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); ok = true; }
      ctx.stroke(); return; }
    const a = -Math.PI / 2 + kitAngle(p), q = P(CONST_KIT_R * Math.cos(a), (drumFreq(m, p) - 64.5) * 3.8, CONST_KIT_R * Math.sin(a)); if(!isFinite(q[0])) return;
    const k = q[3] || 1, f = Math.max(0, 1 - age / st.mem), sz = drumSize(p);   // tamanho de verdade da peça (caixa = 1)
    ctx.fillStyle = rgba(c, 0.25 + 0.3 * f + 0.45 * hot); ctx.beginPath(); ctx.arc(q[0], q[1], (2.4 + 3.2 * hot) * sz * px * k, 0, 7); ctx.fill();
    if(!e || age > 8) return;
    const B = (x, y, z) => [q[0] + z * k * 0.9 * px, q[1] - y * k * 0.9 * px, 0, 1];   // de frente pra câmera
    const qc = P(0, (drumFreq(m, p) - 64.5) * 3.8, 0); let dx = q[0] - qc[0], dy = q[1] - qc[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;   // "pra fora" = longe do eixo da hélice, na tela
    const ck = 0.5 * Math.pow(sz, 0.8), at = (tb, yy, zz) => [q[0] + (zz + dx * tb * 3) * k * ck * px, q[1] - (yy - dy * tb * 3) * k * ck * px];   // leque do tamanho do prato   // sem eixo do tempo: o tempo vira distância pra fora, o leque escorre
    if(drawCymbalTrail(ctx, at, m, e.S, e.v, NOW, Math.max(0.3, f), c, SC, -dy, dx, 1)) return;
    drawDrumBurst(ctx, q[0], q[1], 9 * sz * k * px, c, age * 60 / st.bpm, e.v, m, p, e.S, Math.max(0.4, f), m === RIM);
  });
}

// ── prato como leque que dura o som (modo "lugar no kit") ─────────────────────────
// o som do prato não sai em círculo: na batida ele abre um leque de fios pra fora (meia-lua apontando pra longe do eixo)
// e os fios seguem pelo tempo enquanto o som dura, apagando — como o fio de uma nota. Cada prato com seu caráter.
// dur s · k fios · fan abertura (1 = meia-lua) · spread alcance · jag zigue-zague · grow s pra abrir · dots brilhos · choke cortado pelo chimbal fechando
const CYM_TRAIL = {
  49:{dur:2.6, k:9,  fan:1.0, spread:24, jag:.12, grow:.22, dots:26},            // ataque: largo e longo, brilhos piscando
  57:{dur:3.0, k:9,  fan:.9,  spread:28, jag:.07, grow:.28, dots:20},            // ataque 2: mais longo e mais liso
  52:{dur:1.8, k:11, fan:1.15,spread:26, jag:.55, grow:.1,  dots:34},            // china: quebrado, agressivo
  55:{dur:.9,  k:7,  fan:1.2, spread:17, jag:.18, grow:.07, dots:18},            // splash: curto e rápido
  51:{dur:1.5, k:3,  fan:.3,  spread:9,  jag:.04, grow:.08, dots:3,  ping:1},    // condução: ping + fio estreito
  59:{dur:1.5, k:3,  fan:.3,  spread:9,  jag:.04, grow:.08, dots:3,  ping:1},
  53:{dur:1.3, k:2,  fan:.2,  spread:6,  jag:.02, grow:.06, dots:2,  ping:1.7},  // cúpula: ping forte
  42:{dur:.12, k:3,  fan:.7,  spread:7,  jag:.3,  grow:.02, dots:0},             // chimbal fechado: tique
  44:{dur:.16, k:2,  fan:.25, spread:4,  jag:.1,  grow:.03, dots:0},             // chimbal no pé: "tchic" fechando
  46:{dur:1.3, k:5,  fan:.85, spread:11, jag:.4,  grow:.05, dots:26, choke:true}, // aberto: chiado até fechar
  90:{dur:.75, k:4,  fan:.6,  spread:9,  jag:.35, grow:.04, dots:14, choke:true}, // meio aberto
  54:{dur:.45, k:4,  fan:.9,  spread:10, jag:.5,  grow:.03, dots:20},            // meia-lua: platinelas
};
const HH_CLOSE = {42:1, 44:1};
// at(tb, dy, dz) → ponto na tela: tb = tempos desde a batida; (dy, dz) = deslocamento no plano da peça. o = direção pra fora (oy, oz).
function drawCymbalTrail(ctx, at, m, S, v, NOW, fade, c, SC, oy, oz, scale){
  const fx = CYM_TRAIL[m]; if(!fx) return false;
  const bps = st.bpm / 60, durB = fx.dur * bps; let endB = durB;
  if(fx.choke) drumsIn(S + 1e-6, S + durB).some(([mm, s2]) => { if(HH_CLOSE[mm]){ endB = s2 - S; return true; } return false; });   // chimbal fechou: o som para
  const ageB = NOW - S; if(ageB < 0) return true;
  const upto = Math.min(endB, ageB), seed = m * 7.13 + S * 31.7, px = SC / 0.7, sc = scale || 1, hot = Math.exp(-ageB / bps / 0.15);
  const px_ = -oz, pz_ = oy, N = 14;   // perpendicular a "pra fora", no mesmo plano
  const col = [0, 1, 2].map(i => c[i] + (CYM_SPARK[i] - c[i]) * Math.min(1, hot * 1.3));
  const sp = tb => fx.spread * sc * (1 - Math.exp(-(tb / bps) / fx.grow)), life = tb => Math.pow(Math.max(0, 1 - tb / durB), 1.4);
  for(let j = 0; j < fx.k; j++){
    const sj = seed + j * 101.3, phi = ((j + 0.5) / fx.k * 2 - 1) * fx.fan * Math.PI / 2 + (cymH(sj) - 0.5) * 0.25;
    const dy = oy * Math.cos(phi) + px_ * Math.sin(phi), dz = oz * Math.cos(phi) + pz_ * Math.sin(phi), ny = -dz, nz = dy;   // direção do fio e a normal dele
    const reach = 0.6 + 0.6 * cymH(sj + 3.3), w = (0.45 + 0.8 * cymH(sj + 4.4)) * px;
    let prev = null;
    for(let i = 0; i <= N; i++){
      const tb = upto * i / N, r = sp(tb) * reach, jz = fx.jag * fx.spread * sc * (cymH(sj + i * 7.7) - 0.5) * (i ? 1 : 0);
      const q = at(tb, dy * r + ny * jz, dz * r + nz * jz); if(!q){ prev = null; continue; }
      if(prev){ const a = Math.min(1, (0.25 + 0.75 * v) * life(tb) * fade * (0.5 + 0.5 * cymH(sj + 2.9)) + (i === N ? 0.4 * hot : 0));
        if(a > 0.02){ ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w * (1 + 1.5 * hot * (i / N)); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } }
      prev = q;
    }
  }
  if(fx.dots && upto > 0){   // brilhos: piscam dentro do leque enquanto soa
    const flick = Math.floor(NOW * bps * 0 + performance.now() / 70);
    for(let k = 0; k < fx.dots; k++){
      const tb = upto * cymH(seed + k * 2.1), phi = (cymH(seed + k * 3.7) * 2 - 1) * fx.fan * Math.PI / 2, r = sp(tb) * (0.3 + 0.9 * cymH(seed + k * 5.3));
      const tw = cymH(seed + k * 9.1 + flick * 0.37); if(tw < 0.45) continue;
      const q = at(tb, (oy * Math.cos(phi) + px_ * Math.sin(phi)) * r, (oz * Math.cos(phi) + pz_ * Math.sin(phi)) * r); if(!q) continue;
      ctx.fillStyle = rgba(CYM_SPARK, Math.min(1, life(tb) * fade * tw * (0.4 + 0.6 * v)));
      ctx.beginPath(); ctx.arc(q[0], q[1], (0.5 + 1.2 * tw) * px, 0, 6.283); ctx.fill();
    }
  }
  if(fx.ping && hot > 0.03){ const q = at(0, 0, 0); if(q){   // condução: ping de luz na batida
    ctx.fillStyle = rgba(CYM_SPARK, Math.min(1, hot * 0.85 * fx.ping)); ctx.beginPath(); ctx.arc(q[0], q[1], (1.5 + 3 * hot) * px * sc, 0, 6.283); ctx.fill(); } }
  return true;
}

// ── tambor como esfera ────────────────────────────────────────────────────────────
// a pele empurra um volume de ar: o tambor vira uma esfera com luz e sombra (redonda de qualquer ângulo da câmera),
// que incha no golpe e murcha. Notas são pontos chapados e brilhantes; a esfera tem volume, pra não confundir.
function drawDrumSphere(ctx, cx, cy, r, c, a, hot, rim){
  if(!(r > 0.3) || a < 0.02) return;
  const G = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.05, cx, cy, r);
  const lit = [0, 1, 2].map(i => c[i] + (255 - c[i]) * (0.55 + 0.4 * hot)), dark = c.map(v => v * 0.22);
  G.addColorStop(0, rgba(lit, a)); G.addColorStop(0.45, rgba(c, a)); G.addColorStop(1, rgba(dark, a * 0.9));
  ctx.fillStyle = G; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.fill();
  if(rim){ ctx.strokeStyle = rgba([255, 255, 255], Math.min(1, a * (0.5 + hot))); ctx.lineWidth = Math.max(0.8, r * 0.12); ctx.stroke(); }   // rimshot: o aro acende
}

// ── tambor como bolha que estoura ─────────────────────────────────────────────────
// no golpe a pele empurra o ar: uma bolha translúcida infla e estoura — a casca se parte em pedaços que voam pra fora
// e somem, gotículas vão mais longe. Depois fica só um pontinho fantasma, pra o rastro do ritmo continuar legível.
// in s pra inflar · life s do estouro · n pedaços da casca · drops gotículas · reach alcance (× raio)
const BURST = {
  kick:  {in:.05, life:.55, n:10, drops:14, reach:1.5},
  floor: {in:.04, life:.45, n:9,  drops:14, reach:1.6},
  floor2:{in:.045,life:.5,  n:9,  drops:14, reach:1.6},
  tom1:  {in:.03, life:.35, n:8,  drops:12, reach:1.7},
  tom2:  {in:.035,life:.38, n:8,  drops:12, reach:1.7},
  snare: {in:.02, life:.3,  n:7,  drops:26, reach:2.1},   // esteira: muitas gotículas
  clap:  {in:.015,life:.25, n:6,  drops:20, reach:1.9},
  cow:   {in:.02, life:.3,  n:5,  drops:6,  reach:1.4},
  sticks:{in:.01, life:.12, n:4,  drops:4,  reach:1.6},
};
const BURST_NOTE = {37:{in:.01, life:.15, n:4, drops:5, reach:1.5}};   // cross-stick: estalinho
function drawDrumBurst(ctx, cx, cy, r, c, ageS, v, m, p, S, fade, rim){
  const b = BURST_NOTE[m] || BURST[p] || BURST.tom1, seed = m * 7.13 + S * 31.7;
  if(!(r > 0.3)) return;
  const ghost = 0.22 * fade * (0.5 + 0.5 * v);   // depois do estouro: pontinho fantasma
  if(ageS > b.in + b.life){ if(ghost > 0.02){ ctx.fillStyle = rgba(c, ghost); ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.8, r * 0.14), 0, 6.283); ctx.fill(); } return; }
  if(ageS < b.in){   // inflando: bolha de vidro
    const k = ageS / b.in, R = r * (0.55 + 0.45 * k), a = 0.35 + 0.45 * v;
    ctx.fillStyle = rgba(c, 0.16 * a); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    ctx.strokeStyle = rgba(rim ? [255, 255, 255] : c, 0.8 * a); ctx.lineWidth = Math.max(0.7, R * 0.07); ctx.stroke();
    ctx.strokeStyle = rgba([255, 255, 255], 0.55 * a); ctx.lineWidth = Math.max(0.6, R * 0.06);   // reflexo
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.7, -2.5, -1.7); ctx.stroke();
    return;
  }
  const k = (ageS - b.in) / b.life, out = 1 - Math.pow(1 - k, 2.2), a = (1 - k) * (0.45 + 0.55 * v);   // estourando
  if(k < 0.3){ const RR = r * (1.1 + 0.6 * k), G = ctx.createRadialGradient(cx, cy, 0, cx, cy, RR), al = (0.3 - k) / 0.3 * 0.45 * a;   // clarão do estouro: brilho suave, sem disco
    G.addColorStop(0, rgba([255, 255, 255], al)); G.addColorStop(0.5, rgba(c, al * 0.35)); G.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = G; ctx.beginPath(); ctx.arc(cx, cy, RR, 0, 6.283); ctx.fill(); }
  if(rim && k < 0.5){ ctx.strokeStyle = rgba([255, 255, 255], (0.5 - k) * 2 * a); ctx.lineWidth = Math.max(0.8, r * 0.1); ctx.beginPath(); ctx.arc(cx, cy, r * (1 + 0.8 * out), 0, 6.283); ctx.stroke(); }
  ctx.strokeStyle = rgba(c, 0.85 * a); ctx.lineWidth = Math.max(0.6, r * 0.08 * (1 - 0.6 * k));   // casca em pedaços voando pra fora, encolhendo
  for(let i = 0; i < b.n; i++){
    const a0 = (i + cymH(seed + i * 1.9) * 0.6) / b.n * 6.283, span = (0.55 + 0.35 * cymH(seed + i * 2.7)) * 6.283 / b.n * (1 - 0.7 * k);
    const R = r * (1 + (b.reach - 1) * out * (0.7 + 0.6 * cymH(seed + i * 3.3))), tw = (cymH(seed + i * 4.1) - 0.5) * 0.8 * out;
    ctx.beginPath(); ctx.arc(cx, cy, R, a0 + tw, a0 + tw + span); ctx.stroke();
  }
  ctx.fillStyle = rgba(c.map(x => Math.min(255, x + 60)), 0.9 * a);   // gotículas
  for(let i = 0; i < b.drops; i++){
    const an = cymH(seed + i * 5.9) * 6.283, R = r * (1 + (b.reach * 1.3 - 1) * out * (0.4 + cymH(seed + i * 6.3)));
    ctx.beginPath(); ctx.arc(cx + Math.cos(an) * R, cy + Math.sin(an) * R, Math.max(0.5, r * 0.06 * (1 - k) * (0.6 + cymH(seed + i * 7.1))), 0, 6.283); ctx.fill();
  }
}
