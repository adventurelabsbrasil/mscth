// corda com traste: a conta física (onde fica cada traste, que nota soa) e a leitura dos gestos
// (qual dedo pressiona a corda, o bend, a palhetada que atravessa a corda).
// as coordenadas são da tela (px), com a corda deitada: pestana em x0, cavalete em x1, altura y.
// sem DOM: roda na página e no Node (testes).

const NOTAS_CORDA = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const midiFreq = (m, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12);
const nomeMidi = m => { const r = Math.round(m); return NOTAS_CORDA[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1); };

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

// geometria: corda = {x0, x1, y, dir}; dir = +1 (pestana à esquerda) ou -1 (canhoto, pestana à direita)
const L_ = c => Math.abs(c.x1 - c.x0);
const dPestana = (c, x) => (x - c.x0) * c.dir;
// onde acaba o braço (último traste) e começa a zona da palhetada, em distância da pestana
const fimBraco = (c, nTrastes) => trasteX(nTrastes, L_(c));
const naPalhetada = (c, nTrastes, x) => { const d = dPestana(c, x); return d > fimBraco(c, nTrastes) + 0.02 * L_(c) && d <= L_(c); };

// as pontas de dedo da mão do braço → o que soa.
// pontas = [{x, y}], op = {nTrastes, raio, raioBend, bendSemis, livre, antes}
//   raio: a ponta a até `raio` px da linha pressiona sem bend; entre raio e raioBend pressiona com bend;
//   antes: a leitura anterior; quem já pressionava só solta depois de raioBend × 1.15 (histerese).
// Vários dedos na corda: vale o mais perto do cavalete, como na guitarra.
// devolve null (corda solta) ou {traste, semis, bend, dedo, d}
function leBraco(pontas, c, op){
  const L = L_(c), fim = fimBraco(c, op.nTrastes);
  const solta = op.antes ? op.raioBend * 1.15 : op.raioBend;
  let melhor = null;
  pontas.forEach((p, i) => {
    if(!p) return;
    const d = dPestana(c, p.x), dy = p.y - c.y;
    if(d < -0.02 * L || d > fim + 0.01 * L || Math.abs(dy) > solta) return;
    if(!melhor || d > melhor.d) melhor = {d, dy, dedo: i};
  });
  if(!melhor) return null;
  const bend = bendDe(melhor.dy, op.raio, op.raioBend, op.bendSemis);
  const traste = op.livre ? null : trasteDe(melhor.d, L, op.nTrastes);
  const base = op.livre ? semitonsLivre(Math.max(melhor.d, 0), L) : traste;
  return {traste, semis: base + bend, bend, dedo: melhor.dedo, d: melhor.d, dy: melhor.dy};
}

// palhetada: um ponto (a pinça da mão direita) atravessando a linha da corda na zona da palhetada.
// Só conta a travessia com folga `margem` px dos dois lados (o tremor em cima da linha não dispara).
// A força vem da velocidade da travessia.
function novaPalheta(){ return {lado: 0, t: null, y: null, ultimo: -1e9}; }
// devolve null ou {vel 0..1, dir: +1 descendo / -1 subindo}
function palhetaPasso(P, x, y, t, c, op){
  const dentro = naPalhetada(c, op.nTrastes, x);
  const vy = P.t !== null && t > P.t ? (y - P.y) / ((t - P.t) / 1000) : 0;
  P.t = t; P.y = y;
  if(!dentro){ P.lado = 0; return null; }   // fora da zona: esquece o lado (entrar já do outro lado não toca)
  const dy = y - c.y;
  if(Math.abs(dy) <= op.margem) return null;
  const lado = dy > 0 ? 1 : -1, antes = P.lado;
  P.lado = lado;
  if(antes === 0 || antes === lado || t - P.ultimo < op.intervaloMin) return null;
  P.ultimo = t;
  const v = Math.abs(vy), vel = Math.min(1, Math.max(0.15, (v - op.vMin) / (op.vMax - op.vMin)));
  return {vel, dir: lado};
}

// tapping: o dedo que cai na corda parada também toca (fraco), como um hammer-on do nada.
// Só no momento em que o dedo chega (antes solta → agora pressionada) e com a corda quase parada;
// com a corda soando, trocar de traste é legato (hammer-on / pull-off / slide) e não toca de novo.
const martela = (antes, agora, energia, limiar) => !antes && !!agora && energia < limiar;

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

const CORDA_API = {midiFreq, nomeMidi, trasteX, trasteDe, semitonsLivre, bendDe, dPestana, fimBraco, naPalhetada, leBraco, novaPalheta, palhetaPasso, martela, umEuro};
if(typeof module !== 'undefined') module.exports = CORDA_API;
else globalThis.CORDA = CORDA_API;
