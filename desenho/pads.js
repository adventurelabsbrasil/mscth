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

// pinça que se ajusta à mão de quem toca: com a mão relaxada o polegar fica perto do indicador (razão 0,3–0,5), e
// um limiar fixo de abrir em 0,45 deixava a pinça "sempre fechada". Aprende das últimas razões o típico fechado
// (percentil 10) e o típico aberto (percentil 75) e põe fechar a 30% e abrir a 50% do caminho entre os dois.
function pincaAdapt(opts){
  const o = Object.assign({fecha: 0.2, abre: 0.32, janela: 240}, opts || {});
  const hist = []; let fechada = false, fecha = o.fecha, abre = o.abre, n = 0;
  const f = function(r){
    hist.push(r); if(hist.length > o.janela) hist.shift();
    if(++n % 15 === 0 && hist.length >= 60){
      const s = hist.slice().sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.1)], hi = s[Math.floor(s.length * 0.75)];
      if(hi - lo > 0.15){ fecha = Math.min(0.3, Math.max(0.1, lo + 0.3 * (hi - lo))); abre = Math.min(0.5, Math.max(fecha + 0.08, lo + 0.5 * (hi - lo))); }
    }
    if(fechada && r > abre) fechada = false; else if(!fechada && r < fecha) fechada = true;
    return fechada;
  };
  f.limiares = () => ({fecha, abre});
  return f;
}

// ---- leque: o antebraço gira em volta do cotovelo apoiado na mesa ----
// ângulo do ponto p visto do pivô (cotovelo), em graus: 0 = pra cima na tela, + = pra direita
function angulo(p, pivo){ return Math.atan2(p.x - pivo.x, pivo.y - p.y) * 180 / Math.PI; }
// o cotovelo fica fora da imagem: estima pela direção da mão (dedos → pulso continua pelo antebraço) e pelo tamanho
// dela (antebraço ≈ k × pulso→nó do médio)
function pivoDaMao(pulso, meio, k){
  const dx = pulso.x - meio.x, dy = pulso.y - meio.y, l = Math.hypot(dx, dy) || 1, f = (k || 3.3);
  return {x: pulso.x + dx / l * f * l, y: pulso.y + dy / l * f * l};
}
// fatia sob o ângulo theta num leque de `abertura` graus centrado em `centro`, com n fatias e folga na borda
function setor(theta, centro, abertura, n, atual, folga){
  return faixa((theta - (centro - abertura / 2)) / abertura, n, atual, folga);
}
// acordes do leque pela gravitação tonal: centro = I (casa); esquerda = IV e ii (afasta); direita = V e vi (puxa de volta)
function acordesLeque(tonica){
  const a = acordes(tonica), nomes = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const r = tonica + 2, b = 48 + ((r - 48) % 12 + 12) % 12;
  const ii = {nome: nomes[r % 12] + 'm', grau: 'ii', notas: [b - 12, b, b + 3, b + 7]};
  return [ii, a[1], a[0], a[2], a[3]];
}

const PADS = {angulo, pivoDaMao, setor, acordesLeque, pincaAdapt, faixa, melodia, acordes, razaoPinca, rollDeNotas, MAIOR};
if(typeof module !== 'undefined') module.exports = PADS;
if(typeof window !== 'undefined') window.PADS = PADS;
