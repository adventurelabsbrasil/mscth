// corda com traste: a conta física (onde fica cada traste, que nota soa), a leitura dos gestos
// (qual dedo pressiona a corda, o bend, a palhetada que atravessa a corda), a guitarra presa ao corpo
// (ombros) e a calibração pela mão de quem toca.
// coordenadas da tela (px). A corda é um segmento em qualquer ângulo: pestana (x0, y0) → cavalete (x1, y1).
// sem DOM: roda na página e no Node (testes).

const NOTAS_CORDA = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const midiFreq = (m, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12);
const nomeMidi = m => { const r = Math.round(m); return NOTAS_CORDA[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1); };

// ---------- física do traste ----------
// distância do traste n até a pestana, numa corda de comprimento L. Afinação igual: cada traste
// deixa a parte que vibra 2^(-1/12) do que era, então o traste 12 cai no meio da corda (a oitava).
const trasteX = (n, L) => L * (1 - Math.pow(2, -n / 12));

// d = distância do dedo até a pestana. Na guitarra o dedo fica atrás do traste e quem corta a corda
// é o traste da frente: soa o primeiro traste depois do dedo. d <= 0 = corda solta.
function trasteDe(d, L, nTrastes){
  if(d <= 0) return 0;
  for(let n = 1; n <= nTrastes; n++) if(trasteX(n, L) >= d) return n;
  return nTrastes;
}

// sem traste (fretless): a nota anda contínua com o dedo, em semitons acima da corda solta
const semitonsLivre = (d, L) => -12 * Math.log2(1 - Math.min(Math.max(d / L, 0), 0.95));

// bend: afastar o dedo da linha da corda estica a corda e sobe a nota (dos dois lados, como empurrar
// ou puxar na guitarra). Até `morta` px nada muda (tremor da mão); em `max` px chega a `semis`.
function bendDe(dy, morta, max, semis){
  const a = Math.abs(dy);
  if(a <= morta) return 0;
  return semis * Math.min(1, (a - morta) / Math.max(1, max - morta));
}

// ---------- geometria da corda ----------
const compr = c => Math.hypot(c.x1 - c.x0, c.y1 - c.y0);
// d: ao longo da corda, a partir da pestana; dy: de lado (perpendicular), positivo à direita de quem vai da pestana ao cavalete
function projeta(c, p){
  const L = compr(c) || 1, ux = (c.x1 - c.x0) / L, uy = (c.y1 - c.y0) / L, rx = p.x - c.x0, ry = p.y - c.y0;
  return {d: rx * ux + ry * uy, dy: -rx * uy + ry * ux};
}
// o ponto da corda a d px da pestana
const pontoEm = (c, d) => { const L = compr(c) || 1; return {x: c.x0 + (c.x1 - c.x0) * d / L, y: c.y0 + (c.y1 - c.y0) * d / L}; };
// corda deitada (atalho)
const deitada = (x0, x1, y) => ({x0, y0: y, x1, y1: y});
// onde acaba o braço (último traste), em distância da pestana
const fimBraco = (c, nTrastes) => trasteX(nTrastes, compr(c));
// zona da palhetada: depois do último traste até o cavalete, até meia corda de cada lado
function naPalhetada(c, nTrastes, p){
  const L = compr(c), q = projeta(c, p);
  return q.d > fimBraco(c, nTrastes) + 0.02 * L && q.d <= L * 1.04 && Math.abs(q.dy) < 0.5 * L;
}

// ---------- leitura dos gestos ----------
// as pontas de dedo da mão do braço → o que soa.
// pontas = [{x, y}], op = {nTrastes, raio, raioBend, bendSemis, livre, antes}
//   raio: a ponta a até `raio` px da linha pressiona sem bend; entre raio e raioBend pressiona com bend;
//   antes: a leitura anterior; quem já pressionava só solta depois de raioBend × 1.15 (histerese).
// Vários dedos na corda: vale o mais perto do cavalete, como na guitarra.
// devolve null (corda solta) ou {traste, semis, bend, dedo, d, dy}
function leBraco(pontas, c, op){
  const L = compr(c), fim = fimBraco(c, op.nTrastes);
  const solta = op.antes ? op.raioBend * 1.15 : op.raioBend;
  let melhor = null;
  pontas.forEach((p, i) => {
    if(!p) return;
    const q = projeta(c, p);
    if(q.d < -0.02 * L || q.d > fim + 0.01 * L || Math.abs(q.dy) > solta) return;
    if(!melhor || q.d > melhor.d) melhor = {d: q.d, dy: q.dy, dedo: i};
  });
  if(!melhor) return null;
  const bend = bendDe(melhor.dy, op.raio, op.raioBend, op.bendSemis);
  const traste = op.livre ? null : trasteDe(melhor.d, L, op.nTrastes);
  const base = op.livre ? semitonsLivre(Math.max(melhor.d, 0), L) : traste;
  return {traste, semis: base + bend, bend, dedo: melhor.dedo, d: melhor.d, dy: melhor.dy};
}

// palhetada: um ponto (a pinça da mão direita) atravessando a linha da corda na zona da palhetada.
// Só conta a travessia com folga `margem` px dos dois lados (o tremor em cima da linha não dispara).
// A força vem da velocidade da travessia (de lado, perpendicular à corda).
function novaPalheta(){ return {lado: 0, t: null, dy: null, ultimo: -1e9}; }
// devolve null ou {vel 0..1, v px/s, dir: +1 / -1}
function palhetaPasso(P, p, t, c, op){
  const dentro = naPalhetada(c, op.nTrastes, p), dy = projeta(c, p).dy;
  const v = P.t !== null && t > P.t ? Math.abs(dy - P.dy) / ((t - P.t) / 1000) : 0;
  P.t = t; P.dy = dy;
  if(!dentro){ P.lado = 0; return null; }   // fora da zona: esquece o lado (entrar já do outro lado não toca)
  if(Math.abs(dy) <= op.margem) return null;
  const lado = dy > 0 ? 1 : -1, antes = P.lado;
  P.lado = lado;
  if(antes === 0 || antes === lado || t - P.ultimo < op.intervaloMin) return null;
  P.ultimo = t;
  const vel = Math.min(1, Math.max(0.15, (v - op.vMin) / Math.max(1, op.vMax - op.vMin)));
  return {vel, v, dir: lado};
}

// tapping: o dedo que cai na corda parada também toca (fraco), como um hammer-on do nada.
// Só no momento em que o dedo chega (antes solta → agora pressionada) e com a corda quase parada;
// com a corda soando, trocar de traste é legato (hammer-on / pull-off / slide) e não toca de novo.
const martela = (antes, agora, energia, limiar) => !antes && !!agora && energia < limiar;

// ---------- guitarra presa ao corpo ----------
// quadro do corpo pelos ombros (já na tela): origem no meio dos ombros, unidade = largura dos ombros,
// eixo x de um ombro ao outro, y perpendicular (pra baixo quando os ombros estão nivelados).
function quadroCorpo(a, b){
  const s = Math.hypot(b.x - a.x, b.y - a.y) || 1, ex = {x: (b.x - a.x) / s, y: (b.y - a.y) / s};
  return {o: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}, s, ex, ey: {x: -ex.y, y: ex.x}};
}
const paraCorpo = (Q, p) => { const rx = p.x - Q.o.x, ry = p.y - Q.o.y; return {x: (rx * Q.ex.x + ry * Q.ex.y) / Q.s, y: (rx * Q.ey.x + ry * Q.ey.y) / Q.s}; };
const doCorpo = (Q, b) => ({x: Q.o.x + Q.s * (b.x * Q.ex.x + b.y * Q.ey.x), y: Q.o.y + Q.s * (b.x * Q.ex.y + b.y * Q.ey.y)});

// a guitarra montada pela mão: o indicador da mão do braço marca a pestana e a pinça da palheta fica
// a `frac` da corda (dentro da zona da palhetada, entre o último traste e o cavalete)
function montaGuitarra(pestana, pinca, frac = 0.85){
  return {x0: pestana.x, y0: pestana.y, x1: pestana.x + (pinca.x - pestana.x) / frac, y1: pestana.y + (pinca.y - pestana.y) / frac};
}

// o braço gira em torno do cavalete na direção de `alvo` (o punho da mão do braço), no máximo `maxGraus`
function inclina(c, alvo, maxGraus){
  const L = compr(c), base = Math.atan2(c.y0 - c.y1, c.x0 - c.x1), quer = Math.atan2(alvo.y - c.y1, alvo.x - c.x1);
  let dif = quer - base; while(dif > Math.PI) dif -= 2 * Math.PI; while(dif < -Math.PI) dif += 2 * Math.PI;
  const lim = maxGraus * Math.PI / 180, a = base + Math.max(-lim, Math.min(lim, dif));
  return {x0: c.x1 + L * Math.cos(a), y0: c.y1 + L * Math.sin(a), x1: c.x1, y1: c.y1};
}

// ---------- calibração ----------
const media = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const desvio = a => { const m = media(a); return Math.sqrt(media(a.map(x => (x - m) * (x - m)))); };
// parado: todas as amostras de pontos [{x,y}] dentro de um círculo de raio `tol`
function parado(pts, tol){
  if(pts.length < 2) return false;
  const mx = media(pts.map(p => p.x)), my = media(pts.map(p => p.y));
  return pts.every(p => Math.hypot(p.x - mx, p.y - my) <= tol);
}
// raio de pressão: onde a pessoa acha que está "na corda" (desvio médio da linha) + 3× o tremor + folga.
// em fração da corda, entre 2% e 8%.
function raioDe(dys, L){
  const r = Math.abs(media(dys)) + 3 * desvio(dys) + 0.01 * L;
  return Math.min(0.08, Math.max(0.02, r / L));
}
// bend máximo: a distância que a pessoa segurou; no mínimo 2× o raio, no máximo 30% da corda
const raioBendDe = (dys, L, raio) => Math.min(0.3, Math.max(raio * 2, media(dys.map(Math.abs)) / L));
// palhetadas fracas e fortes → faixa de velocidade (fração da corda por segundo)
function velsDe(vs, L){
  const lo = Math.min(...vs) / L, hi = Math.max(...vs) / L;
  const vMin = lo * 0.7, vMax = Math.max(hi * 1.1, vMin * 1.8 + 0.05);
  return {vMin, vMax};
}
// margem da palhetada: o tremor da pinça parada, no mínimo 1% da corda
const margemDe = (dys, L) => Math.min(0.05, Math.max(0.01, 3 * desvio(dys) / L));

// filtro One Euro (Casiez, Roussel & Vogel 2012): suaviza o tremor parado sem atrasar o movimento rápido.
function umEuro(minCorte = 1.2, beta = 0.02, dCorte = 1){
  let xa = null, dxa = 0, ta = null;
  const alfa = (corte, dt) => { const tau = 1 / (2 * Math.PI * corte); return 1 / (1 + tau / dt); };
  return (x, t) => {
    if(xa === null || t <= ta){ xa = x; ta = t; return x; }
    const dt = (t - ta) / 1000; ta = t;
    const dx = (x - xa) / dt, ad = alfa(dCorte, dt);
    dxa = ad * dx + (1 - ad) * dxa;
    const a = alfa(minCorte + beta * Math.abs(dxa), dt);
    xa = a * x + (1 - a) * xa;
    return xa;
  };
}

const CORDA_API = {midiFreq, nomeMidi, trasteX, trasteDe, semitonsLivre, bendDe, compr, projeta, pontoEm, deitada, fimBraco, naPalhetada,
  leBraco, novaPalheta, palhetaPasso, martela, quadroCorpo, paraCorpo, doCorpo, montaGuitarra, inclina,
  media, desvio, parado, raioDe, raioBendDe, velsDe, margemDe, umEuro};
if(typeof module !== 'undefined') module.exports = CORDA_API;
else globalThis.CORDA = CORDA_API;
