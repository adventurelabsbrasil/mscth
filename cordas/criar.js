// etapa 1 · criar corda: fechar a pinça (polegar + indicador) com as duas mãos estica uma corda entre elas;
// abrir uma das pinças prende a corda onde está. O comprimento dá a nota: metade do comprimento = uma oitava acima
// (f ∝ 1/L, a mesma lei do traste). Pontos de mão no formato do MediaPipe (21 pontos: 0 punho, 4 polegar, 8 indicador, 9 base do médio).
// sem DOM: roda na página e no Node (testes).

// tamanho da mão: punho → base do dedo médio (não muda quando os dedos abrem ou fecham)
const tamanhoMao = pts => Math.hypot(pts[9].x - pts[0].x, pts[9].y - pts[0].y);
const pontoPinca = pts => ({x: (pts[4].x + pts[8].x) / 2, y: (pts[4].y + pts[8].y) / 2});

// pinça com histerese e confirmação: fecha quando polegar e indicador ficam a menos de `fecha` × mão,
// abre quando passam de `abre` × mão; a troca só vale depois de `quadros` quadros seguidos (um quadro solto não dispara).
function novaPinca(){ return {fechada: false, n: 0}; }
function pincaPasso(P, pts, op){
  const o = Object.assign({fecha: 0.35, abre: 0.55, quadros: 3}, op || {});
  const d = Math.hypot(pts[4].x - pts[8].x, pts[4].y - pts[8].y) / (tamanhoMao(pts) || 1);
  const quer = P.fechada ? d <= o.abre : d < o.fecha;
  if(quer === P.fechada){ P.n = 0; return null; }
  if(++P.n < o.quadros) return null;
  P.fechada = quer; P.n = 0;
  return quer ? 'fechou' : 'abriu';
}

// etapa 2 · espessura pela pegada: pinça = fina; punho fechado numa mão = média; punho nas duas = grossa.
// punho: TODAS as pontas dos 4 dedos perto do punho. Vale a ponta mais distante (em proporção da mão): numa pinça
// com os outros dedos dobrados, o indicador ainda fica esticado lá na frente (≈ 1.5) e não vira punho; punho ≈ 0.9.
const PONTAS = [8, 12, 16, 20];
const abertura = pts => Math.max(...PONTAS.map(i => Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y))) / (tamanhoMao(pts) || 1);
// pegada = pinça ou punho, com histerese e confirmação de `quadros` (a pinça como antes; o punho fecha < 1.2 e abre > 1.45)
function novaPegada(){ return {fechada: false, n: 0, punho: false, np: 0}; }
function pegadaPasso(G, pts, op){
  const o = Object.assign({fecha: 0.35, abre: 0.55, punhoFecha: 1.2, punhoAbre: 1.45, quadros: 3}, op || {});
  const a = abertura(pts), d = Math.hypot(pts[4].x - pts[8].x, pts[4].y - pts[8].y) / (tamanhoMao(pts) || 1);
  const querPunho = G.punho ? a <= o.punhoAbre : a < o.punhoFecha;
  if(querPunho !== G.punho){ if(++G.np >= o.quadros){ G.punho = querPunho; G.np = 0; } } else G.np = 0;
  const querFechada = querPunho || (G.fechada ? d <= o.abre : d < o.fecha);
  if(querFechada === G.fechada){ G.n = 0; return null; }
  if(++G.n < o.quadros) return null;
  G.fechada = querFechada; G.n = 0;
  return querFechada ? 'fechou' : 'abriu';
}
// espessura: 0 fina, 1 média, 2 grossa. d = diâmetro relativo (média = √2: metade do caminho até uma oitava abaixo)
const ESPESSURAS = [{nome: 'fina', d: 1, brilho: 1}, {nome: 'média', d: Math.SQRT2, brilho: 0.72}, {nome: 'grossa', d: 2, brilho: 0.5}];
const espessuraDe = (punhoA, punhoB) => (punhoA ? 1 : 0) + (punhoB ? 1 : 0);

// comprimento e espessura → nota (MIDI fracionário). Mersenne: f = (1/2L)·√(T/μ), e μ ∝ d² (mesmo material e tensão),
// então f ∝ 1/(L·d): metade do comprimento = oitava acima; o dobro da espessura = oitava abaixo.
const notaDoComprimento = (L, Lref, midiRef, d = 1) => midiRef + 12 * Math.log2(Lref / Math.max(L, 1)) - 12 * Math.log2(d);
// com encaixe: a nota inteira mais próxima, e quantos cents a corda desenhada está fora dela
function notaCorda(L, Lref, midiRef, encaixa, d = 1){
  const m = notaDoComprimento(L, Lref, midiRef, d), r = Math.round(m);
  return {midi: encaixa ? r : m, cents: Math.round((m - r) * 100)};
}

// a criação: 'livre' (esperando as duas pinças) → 'esticando' (corda viva entre as pinças) → ao abrir uma pinça,
// prende a corda (se tiver pelo menos minL px) e vai pra 'espera' até as duas abrirem (não emenda outra corda sem querer).
// a, b = {fechada, p, punho?} das duas mãos (ou null se a mão sumiu). A corda guarda a espessura da pegada (esp 0..2)
// do último instante em que as duas estavam fechadas. Devolve {estado, viva?, criou?, cancelou?}
function novoCriar(){ return {estado: 'livre', viva: null}; }
function criarPasso(E, a, b, minL){
  const fechadas = a && b && a.fechada && b.fechada;
  if(E.estado === 'livre'){
    if(fechadas){ E.estado = 'esticando'; E.viva = {x0: a.p.x, y0: a.p.y, x1: b.p.x, y1: b.p.y, esp: espessuraDe(a.punho, b.punho)}; }
    return {estado: E.estado, viva: E.viva};
  }
  if(E.estado === 'esticando'){
    if(fechadas){ E.viva = {x0: a.p.x, y0: a.p.y, x1: b.p.x, y1: b.p.y, esp: espessuraDe(a.punho, b.punho)}; return {estado: E.estado, viva: E.viva}; }
    const c = E.viva; E.viva = null; E.estado = 'espera';
    if(Math.hypot(c.x1 - c.x0, c.y1 - c.y0) >= minL) return {estado: E.estado, criou: c};
    return {estado: E.estado, cancelou: true};
  }
  // espera: as duas pinças (ou mãos) precisam abrir antes da próxima corda
  if(!(a && a.fechada) && !(b && b.fechada)) E.estado = 'livre';
  return {estado: E.estado};
}

// distância de um ponto até o segmento da corda (pra clicar numa corda e tocá-la)
function distSegmento(c, p){
  const dx = c.x1 - c.x0, dy = c.y1 - c.y0, L2 = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((p.x - c.x0) * dx + (p.y - c.y0) * dy) / L2));
  return Math.hypot(p.x - (c.x0 + u * dx), p.y - (c.y0 + u * dy));
}

const CRIAR_API = {tamanhoMao, pontoPinca, novaPinca, pincaPasso, abertura, novaPegada, pegadaPasso, ESPESSURAS, espessuraDe, notaDoComprimento, notaCorda, novoCriar, criarPasso, distSegmento};
if(typeof module !== 'undefined') module.exports = CRIAR_API;
else globalThis.CRIAR = CRIAR_API;
