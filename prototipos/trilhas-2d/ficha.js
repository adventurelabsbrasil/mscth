// ficha numérica de cada instrumento de um MIDI: o material que o grill da #57 precisa ver antes de escolher o desenho.
// sem DOM: roda na página e no Node. Entrada = saída do parseMidi (tunel/midi-parse.js), tempos em semínimas.
// partes: uma por trilha × canal (a bateria, canal 10, vira uma parte só).

const NOMES_NOTA = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const nomeNota = m => NOMES_NOTA[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

function quantil(ord, q){ if(!ord.length) return NaN; const i = (ord.length - 1) * q, a = Math.floor(i), b = Math.ceil(i); return ord[a] + (ord[b] - ord[a]) * (i - a); }

// tempo coberto por pelo menos uma nota (união dos intervalos), em semínimas
function uniao(notes){
  const iv = notes.map(n => [n.s, n.s + n.d]).sort((x, y) => x[0] - y[0]); let tot = 0, a = -Infinity, b = -Infinity;
  iv.forEach(([s, e]) => { if(s > b){ if(b > a) tot += b - a; a = s; b = e; } else if(e > b) b = e; });
  if(b > a) tot += b - a; return tot;
}

// separa as notas em partes; names[tr] = nome da trilha no arquivo (se houver)
function partes(P){
  const map = new Map();
  P.notes.forEach(n => { const k = n.tr + ':' + n.ch; if(!map.has(k)) map.set(k, {key:k, tr:n.tr, ch:n.ch, prog:n.prog, nome:(P.names && P.names[n.tr]) || '', notes:[]}); map.get(k).notes.push(n); });
  const out = [...map.values()].sort((x, y) => x.ch - y.ch || x.tr - y.tr);
  if(P.drums && P.drums.length) out.push({key:'bateria', ch:9, prog:-1, nome:'bateria', drums:true, notes:P.drums.map(d => ({m:d.m, s:d.s, d:0.25, v:d.v}))});
  return out;
}

// linha de cima: em cada ataque (notas que começam juntas) fica a mais aguda — é o que o ouvido segue como "a melodia" da parte
function linhaDeCima(notes){
  const out = []; let i = 0; const ord = notes.slice().sort((x, y) => x.s - y.s || y.m - x.m);
  while(i < ord.length){ const s = ord[i].s; let top = ord[i].m; i++; while(i < ord.length && ord[i].s - s < 0.03){ top = Math.max(top, ord[i].m); i++; } out.push({s, m:top}); }
  return out;
}

function fichaParte(p, P){
  const spb = 60 / (P.bpm || 120), lenSec = (P.length || 1) * spb, N = p.notes.length;
  const ms = p.notes.map(n => n.m).sort((a, b) => a - b), ds = p.notes.map(n => n.d).sort((a, b) => a - b);
  const ocup = uniao(p.notes), somaDur = p.notes.reduce((t, n) => t + n.d, 0);
  const f = {
    notas: N,
    porSeg: N / lenSec,
    ocupacao: ocup / (P.length || 1),                      // fração da música em que a parte soa
    grave: ms[0], agudo: ms[ms.length - 1], extensao: ms[ms.length - 1] - ms[0],
    mediana: quantil(ms, .5), q25: quantil(ms, .25), q75: quantil(ms, .75),
  };
  if(p.drums){
    const pecas = {}; p.notes.forEach(n => pecas[n.m] = (pecas[n.m] || 0) + 1);
    f.pecas = Object.keys(pecas).length; f.papel = 'ritmo'; f.carater = 'percussivo';
    return f;
  }
  f.polifonia = ocup > 0 ? somaDur / ocup : 0;              // quantas notas soam juntas, em média, quando a parte soa
  f.durMediana = quantil(ds, .5);                          // em semínimas
  f.carater = f.durMediana >= 1 ? 'sustentado' : f.durMediana < 0.5 ? 'percussivo' : 'médio';
  const L = linhaDeCima(p.notes); let rep = 0, passo = 0, medio = 0, grande = 0;
  for(let k = 1; k < L.length; k++){ const d = Math.abs(L[k].m - L[k-1].m); if(d === 0) rep++; else if(d <= 2) passo++; else if(d <= 7) medio++; else grande++; }
  const tot = Math.max(1, L.length - 1);
  Object.assign(f, {repete: rep/tot, passo: passo/tot, saltoMedio: medio/tot, saltoGrande: grande/tot});
  // papel sugerido (heurística, para conferir de olho)
  f.papel = f.polifonia >= 2.2 ? 'harmonia' : (f.mediana < 52 && f.polifonia < 1.5) ? 'baixo' : (f.passo + f.repete >= 0.6 ? 'melodia' : 'riff / figura');
  return f;
}

if(typeof module !== 'undefined') module.exports = {partes, fichaParte, linhaDeCima, nomeNota, uniao};
