// tensão e resolução: quanto a harmonia "pede para voltar para casa" e onde ela pousa na tônica.
// cada acorde ganha uma tensão (0 = repouso, 1 = máxima) pela função no tom (I < IV/VIm < II < V < V7 < diminuto)
// mais a aspereza das notas que soam juntas (segunda menor, sétima maior, trítono). a curva segue os acordes devagar
// (sobe em ~1 tempo, solta em ~1,5) e um "pouso" é a chegada na tônica vindo de tensão alta.
// sem DOM: roda na página e no Node (testes).

const TEN_MAIOR = {0: 0, 2: 0.4, 4: 0.3, 5: 0.25, 7: 0.6, 9: 0.2, 11: 0.75};   // graus do tom (semitons acima da tônica)
const TEN_MENOR = {0: 0, 2: 0.6, 3: 0.2, 5: 0.3, 7: 0.6, 8: 0.25, 10: 0.35};
const TEN_FORA = 0.55;   // fundamental fora do tom

function tensaoAcorde(ci, key){
  if(!ci) return 0;
  const rel = ((ci.root - key.tonic) % 12 + 12) % 12, tab = key.mode === 'menor' ? TEN_MENOR : TEN_MAIOR;
  let t = rel in tab ? tab[rel] : TEN_FORA;
  const casa = rel === 0 && (key.mode === 'menor' ? ci.q === 'min' : ci.q === 'maj');
  if(ci.q === 'dom') t = rel === 7 ? 0.85 : rel === 0 ? 0.3 : Math.max(t, 0.65);   // dominante; I7 do blues é cor, não pedido
  else if(ci.q === 'dim') t = Math.max(t, 0.8);
  else if(ci.q === 'aug') t = Math.max(t, 0.75);
  else if(ci.q === 'sus') t += 0.15;
  else if(ci.q === 'pow') t *= 0.8;
  else if(rel === 0 && !casa) t = Math.max(t, 0.2);   // tônica com a qualidade trocada (C menor em Dó maior)
  // aspereza: pares de notas a meio tom, sétima maior ou trítono
  const p = [...new Set(ci.pcs || [])]; let as = 0;
  for(let i = 0; i < p.length; i++) for(let j = i + 1; j < p.length; j++){ const d = ((p[j] - p[i]) % 12 + 12) % 12; if(d === 1 || d === 11) as += 0.06; else if(d === 6) as += 0.04; }
  if(casa) as *= 0.3;   // o I com sétima maior continua sendo casa
  return Math.max(0, Math.min(1, t + Math.min(0.2, as)));
}

// TL = [{t0, t1, ci}] (tempos dentro de uma volta), LOOP = tamanho da volta. Devolve a curva amostrada a cada 1/8 de tempo
// e os pousos [{t, forca}]
function tensaoCurva(TL, key, LOOP, opts){
  opts = opts || {}; const dq = 0.125, N = Math.max(1, Math.ceil(LOOP / dq)), alvo = new Float32Array(N), y = new Float32Array(N);
  const seg = TL.slice().sort((a, b) => a.t0 - b.t0); let k = -1, cur = 0;
  for(let n = 0; n < N; n++){ const t = n * dq; while(k + 1 < seg.length && seg[k + 1].t0 <= t + 1e-9){ k++; cur = tensaoAcorde(seg[k].ci, key); } alvo[n] = cur; }
  const up = 1 - Math.exp(-dq / (opts.sobe || 1)), dn = 1 - Math.exp(-dq / (opts.solta || 1.5)); let v = 0;
  for(let n = 0; n < N; n++){ v += (alvo[n] - v) * (alvo[n] > v ? up : dn); y[n] = v; }
  const pousos = [];
  seg.forEach(s => { if(tensaoAcorde(s.ci, key) > 0.12) return; const n = Math.round(s.t0 / dq); if(n <= 0 || n >= N) return;
    const antes = y[n - 1]; if(antes >= 0.45) pousos.push({t: s.t0, forca: antes}); });
  return {y, dq, LOOP, pousos};
}

// tensão no tempo t (repete a cada volta)
function tensaoEm(K, t){
  if(!K) return 0; const x = ((t % K.LOOP) + K.LOOP) % K.LOOP, n = Math.min(K.y.length - 1, Math.floor(x / K.dq));
  return K.y[n];
}

if(typeof module !== 'undefined') module.exports = {tensaoAcorde, tensaoCurva, tensaoEm};
