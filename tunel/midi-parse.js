// leitor mínimo de Standard MIDI File (formato 0 e 1), sem dependências.
// devolve { notes: [{m, s, d, v, ch, tr, prog}] em tempos (semínimas), drums: [{m, s, v}] (canal 10), bpm, beatsPerBar, length, names }
// prog = instrumento General MIDI (0–127) do canal na hora da nota (program change); names[tr] = nome da trilha, se o arquivo tiver
// cv = volume do canal na hora da nota (controle 7 × expressão 11, 0–1; GM começa em 100/127): a mixagem que o transcritor fez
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
  const notes = [], drums = [], names = {}, prog = new Array(16).fill(0), cc7 = new Array(16).fill(100), cc11 = new Array(16).fill(127); let bpm = null, beatsPerBar = 4;
  for(let t = 0; t < ntr && p < b.length; t++){
    if(p + 8 > b.length || str(4) !== 'MTrk'){ throw new Error('trilha inválida'); }
    const len = u32(), end = Math.min(p + len, b.length); let tick = 0, run = 0; const open = {};   // trilha que declara mais bytes do que o arquivo tem: lê até onde existe
    while(p < end){
      tick += vlq();
      let st = b[p];
      if(st & 0x80) p++; else st = run;              // running status
      const type = st & 0xf0, ch = st & 0x0f;
      if(st === 0xff){
        const mt = b[p++], ml = vlq();
        if(mt === 0x51 && bpm === null) bpm = 60000000 / (b[p]<<16 | b[p+1]<<8 | b[p+2]);
        if(mt === 0x58) beatsPerBar = b[p] * 4 / Math.pow(2, b[p+1]);
        if(mt === 0x03 && ml){ let nm = ''; for(let i = 0; i < ml; i++) nm += String.fromCharCode(b[p+i]); nm = nm.replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim(); if(nm) names[t] = nm; }   // nome da trilha
        p += ml;
      } else if(st === 0xf0 || st === 0xf7){ const sl = vlq(); p += sl; }   // SysEx: vlq() já avança p, então o tamanho é somado depois
      else {
        run = st;
        const d1 = b[p++], d2 = (type === 0xc0 || type === 0xd0) ? 0 : b[p++];
        const key = ch + ':' + d1;
        if(type === 0xc0) prog[ch] = d1;   // troca de instrumento do canal
        if(type === 0xb0){ if(d1 === 7) cc7[ch] = d2; else if(d1 === 11) cc11[ch] = d2; }   // volume e expressão do canal
        const cv = (cc7[ch] / 127) * (cc11[ch] / 127);
        if(type === 0x90 && d2 > 0 && ch === 9){ drums.push({ m: d1, s: tick/div, v: d2/127, cv }); }   // bateria: vale o ataque (muitos arquivos nem mandam note-off)
        else if(type === 0x90 && d2 > 0){ (open[key] = open[key] || []).push([tick, d2, prog[ch], cv]); }
        else if(type === 0x80 || (type === 0x90 && d2 === 0)){
          const q = open[key]; if(q && q.length){ const [t0, v, pg, cvn] = q.shift();
            if(ch !== 9) notes.push({ m: d1, s: t0/div, d: Math.max(0.05, (tick - t0)/div), v: v/127, ch, tr: t, prog: pg, cv: cvn }); }
        }
      }
    }
    p = end;
  }
  notes.sort((x, y) => x.s - y.s || x.m - y.m);
  drums.sort((x, y) => x.s - y.s || x.m - y.m);
  const last = Math.max(notes.reduce((mx, n) => Math.max(mx, n.s + n.d), 0), drums.reduce((mx, n) => Math.max(mx, n.s + 0.25), 0));
  return { notes, drums, bpm: Math.round(bpm || 120), beatsPerBar, length: Math.ceil(last / beatsPerBar) * beatsPerBar, format: fmt, names };
}
if(typeof module !== 'undefined') module.exports = { parseMidi };
