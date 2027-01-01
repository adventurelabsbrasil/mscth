// Dicionário de formas de acorde no braço. Sem DOM.
// Cada forma: 6 casas (da 6ª corda grave à 1ª aguda; x = abafada, 0 = solta) e o dedo de cada casa (1 indicador … 4 mindinho, . = nenhum).
// O nome NÃO vem daqui: vem do conjunto de notas que a forma faz soar (nomes.js). As cordas soltas e abafadas são suposições do formato.
(function(raiz){
  const Nomes = typeof module !== 'undefined' ? require('./nomes.js') : raiz.VCNomes;
  const AFINACAO = [40, 45, 50, 55, 59, 64];   // Mi Lá Ré Sol Si Mi (midi), índice 0 = 6ª corda
  const ABERTAS = [   // [casas, dedos, prior]   prior: 0 = comum, negativo = menos provável
    ['x32010', 'x32.1.', 0], ['x02220', 'x.123.', 0], ['320003', '21...3', 0], ['320033', '21..34', -0.6], ['xx0232', 'xx.132', 0], ['022100', '.231..', 0], ['xx3211', 'xx3211', -0.3],
    ['x02210', 'x.231.', 0], ['022000', '.23...', 0], ['xx0231', 'xx.231', 0],
    ['x02020', 'x.2.3.', -0.3], ['x21202', 'x21.34', -0.5], ['x32310', 'x3241.', -0.2], ['xx0212', 'xx.213', -0.1], ['020100', '.2.1..', -0.1], ['320001', '32...1', -0.2],
    ['x02010', 'x.2.1.', -0.1], ['xx0211', 'xx.211', -0.4], ['022030', '.23.4.', -0.5], ['020000', '.2....', -0.5],
    ['x32000', 'x21...', -0.2], ['x02120', 'x.231.', -0.5], ['xx0222', 'xx.123', -0.5], ['320002', '32...1', -0.5], ['xx3210', 'xx3210', -0.5], ['021100', '.312..', -0.6],
    ['x02200', 'x.12..', -0.3], ['x02230', 'x.124.', -0.4], ['xx0230', 'xx.12.', -0.4], ['xx0233', 'xx.134', -0.4], ['022200', '.234..', -0.5], ['x32030', 'x32.4.', -0.4],
    ['x20003', 'x1...2', -0.5], ['200232', '1..243', -0.5],
  ];
  // movíveis: casas relativas à casa n (-1 = abafada). O indicador que se repete na mesma casa vira pestana.
  const MOVEIS = [   // [nome, casas, dedos, prior]
    ['E', [0, 2, 2, 1, 0, 0], '134211', -0.2], ['Em', [0, 2, 2, 0, 0, 0], '134111', -0.2], ['E7', [0, 2, 0, 1, 0, 0], '131211', -0.4], ['Em7', [0, 2, 0, 0, 0, 0], '131111', -0.5], ['E7M', [0, 2, 1, 1, 0, 0], '142311', -0.6],
    ['A', [-1, 0, 2, 2, 2, 0], 'x12341', -0.2], ['Am', [-1, 0, 2, 2, 1, 0], 'x13421', -0.2], ['A7', [-1, 0, 2, 0, 2, 0], 'x13141', -0.4], ['Am7', [-1, 0, 2, 0, 1, 0], 'x13121', -0.4], ['A7M', [-1, 0, 2, 1, 2, 0], 'x14231', -0.6],
    ['D', [-1, -1, 0, 2, 3, 2], 'xx1243', -0.5], ['Dm', [-1, -1, 0, 2, 3, 1], 'xx1342', -0.5], ['D7', [-1, -1, 0, 2, 1, 2], 'xx1324', -0.6],
    ['5a', [0, 2, 2, -1, -1, -1], '134xxx', -0.7], ['5b', [-1, 0, 2, 2, -1, -1], 'x134xx', -0.7],
    ['dim7', [-1, -1, 0, 1, 0, 1], 'xx1314', -0.8], ['m7b5', [-1, 0, 1, 0, 1, -1], 'x1314x', -0.8],
  ];
  const TRASTES = 12;
  function monta(id, casas, dedos, prior, movel, n){
    const notas = [], soltas = [], abafadas = [], cel = [];
    casas.forEach((f, c) => { if(f < 0) abafadas.push(c); else { notas.push(AFINACAO[c] + f); if(f === 0) soltas.push(c); else cel.push({c, f: f - 0.5, n: f, dedo: dedos[c] || 0}); } });
    // pestana: o mesmo dedo 1 em 2+ cordas na mesma casa. Ele cobre o intervalo inteiro, inclusive as cordas que soam mais acima
    const um = cel.filter(x => x.dedo === 1), casaB = um.length ? Math.min(...um.map(x => x.n)) : 0, doB = um.filter(x => x.n === casaB);
    let pestana = null;
    if(doB.length >= 2){ const de = Math.min(...doB.map(x => x.c)), ate = Math.max(...doB.map(x => x.c)); pestana = {casa: casaB, de, ate};
      for(const x of doB) x.barra = true;
      for(let c = de; c <= ate; c++) if(!cel.some(x => x.c === c && x.n === casaB)) cel.push({c, f: casaB - 0.5, n: casaB, dedo: 1, cob: true, barra: true}); }
    const nome = Nomes.nomeia(notas);
    return {id, casas, dedos, movel, n, prior, notas, soltas, abafadas, cel, pestana, nome, rotulo: nome && (nome.cifra || nome.titulo)};
  }
  const toDedos = s => [...s].map(ch => /\d/.test(ch) ? +ch : 0);
  const formas = [];
  for(const [f, d, p] of ABERTAS) formas.push(monta(f, [...f].map(ch => ch === 'x' ? -1 : +ch), toDedos(d), p, false, 0));
  for(const [nm, rel, d, p] of MOVEIS) for(let n = 1; n <= 8; n++){
    const casas = rel.map(r => r < 0 ? -1 : r + n); if(Math.max(...casas) > TRASTES) continue;
    formas.push(monta(`${nm}@${n}`, casas, toDedos(d), p - 0.04 * n, true, n)); }
  // mesma casa apertada no mesmo lugar = a imagem não distingue; fica a mais provável (as outras viram "irmãs", para o relatório de confusões)
  const assin = f => f.cel.filter(x => !x.cob).map(x => x.c + ':' + x.n).sort().join(',');
  const porAssin = new Map();
  for(const f of formas){ const a = assin(f), ant = porAssin.get(a); if(!ant) porAssin.set(a, {melhor: f, irmas: []}); else if(f.prior > ant.melhor.prior){ ant.irmas.push(ant.melhor); ant.melhor = f; } else ant.irmas.push(f); }
  const FORMAS = [...porAssin.values()].map(v => { v.melhor.irmas = v.irmas.map(x => x.rotulo + ' (' + x.id + ')'); return v.melhor; });
  const api = {FORMAS, AFINACAO, TRASTES, monta, assin, ABERTAS, MOVEIS}; if(typeof module !== 'undefined') module.exports = api; else raiz.VCFormas = api;
})(typeof window !== 'undefined' ? window : globalThis);
