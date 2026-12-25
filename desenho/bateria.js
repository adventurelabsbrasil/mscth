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

// ---------- longe: corpo inteiro (pontos do PoseLandmarker, já na tela e espelhados) ----------
// 11/12 ombros, 23/24 quadris, 15/16 punhos, 19/20 indicadores, 25/26 joelhos, 27/28 tornozelos, 29/30 calcanhares,
// 31/32 pontas dos pés. Espelhado: o lado esquerdo da pessoa aparece à esquerda da tela.
const meio = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
// réguas do corpo: largura dos ombros e tronco (meio dos ombros → meio dos quadris)
function regua(lm){
  const om = meio(lm[11], lm[12]), qu = meio(lm[23], lm[24]);
  return {om, ombros: Math.abs(lm[11].x - lm[12].x) || 1, tronco: dist(om, qu) || 1};
}
// kit em volta do corpo: x em larguras de ombro a partir do meio dos ombros, y em troncos a partir da linha dos ombros
const PECAS_CORPO = [
  {id: 'prato', nome: 'prato', dx: -1.05, dy: 0.0, r: 0.36, cor: '#e8c35a'},
  {id: 'chimbal', nome: 'chimbal', dx: -0.95, dy: 0.55, r: 0.34, cor: '#d6d27a'},
  {id: 'tom1', nome: 'tom 1', dx: -0.33, dy: 0.32, r: 0.3, cor: '#6fa8ff'},
  {id: 'tom2', nome: 'tom 2', dx: 0.33, dy: 0.32, r: 0.3, cor: '#8f7dff'},
  {id: 'caixa', nome: 'caixa', dx: -0.4, dy: 0.85, r: 0.36, cor: '#e9e9e4'},
  {id: 'surdo', nome: 'surdo', dx: 0.8, dy: 0.85, r: 0.36, cor: '#ff8a5c'},
  {id: 'conducao', nome: 'condução', dx: 1.05, dy: 0.1, r: 0.36, cor: '#e8a54a'}
];
function kitCorpo(R){
  return PECAS_CORPO.map(p => Object.assign({}, p, {cx: R.om.x + p.dx * R.ombros, cy: R.om.y + p.dy * R.tronco, rx: p.r * R.ombros, ry: p.r * R.ombros * 0.62}));
}
// pedal do chimbal: a ponta do pé esquerdo em relação ao repouso (pé apoiado = ponta mais baixa na tela, y maior).
// O repouso acompanha na hora quando a ponta desce e esquece devagar quando sobe (pra levantar o pé não virar repouso).
// Aberto quando levantou mais que `abre` réguas (régua = meia canela); fecha abaixo de `fecha`.
function pedalChimbal(opcoes){
  const o = Object.assign({abre: 0.22, fecha: 0.12, esquece: 0.04}, opcoes); let rep = null, tAnt = 0, aberto = false;
  return function(y, t, tam){
    if(rep === null || t - tAnt > 1000){ rep = y; tAnt = t; aberto = false; return {aberto, sobe: 0}; }
    const dt = Math.min(0.2, (t - tAnt) / 1000); tAnt = t;
    if(y > rep) rep = y; else rep -= o.esquece * tam * dt;
    const sobe = (rep - y) / tam;
    aberto = aberto ? sobe > o.fecha : sobe > o.abre;
    return {aberto, sobe};
  };
}
// pé batendo (bumbo, ou o "tchik" do pedal do chimbal): o detector de batida na ponta do pé, régua = meia canela
const pisada = opcoes => golpe(Object.assign({arma: 1.6, curso: 0.1, solta: 0.5, refrat: 110, salto: 12, vMax: 7, alfa: 0.8}, opcoes));
const reguaPe = (lm, lado) => 0.5 * (dist(lm[lado === 'esq' ? 25 : 26], lm[lado === 'esq' ? 27 : 28]) || 1);

const BATERIA = {golpe, kit, pecaEm, boca, aceno, alturaRosto, PECAS, regua, kitCorpo, PECAS_CORPO, pedalChimbal, pisada, reguaPe};
if(typeof module !== 'undefined' && module.exports) module.exports = BATERIA;
if(typeof window !== 'undefined') window.BATERIA = BATERIA;
