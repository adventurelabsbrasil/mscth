// timbres gravados para os instrumentos sem gravação própria no túnel (órgão, cordas, metais, sopros, coro/voz, synth, percussão afinada).
// piano (Salamander), guitarras e baixos (FluidR3 local, calibrados) e bateria seguem como estão.
// fonte: midi-js-soundfonts (Benjamin Gleitzman, código MIT) — os 128 instrumentos General MIDI, uma nota por arquivo MP3 de ~3,1 s,
// em 3 bancos, servidos pelo GitHub Pages do projeto (com CORS). só baixa as notas que cada trilha usa, uma a cada 3 semitons.
const TB_URL = 'https://gleitz.github.io/midi-js-soundfonts/';
const TB_BANKS = {
  musyng: {dir:'MusyngKite', nome:'MusyngKite', cred:'MusyngKite (CC BY-SA 3.0)', tip:'o maior dos três (1,75 GB na origem): mais detalhe'},
  fluid:  {dir:'FluidR3_GM', nome:'FluidR3', cred:'FluidR3 GM, de Frank Wen (CC BY 3.0)', tip:'o mesmo das guitarras e baixos: mais seco'},
  fatboy: {dir:'FatBoy', nome:'FatBoy', cred:'FatBoy (CC BY-SA 3.0)', tip:'outra leitura, às vezes mais encorpada'},
};
const TB_NAMES = ["acoustic_grand_piano", "bright_acoustic_piano", "electric_grand_piano", "honkytonk_piano", "electric_piano_1", "electric_piano_2", "harpsichord", "clavinet", "celesta", "glockenspiel", "music_box", "vibraphone", "marimba", "xylophone", "tubular_bells", "dulcimer", "drawbar_organ", "percussive_organ", "rock_organ", "church_organ", "reed_organ", "accordion", "harmonica", "tango_accordion", "acoustic_guitar_nylon", "acoustic_guitar_steel", "electric_guitar_jazz", "electric_guitar_clean", "electric_guitar_muted", "overdriven_guitar", "distortion_guitar", "guitar_harmonics", "acoustic_bass", "electric_bass_finger", "electric_bass_pick", "fretless_bass", "slap_bass_1", "slap_bass_2", "synth_bass_1", "synth_bass_2", "violin", "viola", "cello", "contrabass", "tremolo_strings", "pizzicato_strings", "orchestral_harp", "timpani", "string_ensemble_1", "string_ensemble_2", "synth_strings_1", "synth_strings_2", "choir_aahs", "voice_oohs", "synth_choir", "orchestra_hit", "trumpet", "trombone", "tuba", "muted_trumpet", "french_horn", "brass_section", "synth_brass_1", "synth_brass_2", "soprano_sax", "alto_sax", "tenor_sax", "baritone_sax", "oboe", "english_horn", "bassoon", "clarinet", "piccolo", "flute", "recorder", "pan_flute", "blown_bottle", "shakuhachi", "whistle", "ocarina", "lead_1_square", "lead_2_sawtooth", "lead_3_calliope", "lead_4_chiff", "lead_5_charang", "lead_6_voice", "lead_7_fifths", "lead_8_bass__lead", "pad_1_new_age", "pad_2_warm", "pad_3_polysynth", "pad_4_choir", "pad_5_bowed", "pad_6_metallic", "pad_7_halo", "pad_8_sweep", "fx_1_rain", "fx_2_soundtrack", "fx_3_crystal", "fx_4_atmosphere", "fx_5_brightness", "fx_6_goblins", "fx_7_echoes", "fx_8_scifi", "sitar", "banjo", "shamisen", "koto", "kalimba", "bagpipe", "fiddle", "shanai", "tinkle_bell", "agogo", "steel_drums", "woodblock", "taiko_drum", "melodic_tom", "synth_drum", "reverse_cymbal", "guitar_fret_noise", "breath_noise", "seashore", "bird_tweet", "telephone_ring", "helicopter", "applause", "gunshot"];
const TB_FLAT = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const tbNote = m => TB_FLAT[m % 12] + (Math.floor(m / 12) - 1);   // 60 → C4 (nome de arquivo do banco)
// famílias que tocam pelo banco (as outras têm caminho próprio)
const TB_FAMS = new Set(['percussão cromática', 'órgão', 'cordas', 'conjunto', 'metais', 'palhetas', 'sopros', 'synth solo', 'synth pad', 'synth efeito', 'étnico', 'voz']);
// sustentam enquanto a nota dura: o trecho estável repete em laço (o arquivo tem só ~3,1 s)
const TB_SUSTAIN = new Set(['órgão', 'cordas', 'conjunto', 'metais', 'palhetas', 'sopros', 'synth solo', 'synth pad', 'voz']);
const TB = {};   // 'banco|programa' → {state, buf:{midi: AudioBuffer}, ms:[...]}
const TB_PEAK = 0.7;   // cada gravação é normalizada a este pico ao decodificar: nenhum banco fica mais alto que outro

function tbEligible(part){ return !!part && !part.drums && TB_FAMS.has(part.fam); }
function tbBank(part){ const b = (part && part.bank) || (typeof L !== 'undefined' && L.bancoInstr) || 'musyng'; return b; }   // 'sint' = sintético de antes
function tbProg(part){ return part.vocal ? 52 : part.prog; }   // voz e coro: "choir aahs" (o GM não tem voz solo gravada)
function tbKey(part){ return tbBank(part) + '|' + tbProg(part); }
// notas a baixar: da mais grave à mais aguda que a trilha toca, a cada 3 semitons
function tbNotes(part){ const lo = Math.max(21, (part.lo == null ? 48 : part.lo) - 1), hi = Math.min(108, (part.hi == null ? 84 : part.hi) + 1), ms = [];
  for(let m = lo; m <= hi + 2; m += 3) ms.push(Math.min(108, m)); return [...new Set(ms)]; }
function tbEnsure(part){
  if(!tbEligible(part) || tbBank(part) === 'sint') return; const k = tbKey(part), b = TB_BANKS[tbBank(part)]; if(!b) return;
  let s = TB[k]; const ms = tbNotes(part);
  if(s && ms.every(m => s.ms.includes(m))){ if(s.state === 'fetched') tbDecode(k); return; }
  const want = s ? ms.filter(m => !s.ms.includes(m)) : ms;
  if(!s) s = TB[k] = {state:'loading', buf:{}, raw:{}, ms:[]};
  s.ms.push(...want); s.state = 'loading';
  const dir = TB_URL + b.dir + '/' + TB_NAMES[tbProg(part)] + '-mp3/';
  Promise.all(want.map(m => fetch(dir + tbNote(m) + '.mp3').then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => { s.raw[m] = a; })))
    .then(() => { s.state = 'fetched'; tbDecode(k); }).catch(() => { s.state = 'fail'; bandSrcLabel(); });
  bandSrcLabel();
}
// laço sem estalo: o fim do trecho que repete (1,0 s → fim − 0,15 s) vira, aos poucos, o som de antes do começo do laço
function tbPrepLoop(buf){
  const sr = buf.sampleRate, a = Math.round(1.0 * sr), b = buf.length - Math.round(0.15 * sr), c = Math.round(0.12 * sr);
  if(b - a < 2 * c) return null;
  for(let ch = 0; ch < buf.numberOfChannels; ch++){ const d = buf.getChannelData(ch);
    for(let i = 0; i < c; i++){ const t = i / c; d[b - c + i] = d[b - c + i] * (1 - t) + d[a - c + i] * t; } }
  return [a / sr, b / sr];
}
function tbDecode(k){
  const s = TB[k]; if(!ac || !s || s.state !== 'fetched') return; s.state = 'decoding';
  const sus = TB_SUSTAIN.has(k.split('|')[1] === '52' ? 'voz' : (typeof gmFam === 'function' ? gmFam(+k.split('|')[1]) : ''));
  Promise.all(Object.keys(s.raw).map(m => ac.decodeAudioData(s.raw[m]).then(buf => {
      let pk = 1e-6; for(let ch = 0; ch < buf.numberOfChannels; ch++){ const d = buf.getChannelData(ch); for(let i = 0; i < d.length; i++){ const v = Math.abs(d[i]); if(v > pk) pk = v; } }
      const g = TB_PEAK / pk; for(let ch = 0; ch < buf.numberOfChannels; ch++){ const d = buf.getChannelData(ch); for(let i = 0; i < d.length; i++) d[i] *= g; }
      buf.loopPts = sus ? tbPrepLoop(buf) : null; s.buf[m] = buf; })))
    .then(() => { s.state = 'ok'; s.raw = {}; bandSrcLabel(); }).catch(() => { s.state = 'fail'; bandSrcLabel(); });
}
// toca a nota com o banco; false = não tem (cai no caminho de antes)
function tbSample(part, m, when, durS, vel){
  if(!tbEligible(part) || tbBank(part) === 'sint') return false;
  const s = TB[tbKey(part)]; if(!s || s.state !== 'ok'){ tbEnsure(part); return false; }
  let base = null, best = 1e9; for(const k in s.buf){ const d = Math.abs(+k - m); if(d < best){ best = d; base = +k; } }
  if(base == null || best > 6) return false;
  const buf = s.buf[base], src = ac.createBufferSource(), g = ac.createGain(), v = vel == null ? 0.8 : vel, end = when + Math.max(0.08, durS);
  src.buffer = buf; src.playbackRate.value = Math.pow(2, (m - base) / 12);
  if(buf.loopPts && durS > buf.loopPts[1] - 0.2){ src.loop = true; src.loopStart = buf.loopPts[0]; src.loopEnd = buf.loopPts[1]; }
  const amp = (0.25 + 0.75 * v) * partGain(part) * (part.vocal ? 0.8 : 1);
  g.gain.setValueAtTime(amp, when); g.gain.setTargetAtTime(0, end, TB_SUSTAIN.has(part.fam) ? 0.09 : 0.05);   // soa até a nota acabar e solta
  src.connect(g); g.connect(master); src.start(when); src.stop(end + 0.6);
  return true;
}
// ▶: decodifica já o que foi baixado, pra a 1ª nota não sair no timbre reserva
function tbWarm(){ Object.keys(TB).forEach(k => { if(TB[k].state === 'fetched') tbDecode(k); }); }
function tbCredits(){ const used = new Set(); PARTS.forEach(p => { if(tbEligible(p) && tbBank(p) !== 'sint') used.add(tbBank(p)); });
  return [...used].map(b => TB_BANKS[b].cred).join(' · '); }
function tbState(){ const st = PARTS.filter(p => tbEligible(p) && tbBank(p) !== 'sint').map(p => TB[tbKey(p)] ? TB[tbKey(p)].state : 'idle'); return st; }
