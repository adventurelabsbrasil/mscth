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

// ---- arco ajustado ao movimento de quem toca ----
// círculo que melhor passa pelos pontos (mínimos quadrados de Kåsa)
function circulo(P){
  const n = P.length, mx = P.reduce((a, p) => a + p.x, 0) / n, my = P.reduce((a, p) => a + p.y, 0) / n;
  let Suu = 0, Svv = 0, Suv = 0, Suuu = 0, Svvv = 0, Suvv = 0, Svuu = 0;
  for(const p of P){ const u = p.x - mx, v = p.y - my; Suu += u * u; Svv += v * v; Suv += u * v; Suuu += u * u * u; Svvv += v * v * v; Suvv += u * v * v; Svuu += v * u * u; }
  const det = Suu * Svv - Suv * Suv; if(Math.abs(det) < 1e-9) return null;
  const uc = ((Suuu + Suvv) / 2 * Svv - (Svvv + Svuu) / 2 * Suv) / det, vc = ((Svvv + Svuu) / 2 * Suu - (Suuu + Suvv) / 2 * Suv) / det;
  return {x: uc + mx, y: vc + my, r: Math.sqrt(uc * uc + vc * vc + (Suu + Svv) / n)};
}
const pct = (a, u) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(u * (s.length - 1))]; };
// arco de uma mão a partir da varredura: centro, raio típico, raio máximo natural (p97) e as duas pontas (p5 e p95 do
// ângulo). `ini` é a ponta mais perto de `meio` (o centro da tela): ali ficam o grave / o primeiro acorde
function ajustaArco(P, meio){
  if(!P || P.length < 30) return null;
  const c = circulo(P); if(!c || c.r > 5000) return null;
  const ang = P.map(p => angulo(p, c)), m = ang.reduce((a, b) => a + b, 0) / ang.length;
  const un = ang.map(a => { let d = a - m; while(d > 180) d -= 360; while(d < -180) d += 360; return m + d; });
  const a0 = pct(un, 0.05), a1 = pct(un, 0.95), rs = P.map(p => Math.hypot(p.x - c.x, p.y - c.y));
  const ponta = a => ({x: c.x + c.r * Math.sin(a * Math.PI / 180), y: c.y - c.r * Math.cos(a * Math.PI / 180)});
  const d0 = Math.hypot(ponta(a0).x - meio.x, ponta(a0).y - meio.y), d1 = Math.hypot(ponta(a1).x - meio.x, ponta(a1).y - meio.y);
  return {pivo: {x: c.x, y: c.y}, raio: pct(rs, 0.5), rMax: pct(rs, 0.97), ini: d0 <= d1 ? a0 : a1, fim: d0 <= d1 ? a1 : a0};
}
// posição ao longo do arco (u: 0 na ponta ini, 1 na ponta fim) e distância ao centro
function noArco(p, arco){
  let a = angulo(p, arco.pivo); const meio = (arco.ini + arco.fim) / 2;
  while(a - meio > 180) a -= 360; while(a - meio < -180) a += 360;
  return {u: (a - arco.ini) / (arco.fim - arco.ini), r: Math.hypot(p.x - arco.pivo.x, p.y - arco.pivo.y)};
}
// preta na faixa de fora: a divisa entre as brancas b-1 e b mais perto de u, se for perto (folga em frações de fatia) e
// se ali houver meio tom de cada lado (não há preta entre Mi–Fá nem Si–Dó). Devolve o índice b ou null
function pretaEm(u, notas, folga){
  const n = notas.length, b = Math.round(u * n), f = folga == null ? 0.38 : folga;
  if(b < 1 || b > n - 1 || Math.abs(u * n - b) > f) return null;
  return notas[b] - notas[b - 1] === 2 ? b : null;
}
// mão espalmada: os quatro dedos esticados (ponta bem mais longe do pulso que o nó da base)
function espalmada(lm, lim){
  const L = lim || 1.75, d = (i) => Math.hypot(lm[i].x - lm[0].x, lm[i].y - lm[0].y);
  return [[8, 5], [12, 9], [16, 13], [20, 17]].every(([pt, nb]) => d(pt) / (d(nb) || 1) > L);
}
// os 7 acordes do campo, na ordem da gravitação: subdominante (ii, IV), tônica (vi, I, iii), dominante (V, vii°)
function acordesCampo(tonica){
  const nomes = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const graus = [[2, 'm', 'ii', 'S'], [5, '', 'IV', 'S'], [9, 'm', 'vi', 'T'], [0, '', 'I', 'T'], [4, 'm', 'iii', 'T'], [7, '', 'V', 'D'], [11, '°', 'vii°', 'D']];
  return graus.map(([i, q, grau, fn]) => {
    const r = tonica + i, b = 48 + ((r - 48) % 12 + 12) % 12, t = q === '' ? 4 : 3, qn = q === '°' ? 6 : 7;
    return {nome: nomes[r % 12] + (q === 'm' ? 'm' : q), grau, funcao: fn, notas: [b - 12, b, b + t, b + qn]};
  });
}

const PADS = {circulo, ajustaArco, noArco, pretaEm, espalmada, acordesCampo, angulo, pivoDaMao, setor, acordesLeque, pincaAdapt, faixa, melodia, acordes, razaoPinca, rollDeNotas, MAIOR};
if(typeof module !== 'undefined') module.exports = PADS;
if(typeof window !== 'undefined') window.PADS = PADS;
