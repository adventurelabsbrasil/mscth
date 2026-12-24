// pads no ar: lógica pura (sem DOM). A mão não imita piano: aponta uma faixa larga e fecha a pinça
// (polegar no indicador), o gesto que a câmera lê com mais firmeza. Só existem notas da escala.

// faixa sob u (0..1) entre n faixas iguais, com folga: pra trocar de faixa a ponta tem que entrar `folga`
// (fração da largura de uma faixa) além da borda. Fora de 0..1 devolve null.
function faixa(u, n, atual, folga){
  if(u < 0 || u > 1) return null;
  const f = folga == null ? 0.2 : folga, i = Math.min(n - 1, Math.floor(u * n));
  if(atual == null || i === atual) return i;
  const borda = i > atual ? (atual + 1) / n : atual / n;
  return Math.abs(u - borda) > f / n ? i : atual;
}

// melodia: uma oitava da escala maior a partir da tônica (8 faixas, a última é a tônica de cima)
const MAIOR = [0, 2, 4, 5, 7, 9, 11, 12];
function melodia(tonica){ return MAIOR.map(i => tonica + i); }

// acordes do campo harmônico mais usados (I, IV, V, vi), em voicing fechado na região do baixo do piano
function acordes(tonica){
  const nomes = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const tri = (r, menor) => { const b = 48 + ((r - 48) % 12 + 12) % 12; return [b - 12, b, b + (menor ? 3 : 4), b + 7]; };
  return [[0, false, 'I'], [5, false, 'IV'], [7, false, 'V'], [9, true, 'vi']].map(([i, m, grau]) => {
    const r = tonica + i;
    return {nome: nomes[r % 12] + (m ? 'm' : ''), grau, notas: tri(r, m)};
  });
}

// razão da pinça: distância polegar–indicador em tamanhos de mão (pulso → nó do médio)
function razaoPinca(lm){
  const tam = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y) || 1;
  return Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / tam;
}

// roll em modo espera: notas (midi) → faixas; a música só anda quando a faixa certa é tocada
function rollDeNotas(notas, mel, passo){
  return notas.map((m, i) => ({t: 2 + i * (passo || 1.1), m, faixa: mel.indexOf(m)}));
}

const PADS = {faixa, melodia, acordes, razaoPinca, rollDeNotas, MAIOR};
if(typeof module !== 'undefined') module.exports = PADS;
if(typeof window !== 'undefined') window.PADS = PADS;
