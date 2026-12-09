// uníssono e dobras: duas partes tocando a mesma linha ao mesmo tempo (mesma nota = uníssono; oitavas = dobra de oitava).
// por compasso, para cada par de partes: ataques juntos (±1/16 de tempo) com a mesma classe de nota. Um compasso "dobra" se
// casam ≥70% dos ataques da parte que toca menos (e ≥40% da que toca mais — a guitarra pode enfeitar). Compassos seguidos
// viram um trecho; só conta com ≥2 compassos. Devolve os trechos e os pares de notas casadas (índices em notas).
// sem DOM: roda na página e no Node (testes).

function dobrasAnalisa(notas, opts){
  opts = opts || {}; const bpb = opts.bpb || 4, off = opts.offset || 0, tol = opts.tol || 0.0625;
  const porParte = {}; notas.forEach((n, i) => { if(n[5] == null) return; (porParte[n[5]] = porParte[n[5]] || []).push(i); });
  const partes = Object.keys(porParte).map(Number).sort((a, b) => a - b), runs = [], pares = [];
  const barra = s => Math.floor((s - off) / bpb + 1e-9);
  for(let x = 0; x < partes.length; x++) for(let y = x + 1; y < partes.length; y++){
    const A = porParte[partes[x]], B = porParte[partes[y]], porBarra = new Map();
    const conta = (k, campo) => { const o = porBarra.get(k) || {na: 0, nb: 0, ok: 0, iguais: 0, oit: 0, pp: []}; o[campo]++; porBarra.set(k, o); return o; };
    A.forEach(i => conta(barra(notas[i][1]), 'na')); B.forEach(j => conta(barra(notas[j][1]), 'nb'));
    // casa cada ataque de A com o ataque de B mais perto (mesma classe de nota), sem reusar
    const usado = new Set(); let j0 = 0;
    A.forEach(i => { const a = notas[i]; while(j0 < B.length && notas[B[j0]][1] < a[1] - tol) j0++;
      for(let jj = j0; jj < B.length && notas[B[jj]][1] <= a[1] + tol; jj++){ const j = B[jj], b = notas[j];
        if(usado.has(j) || ((a[0] - b[0]) % 12 + 12) % 12) continue;
        usado.add(j); const o = porBarra.get(barra(a[1])); o.ok++; if(a[0] === b[0]) o.iguais++; else o.oit++; o.pp.push([i, j]); break; } });
    const boas = [...porBarra.entries()].filter(([, o]) => { const mn = Math.min(o.na, o.nb), mx = Math.max(o.na, o.nb); return mn >= 2 && o.ok >= 0.7 * mn && o.ok >= 0.4 * mx; })
      .map(([k]) => k).sort((p, q) => p - q);
    let ini = null, ant = null;
    const fecha = () => { if(ini == null) return; if(ant - ini + 1 >= 2){ let ig = 0, oi = 0; const pp = [];
        for(let k = ini; k <= ant; k++){ const o = porBarra.get(k); ig += o.iguais; oi += o.oit; pp.push(...o.pp); }
        runs.push({a: partes[x], b: partes[y], t0: off + ini * bpb, t1: off + (ant + 1) * bpb, tipo: ig >= oi ? 'unissono' : 'oitava'}); pares.push(...pp); } ini = null; };
    boas.forEach(k => { if(ini != null && k === ant + 1){ ant = k; return; } fecha(); ini = ant = k; }); fecha();
  }
  pares.sort((p, q) => notas[p[0]][1] - notas[q[0]][1]);
  return {runs, pares};
}

if(typeof module !== 'undefined') module.exports = {dobrasAnalisa};
