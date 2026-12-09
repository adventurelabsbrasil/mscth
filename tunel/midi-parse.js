// leitor mínimo de Standard MIDI File (formato 0 e 1), sem dependências.
// devolve { notes: [{m, s, d, v, ch, tr, prog}] em tempos (semínimas), drums: [{m, s, v}] (canal 10), bpm, beatsPerBar, length, names, tempos }
// prog = instrumento General MIDI (0–127) do canal na hora da nota (program change); names[tr] = nome da trilha, se o arquivo tiver
// cv = volume do canal na hora da nota (controle 7 × expressão 11, 0–1; GM começa em 100/127): a mixagem que o transcritor fez
// andamento: o app toca num andamento só (bpm). Se o arquivo muda de andamento, os tempos s/d são convertidos pelo mapa de
// andamentos para semínimas NO ANDAMENTO INICIAL — o som sai no tempo real do arquivo (ritardando, trechos mais rápidos);
// a grade de compassos continua contada no andamento inicial. tempos = [{s, bpm}] lista as mudanças, em semínimas já convertidas.
// pedal: o pedal de sustentação (CC64) segura as notas como no piano — a nota soltada com o pedal abaixado dura até o pedal
// subir (ou até a mesma tecla ser tocada de novo).
function parseMidi(buf){
  const b = new Uint8Array(buf); let p = 0;
  const u32 = () => { const v = (b[p]<<24 | b[p+1]<<16 | b[p+2]<<8 | b[p+3]) >>> 0; p += 4; return v; };
  const u16 = () => { const v = b[p]<<8 | b[p+1]; p += 2; return v; };
  const str = n => { let s = ''; for(let i=0;i<n;i++) s += String.fromCharCode(b[p+i]); p += n; return s; };
  const vlq = () => { let v = 0, c; do { c = b[p++]; v = (v << 7) | (c & 0x7f); } while(c & 0x80); return v; };
  if(b.length < 14 || str(4) !== 'MThd') throw new Error('não é um arquivo MIDI (cabeçalho MThd ausente)');
  const hl = u32();
  if(hl < 6 || 8 + hl > b.length) throw new Error('cabeçalho MIDI truncado');
  const fmt = u16(), ntr = u16(), div = u16(); p += hl - 6;
  if(div & 0x8000) throw new Error('MIDI com tempo SMPTE não suportado');
  if(div === 0) throw new Error('MIDI inválido: divisão de tempo igual a zero');
  // notas e batidas guardam o tick cru (t0, t1); a conversão pra semínimas vem no fim, quando o mapa de andamentos está completo
  const rawNotes = [], rawDrums = [], tempoEv = [], names = {}, prog = new Array(16).fill(0), cc7 = new Array(16).fill(100), cc11 = new Array(16).fill(127); let beatsPerBar = 4;
  const bendR = new Array(16).fill(2), rpnM = new Array(16).fill(127), rpnL = new Array(16).fill(127), bendEv = [];   // pitch-bend: extensão por canal (RPN 0; padrão ±2 semitons)
  for(let t = 0; t < ntr && p < b.length; t++){
    if(p + 8 > b.length || str(4) !== 'MTrk'){ throw new Error('trilha inválida'); }
    const len = u32(), end = Math.min(p + len, b.length); let tick = 0, run = 0; const open = {};   // trilha que declara mais bytes do que o arquivo tem: lê até onde existe
    const pedal = new Array(16).fill(false), held = {};   // held[ch] = notas soltas com o pedal abaixado, esperando o pedal subir
    const close = (n, at) => { n.t1 = at; rawNotes.push(n); };
    const releaseHeld = (ch, at, key) => { const h = held[ch]; if(!h) return;
      for(let i = h.length - 1; i >= 0; i--) if(key == null || h[i].key === key){ close(h[i], at); h.splice(i, 1); } };
    while(p < end){
      tick += vlq();
      let st = b[p];
      if(st & 0x80) p++; else st = run;              // running status
      const type = st & 0xf0, ch = st & 0x0f;
      if(st === 0xff){
        const mt = b[p++], ml = vlq();
        if(mt === 0x51 && ml >= 3){ const us = b[p]<<16 | b[p+1]<<8 | b[p+2]; if(us > 0) tempoEv.push({ tick, us }); }
        if(mt === 0x58) beatsPerBar = b[p] * 4 / Math.pow(2, b[p+1]);
        if(mt === 0x03 && ml){ let nm = ''; for(let i = 0; i < ml; i++) nm += String.fromCharCode(b[p+i]); nm = nm.replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim(); if(nm) names[t] = nm; }   // nome da trilha
        p += ml;
      } else if(st === 0xf0 || st === 0xf7){ const sl = vlq(); p += sl; }   // SysEx: vlq() já avança p, então o tamanho é somado depois
      else {
        run = st;
        const d1 = b[p++], d2 = (type === 0xc0 || type === 0xd0) ? 0 : b[p++];
        const key = ch + ':' + d1;
        if(type === 0xc0) prog[ch] = d1;   // troca de instrumento do canal
        if(type === 0xe0) bendEv.push({ ch, tick, st: ((d2 << 7 | d1) - 8192) / 8192 * bendR[ch] });
        if(type === 0xb0){
          if(d1 === 7) cc7[ch] = d2; else if(d1 === 11) cc11[ch] = d2;   // volume e expressão do canal
          else if(d1 === 101) rpnM[ch] = d2; else if(d1 === 100) rpnL[ch] = d2; else if(d1 === 6 && rpnM[ch] === 0 && rpnL[ch] === 0) bendR[ch] = d2;
          else if(d1 === 64){ const down = d2 >= 64; if(pedal[ch] && !down) releaseHeld(ch, tick); pedal[ch] = down; }   // pedal de sustentação
        }
        const cv = (cc7[ch] / 127) * (cc11[ch] / 127);
        if(type === 0x90 && d2 > 0 && ch === 9){ rawDrums.push({ m: d1, t0: tick, v: d2/127, cv }); }   // bateria: vale o ataque (muitos arquivos nem mandam note-off)
        else if(type === 0x90 && d2 > 0){ releaseHeld(ch, tick, key); (open[key] = open[key] || []).push({ key, m: d1, t0: tick, v: d2/127, ch, tr: t, prog: prog[ch], cv }); }   // re-ataque fecha a nota que o pedal segurava
        else if(type === 0x80 || (type === 0x90 && d2 === 0)){
          const q = open[key]; if(q && q.length){ const n = q.shift();
            if(ch !== 9){ if(pedal[ch]) (held[ch] = held[ch] || []).push(n); else close(n, tick); } }
        }
      }
    }
    Object.keys(held).forEach(ch => releaseHeld(+ch, tick));   // pedal nunca subiu: a nota vai até o fim da trilha
    p = end;
  }
  // mapa de andamentos: tick → segundos (antes do primeiro evento vale o padrão do formato, 120 bpm) → semínimas no andamento inicial
  tempoEv.sort((x, y) => x.tick - y.tick);
  const bpm0 = tempoEv.length ? 60000000 / tempoEv[0].us : 120;   // como antes: o andamento do arquivo é o primeiro que ele declara
  const segs = [{ tick: 0, us: 500000, sec: 0 }];
  tempoEv.forEach(e => { const g = segs[segs.length - 1];
    const sec = g.sec + (e.tick - g.tick) * g.us / 1e6 / div;
    if(e.tick === g.tick){ g.us = e.us; } else segs.push({ tick: e.tick, us: e.us, sec }); });
  const beats = tick => { let i = segs.length - 1; while(i > 0 && segs[i].tick > tick) i--; const g = segs[i];
    return (g.sec + (tick - g.tick) * g.us / 1e6 / div) * bpm0 / 60; };
  // andamento constante (o caso comum): conta direta, idêntica à de sempre
  const constant = segs.length === 1 && (tempoEv.length === 0 || tempoEv[0].tick === 0);
  const toS = constant ? (tick => tick / div) : beats;
  const notes = rawNotes.map(n => ({ m: n.m, s: toS(n.t0), d: Math.max(0.05, constant ? (n.t1 - n.t0) / div : beats(n.t1) - beats(n.t0)), v: n.v, ch: n.ch, tr: n.tr, prog: n.prog, cv: n.cv }));
  // curva de bend de cada nota: [[tempos desde o início da nota, semitons]] — o valor no ataque e cada mudança enquanto ela soa
  const bch = {}; bendEv.forEach(e => (bch[e.ch] = bch[e.ch] || []).push(e)); Object.values(bch).forEach(l => l.sort((x, y) => x.tick - y.tick));
  rawNotes.forEach((n, k) => { const E = bch[n.ch]; if(!E) return;
    let lo = 0, hi = E.length; while(lo < hi){ const md = (lo + hi) >> 1; if(E[md].tick <= n.t0) lo = md + 1; else hi = md; }
    const s0 = toS(n.t0), pts = [[0, lo > 0 ? E[lo - 1].st : 0]];
    for(let j = lo; j < E.length && E[j].tick < n.t1; j++) pts.push([Math.round((toS(E[j].tick) - s0) * 1e4) / 1e4, Math.round(E[j].st * 1e4) / 1e4]);
    if(pts.some(q => Math.abs(q[1]) > 1e-3)) notes[k].bend = pts; });
  const drums = rawDrums.map(n => ({ m: n.m, s: toS(n.t0), v: n.v, cv: n.cv }));
  const tempos = segs.map(g => ({ s: toS(g.tick), bpm: Math.round(60000000 / g.us * 100) / 100 }));
  notes.sort((x, y) => x.s - y.s || x.m - y.m);
  drums.sort((x, y) => x.s - y.s || x.m - y.m);
  const last = Math.max(notes.reduce((mx, n) => Math.max(mx, n.s + n.d), 0), drums.reduce((mx, n) => Math.max(mx, n.s + 0.25), 0));
  return { notes, drums, bpm: Math.round(bpm0), beatsPerBar, length: Math.ceil(last / beatsPerBar) * beatsPerBar, format: fmt, names, tempos };
}
if(typeof module !== 'undefined') module.exports = { parseMidi };
