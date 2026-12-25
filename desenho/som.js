// desenho sonoro · timbres. As amostras são sintetizadas uma vez por nota (função pura → Float32Array) e guardadas;
// tocar é só disparar um buffer, então o gesto vira som sem custo de síntese na hora.
//   piano    aditivo: parciais com inarmonicidade (cordas duras esticam os harmônicos agudos), os agudos morrem antes,
//            um pouco de batida de martelo no começo
//   guitarra Karplus-Strong: um ruído curto circulando num atraso do tamanho do período, com média de vizinhos
//            (a corda perde brilho a cada volta); posição da palhetada tira os harmônicos múltiplos daquele ponto

const hz = m => 440 * Math.pow(2, (m - 69) / 12);

// gerador simples e determinístico (o mesmo timbre a cada nota, sem Math.random)
function rng(seed){ let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296) * 2 - 1; }; }

function piano(midi, sr, dur){
  dur = dur || 3.2;
  const n = Math.floor(sr * dur), out = new Float32Array(n), f0 = hz(midi);
  const B = 0.0004 * Math.pow(2, (midi - 60) / 24);   // inarmonicidade cresce no agudo
  const T60 = Math.max(0.9, 7 * Math.pow(2, -(midi - 48) / 22));   // grave sustenta mais
  const parc = [];
  for(let k = 1; k <= 14; k++){
    const f = f0 * k * Math.sqrt(1 + B * k * k);
    if(f > sr * 0.45) break;
    const amp = Math.pow(k, -1.15) * (k === 1 ? 1 : 0.9) * (1 + 0.6 * Math.exp(-Math.pow((k - 3) / 2, 2)) * (midi < 60 ? 1 : 0.5));
    const dec = 6.9 / (T60 / (1 + 0.35 * (k - 1)));
    parc.push({w: 2 * Math.PI * f / sr, amp, dec: dec / sr, ph: k * 0.7});
  }
  const ruido = rng(midi * 977 + 3);
  let soma = 0;
  for(const p of parc) soma += p.amp;
  const norma = 0.6 / soma;
  const ataque = Math.floor(sr * 0.004);
  // cada parcial: fasor girando (rotação por amostra) com envelope multiplicativo = sin e exp sem chamar Math a cada amostra
  for(const p of parc){
    const cw = Math.cos(p.w), sw = Math.sin(p.w), fd = Math.exp(-p.dec);
    let re = Math.cos(p.ph), im = Math.sin(p.ph), env = p.amp * norma;
    for(let i = 0; i < n; i++){
      out[i] += env * im;
      const r2 = re * cw - im * sw; im = re * sw + im * cw; re = r2;
      env *= fd;
      if(env < 1e-6) break;
    }
  }
  for(let i = 0; i < n; i++){
    if(i < ataque) out[i] *= i / ataque;
    if(i < sr * 0.03) out[i] += ruido() * 0.05 * Math.exp(-i / (sr * 0.006));   // martelo
    else break;
  }
  return out;
}

function guitarra(midi, sr, dur){
  dur = dur || 2.6;
  const n = Math.floor(sr * dur), out = new Float32Array(n), f0 = hz(midi);
  const L = Math.max(2, Math.round(sr / f0));
  const ruido = rng(midi * 131 + 7), buf = new Float32Array(L);
  // palhetada a ~1/5 da corda: subtrai a cópia atrasada (pente) e esquenta com um passa-baixa leve
  const pos = Math.max(1, Math.round(L / 5));
  const exc = new Float32Array(L);
  for(let i = 0; i < L; i++) exc[i] = ruido();
  let lp = 0;
  for(let i = 0; i < L; i++){ const v = exc[i] - (i >= pos ? exc[i - pos] : 0); lp += 0.55 * (v - lp); buf[i] = lp; }
  // decaimento: agudo morre mais rápido; fator por volta tal que T60 ~ 4 s no grave, ~1.5 s no agudo
  const T60 = Math.max(1.2, 4.5 * Math.pow(2, -(midi - 40) / 30));
  const g = Math.pow(10, -3 / (T60 * f0));
  let idx = 0, ant = buf[L - 1];
  for(let i = 0; i < n; i++){
    const atual = buf[idx];
    out[i] = atual;
    const novo = g * 0.5 * (atual + ant);
    ant = atual;
    buf[idx] = novo;
    idx = (idx + 1) % L;
  }
  let pico = 0;
  for(let i = 0; i < Math.min(n, sr * 0.2); i++) pico = Math.max(pico, Math.abs(out[i]));
  const k = pico > 0 ? 0.55 / pico : 1;
  for(let i = 0; i < n; i++) out[i] *= k;
  return out;
}

// curva de saturação para a guitarra distorcida (WaveShaper)
function curvaDrive(k, n){
  n = n || 2048; const c = new Float32Array(n);
  for(let i = 0; i < n; i++){ const x = i * 2 / (n - 1) - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}

const GERA = {piano, guitarra};

// ---- tocador no navegador ----
function criaTocador(ctx){
  const cache = new Map();
  const mestre = ctx.createGain(); mestre.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  mestre.connect(comp); comp.connect(ctx.destination);
  // guitarra distorcida: saturação + corte dos agudos ásperos
  const drive = ctx.createWaveShaper(); drive.curve = curvaDrive(5); drive.oversample = '4x';
  const preDrive = ctx.createGain(); preDrive.gain.value = 2.2;
  const posDrive = ctx.createBiquadFilter(); posDrive.type = 'lowpass'; posDrive.frequency.value = 3800;
  const volDrive = ctx.createGain(); volDrive.gain.value = 0.35;
  preDrive.connect(drive); drive.connect(posDrive); posDrive.connect(volDrive); volDrive.connect(mestre);

  function amostra(timbre, midi){
    const chave = timbre + midi;
    if(cache.has(chave)) return cache.get(chave);
    const dados = GERA[timbre === 'distorcida' ? 'guitarra' : timbre](midi, ctx.sampleRate);
    const b = ctx.createBuffer(1, dados.length, ctx.sampleRate); b.copyToChannel(dados, 0);
    cache.set(chave, b);
    return b;
  }
  // pré-aquece as notas que a roda pode tocar (o primeiro toque não espera a síntese)
  function aquece(timbre, midis){ midis.forEach(m => amostra(timbre, m)); }

  // toca e devolve um controle para soltar (abafar) a nota
  function toca(timbre, midi, forca, pan){
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = amostra(timbre, midi);
    const g = ctx.createGain(); g.gain.value = 0.15 + 0.85 * (forca === undefined ? 0.7 : forca);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.connect(g);
    let ult = g;
    if(p){ p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); ult = p; }
    ult.connect(timbre === 'distorcida' ? preDrive : mestre);
    src.start(t);
    return {
      solta(tempo){ const t1 = ctx.currentTime; g.gain.cancelScheduledValues(t1); g.gain.setValueAtTime(g.gain.value, t1); g.gain.setTargetAtTime(0, t1, (tempo || 0.12) / 3); src.stop(t1 + (tempo || 0.12) * 2); },
    };
  }
  return {toca, aquece, mestre, volume: v => { mestre.gain.value = v; }};
}

const SOM = {hz, piano, guitarra, curvaDrive, criaTocador};
if(typeof module !== 'undefined') module.exports = SOM;
if(typeof window !== 'undefined') window.SOM = SOM;
