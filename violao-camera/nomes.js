// Nome do que está montado, a partir das notas que soam. Sem DOM.
// 1 nota distinta → a nota. 2 → o intervalo. 3 ou mais → o acorde (lista de tunel/acorde.js), com inversão.
(function(raiz){
  const AC = typeof ACORDES_TODOS !== 'undefined' ? {ACORDES_TODOS} : require('../tunel/acorde.js');
  const DEFS_TODAS = AC.ACORDES_TODOS;
  const SUS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], BEM = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
  const PT = {C:'Dó', D:'Ré', E:'Mi', F:'Fá', G:'Sol', A:'Lá', B:'Si'};
  const notaPt = n => PT[n[0]] + (n.includes('♭') ? ' bemol' : n.includes('♯') ? ' sustenido' : '');
  const pc = m => ((m % 12) + 12) % 12;
  // bemol ou sustenido: maior usa bemol em F, B♭, E♭, A♭, D♭; menor em C, D, F, G, B♭ (como as armaduras)
  const usaBemol = (raizPc, menor) => (menor ? [0, 2, 5, 7, 10] : [1, 3, 5, 8, 10]).includes(raizPc);
  const grafia = (raizPc, menor) => usaBemol(raizPc, menor) ? BEM : SUS;
  const INTERVALOS = ['uníssono', 'segunda menor', 'segunda maior', 'terça menor', 'terça maior', 'quarta justa', 'trítono (quarta aumentada)', 'quinta justa', 'sexta menor', 'sexta maior', 'sétima menor', 'sétima maior'];
  const INVERSAO = ['', '1ª inversão (terça no baixo)', '2ª inversão (quinta no baixo)', '3ª inversão (sétima no baixo)'];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  // grafia pelo grau: a sétima de C7 é B♭, não A♯
  const LETRAS = ['C','D','E','F','G','A','B'], NAT = [0, 2, 4, 5, 7, 9, 11], PASSOS = {0:0, 1:1, 2:1, 3:2, 4:2, 5:3, 6:4, 7:4, 8:4, 9:5, 10:6, 11:6};
  function grau(raizN, r, p, ivs){
    let passos = PASSOS[pc(p - r)]; const rel = pc(p - r);
    if(rel === 8 && ivs.includes(7)) passos = 5; if(rel === 9 && ivs.includes(6) && ivs.includes(3) && !ivs.includes(10) && ivs.length === 4) passos = 6; if(rel === 3 && ivs.includes(4)) passos = 1; if(rel === 6 && ivs.includes(7)) passos = 3;
    const li = (LETRAS.indexOf(raizN[0]) + passos) % 7, acc = ((p - NAT[li] + 18) % 12) - 6; if(Math.abs(acc) > 1) return null;
    return LETRAS[li] + (acc === 1 ? '♯' : acc === -1 ? '♭' : '');
  }

  // nome só de notas soltas (sem suposição): só os acordes comuns, para não inventar C♯m(7M)/B♯ de três dedos quaisquer
  const SIMPLES = new Set(['', 'm', '7', 'm7', '7M', '°', 'm7(♭5)', '°7', 'sus4', 'sus2']);
  function nomeia(midis, opc){
    const DEFS = opc && opc.simples ? DEFS_TODAS.filter(d => SIMPLES.has(d[0])) : DEFS_TODAS;
    if(!midis || !midis.length) return null;
    const baixoM = Math.min(...midis), baixo = pc(baixoM), pcs = [...new Set(midis.map(pc))];
    if(pcs.length === 1){ const n = SUS[baixo]; return {tipo: 'nota', titulo: notaPt(n), cifra: n, notas: [n], baixo: n, inversao: 0}; }
    if(pcs.length === 2){
      const o = grafia(baixo, false), outro = pcs.find(p => p !== baixo), st = pc(outro - baixo), a = o[baixo], b = o[outro];
      return {tipo: 'intervalo', titulo: cap(INTERVALOS[st]), semitons: st, cifra: null, notas: [a, b], baixo: a, inversao: 0, potencia: st === 7};
    }
    const cands = [];
    for(const r of pcs){ const rel = pcs.map(p => pc(p - r)).sort((x, y) => x - y);
      DEFS.forEach((d, i) => { if(d[1].length === rel.length && d[1].every((x, k) => x === rel[k])) cands.push({r, i, d}); }); }
    // sem a quinta (comum no violão, C7 = dó mi si♭): aceita se com a quinta fechar um acorde de 4 notas
    if(!cands.length && pcs.length === 3) for(const r of pcs){ const rel = [...new Set([...pcs.map(p => pc(p - r)), 7])].sort((x, y) => x - y);
      DEFS.forEach((d, i) => { if(d[1].length === 4 && !pcs.map(p => pc(p - r)).includes(7) && d[1].every((x, k) => x === rel[k])) cands.push({r, i, d, semQuinta: true}); }); }
    if(!cands.length){ const o = grafia(baixo, false), ordem = [...midis].sort((a, b) => a - b).map(pc).filter((p, i, a) => a.indexOf(p) === i); return {tipo: 'notas', titulo: 'Notas ' + ordem.map(p => notaPt(o[p])).join(', '), cifra: null, notas: ordem.map(p => o[p]), baixo: o[baixo], inversao: 0}; }
    const c = cands.find(x => x.r === baixo) || cands.sort((x, y) => x.i - y.i)[0], d = c.d, menor = d[2] === 'min' || d[2] === 'dim', o = grafia(c.r, menor);
    const rel = pc(baixo - c.r), inv = rel === 0 ? 0 : [3, 4].includes(rel) ? 1 : [6, 7, 8].includes(rel) ? 2 : [10, 11].includes(rel) || (rel === 9 && d[0].startsWith('°7')) ? 3 : -1;
    const raizN = o[c.r], baixoN = grau(raizN, c.r, baixo, d[1]) || o[baixo], cifra = raizN + d[0] + (inv ? '/' + baixoN : '');
    const base = notaPt(raizN) + ' ' + d[3];
    return {tipo: 'acorde', titulo: cap(base), extenso: cap(base) + (inv ? ', com ' + PT[baixoN[0]].toLowerCase() + (baixoN.length > 1 ? (baixoN[1] === '♭' ? ' bemol' : ' sustenido') : '') + ' no baixo' : ''), cifra, semQuinta: !!c.semQuinta, raiz: raizN, sufixo: d[0], qualidade: d[2],
      notas: pcs.sort((x, y) => pc(x - baixo) - pc(y - baixo)).map(p => grau(raizN, c.r, p, d[1]) || o[p]), baixo: baixoN, inversao: inv > 0 ? inv : 0, inversaoTxt: inv > 0 ? INVERSAO[inv] : inv < 0 ? 'baixo em ' + notaPt(baixoN) : ''};
  }
  const api = {nomeia, notaPt, grafia, INTERVALOS, SUS, BEM, pc}; if(typeof module !== 'undefined') module.exports = api; else raiz.VCNomes = api;
})(typeof window !== 'undefined' ? window : globalThis);
