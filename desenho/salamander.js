// o piano do mscth: Salamander Grand Piano (Alexander Holm, CC-BY 3.0), as mesmas gravações do index.html e do túnel.
// Uma amostra a cada 3 semitons (A0, C1, D♯1, F♯1 … C8), reafinada para as notas do meio. Com pedal de sustain:
// pedal abaixado, soltar a tecla não abafa; ao levantar o pedal, as notas soltas abafam juntas.
const SALAMANDER_URL = 'https://tonejs.github.io/audio/salamander/';
const SAL_NOME = {0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A'};
const SAL_LO = 21, SAL_HI = 108;

function criaSalamander(ctx, dest){
  const bufs = {};
  let carregando = null, pedal = false;
  const vozes = new Set();   // {src, g, solta: bool (tecla solta), m}
  const saida = ctx.createGain(); saida.gain.value = 1; saida.connect(dest || ctx.destination);

  function carrega(onProg){
    if(carregando) return carregando;
    const lista = []; for(let m = SAL_LO; m <= SAL_HI; m += 3) lista.push(m);
    let feitos = 0;
    carregando = Promise.all(lista.map(m => fetch(SALAMANDER_URL + SAL_NOME[m % 12] + (Math.floor(m / 12) - 1) + '.mp3')
      .then(r => { if(!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(b => ctx.decodeAudioData(b))
      .then(buf => { bufs[m] = buf; feitos++; if(onProg) onProg(feitos, lista.length); })))
      .catch(e => { carregando = null; throw e; });
    return carregando;
  }
  const pronto = () => Object.keys(bufs).length >= 30;

  function abafa(v, t){ v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.setTargetAtTime(0, t, 0.09); v.src.stop(t + 0.6); vozes.delete(v); }

  // toca e devolve {solta()}: soltar abafa, a menos que o pedal esteja abaixado
  function toca(midi, vel, t0){
    t0 = t0 === undefined ? ctx.currentTime : t0;
    const s = Math.max(SAL_LO, Math.min(SAL_HI, SAL_LO + Math.round((midi - SAL_LO) / 3) * 3));
    const buf = bufs[s];
    if(!buf) return null;
    // a mesma tecla de novo: a voz anterior abafa (como o martelo que volta na corda)
    for(const v of vozes) if(v.m === midi) abafa(v, t0);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = Math.pow(2, (midi - s) / 12);
    const vol = 0.12 + 0.6 * Math.max(0, Math.min(1, vel === undefined ? 0.7 : vel));
    g.gain.setValueAtTime(vol, t0);
    src.connect(g); g.connect(saida); src.start(t0);
    const v = {src, g, m: midi, solta: false};
    vozes.add(v);
    src.onended = () => vozes.delete(v);
    return {solta(t){ v.solta = true; if(!pedal) abafa(v, t === undefined ? ctx.currentTime : t); }, voz: v};
  }
  function ajustaPedal(on){
    if(on === pedal) return;
    pedal = on;
    if(!on){ const t = ctx.currentTime; for(const v of [...vozes]) if(v.solta) abafa(v, t); }
  }
  return {carrega, pronto, toca, pedal: ajustaPedal, temPedal: () => pedal, saida, vozesAtivas: () => vozes.size};
}

if(typeof module !== 'undefined') module.exports = {criaSalamander, SALAMANDER_URL};
if(typeof window !== 'undefined') window.criaSalamander = criaSalamander;
