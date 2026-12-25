// bateria no ar: a batida é um pico de velocidade para baixo que para de repente.
// Puro (sem DOM): detector de batida, peças do kit, aceno de cabeça (bumbo) e boca aberta (chimbal aberto).
'use strict';

// Detector de batida para um ponto que se move na vertical (y cresce para baixo, em px).
// `tam` é a régua (tamanho da mão, ou altura do rosto): as velocidades ficam em réguas por segundo,
// então não dependem da distância até a câmera.
// Arma quando desce mais rápido que `arma`; dispara quando a velocidade cai abaixo de `solta`·pico
// (já na freada, antes da parada total: ganha uns 30 ms) e se o curso desde o início passou de `curso`.
// Mais rápido que `salto` réguas por segundo é erro de leitura (uma batida forte chega a ~15): zera. Medido em velocidade,
// e não por quadro, porque a câmera pode rodar a 30 ou a 15 quadros por segundo (no teste real, 16).
function golpe(opcoes){
  const o = Object.assign({arma: 2.5, curso: 0.15, solta: 0.6, refrat: 90, salto: 25, vMax: 12, alfa: 0.85}, opcoes);
  let xAnt = null, yAnt = null, tAnt = 0, vy = 0, armado = false, pico = 0, y0 = 0, ultimo = -1e9;
  // x é opcional: com ele, o salto de leitura conta também o movimento lateral
  return function(y, t, tam, x){
    const dx = x == null || xAnt == null ? 0 : (x - xAnt) / tam; xAnt = x == null ? null : x;
    if(yAnt === null || t - tAnt > 150 || !(tam > 0)){ yAnt = y; tAnt = t; vy = 0; armado = false; return {vy: 0, bate: null}; }
    const dt = (t - tAnt) / 1000; if(dt <= 0) return {vy, bate: null};
    const dy = (y - yAnt) / tam, yA = yAnt; yAnt = y; tAnt = t;
    if(Math.hypot(dx, dy) / dt > o.salto){ armado = false; vy = 0; return {vy: 0, bate: null}; }
    vy = o.alfa * (dy / dt) + (1 - o.alfa) * vy;
    if(!armado){
      if(vy > o.arma && t - ultimo > o.refrat){ armado = true; pico = vy; y0 = yA; }
      return {vy, bate: null};
    }
    if(vy > pico) pico = vy;
    if(vy < pico * o.solta){
      armado = false;
      const curso = (y - y0) / tam; if(curso < o.curso) return {vy, bate: null};
      ultimo = t;
      const vel = Math.max(0.3, Math.min(1, 0.3 + 0.7 * (pico - o.arma) / (o.vMax - o.arma)));
      return {vy, bate: {vel, pico, curso}};
    }
    return {vy, bate: null};
  };
}

// Kit visto como espelho (a mão esquerda aparece à esquerda): chimbal e prato à esquerda, condução à direita.
// Posições em fração da tela, ajustadas ao primeiro teste real (a esquerda bateu entre 21 e 55% da largura, a direita
// entre 39 e 81%; abaixo de ~75% da altura a mão sai da imagem no fim da batida).
const PECAS = [
  {id: 'prato', nome: 'prato', x: 0.24, y: 0.24, r: 0.07, cor: '#e8c35a'},
  {id: 'chimbal', nome: 'chimbal', x: 0.26, y: 0.52, r: 0.07, cor: '#d6d27a'},
  {id: 'tom1', nome: 'tom 1', x: 0.43, y: 0.32, r: 0.065, cor: '#6fa8ff'},
  {id: 'tom2', nome: 'tom 2', x: 0.57, y: 0.32, r: 0.065, cor: '#8f7dff'},
  {id: 'caixa', nome: 'caixa', x: 0.41, y: 0.64, r: 0.075, cor: '#e9e9e4'},
  {id: 'surdo', nome: 'surdo', x: 0.61, y: 0.64, r: 0.075, cor: '#ff8a5c'},
  {id: 'conducao', nome: 'condução', x: 0.76, y: 0.3, r: 0.075, cor: '#e8a54a'}
];
function kit(W, H){
  return PECAS.map(p => Object.assign({}, p, {cx: p.x * W, cy: p.y * H, rx: p.r * W, ry: p.r * W * 0.62}));
}
// peça mais perto do ponto (distância medida em raios da elipse); nada se estiver longe de todas
function pecaEm(p, pecas, limite){
  let melhor = null, dm = limite == null ? 1.8 : limite;
  for(const q of pecas){ const d = Math.hypot((p.x - q.cx) / q.rx, (p.y - q.cy) / q.ry); if(d < dm){ dm = d; melhor = q.id; } }
  return melhor;
}

// rosto (pontos do FaceLandmarker): 1 = ponta do nariz, 10 = testa, 152 = queixo, 13/14 = lábios
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alturaRosto = lm => dist(lm[10], lm[152]);
// boca aberta com histerese: abre acima de `abre`, fecha abaixo de `fecha` (fração da altura do rosto)
function boca(opcoes){
  const o = Object.assign({abre: 0.12, fecha: 0.07}, opcoes); let aberta = false;
  return lm => { const r = dist(lm[13], lm[14]) / (alturaRosto(lm) || 1); aberta = aberta ? r > o.fecha : r > o.abre; return {aberta, r}; };
}
// aceno de cabeça para baixo = bumbo: o mesmo detector de batida no nariz, com a altura do rosto como régua
const aceno = opcoes => golpe(Object.assign({arma: 0.9, curso: 0.06, solta: 0.45, refrat: 140, salto: 8, vMax: 4, alfa: 0.6}, opcoes));

const BATERIA = {golpe, kit, pecaEm, boca, aceno, alturaRosto, PECAS};
if(typeof module !== 'undefined' && module.exports) module.exports = BATERIA;
if(typeof window !== 'undefined') window.BATERIA = BATERIA;
