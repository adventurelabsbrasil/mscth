const test = require('node:test'), assert = require('node:assert/strict');
const S = require('./violao-sintetico.js'), {Geo, Formas} = S, L = require('../violao-camera/leitor.js');
const W = 1280, H = 720, forma = id => Formas.FORMAS.find(f => f.id === id);

// cenário: câmera (verdade) + imagem exibida (espelhada ou não). O leitor só conhece os cantos da imagem exibida.
const base = Geo.cantosPadrao(W, H), persp = [{x: 210, y: 260}, {x: 205, y: 390}, {x: 1010, y: 430}, {x: 1020, y: 230}];
const girar = (cs, k) => cs.map(p => { let x = p.x - W / 2, y = p.y - H / 2; for(let i = 0; i < k; i++) [x, y] = [-y, x]; return {x: W / 2 + x * (k % 2 ? 0.7 : 1), y: H / 2 + y * (k % 2 ? 0.7 : 1)}; });
const espelha = cs => cs.map(p => ({x: W - p.x, y: p.y}));
const CENARIOS = {destro: base, perspectiva: persp, 'girado 90': girar(base, 1), 'girado 180': girar(base, 2), 'girado 270': girar(base, 3), canhoto: espelha(base), 'canhoto em perspectiva': espelha(persp)};
function monta(cantos, espelhado = false){ const Gt = Geo.criaGeometria(cantos), fx = espelhado ? (p => ({x: W - p.x, y: p.y})) : (p => p), Gd = Geo.criaGeometria(cantos.map(fx));
  const lt = L.criaLeitor(); lt.definirGeometria(Gd); return {Gt, Gd, lt, mao: ds => S.maoSintetica(Gt, ds).map(fx)}; }
function le(ctx, dedos, frames = 20, t0 = 0){ let r; for(let k = 0; k < frames; k++) r = ctx.lt.atualiza([ctx.mao(dedos)], t0 + k / 30); return r; }

test('formas comuns são lidas em todos os cenários: destro, canhoto, espelhado, girado, em perspectiva', () => {
  const ids = ['x32010', 'x02220', '320003', 'xx0232', '022100', 'x02210', '022000', 'xx0231', '320001', 'x02010'];
  for(const [nome, cantos] of Object.entries(CENARIOS)) for(const esp of [false, true]) for(const id of ids){
    const f = forma(id), ctx = monta(cantos, esp), r = le(ctx, S.dedosDaForma(f));
    assert.equal(r.nome.cifra, f.rotulo, `${nome}${esp ? ' espelhado' : ''} ${id}`); assert.equal(r.estado, 'ok', `${nome} ${id}`);
    // os dedos caem exatamente nas células da forma, cordas não invertidas
    const esperado = S.dedosDaForma(f).map(d => `${d.corda}/${d.casa}`).sort(), lido = r.dedos.map(d => `${d.corda}/${d.casa}`).sort(); assert.deepEqual(lido, esperado, `${nome}${esp ? ' espelhado' : ''} ${id}`); }
});
test('pestana: F e Si menor (forma de Mi e de Lá com pestana), vista dos dois lados', () => {
  for(const ponta of ['aguda', 'grave']) for(const id of ['E@1', 'Am@2', 'E@5', 'Em@3']){
    const f = forma(id), ctx = monta(persp, false), r = le(ctx, S.dedosDaForma(f, {ponta}));
    assert.equal(r.nome.cifra, f.rotulo, `${id} ${ponta}`); const idx = r.dedos.find(d => d.dedo === 1); assert.ok(idx.pestana, 'pestana vista ' + id); assert.ok(idx.pestana.de - idx.pestana.ate >= 3); }
});
test('formato da saída: dedos {dedo, corda, casa, confianca}, hipóteses com pontuação, divergências', () => {
  const ctx = monta(base), r = le(ctx, S.dedosDaForma(forma('x32010')));
  assert.deepEqual(Object.keys(r.dedos[0]).sort(), ['casa', 'confianca', 'corda', 'dedo']);
  assert.deepEqual(r.dedos.map(d => [d.dedo, d.corda, d.casa]), [[1, 2, 1], [2, 4, 2], [3, 5, 3]]);
  assert.ok(r.dedos.every(d => d.confianca > 0.5 && d.confianca <= 1));
  const h = r.hipoteses; assert.ok(h.length >= 2); assert.equal(h[0].rotulo, 'C'); assert.ok(h[0].pontuacao > h[1].pontuacao); assert.ok(h.every((x, i) => i === 0 || x.pontuacao <= h[i - 1].pontuacao + 1e-9));
  assert.deepEqual(h[0].divergencias, []); assert.equal(h[0].forma, 'x32010'); assert.equal(r.melhorForma.forma, 'x32010');
  assert.deepEqual(r.supostas, {soltas: [3, 1], abafadas: [6]}); assert.equal(r.nome.titulo, 'Dó maior'); assert.equal(r.nome.inversao, 0);
  for(const k of ['t', 'estado', 'dedos', 'nome', 'supostas', 'hipoteses', 'melhorForma', 'fixada']) assert.ok(k in r, k);
});
test('inversão aparece quando o baixo não é a fundamental (D/F♯, G/B)', () => {
  let r = le(monta(base), S.dedosDaForma(forma('200232'))); assert.equal(r.nome.cifra, 'D/F♯'); assert.equal(r.nome.inversao, 1); assert.match(r.nome.inversaoTxt, /1ª inversão/); assert.match(r.nome.extenso, /no baixo/);
  r = le(monta(base), S.dedosDaForma(forma('x32010'))); assert.equal(r.nome.inversao, 0);
});
test('1 nota: a nota. 2 notas: o intervalo', () => {
  let r = le(monta(base), [{dedo: 2, corda: 2, casa: 3}]); assert.equal(r.nome.tipo, 'nota'); assert.equal(r.nome.titulo, 'Ré'); assert.equal(r.supostas, null);
  r = le(monta(base), [{dedo: 1, corda: 2, casa: 5}, {dedo: 3, corda: 3, casa: 7}]); assert.equal(r.nome.tipo, 'intervalo'); assert.equal(r.nome.titulo, 'Segunda maior');   // mi (2ª, casa 5 = mi) e fá♯... 
  r = le(monta(base), [{dedo: 1, corda: 5, casa: 3}, {dedo: 3, corda: 2, casa: 4}]); assert.equal(r.nome.tipo, 'intervalo');
  r = le(monta(base), []); assert.equal(r.estado, 'vazio'); assert.equal(r.nome, null); assert.deepEqual(r.dedos, []);
});
test('3 notas fora do dicionário: só as notas apertadas, e diz que as soltas não se sabe', () => {
  const r = le(monta(base), [{dedo: 1, corda: 1, casa: 5}, {dedo: 2, corda: 2, casa: 6}, {dedo: 3, corda: 3, casa: 7}]);
  assert.ok(['acorde', 'notas'].includes(r.nome.tipo)); assert.equal(r.hipoteses[0].origem, 'livre'); assert.equal(r.supostas, null);
});
test('a forma a 1 dedo errado: vira incerto, e mostra qual dedo está fora e onde deveria estar', () => {
  // Dó com o indicador uma casa acima: (2ª corda, casa 2 em vez de 1)
  const r = le(monta(base), [{dedo: 1, corda: 2, casa: 2}, {dedo: 2, corda: 4, casa: 2}, {dedo: 3, corda: 5, casa: 3}]);
  assert.equal(r.estado, 'incerto'); assert.ok(r.hipoteses.length >= 2);
  const c = r.hipoteses.find(h => h.rotulo === 'C'); assert.ok(c, 'Dó entre as hipóteses'); assert.deepEqual(c.divergencias, [{dedo: 1, onde: {corda: 2, casa: 2}, deveria: {corda: 2, casa: 1}}]);
  assert.deepEqual(r.melhorForma.divergencias, c.divergencias); assert.equal(r.melhorForma.rotulo, 'C');
  // falta um dedo: dedo em falta, com onde = null
  const q = le(monta(base), [{dedo: 2, corda: 4, casa: 2}, {dedo: 3, corda: 5, casa: 3}, {dedo: 4, corda: 2, casa: 3}]);
  assert.ok(q.hipoteses.some(h => h.divergencias.length && h.divergencias.every(d => d.deveria || d.onde)));
});
test('acorde válido nunca recebe "correção": divergências vazias para a hipótese que lidera', () => {
  for(const id of ['x32010', 'x02220', '320003', 'xx0232', '022100', 'x02210', '022000', 'xx0231', 'E@1', 'Am@2', 'D@5']){ const r = le(monta(base), S.dedosDaForma(forma(id)));
    assert.equal(r.estado, 'ok', id); assert.deepEqual(r.hipoteses[0].divergencias, [], id); }
});
test('incerto mostra 2 hipóteses; clicar numa fixa até a mão soltar o acorde', () => {
  const ctx = monta(base), errado = [{dedo: 1, corda: 2, casa: 1}, {dedo: 2, corda: 4, casa: 2}, {dedo: 3, corda: 5, casa: 4}];
  let r = le(ctx, errado); assert.equal(r.estado, 'incerto'); assert.ok(r.hipoteses.length >= 2); const escolhida = r.hipoteses.find(h => h.rotulo === 'C'); assert.ok(escolhida);
  ctx.lt.fixar('C'); r = le(ctx, errado, 30, 1); assert.equal(r.estado, 'fixada'); assert.equal(r.fixada, 'C'); assert.equal(r.nome.cifra, 'C'); assert.equal(r.hipoteses[0].rotulo, 'C');
  // a mão segue no acorde por bastante tempo: continua fixa, sem piscar
  r = le(ctx, errado, 90, 2); assert.equal(r.fixada, 'C');
  // mão solta o acorde (nenhum dedo no braço) por meio segundo: solta a escolha
  let t = 5; for(let k = 0; k < 10; k++) r = ctx.lt.atualiza([], t += 1 / 30); assert.equal(r.fixada, 'C', 'ainda dentro do meio segundo');
  for(let k = 0; k < 10; k++) r = ctx.lt.atualiza([], t += 1 / 30); assert.equal(r.fixada, null); assert.equal(r.estado, 'vazio');
  // volta a errar: agora sem fixação
  r = le(ctx, errado, 30, 6); assert.equal(r.estado, 'incerto');
});
test('fixar em outro acorde: a escolha cai sozinha quando a mão vira outra forma', () => {
  const ctx = monta(base), errado = [{dedo: 1, corda: 2, casa: 1}, {dedo: 2, corda: 4, casa: 2}, {dedo: 3, corda: 5, casa: 4}];
  le(ctx, errado, 20); ctx.lt.fixar('C'); assert.equal(le(ctx, errado, 5, 1).fixada, 'C');
  const r = le(ctx, S.dedosDaForma(forma('022000')), 40, 2); assert.equal(r.fixada, null); assert.equal(r.nome.cifra, 'Em');
});
test('a mão do braço é a que tem mais dedos no braço; a outra mão (da palhetada) é ignorada', () => {
  const ctx = monta(base), f = forma('x02210'), mao = ctx.mao(S.dedosDaForma(f)), longe = mao.map(p => ({x: p.x * 0.3 + 40, y: p.y * 0.3 + 560}));
  for(const ordem of [[mao, longe], [longe, mao]]){ ctx.lt.reinicia(); let r; for(let k = 0; k < 20; k++) r = ctx.lt.atualiza(ordem, k / 30); assert.equal(r.nome.cifra, 'Am'); }
});
test('dedo esticado no ar (não apertando) é ignorado', () => {
  const ctx = monta(base), r = le(ctx, [{dedo: 1, corda: 2, casa: 1}, {dedo: 2, corda: 4, casa: 2}, {dedo: 3, corda: 5, casa: 3}]);   // o dedo 4 não está na lista: fica esticado
  assert.deepEqual(r.dedos.map(d => d.dedo), [1, 2, 3]);
});
test('sem calibração não lê nada e não quebra', () => { const lt = L.criaLeitor(), r = lt.atualiza([[]], 0); assert.equal(r.estado, 'vazio'); assert.equal(r.aviso, 'sem calibração'); });
test('o nome não pisca: uma leitura ruim de 1 quadro não troca o acorde', () => {
  const ctx = monta(base), C = S.dedosDaForma(forma('x32010')); let r = le(ctx, C, 30); assert.equal(r.nome.cifra, 'C');
  r = ctx.lt.atualiza([ctx.mao([{dedo: 1, corda: 2, casa: 3}, {dedo: 2, corda: 4, casa: 5}, {dedo: 3, corda: 5, casa: 1}])], 30 / 30); assert.equal(r.nome.cifra, 'C');
  for(let k = 0; k < 20; k++) r = ctx.lt.atualiza([ctx.mao(C)], 1.1 + k / 30); assert.equal(r.nome.cifra, 'C');
});
