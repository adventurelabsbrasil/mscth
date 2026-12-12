// gera jingle-bells-banda.mid: arranjo do mscth de Jingle Bells (Pierpont, 1857, domínio público) com um instrumento por papel,
// para testar o mapa "papel → lugar no átomo" (#57) sem o congestionamento de um MIDI de rock.
// parte do arranjo de 3 trilhas do túnel (tunel/jingle-bells.js) e escreve 5 partes:
//   ch1 flauta = melodia · ch2 baixo acústico = baixo · ch3 cordas = harmonia sustentada (acordes unidos em notas longas)
//   ch4 piano = figura rítmica (os acordes curtos originais) · ch10 bateria leve = bumbo 1 e 3, aro 2 e 4, sininho em cada tempo
// uso: node prototipos/trilhas-2d/gera-jingle-banda.js  (escreve ao lado deste arquivo)
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const {parseMidi} = require(path.join(R, 'tunel', 'midi-parse.js'));
const window = {}; eval(fs.readFileSync(path.join(R, 'tunel', 'jingle-bells.js'), 'utf8'));
const src = Buffer.from(window.JINGLE_BELLS.b64, 'base64'), P = parseMidi(src.buffer.slice(src.byteOffset, src.byteOffset + src.length));

const porTrilha = tr => P.notes.filter(n => n.tr === tr);
const trs = [...new Set(P.notes.map(n => n.tr))].sort();
const [melodia, baixo, acordes] = trs.map(porTrilha);

// cordas: junta os ataques do acorde (notas que começam juntas) e segura cada conjunto até o próximo conjunto diferente
const grupos = []; acordes.slice().sort((a, b) => a.s - b.s).forEach(n => { const g = grupos[grupos.length - 1];
  if(g && Math.abs(g.s - n.s) < 0.02) g.ms.add(n.m); else grupos.push({s: n.s, ms: new Set([n.m])}); });
const blocos = []; grupos.forEach(g => { const k = [...g.ms].sort().join(','), b = blocos[blocos.length - 1];
  if(b && b.k === k) return; blocos.push({k, s: g.s, ms: [...g.ms]}); });
const cordas = []; blocos.forEach((b, i) => { const fim = i + 1 < blocos.length ? blocos[i + 1].s : P.length; b.ms.forEach(m => cordas.push({m, s: b.s, d: fim - b.s, v: 0.55})); });

// bateria leve
const bat = []; for(let t = 0; t < P.length; t++){ const tb = t % 4;
  bat.push({m: 83, s: t, d: 0.25, v: tb === 0 ? 0.75 : 0.55});                              // sininho (Jingle Bell) em cada tempo
  if(tb === 0 || tb === 2) bat.push({m: 36, s: t, d: 0.25, v: 0.7});                         // bumbo
  if(tb === 1 || tb === 3) bat.push({m: 37, s: t, d: 0.25, v: 0.6}); }                        // aro (side stick)

// ---------- escritor de MIDI (formato 1) ----------
const TPQ = 480, vlq = v => { const o = [v & 0x7f]; v >>= 7; while(v){ o.unshift((v & 0x7f) | 0x80); v >>= 7; } return o; };
function trilha(nome, ch, prog, notas, extra){
  const ev = []; (extra || []).forEach(e => ev.push(e));
  const nb = Buffer.from(nome, 'utf8'); ev.push({t: 0, b: [0xff, 0x03, ...vlq(nb.length), ...nb]});
  if(prog != null) ev.push({t: 0, b: [0xc0 | ch, prog]});
  notas.forEach(n => { const t0 = Math.round(n.s * TPQ), t1 = Math.max(t0 + 1, Math.round((n.s + n.d) * TPQ) - 2), v = Math.max(1, Math.min(127, Math.round(n.v * 127)));
    ev.push({t: t0, b: [0x90 | ch, n.m, v], o: 1}); ev.push({t: t1, b: [0x80 | ch, n.m, 0], o: 0}); });
  ev.sort((a, b) => a.t - b.t || (a.o ?? -1) - (b.o ?? -1));   // meta e troca de instrumento antes das notas do mesmo instante
  const out = []; let last = 0; ev.forEach(e => { out.push(...vlq(e.t - last), ...e.b); last = e.t; }); out.push(0, 0xff, 0x2f, 0);
  return Buffer.concat([Buffer.from('MTrk'), Buffer.from([out.length >>> 24, (out.length >> 16) & 255, (out.length >> 8) & 255, out.length & 255]), Buffer.from(out)]);
}
const us = Math.round(60e6 / P.bpm), tempo = {t: 0, b: [0xff, 0x51, 0x03, (us >> 16) & 255, (us >> 8) & 255, us & 255]}, compasso = {t: 0, b: [0xff, 0x58, 0x04, 4, 2, 24, 8]};
const tr = [
  trilha('melodia - flauta', 0, 73, melodia, [tempo, compasso]),
  trilha('baixo - baixo acustico', 1, 32, baixo),
  trilha('harmonia - cordas', 2, 48, cordas),
  trilha('figura - piano', 3, 0, acordes.map(n => ({...n, v: n.v * 0.8}))),
  trilha('ritmo - bateria leve', 9, null, bat),
];
const head = Buffer.from([0x4d,0x54,0x68,0x64, 0,0,0,6, 0,1, 0,tr.length, (TPQ >> 8) & 255, TPQ & 255]);
const dst = path.join(__dirname, 'jingle-bells-banda.mid');
fs.writeFileSync(dst, Buffer.concat([head, ...tr]));
console.log(`escrito ${path.relative(R, dst)} · ${P.bpm} bpm · ${P.length} tempos · melodia ${melodia.length} · baixo ${baixo.length} · cordas ${cordas.length} · piano ${acordes.length} · bateria ${bat.length}`);
