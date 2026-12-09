// banda: cada trilha/canal do MIDI vira uma "parte" com o seu instrumento (General MIDI), que dá pra calar (mudo) ou ouvir sozinha (solo).
// carregado antes do script principal: só declara; usa L, $, BASE_RAW, applyPedal, setDrums… na hora da chamada.
// a nota guarda o índice da parte em n[5]; o mudo/solo filtra as notas na origem (applyPedal), então vale pro som, túnel, constelação e teia.

const GM_FAM = ['piano', 'percussão cromática', 'órgão', 'guitarra', 'baixo', 'cordas', 'conjunto', 'metais',
  'palhetas', 'sopros', 'synth solo', 'synth pad', 'synth efeito', 'étnico', 'percussão', 'efeito'];
// nomes dos instrumentos em inglês (a lista oficial do General MIDI), pra padronizar com os arquivos e os programas de música
const GM_NAME_EN = ['Acoustic Grand Piano','Bright Acoustic Piano','Electric Grand Piano','Honky-tonk Piano','Electric Piano 1','Electric Piano 2','Harpsichord','Clavinet',
  'Celesta','Glockenspiel','Music Box','Vibraphone','Marimba','Xylophone','Tubular Bells','Dulcimer','Drawbar Organ','Percussive Organ','Rock Organ','Church Organ',
  'Reed Organ','Accordion','Harmonica','Tango Accordion','Nylon Guitar','Steel Guitar','Jazz Guitar','Clean Guitar','Muted Guitar','Overdriven Guitar',
  'Distortion Guitar','Guitar Harmonics','Acoustic Bass','Finger Bass','Pick Bass','Fretless Bass','Slap Bass 1','Slap Bass 2','Synth Bass 1','Synth Bass 2',
  'Violin','Viola','Cello','Contrabass','Tremolo Strings','Pizzicato Strings','Orchestral Harp','Timpani','String Ensemble 1','String Ensemble 2',
  'Synth Strings 1','Synth Strings 2','Choir Aahs','Voice Oohs','Synth Voice','Orchestra Hit','Trumpet','Trombone','Tuba','Muted Trumpet',
  'French Horn','Brass Section','Synth Brass 1','Synth Brass 2','Soprano Sax','Alto Sax','Tenor Sax','Baritone Sax','Oboe','English Horn',
  'Bassoon','Clarinet','Piccolo','Flute','Recorder','Pan Flute','Blown Bottle','Shakuhachi','Whistle','Ocarina',
  'Square Lead','Saw Lead','Calliope Lead','Chiff Lead','Charang Lead','Voice Lead','Fifths Lead','Bass + Lead','New Age Pad','Warm Pad',
  'Polysynth Pad','Choir Pad','Bowed Pad','Metallic Pad','Halo Pad','Sweep Pad','Rain FX','Soundtrack FX','Crystal FX','Atmosphere FX',
  'Brightness FX','Goblins FX','Echoes FX','Sci-fi FX','Sitar','Banjo','Shamisen','Koto','Kalimba','Bagpipe',
  'Fiddle','Shanai','Tinkle Bell','Agogo','Steel Drums','Woodblock','Taiko Drum','Melodic Tom','Synth Drum','Reverse Cymbal',
  'Guitar Fret Noise','Breath Noise','Seashore','Bird Tweet','Telephone Ring','Helicopter','Applause','Gunshot'];
// o que dá pra escolher como som de cada trilha (menu do instrumento no quadro da banda)
const SOM_OPCOES = [0, 4, 6, 11, 16, 19, 24, 25, 27, 29, 30, 32, 33, 34, 35, 38, 40, 42, 43, 45, 48, 52, 56, 57, 61, 65, 66, 71, 73, 80, 81, 88];
// distorção da guitarra (0 limpa → 1 saturada): é o que vai virar "raio" no desenho
const GM_DRIVE = {24:0, 25:0, 26:.05, 27:.1, 28:.15, 29:.6, 30:1, 31:.25};
// 16 cores de instrumento sem repetir (banda grande): tons bem separados, um pouco claros, pra não confundir com as cores das notas
const PART_COL = [[120,200,255],[255,170,80],[180,255,140],[255,120,200],[200,160,255],[255,230,120],[120,255,220],[255,140,120],
  [150,150,255],[220,255,120],[255,200,230],[120,230,170],[255,200,150],[190,120,255],[160,220,240],[240,180,255]];
const PART_COL_ROCK = [[214,220,230],[236,196,100],[176,186,200],[226,172,70],[236,226,200],[205,145,62],[200,200,200],[240,214,150],
  [190,200,215],[220,180,120],[160,170,185],[245,225,170],[210,160,90],[230,230,230],[180,150,110],[250,235,200]];   // tema rock: metais

let PARTS = [];          // [{id, name, prog, fam, drive, n, mute, solo, drums}]
let DRUMS_SRC = [];      // batidas originais (a parte "bateria" calada esvazia DRUMS sem perder isso)

function gmName(prog){ return GM_NAME_EN[prog] || 'Program ' + (prog + 1); }
function gmFam(prog){ return GM_FAM[prog >> 3]; }

// monta as partes a partir do que o leitor devolveu: uma por trilha+canal; devolve o índice da parte de cada nota
function buildParts(r){
  const key = n => n.tr + ':' + n.ch, idx = {}, parts = [];
  r.notes.forEach(n => { const k = key(n); if(idx[k] == null){ idx[k] = parts.length;
      const nm = r.names && r.names[n.tr], gn = gmName(n.prog || 0);
      parts.push({id:k, name: nm && (nm.match(/[a-z0-9]/gi) || []).length >= 2 && !/^(control track|track ?\d*|untitled)$/i.test(nm) ? nm : gn, gm: gn, prog: n.prog || 0, fam: gmFam(n.prog || 0),
        drive: GM_DRIVE[n.prog] != null ? GM_DRIVE[n.prog] : 0, n: 0, mute: false, solo: false});
      const P = parts[parts.length - 1];   // voz: pelo nome da trilha (vocal, voice, voz, canto…) ou pelos instrumentos de voz do GM
      if(/voc|voice|vox|voz|canto|sing|lyric|lead ?vox/i.test(nm || '') || [52, 53, 54, 85].includes(n.prog)){ P.fam = 'voz'; P.vocal = true; if(!nm) P.name = 'voz'; } }
    const Q = parts[idx[k]]; Q.n++; (Q.cvs = Q.cvs || []).push(n.cv == null ? 100 / 127 : n.cv);
    Q.lo = Q.lo == null ? n.m : Math.min(Q.lo, n.m); Q.hi = Q.hi == null ? n.m : Math.max(Q.hi, n.m); });   // extensão: o que baixar do banco de timbres
  // volume de cada parte: o do canal no arquivo (mediana; curva GM ≈ quadrado, 100 = 1) e quantas notas ela toca junto (acorde de 3 não soa 3× mais alto)
  const cvG = a => { const b = a.slice().sort((x, y) => x - y), m = b[b.length >> 1]; return Math.min(1.6, Math.pow(m / (100 / 127), 2)); };
  parts.forEach((p, i) => { p.cv = cvG(p.cvs); delete p.cvs; p.vol = 1;
    const ev = []; r.notes.forEach(n => { if(idx[key(n)] === i){ ev.push([n.s, 1]); ev.push([n.s + n.d, -1]); } }); ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let cur = 0, peak = 1; ev.forEach(e => { cur += e[1]; if(cur > peak) peak = cur; }); p.poly = Math.min(1, 2.2 / Math.sqrt(peak * 1.2)); });
  if(r.drums && r.drums.length) parts.push({id:'drums', name:'Drums', gm:'Drums', prog:-1, fam:'bateria', drive:0, n:r.drums.length, mute:false, solo:false, drums:true,
    cv: cvG(r.drums.map(d => d.cv == null ? 100 / 127 : d.cv)), vol:1, poly:1});
  PARTS = parts; DRUMS_SRC = (r.drums || []).slice(); if(typeof setDrumLevel === 'function') setDrumLevel();
  parts.forEach(p => { ensureInst(instTag(p)); if(typeof tbEnsure === 'function') tbEnsure(p); });   // já começa a baixar o som gravado de cada instrumento
  return n => idx[key(n)];
}
function clearParts(){ PARTS = []; DRUMS_SRC = []; if(typeof setDrumLevel === 'function') setDrumLevel(); renderBand(); }
// a parte toca? (solo ganha de mudo: se alguém está em solo, só os solos tocam)
function partOn(i){ if(i == null || !PARTS[i]) return true; const anySolo = PARTS.some(p => p.solo); return anySolo ? PARTS[i].solo : !PARTS[i].mute; }
// quanto a parte soa: volume do arquivo × o seu controle × polifonia própria
function partGain(part){ return part ? (part.cv == null ? 1 : part.cv) * (part.vol == null ? 1 : part.vol) * (part.poly == null ? 1 : part.poly) : 1; }
function drumLevel(){ const p = PARTS.find(x => x.drums); return p ? (p.cv == null ? 1 : p.cv) * (p.vol == null ? 1 : p.vol) : 1; }
function partOf(n){ return n && n[5] != null ? PARTS[n[5]] : null; }

// troca o som de uma trilha: o programa GM decide família (forma), distorção, gravação e nome do instrumento
function somTroca(p, prog){
  p.prog = prog; p.fam = gmFam(prog); p.drive = GM_DRIVE[prog] != null ? GM_DRIVE[prog] : 0; p.gm = gmName(prog);
  const t = instTag(p); if(t) ensureInst(t); if(typeof tbEnsure === 'function') tbEnsure(p);
  if(typeof TRJ !== 'undefined') TRJ.key = '';   // a constelação refaz as formas
  renderBand(); }
function applyParts(){   // depois de mudar mudo/solo: refiltra notas e bateria
  applyPedal(); if(typeof buildTimeline === 'function') buildTimeline(); if(window.artReady) artClear();
  const di = PARTS.findIndex(p => p.drums); if(di >= 0) setDrums(partOn(di) ? DRUMS_SRC : []);
  renderBand();
}

// ---------- quadro da banda ----------
function renderBand(){
  const box = document.getElementById('band'); if(!box) return;
  const show = new Set(PARTS.map(p => p.gm)).size >= 2 && L.posBanda !== 'off' && !(innerWidth <= 700 || innerHeight <= 500);   // no celular não cabe junto com teclado e bateria (mesma regra do PHONE, que ainda não existe na 1ª chamada)   // só com instrumentos diferentes (piano a duas mãos não vira banda)
  box.style.display = show ? '' : 'none'; if(!show) return;
  const list = document.getElementById('bandList'), anySolo = PARTS.some(p => p.solo);
  list.innerHTML = PARTS.map((p, i) => { const on = partOn(i), pal = L.tema === 'rock' ? PART_COL_ROCK : PART_COL, c = p.drums ? [232,69,30] : pal[i % pal.length];
    const vol = Math.round((p.vol == null ? 1 : p.vol) * 100);
    const tip = p.name + ' · ' + p.gm + (p.prog >= 0 ? ' · instrumento GM ' + (p.prog + 1) : '') + ' · ' + p.n + (p.drums ? ' batidas' : ' notas') + (p.fam === 'guitarra' ? ' · distorção ' + Math.round(p.drive * 100) + '%' : '');
    const sub = p.gm !== p.name ? `<small>${p.gm}</small>` : '';
    const bk = typeof tbEligible === 'function' && tbEligible(p) ? `<select class="bk" data-i="${i}" title="som desta trilha" aria-label="som de ${p.name}">` +
        Object.entries(TB_BANKS).map(([id, b]) => `<option value="${id}"${tbBank(p) === id ? ' selected' : ''} title="${b.tip}">${b.nome}</option>`).join('') +
        `<option value="sint"${tbBank(p) === 'sint' ? ' selected' : ''}>sintético</option></select>` : '';
    const som = p.drums ? '' : `<select class="bk som" data-i="${i}" title="o som desta trilha (muda também a forma no túnel e na constelação)" aria-label="som de ${p.name}">` +
        SOM_OPCOES.concat(SOM_OPCOES.includes(p.prog) ? [] : [p.prog]).map(g => `<option value="${g}"${g === p.prog ? ' selected' : ''}>${GM_NAME_EN[g]}</option>`).join('') + `</select>`;
    const menu = p.menu ? `<span class="menu">${som}${bk}</span>` : '';
    return `<div class="ch${on ? '' : ' off'}${p.hide ? ' oculto' : ''}" title="${tip}"><span class="meter"><i id="mt${i}" style="background:rgb(${c})"></i></span>` +
      `<span class="nm"><b class="nmb" data-i="${i}" title="abrir o menu do instrumento (som e banco)"><span class="pid" style="color:rgb(${c})" title="número deste instrumento na constelação">${i + 1}</span>${p.name}<i class="car">${p.menu ? '▾' : '▸'}</i></b>${sub}${menu}</span>` +
      `<canvas class="mini" id="mini${i}" width="108" height="56" title="o caminho de ${p.name.replace(/"/g, '')} no espaço da música (PC1 × PC2, mesma escala para todos): os últimos 8 s fortes, a história fraquinha · clique para ver grande"></canvas>` +
      `<input type="range" class="fd" min="0" max="150" step="5" value="${vol}" data-i="${i}" title="volume: ${vol}%" aria-label="volume de ${p.name}">` +
      `<button class="led m${p.mute ? ' on' : ''}" data-i="${i}" data-a="mute" title="calar" aria-pressed="${p.mute}">M</button>` +
      `<button class="led s${p.solo ? ' on' : ''}" data-i="${i}" data-a="solo" title="ouvir só esta" aria-pressed="${p.solo}">S</button>` +
      `<button class="led e${p.hide ? '' : ' on'}" data-i="${i}" data-a="hide" title="${p.hide ? 'mostrar' : 'esconder'} este instrumento na constelação (o som continua)" aria-pressed="${!p.hide}">👁</button>` +
      (p.fam === 'guitarra' ? `<button class="led r${partSoar(p) ? ' on' : ''}" data-i="${i}" data-a="soar" title="deixar soar: cada nota continua vibrando por baixo das próximas, como corda solta (até a mesma nota voltar)" aria-pressed="${partSoar(p)}">~</button>` : '<span></span>') + `</div>`; }).join('');
  list.querySelectorAll('button').forEach(b => b.onclick = () => { const p = PARTS[+b.dataset.i];
    if(b.dataset.a === 'soar'){ p.soar = !partSoar(p); renderBand(); return; }   // só muda o som: não precisa refiltrar as notas
    if(b.dataset.a === 'hide'){ p.hide = !p.hide; renderBand(); return; }   // só esconde no desenho da constelação
    p[b.dataset.a] = !p[b.dataset.a]; applyParts(); });
  list.querySelectorAll('input.fd').forEach(r => { r.oninput = () => { const p = PARTS[+r.dataset.i]; p.vol = +r.value / 100; r.title = 'volume: ' + r.value + '%'; if(p.drums && typeof setDrumLevel === 'function') setDrumLevel(); };
    r.onchange = () => r.blur(); });
  list.querySelectorAll('select.bk:not(.som)').forEach(sl => sl.onchange = () => { const p = PARTS[+sl.dataset.i]; p.bank = sl.value; tbEnsure(p); bandSrcLabel(); sl.blur(); });
  list.querySelectorAll('select.som').forEach(sl => sl.onchange = () => { const p = PARTS[+sl.dataset.i]; somTroca(p, +sl.value); sl.blur(); });
  list.querySelectorAll('b.nmb').forEach(b => b.onclick = e => { const p = PARTS[+b.dataset.i]; p.menu = !p.menu; renderBand(); });
  if(typeof vozRow === 'function') vozRow(list);   // voz gravada (voz.js) entra no topo
  if(typeof fretTrkFill === 'function') fretTrkFill();   // braço da guitarra: escolher a trilha
  const all = document.getElementById('bandAll'), none = document.getElementById('bandMuteAll');
  if(all) all.disabled = !(anySolo || PARTS.some(p => p.mute));
  if(none) none.disabled = !anySolo && PARTS.every(p => p.mute);
  bandSrcLabel();
}
// medidor de cada canal: acende quando o instrumento está soando agora (força da nota, caindo depois do ataque)
const METER = {};
function bandMeters(NOW){
  if(typeof trajMinis === 'function') trajMinis(NOW);   // 2D de cada instrumento (trajeto.js)
  const box = document.getElementById('band'); if(!box || box.style.display === 'none' || !PARTS.length) return;
  const lv = {};
  notesIn(NOW - 0.05, NOW + 1e-6).forEach(n => { if(n[1] > NOW || n[1] + n[2] <= NOW || n[5] == null) return; const e = (n[4] == null ? 0.8 : n[4]) * (0.35 + 0.65 * Math.exp(-(NOW - n[1]) * 2.5)); if(e > (lv[n[5]] || 0)) lv[n[5]] = e; });
  const di = PARTS.findIndex(p => p.drums);
  if(di >= 0) drumsIn(NOW - 0.6, NOW + 1e-6).forEach(([m, S, v]) => { const e = v * Math.exp(-(NOW - S) * 60 / st.bpm / 0.12); if(e > (lv[di] || 0)) lv[di] = e; });
  PARTS.forEach((p, i) => { const el = document.getElementById('mt' + i); if(!el) return; const t = partOn(i) ? (lv[i] || 0) : 0, v = Math.max(t, (METER[i] || 0) * 0.86); METER[i] = v;
    el.style.height = Math.round(Math.min(1, v) * 100) + '%'; el.style.opacity = (0.35 + 0.65 * Math.min(1, v)).toFixed(2); });
}
function bindBand(){
  const a = document.getElementById('bandAll'); if(a) a.onclick = () => { PARTS.forEach(p => { p.mute = false; p.solo = false; }); applyParts(); };
  const z = document.getElementById('bandMuteAll'); if(z) z.onclick = () => { PARTS.forEach(p => { p.mute = true; p.solo = false; }); applyParts(); };
}

// ---------- som por família (timbre "sintético") ----------
let DRIVE_BUS = null;
function driveBus(){   // guitarra distorcida: ganho → saturação → corta o agudo áspero
  if(DRIVE_BUS) return DRIVE_BUS;
  const g = ac.createGain(), sh = ac.createWaveShaper(), lp = ac.createBiquadFilter(), out = ac.createGain(), n = 1024, c = new Float32Array(n);
  for(let i = 0; i < n; i++){ const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 6) * 0.8; }
  sh.curve = c; sh.oversample = '2x'; lp.type = 'lowpass'; lp.frequency.value = 3800; g.gain.value = 1; out.gain.value = 0.55;
  g.connect(sh); sh.connect(lp); lp.connect(out); out.connect(master); return DRIVE_BUS = g;
}
// devolve true se tocou com o timbre da família; false = deixa o timbre padrão
function partVoice(part, m, when, durS, vel){
  if(!part || part.drums) return false;
  const f = 440 * Math.pow(2, (m - 69) / 12), v = (0.3 + 0.9 * (vel == null ? 0.8 : vel)) * partGain(part) / Math.max(0.05, polyGain), end = when + durS;
  const env = (g, peak, sus, rel) => { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(peak, when + 0.006); g.gain.setTargetAtTime(peak * sus, when + 0.01, 0.25); g.gain.setTargetAtTime(0, end, rel); };
  if(part.fam === 'guitarra' && part.drive >= 0.4){   // distorcida: duas serras desafinadas na saturação
    const g = ac.createGain(); env(g, 0.18 * v * polyGain, 0.6, 0.06);
    [-6, 6].forEach(dt => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(g); o.start(when); o.stop(end + 0.4); });
    g.connect(driveBus()); return true; }
  if(part.fam === 'guitarra'){   // limpa: dedilhado que morre rápido
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, when); lp.frequency.exponentialRampToValueAtTime(900, when + 0.4);
    env(g, 0.22 * v * polyGain, 0.2, 0.1); o.connect(lp); lp.connect(g); g.connect(master); o.start(when); o.stop(end + 0.5); return true; }
  if(part.fam === 'baixo'){   // baixo: corpo grave e redondo
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.value = 700; env(g, 0.5 * v * polyGain, 0.55, 0.06); o.connect(lp); lp.connect(g); g.connect(master); o.start(when); o.stop(end + 0.4); return true; }
  return false;
}

// ---------- música de exemplo: banda de rock (escrita aqui, sem direito autoral de terceiros) ----------
// os instrumentos entram aos poucos, pra validar o desenho de cada um: guitarra limpa → chimbal → baixo → guitarra com overdrive e
// bateria inteira → solo de guitarra distorcida. Mi menor, Em C G D, 16 compassos.
function bandDemo(){
  const notes = [], drums = [], add = (tr, ch, prog, m, s, d, v) => notes.push({m, s, d, v, ch, tr, prog}), hit = (m, s, v) => drums.push({m, s, v});
  const prog4 = [[40, [52, 59, 64, 67, 71, 67, 64, 59]], [36, [48, 55, 60, 64, 67, 64, 60, 55]], [43, [55, 62, 67, 71, 74, 71, 67, 62]], [38, [50, 57, 62, 66, 69, 66, 62, 57]]];
  for(let bar = 0; bar < 16; bar++){ const o = bar * 4, [root, arp] = prog4[bar % 4];
    if(bar < 12) arp.forEach((m, i) => add(0, 0, 27, m, o + i / 2, 0.9, bar < 4 ? .7 : .55));                                    // guitarra limpa: 1–12
    if(bar >= 4 && bar < 8) for(let i = 0; i < 8; i++){ hit(42, o + i / 2, i % 2 ? .45 : .65); if(i === 0) hit(36, o, .8); }       // chimbal chegando: 5–8
    if(bar >= 6) for(let i = 0; i < 8; i++) add(1, 1, 34, root, o + i / 2, 0.45, i % 2 ? .7 : .85);                               // baixo: 7–16
    if(bar >= 8){ const pc = [root + 12, root + 19, root + 24];                                                                    // overdrive + bateria: 9–16
      [0, .5, 1.5, 2, 2.5, 3.5].forEach((b, i) => pc.forEach(m => add(2, 2, 29, m, o + b, i === 2 || i === 5 ? .45 : .4, i === 0 ? .95 : .8)));
      if(bar === 8 || bar === 12) hit(49, o, .95);
      for(let i = 0; i < 8; i++){ const s = o + i / 2; if((bar === 8 || bar === 12) && i === 0) continue; if(bar === 11 && i >= 4) break; hit(42, s, i % 2 ? .5 : .75); }
      hit(36, o, .95); hit(36, o + 2, .9); hit(36, o + 2.5, .7); hit(38, o + 1, .9);
      if(bar === 11) [[48, 2], [48, 2.25], [45, 2.5], [45, 2.75], [43, 3], [41, 3.25], [41, 3.5], [38, 3.75]].forEach(([m, b]) => hit(m, o + b, .85)); else hit(38, o + 3, .9); }
  }
  // solo (compassos 13–16): pentatônica de mi menor, guitarra distorcida
  const solo = [[76,0,.5],[74,.5,.5],[71,1,.5],[74,1.5,.25],[76,1.75,1.25],[79,3,1],
                [81,4,.5],[79,4.5,.25],[76,4.75,.25],[74,5,.5],[76,5.5,.5],[71,6,2],
                [74,8,.25],[76,8.25,.25],[79,8.5,.5],[81,9,.5],[83,9.5,.5],[86,10,1.5],[83,11.5,.5],
                [81,12,.25],[79,12.25,.25],[76,12.5,.25],[74,12.75,.25],[71,13,.5],[69,13.5,.5],[67,14,.5],[64,14.5,1.5]];
  solo.forEach(([m, b, d]) => add(3, 3, 30, m, 48 + b, d, .9));
  return {notes: notes.sort((a, b) => a.s - b.s || a.m - b.m), drums: drums.sort((a, b) => a.s - b.s || a.m - b.m), bpm: 112, beatsPerBar: 4, length: 64,
    names: {0:'Clean Guitar', 1:'Bass', 2:'Rhythm Guitar (overdrive)', 3:'Lead Guitar (distortion)'}};
}

// ---------- som gravado por instrumento (FluidR3 GM, CC BY 3.0) ----------
// uma nota a cada 3 semitons; as do meio saem da vizinha afinada. Só carrega o instrumento que a música usa.
// tag: [arquivo, nota mais grave, mais aguda, ganho (os trechos vêm baixos: pico −14 a −18 dB)]
const INST_DIR = 'tunel/banda/';
// ganhos calibrados medindo a saída: acorde de 3 notas da guitarra distorcida ≈ bumbo; nota do baixo ≈ 2/3 do bumbo; limpa um pouco abaixo
const INST_SET = {gclean:[40, 88, 3.8], gdrive:[40, 88, 4.8], gdist:[40, 88, 4.8], bpick:[28, 67, 6.9], bfinger:[28, 67, 6.9]};
const PROG_INST = {24:'gclean', 25:'gclean', 26:'gclean', 27:'gclean', 28:'gclean', 29:'gdrive', 30:'gdist', 31:'gdist', 32:'bfinger', 33:'bfinger', 34:'bpick', 35:'bfinger', 36:'bfinger', 37:'bfinger'};
const INST = {};   // tag → {state: loading | fetched | decoding | ok | fail, raw:{}, buf:{}}
function instTag(part){ return part && PROG_INST[part.prog]; }
function ensureInst(tag){
  if(!tag) return; let s = INST[tag];
  if(!s){ s = INST[tag] = {state:'loading', raw:{}, buf:{}}; const [lo, hi] = INST_SET[tag], ms = []; for(let m = lo; m <= hi; m += 3) ms.push(m);
    Promise.all(ms.map(m => fetch(INST_DIR + tag + '_' + m + '.mp3').then(r => { if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => { s.raw[m] = b; })))
      .then(() => { s.state = 'fetched'; decodeInst(tag); }).catch(() => { s.state = 'fail'; bandSrcLabel(); }); }
  else if(s.state === 'fetched') decodeInst(tag);
  bandSrcLabel();
}
function decodeInst(tag){
  const s = INST[tag]; if(!ac || !s || s.state !== 'fetched') return; s.state = 'decoding';
  const sus = INST_SUSTAIN.has(tag) && typeof tbPrepLoop === 'function';   // overdrive/distorção não morrem: o trecho estável repete em laço
  Promise.all(Object.keys(s.raw).map(m => ac.decodeAudioData(s.raw[m]).then(b => { b.loopPts = sus ? tbPrepLoop(b) : null; s.buf[m] = b; })))
    .then(() => { s.state = 'ok'; s.raw = {}; bandSrcLabel(); }).catch(() => { s.state = 'fail'; bandSrcLabel(); });
}
function bandSrcLabel(){ const el = document.getElementById('bandSrc'); if(!el) return;
  const tags = [...new Set(PARTS.map(instTag).filter(Boolean))];
  const st_ = tags.map(t => INST[t] ? INST[t].state : 'idle').concat(typeof tbState === 'function' ? tbState() : []);
  el.textContent = !st_.length ? '' : st_.every(x => x === 'ok') ? 'som gravado' : st_.some(x => x === 'fail') ? 'parte sintetizada' : st_.some(x => x === 'loading' || x === 'decoding') ? 'carregando…' : '';   // baixado e esperando o ▶: sem aviso
  const tc = typeof tbCredits === 'function' ? tbCredits() : '';
  el.title = [tags.length ? 'guitarras e baixo: FluidR3 GM (Frank Wen), CC BY 3.0' : '', tc ? 'outros instrumentos: ' + tc + ' — via midi-js-soundfonts (Benjamin Gleitzman)' : ''].filter(Boolean).join(' · '); }
// toca a nota com o trecho gravado; false = não tem (usa o timbre padrão)
function instSample(part, m, when, durS, vel){
  const tag = instTag(part); if(!tag) return false; const s = INST[tag];
  if(!s || s.state !== 'ok'){ ensureInst(tag); return false; }
  const [lo, hi, gain] = INST_SET[tag], base = Math.max(lo, Math.min(hi, lo + Math.round((m - lo) / 3) * 3)), buf = s.buf[base]; if(!buf) return false;
  const src = ac.createBufferSource(), g = ac.createGain(), v = vel == null ? 0.8 : vel, end = when + Math.max(0.08, durS);
  src.buffer = buf; src.playbackRate.value = Math.pow(2, (m - base) / 12);
  if(buf.loopPts && durS > buf.loopPts[1] - 0.2){ src.loop = true; src.loopStart = buf.loopPts[0]; src.loopEnd = buf.loopPts[1]; }   // acorde longo: não corta no fim da gravação (~3,1 s)
  g.gain.setValueAtTime(gain * (0.25 + 0.75 * v) * partGain(part), when);
  src.connect(g); g.connect(master); src.start(when);
  if(part.fam === 'guitarra' && partSoar(part)){ g.gain.setTargetAtTime(0, end + SOAR_S, 0.3); src.stop(end + SOAR_S + 1.5); ringAdd(part, m, when, end + SOAR_S + 1, g); }   // deixar soar: a corda continua vibrando
  else { g.gain.setTargetAtTime(0, end, 0.06); src.stop(end + 0.5); }   // soa até a nota acabar e solta
  return true;
}
// ---------- deixar soar (guitarras) ----------
// num MIDI o arpejo costuma vir escrito nota a nota (cada uma acaba quando a próxima começa); no instrumento as cordas continuam
// vibrando por baixo. com "deixar soar", cada nota segue soando até SOAR_S depois do fim escrito, e para antes se:
// a mesma nota é tocada de novo (a corda é a mesma) ou se já há 6 soando (a guitarra tem 6 cordas: a mais antiga cala).
const INST_SUSTAIN = new Set(['gdrive', 'gdist']);
const SOAR_S = 1.6, SOAR_CORDAS = 6;
function partSoar(part){ return part.soar != null ? part.soar : part.fam === 'guitarra' && part.drive < 0.4; }   // padrão: limpa e violão soam; distorcida (riff abafado) não
const RING = new Map();   // parte → [{m, t, fim, g}] notas ainda vibrando
function ringCut(r, when){ try { r.g.gain.cancelScheduledValues(when); r.g.gain.setTargetAtTime(0, when, 0.03); } catch(e){} }
function ringAdd(part, m, when, fim, g){
  let a = RING.get(part); if(!a){ a = []; RING.set(part, a); }
  a = a.filter(r => r.fim > when);   // as que já calaram saem da conta
  a.filter(r => r.m === m && r.t < when).forEach(r => ringCut(r, when));
  a = a.filter(r => !(r.m === m && r.t < when));
  while(a.length >= SOAR_CORDAS){ ringCut(a.shift(), when); }
  a.push({m, t: when, fim, g}); RING.set(part, a);
}

// ── desenho de cada instrumento no túnel ───────────────────────────────────────────
// o timbre molda o fio: guitarra limpa = fio liso e fino; overdrive/distorção = raio em zigue-zague com galhos
// (quanto mais distorção, mais pontas e galhos; a parte que soa agora crepita, o passado fica congelado);
// baixo = onda grossa e lenta (mais grave, ondula mais devagar), que vai assentando enquanto a nota soa.


// baixo: desloca os pontos (já na tela) numa onda perpendicular ao fio
function bassWave(w, HW){
  const N = w.pts.length; if(N < 3) return;
  const cyc = 0.5 * Math.pow(2, (w.m - 28) / 12);   // ondas por tempo: mi grave (E1) meia onda, uma oitava acima o dobro
  let nx = 0, ny = -1; const out = [];
  for(let i = 0; i < N; i++){
    const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if(l > 1e-6 && isFinite(l)){ nx = -dy / l; ny = dx / l; }
    const t = w.ts[i] - w.s, amp = HW[i] * 2.4 * (0.35 + 0.65 * Math.exp(-t * 1.2)), o = amp * Math.sin(2 * Math.PI * cyc * t), p = w.pts[i];
    out.push([p[0] + nx * o, p[1] + ny * o, p[2]]);
  }
  w.pts = out;
}

// baixo + bumbo no mesmo instante: os dois pulsam juntos (o encaixe da cozinha)
function bassKickPulse(ctx, w, NOW, SC){
  const age = NOW - w.s; if(age < 0 || age > 0.6 || !w.pts.length || !isFinite(w.pts[0][0]) || w.ts[0] > w.s + 1e-6) return;
  if(!drumsIn(w.s - 0.07, w.s + 0.07).some(h => h[0] === 35 || h[0] === 36)) return;
  const k = 1 - age / 0.6, p = w.pts[0], R = (10 + 26 * (1 - k)) * SC / 0.7, c = mix(COL[w.m % 12], [232, 69, 30], 0.5);
  const G = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); G.addColorStop(0, rgba(c, 0.55 * k)); G.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = G; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, 6.283); ctx.fill();
}

// guitarra com distorção: raio por cima do fio. A = brilho por ponto, NX/NY = normal na tela
function drawBolt(ctx, w, HW, NX, NY, A, drv, NOW, SC){
  const N = w.pts.length; if(N < 2) return;
  const px = SC / 0.7, tick = Math.floor(performance.now() / 55), base = w.s * 31.7 + w.m * 7.13;
  const crackle = i => w.live && w.ts[i] > NOW - 0.35;   // o trecho que está soando crepita
  // raio = um passeio aleatório (serpenteia em curvas grandes) + quinas pequenas por cima; pula pontos pra os trechos ficarem retos e longos
  const P = [], step = Math.max(1, Math.round(N / Math.max(3, (w.ts[N - 1] - w.ts[0]) * 12))); let walk = 0;
  for(let i = 0; i < N; i += step){ const p = w.pts[i]; if(!isFinite(p[0])){ P.push(null); walk = 0; continue; }
    const sd = base + i * 1.37 + (crackle(i) ? tick * 0.913 : 0), J = HW[i] * (0.7 + 1.6 * drv) * 0.4;   // −60% (pedido): zigue-zague contido
    walk = walk * 0.5 + (cymH(sd) - 0.5) * 2 * J; const jag = (cymH(sd + 0.29) - 0.5) * J * 0.4;
    P.push([p[0] + NX[i] * (walk + jag), p[1] + NY[i] * (walk + jag), A[i]]); }
  { const p = w.pts[N - 1]; if(isFinite(p[0]) && (N - 1) % step) P.push([p[0], p[1], A[N - 1]]); }
  const white = mix(COL[w.m % 12], [255, 255, 255], 0.65);
  const stroke = (pts, wid, glowK) => { for(let i = 1; i < pts.length; i++){ const a = pts[i - 1], b = pts[i]; if(!a || !b) continue; const al = Math.min(1, (a[2] + b[2]) / 2);
      if(al < 0.03) continue;
      ctx.lineWidth = wid * 3.2; ctx.strokeStyle = col(w.m, al * 0.16 * glowK); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.lineWidth = wid; ctx.strokeStyle = rgba(white, al); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } };
  ctx.lineCap = 'round'; ctx.lineJoin = 'miter';
  stroke(P, (0.6 + 0.9 * drv) * px, 1);
  // galhos: saem do raio pra fora em ângulo, curtos e mais finos
  const beats = w.ts[N - 1] - w.ts[0], nb = Math.round(drv * drv * (1 + beats * 4));
  for(let k = 0; k < nb; k++){
    const sd = base + k * 5.3 + (w.live ? tick * 0.37 : 0), i = Math.max(0, Math.min(P.length - 2, Math.floor(cymH(sd) * (P.length - 1)))), a = P[i], b = P[i + 1]; if(!a || !b) continue;
    let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const side = cymH(sd + 1.1) < 0.5 ? -1 : 1, rot = side * (0.5 + 0.6 * cymH(sd + 2.2)), L = HW[Math.min(N - 1, i * step)] * (2 + 3.5 * drv) * 0.4 * (0.5 + cymH(sd + 3.3));
    let dx = tx * Math.cos(rot) - ty * Math.sin(rot), dy = tx * Math.sin(rot) + ty * Math.cos(rot); const br = [[a[0], a[1], a[2] * 0.8]];
    for(let j = 1; j <= 3; j++){ const last = br[j - 1], jit = (cymH(sd + j * 4.4) - 0.5) * 0.9; const ddx = dx * Math.cos(jit) - dy * Math.sin(jit), ddy = dx * Math.sin(jit) + dy * Math.cos(jit);
      br.push([last[0] + ddx * L / 3, last[1] + ddy * L / 3, a[2] * 0.8 * (1 - j / 4)]); }
    stroke(br, (0.35 + 0.5 * drv) * px, 0.6);
  }
}

// ── acorde em choque: guitarra com distorção ───────────────────────────────────────
// no piano e no violão o acorde é um polígono calmo; na guitarra distorcida as notas "encostam e dão choque":
// cada aresta vira um arco elétrico que treme e pisca, com faísca nas pontas; com distorção alta, um arco ocasional
// atravessa o acorde por dentro; no ataque a descarga é mais forte.
function shockArc(ctx, a, b, drv, seed, px, c, boost){
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if(!(L > 2)) return;
  const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, n = Math.max(6, Math.min(18, Math.round(L / 9)));
  const P = [[a[0], a[1]]]; let walk = 0;
  for(let i = 1; i < n; i++){ const t = i / n, env = Math.sin(Math.PI * t);   // as pontas presas nas notas, o meio pula
    walk = walk * 0.45 + (cymH(seed + i * 2.71) - 0.5) * 2; const o = walk * L * (0.07 + 0.13 * drv) * env * 0.4;
    P.push([a[0] + (b[0] - a[0]) * t + nx * o, a[1] + (b[1] - a[1]) * t + ny * o]); }
  P.push([b[0], b[1]]);
  const white = mix(c, [255, 255, 255], 0.7), path = () => { ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); };
  ctx.lineJoin = 'miter'; ctx.lineCap = 'round';
  path(); ctx.strokeStyle = rgba(c, 0.22 * boost); ctx.lineWidth = (3 + 4 * drv) * px * boost; ctx.stroke();      // halo
  path(); ctx.strokeStyle = rgba(white, Math.min(1, 0.85 * boost)); ctx.lineWidth = (0.7 + 0.8 * drv) * px * Math.min(1.8, boost); ctx.stroke();   // núcleo
  if(drv > 0.5){ const i = 1 + Math.floor(cymH(seed + 9.1) * (n - 1)), q = P[i], d = (cymH(seed + 3.3) < 0.5 ? -1 : 1) * L * 0.18;   // galhinho
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + nx * d + (cymH(seed + 4.4) - 0.5) * L * 0.12, q[1] + ny * d + (cymH(seed + 5.5) - 0.5) * L * 0.12);
    ctx.strokeStyle = rgba(white, 0.6 * boost); ctx.lineWidth = 0.6 * px; ctx.stroke(); }
}
// lp = pontos das notas vivas na tela (na ordem do polígono), drv[i] = distorção da guitarra da nota i (0 = não é guitarra distorcida)
function chordShock(ctx, lp, drv, live, NOW, SC, c, dash){
  const n = lp.length, px = SC / 0.7, tick = Math.floor(performance.now() / 50);
  const lastHit = Math.max(...live.map((x, i) => drv[i] > 0 ? x[1] : -1e9)), age = (NOW - lastHit) * 60 / st.bpm;   // ataque mais recente das guitarras (s)
  const boost = 1 + 1.4 * Math.exp(-age / 0.12);
  if(age > 0.3){   // passou o golpe: volta o polígono calmo
    ctx.setLineDash(dash); ctx.strokeStyle = rgba(c, 0.95); ctx.lineWidth = 1.8; ctx.beginPath(); lp.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]); return; }
  for(let i = 0; i < n; i++){ const j = (i + 1) % n; if(n === 2 && i === 1) break; const a = lp[i], b = lp[j];
    if(!isFinite(a[0] + b[0])) continue;
    if(drv[i] > 0 && drv[j] > 0) shockArc(ctx, a, b, Math.min(drv[i], drv[j]), i * 17.3 + tick * 0.731, px, c, boost);
    else { ctx.setLineDash(dash); ctx.strokeStyle = rgba(c, 0.95); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]); } }
  const dmax = Math.max(...drv);
  if(n >= 3 && dmax >= 0.8 && cymH(Math.floor(performance.now() / 140) * 1.7) < 0.6){   // arco atravessando o acorde
    const t2 = Math.floor(performance.now() / 140), i = Math.floor(cymH(t2 * 2.3) * n), j = (i + 2 + Math.floor(cymH(t2 * 3.1) * Math.max(1, n - 3))) % n;
    if(drv[i] > 0 && drv[j] > 0 && isFinite(lp[i][0] + lp[j][0])) shockArc(ctx, lp[i], lp[j], dmax, t2 * 5.9, px, c, boost * 0.8); }
  lp.forEach((q, i) => { if(!(drv[i] > 0) || !isFinite(q[0])) return;   // faísca nas pontas
    for(let k = 0; k < 3; k++){ const an = cymH(i * 7.7 + k * 3.1 + tick * 0.53) * 6.283, r = (3 + 6 * cymH(i * 1.9 + k + tick * 0.29)) * px * boost;
      ctx.strokeStyle = rgba([255, 250, 230], 0.7); ctx.lineWidth = 0.7 * px; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(an) * r, q[1] + Math.sin(an) * r); ctx.stroke(); } });
}

// ── guitarra distorcida: raio é o agora, o rastro é áspero ───────────────────────────
// o fio que fica pra trás é calmo e legível, com a borda serrilhada (mais distorção, mais áspera);
// o raio só existe no presente: uma descarga curta no ataque (~0,25 s) e, nas notas longas, crepitando na ponta enquanto sustentam.
function roughEdge(ctx, w, HW, NX, NY, A, drv, SC){
  const N = w.pts.length; if(N < 2) return; const px = SC / 0.7, base = w.s * 31.7 + w.m * 7.13;
  ctx.lineWidth = 0.6 * px; ctx.lineJoin = 'miter';
  [-1, 1].forEach(side => { let prev = null;
    for(let i = 0; i < N; i++){ const p = w.pts[i]; if(!isFinite(p[0])){ prev = null; continue; }
      const sub = i < N - 1 ? 2 : 1;   // um ponto extra entre dois: dá o serrilhado fino
      for(let k = 0; k < sub; k++){ const q = k ? w.pts[i + 1] : p; if(!q || !isFinite(q[0])) continue;
        const x = k ? (p[0] + q[0]) / 2 : p[0], y = k ? (p[1] + q[1]) / 2 : p[1], h = HW[i] * (1 + 0.9 * drv * (cymH(base + side * 3.7 + i * 1.91 + k * 0.53) - 0.3));
        const cur = [x + NX[i] * side * h, y + NY[i] * side * h];
        if(prev && A[i] > 0.03){ ctx.strokeStyle = col(w.m, A[i] * 0.5); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.stroke(); }
        prev = cur; } } });
}
function guitarNow(ctx, w, HW, NX, NY, A, drv, NOW, SC){
  const N = w.pts.length; if(N < 2) return; const bps = st.bpm / 60, atkS = (NOW - w.s) / bps, px = SC / 0.7;
  const slice = i0 => ({w:{...w, pts:w.pts.slice(i0), ts:w.ts.slice(i0)}, HW:HW.slice(i0), NX:NX.slice(i0), NY:NY.slice(i0), A:A.slice(i0)});
  if(atkS < 0.25 && w.ts[0] <= w.s + 1e-6){   // ataque: descarga que estala e some
    const k = 1 - atkS / 0.25, tick = Math.floor(performance.now() / 45), head = w.pts[N - 1]; if(!isFinite(head[0])) return;
    drawBolt(ctx, w, HW, NX, NY, A.map(a => Math.min(1, a * (1 + k))), drv, NOW, SC);
    const white = mix(COL[w.m % 12], [255, 255, 255], 0.7), nb = 2 + Math.round(3 * drv);
    for(let b = 0; b < nb; b++){ const sd = w.s * 13.1 + b * 7.7 + tick * 0.41, an = cymH(sd) * 6.283, L = HW[N - 1] * (3 + 5 * drv) * 0.4 * (0.5 + cymH(sd + 1.3)) * (0.6 + 0.4 * k);
      let x = head[0], y = head[1]; ctx.beginPath(); ctx.moveTo(x, y);
      for(let j = 1; j <= 4; j++){ const a2 = an + (cymH(sd + j * 2.9) - 0.5) * 1.1; x += Math.cos(a2) * L / 4; y += Math.sin(a2) * L / 4; ctx.lineTo(x, y); }
      ctx.strokeStyle = rgba(white, 0.9 * k); ctx.lineWidth = (0.6 + 0.8 * drv) * px * (0.5 + k); ctx.stroke(); }
    return; }
  if(w.live && w.d >= 1 && atkS >= 0.1){   // nota longa sustentando: crepita na ponta (o último meio tempo)
    let i0 = N - 1; while(i0 > 0 && w.ts[i0 - 1] >= NOW - 0.5) i0--;
    if(N - i0 >= 2){ const s = slice(i0); drawBolt(ctx, s.w, s.HW, s.NX, s.NY, s.A, drv * 0.8, NOW, SC); } }
}

// ── voz: véu de respiração ───────────────────────────────────────────────────────
// a voz é o único instrumento feito de ar: fita translúcida sem núcleo duro, vibrato nas notas longas,
// deslizando de uma nota pra outra dentro da frase (portamento) e um sopro de luz no começo de cada frase (a inspiração).
const VOX_VIB_HZ = 5.5;
function vocalVibrato(w, HW){
  const N = w.pts.length; if(N < 3) return; const cpb = VOX_VIB_HZ * 60 / st.bpm;   // ondas por tempo
  let nx = 0, ny = -1; const out = [];
  for(let i = 0; i < N; i++){ const a = w.pts[Math.max(0, i - 1)], b = w.pts[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if(l > 1e-6 && isFinite(l)){ nx = -dy / l; ny = dx / l; }
    const t = w.ts[i] - w.s, ramp = Math.max(0, Math.min(1, (t - 0.35) / 0.5)), o = HW[i] * 0.8 * ramp * Math.sin(2 * Math.PI * cpb * t), p = w.pts[i];   // o vibrato entra depois do ataque
    out.push([p[0] + nx * o, p[1] + ny * o, p[2]]); }
  w.pts = out;
}
// sopro no começo da frase: brilho macio que se abre e some (~0,45 s)
function vocalBreath(ctx, q, m, ageS, SC){
  if(ageS < 0 || ageS > 0.45 || !isFinite(q[0])) return; const k = ageS / 0.45, R = (10 + 30 * k) * SC / 0.7;
  const G = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); G.addColorStop(0, col(m, 0.35 * (1 - k))); G.addColorStop(1, col(m, 0));
  ctx.fillStyle = G; ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, 6.283); ctx.fill();
}
// som: um "ah" feito pelas vogais (formantes) sobre uma serra, com vibrato que entra depois do ataque
function vocalVoice(part, m, when, durS, vel){
  const f = 440 * Math.pow(2, (m - 69) / 12), v = (0.3 + 0.9 * (vel == null ? 0.8 : vel)) * partGain(part), end = when + Math.max(0.12, durS);
  const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), mixG = ac.createGain(), env = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = f; lfo.frequency.value = VOX_VIB_HZ;
  lg.gain.setValueAtTime(0, when); lg.gain.linearRampToValueAtTime(f * 0.012, when + 0.45); lfo.connect(lg); lg.connect(o.frequency);
  [[730, 8, 1], [1090, 10, 0.5], [2440, 12, 0.22]].forEach(([fr, q, g]) => { const bp = ac.createBiquadFilter(), gg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; gg.gain.value = g; o.connect(bp); bp.connect(gg); gg.connect(mixG); });
  env.gain.setValueAtTime(0, when); env.gain.linearRampToValueAtTime(0.9 * v, when + 0.07); env.gain.setTargetAtTime(0.75 * v, when + 0.07, 0.3); env.gain.setTargetAtTime(0, end, 0.12);
  mixG.connect(env); env.connect(master); o.start(when); lfo.start(when); o.stop(end + 0.8); lfo.stop(end + 0.8);
  return true;
}
