// acorde: nome, função e simetria, num lugar só, para o app (index.html) e o túnel falarem a mesma língua.
// cifra brasileira: C7M, Am7(♭5), G7(♭9). sem DOM: roda na página e no Node (testes).

// [sufixo, intervalos a partir da fundamental, qualidade, nome por extenso]
const ACORDES = [
  ['7M', [0,4,7,11], 'maj', 'maior com sétima maior'], ['7', [0,4,7,10], 'dom', 'maior com sétima menor'],
  ['m7', [0,3,7,10], 'min', 'menor com sétima menor'], ['m7(♭5)', [0,3,6,10], 'dim', 'meio-diminuto'],
  ['°7', [0,3,6,9], 'dim', 'diminuto com sétima'], ['m(7M)', [0,3,7,11], 'min', 'menor com sétima maior'],
  ['', [0,4,7], 'maj', 'maior'], ['m', [0,3,7], 'min', 'menor'], ['°', [0,3,6], 'dim', 'diminuto'], ['+', [0,4,8], 'aug', 'aumentado'],
  ['sus4', [0,5,7], 'sus', 'com quarta no lugar da terça'], ['sus2', [0,2,7], 'sus', 'com segunda no lugar da terça'], ['5', [0,7], 'pow', 'com quinta, sem terça (power chord)'],
];
// só para o que está soando exatamente agora (ao vivo). A leitura das músicas por janela continua com a lista de cima: lá, nota de passagem viraria sexta ou nona
const ACORDES_MAIS = [
  ['6', [0,4,7,9], 'maj', 'maior com sexta'], ['m6', [0,3,7,9], 'min', 'menor com sexta'],
  ['7sus4', [0,5,7,10], 'sus', 'com quarta e sétima menor'], ['7(♯5)', [0,4,8,10], 'dom', 'aumentado com sétima menor'], ['7M(♯5)', [0,4,8,11], 'aug', 'aumentado com sétima maior'],
  ['add9', [0,2,4,7], 'maj', 'maior com nona'], ['m(add9)', [0,2,3,7], 'min', 'menor com nona'],
  ['7(9)', [0,2,4,7,10], 'dom', 'maior com sétima menor e nona'], ['7M(9)', [0,2,4,7,11], 'maj', 'maior com sétima maior e nona'], ['m7(9)', [0,2,3,7,10], 'min', 'menor com sétima menor e nona'],
  ['7(♭9)', [0,1,4,7,10], 'dom', 'maior com sétima menor e nona menor'], ['7(♯9)', [0,3,4,7,10], 'dom', 'maior com sétima menor e nona aumentada'],
  ['m(7M,9)', [0,2,3,7,11], 'min', 'menor com sétima maior e nona'], ['m7(♭5,9)', [0,2,3,6,10], 'dim', 'meio-diminuto com nona'], ['°7(9)', [0,2,3,6,9], 'dim', 'diminuto com sétima e nona'],
  ['6(9)', [0,2,4,7,9], 'maj', 'maior com sexta e nona'], ['7sus4(9)', [0,2,5,7,10], 'sus', 'com quarta, sétima menor e nona'],
  ['7(11)', [0,2,4,5,7,10], 'dom', 'maior com sétima menor e décima primeira'], ['m7(11)', [0,2,3,5,7,10], 'min', 'menor com sétima menor e décima primeira'],
  ['7(13)', [0,4,7,9,10], 'dom', 'maior com sétima menor e décima terceira'], ['7(9,13)', [0,2,4,7,9,10], 'dom', 'maior com sétima menor, nona e décima terceira'], ['7M(13)', [0,2,4,7,9,11], 'maj', 'maior com sétima maior e décima terceira'],
];
const ACORDES_TODOS = ACORDES.concat(ACORDES_MAIS);
const acordeDef = (suf, q) => ACORDES_TODOS.find(a => a[0] === suf && (q == null || a[2] === q));

// grafia de fora (maj7, ø7, 7♭9) → cifra brasileira. Recebe só o sufixo ou o nome inteiro, com ou sem baixo (Cmaj7/E → C7M/E)
const CIFRA_BR = {'maj7':'7M', 'm(maj7)':'m(7M)', 'ø7':'m7(♭5)', 'm7♭5':'m7(♭5)', 'maj7♯5':'7M(♯5)', '+maj7':'7M(♯5)', '7♯5':'7(♯5)', '+7':'7(♯5)',
  '9':'7(9)', 'maj9':'7M(9)', 'm9':'m7(9)', 'm(maj9)':'m(7M,9)', '7♭9':'7(♭9)', '7♯9':'7(♯9)', 'm7♭9':'m7(♭9)', 'm9♭5':'m7(♭5,9)', 'ø9':'m7(♭5,9)', 'ø♭9':'m7(♭5,♭9)', '°9':'°7(9)',
  '6/9':'6(9)', '11':'7(11)', 'm11':'m7(11)', '13':'7(13)', 'maj13':'7M(13)'};
function cifraBR(nome){
  if(nome in CIFRA_BR) return CIFRA_BR[nome];
  const p = /^([A-G][♭♯#b𝄪𝄫]*)(.*?)(\/[A-G][♭♯#b𝄪𝄫]*)?$/.exec(nome); if(!p) return nome;
  return p[1] + (CIFRA_BR[p[2]] || p[2]) + (p[3] || '');
}

const NOTA_PT = {C:'dó', D:'ré', E:'mi', F:'fá', G:'sol', A:'lá', B:'si'};
const notaExtenso = n => NOTA_PT[n[0]] + (/♭/.test(n) ? ' bemol' : /♯|#/.test(n) ? ' sustenido' : '');
// nm: pitch class → grafia no tom ('G♯')
function acordeExtenso(ci, nm){
  const d = acordeDef(ci.suf, ci.q); if(!d) return '';
  return notaExtenso(nm(ci.root)) + ' ' + d[3] + (ci.bass !== ci.root ? ', com ' + notaExtenso(nm(ci.bass)) + ' no baixo' : '');
}
const INT_NOME = ['1', '♭9', '9', '3m', '3M', '4J', '5dim', '5J', '5aum', '6M', '7m', '7M'];
function acordeIntervalos(ci){
  const d = acordeDef(ci.suf, ci.q); if(!d) return [];
  return d[1].map(x => x === 3 && d[1].includes(4) ? '♯9' : x === 2 && ci.suf === 'sus2' ? '2M' : x === 9 && ci.suf.startsWith('°7') ? '7dim' : INT_NOME[x]);
}

// função no tom (harmonia funcional: tônica = repouso, subdominante = afastamento, dominante = tensão).
// devolve {f: 'T' | 'S' | 'D' | null, nome, alvo: pitch class para onde pede, alvoMenor}
const FUN_NOME = {T:'tônica', S:'subdominante', D:'dominante'};
const DIA_MENOR = {maior: {2:1, 4:1, 9:1}, menor: {0:1, 5:1, 7:1}};   // graus cuja tríade diatônica é menor
function acordeFuncao(ci, key){
  const rel = ((ci.root - key.tonic) % 12 + 12) % 12, me = key.mode === 'menor', dia = me ? [0,2,3,5,7,8,10] : [0,2,4,5,7,9,11], q = ci.q;
  const F = (f, extra, alvoRel) => ({f, nome: FUN_NOME[f] + (extra ? ' ' + extra : ''), alvo: alvoRel == null ? null : (key.tonic + alvoRel) % 12, alvoMenor: alvoRel == null ? null : !!DIA_MENOR[key.mode][alvoRel]});
  if(q === 'dim' && rel === 11) return F('D', '', 0);
  if(q === 'dim' && ci.suf === '°7'){ const a = (rel + 1) % 12; return dia.includes(a) ? F('D', 'de passagem', a) : F('D', 'de passagem'); }
  if(rel === 7 && (q === 'dom' || q === 'maj' || q === 'aug')) return F('D', '', 0);
  if(q === 'dom' || (q === 'maj' && !me && [2,4,9,11].includes(rel)) || (q === 'maj' && me && [0,2].includes(rel))){
    if(rel === 0 && !me && q === 'dom') return F('T', 'com cor de blues');
    if(rel === 1) return F('D', 'substituta', 0);
    const a = (rel + 5) % 12, morto = me ? a === 2 : a === 11;   // alvo diminuto não vira tônica passageira
    if(dia.includes(a) && !morto) return F('D', 'secundária', a); }
  if(rel === 7) return F('D', q === 'min' ? 'fraca, sem a sensível' : '', q === 'min' ? null : 0);
  if(me){
    if(rel === 0 || rel === 3) return F('T', q === 'aug' ? 'alterada' : rel ? 'relativa' : '');
    if(rel === 2 || rel === 5 || rel === 8) return F('S', '');
    if(rel === 10) return F('S', 'sem a sensível'); }
  else {
    if(rel === 0) return F('T', q === 'min' ? 'emprestada do modo menor' : q === 'aug' ? 'alterada' : '');
    if(rel === 9 || rel === 4) return F('T', rel === 9 ? 'relativa' : 'fraca');
    if(rel === 2) return F('S', '');
    if(rel === 5) return F('S', q === 'min' ? 'emprestada do modo menor' : '');
    if(rel === 10 || rel === 8) return F('S', 'emprestada do modo menor');
    if(rel === 3) return F('T', 'emprestada do modo menor'); }
  return {f: null, nome: 'fora do tom', alvo: null, alvoMenor: null};
}
// por que o acorde quer andar: as duas notas do trítono e para onde vão. Só na dominante com 3ª maior e 7ª menor que tem alvo uma quinta abaixo
function acordeResolve(ci, fn, nm){
  if(!fn || fn.f !== 'D' || fn.alvo == null) return '';
  const alvo = nm(fn.alvo) + (fn.alvoMenor ? 'm' : '');
  if(ci.q !== 'dom' || (fn.alvo - ci.root + 12) % 12 !== 5) return 'pede ' + alvo;
  const t = (ci.root + 4) % 12, s = (ci.root + 10) % 12, s2 = (fn.alvo + (fn.alvoMenor ? 3 : 4)) % 12;
  return 'pede ' + alvo + ': ' + nm(t) + ' sobe pra ' + nm(fn.alvo) + ', ' + nm(s) + ' desce pra ' + nm(s2);
}

// simetria no círculo de 12 notas. passos: distância de cada nota até a próxima, dando a volta
function acordeSimetria(iv){
  const s = [...new Set(iv.map(x => ((x % 12) + 12) % 12))].sort((a, b) => a - b), k = s.join(), igual = t => t.map(x => ((x % 12) + 12) % 12).sort((a, b) => a - b).join();
  let giros = 0, espelho = false, par = null;
  for(let r = 0; r < 12; r++){ if(igual(s.map(x => x + r)) === k) giros++; if(igual(s.map(x => r - x)) === k) espelho = true; }
  if(!espelho) for(const a of ACORDES_TODOS){ if(a[1].length !== s.length) continue; for(let r = 0; r < 12 && !par; r++) if(igual(s.map(x => r - x)) === igual(a[1])) par = a; if(par) break; }
  return {passos: s.map((x, i) => i + 1 < s.length ? s[i + 1] - x : 12 - x + s[0]), giros, versoes: 12 / giros, espelho, par: par && par[0], parNome: par && par[3]};
}
function acordeSimetriaTxt(ci, nm){
  const d = acordeDef(ci.suf, ci.q); if(!d) return '';
  const y = acordeSimetria(d[1]);
  if(y.giros > 1){ const g = 12 / y.giros, irm = []; for(let i = 1; i < y.giros; i++) irm.push(nm(ci.root + i * g) + ci.suf);
    return ({3:'triângulo', 4:'quadrado'}[y.giros] || 'figura') + ' perfeito: só existem ' + y.versoes + '. Mesmas notas de ' + irm.join(', '); }
  if(y.espelho) return 'igual ao próprio espelho';
  return y.par != null ? 'no espelho vira acorde ' + y.parNome : 'sem simetria';
}

// troca de acorde: que nota vai para onde, com o menor caminho total no círculo. a, b: pitch classes.
// devolve [[de, para]]; nota que fica = [x, x]. Com tamanhos diferentes, uma ponta se divide ou duas se juntam
const dCirc = (a, b) => { const d = (((b - a) % 12) + 12) % 12; return d > 6 ? d - 12 : d; };
function acordeTroca(a, b){
  if(!a.length || !b.length) return [];
  const inv = a.length > b.length, p = inv ? b : a, g = inv ? a : b, w = (x, y) => Math.abs(dCirc(x, y)); let best = null;
  const vai = (i, usados, custo, pares) => { if(best && custo >= best.custo) return;
    if(i === p.length){ let c = custo; const r = pares.slice();
      g.forEach((y, j) => { if(usados & (1 << j)) return; const x = p.reduce((m, z) => w(z, y) < w(m, y) ? z : m); c += w(x, y); r.push([x, y]); });
      if(!best || c < best.custo) best = {custo: c, pares: r}; return; }
    g.forEach((y, j) => { if(!(usados & (1 << j))) vai(i + 1, usados | (1 << j), custo + w(p[i], y), pares.concat([[p[i], y]])); }); };
  vai(0, 0, 0, []);
  return inv ? best.pares.map(([x, y]) => [y, x]) : best.pares;
}

if(typeof module !== 'undefined') module.exports = {ACORDES, ACORDES_MAIS, ACORDES_TODOS, acordeDef, cifraBR, acordeExtenso, acordeIntervalos, acordeFuncao, acordeResolve, acordeSimetria, acordeSimetriaTxt, acordeTroca, dCirc};
