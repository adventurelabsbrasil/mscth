// Geometria do braço: da imagem (pixels da tela, já espelhada ou não) para o plano do braço em milímetros, e daí para (corda, casa). Sem DOM.
// Tudo é em coordenadas da tela exibida. Os 4 cantos têm NOME FÍSICO, então espelhar a imagem ou ser canhoto nunca inverte as cordas:
//   cantos[0] pestana, lado da corda grave (6ª)    cantos[1] pestana, lado da corda aguda (1ª)
//   cantos[2] traste da casa 7, lado agudo         cantos[3] traste da casa 7, lado grave
// Plano: s = distância da pestana ao longo do braço (mm), t = através (mm, negativo = lado grave).
(function(raiz){
  const ESCALA = 650, LARG_PESTANA = 36, LARG_CAVALETE = 53, MARGEM = 3, CASA_REF = 7, CASAS = 12;
  const pos = n => ESCALA * (1 - 2 ** (-n / 12));                 // distância da pestana ao traste n
  const casaDe = s => s >= ESCALA ? Infinity : -12 * Math.log2(1 - s / ESCALA);   // contínua: inteiro = em cima do traste
  const larg = s => LARG_PESTANA + (LARG_CAVALETE - LARG_PESTANA) * s / ESCALA;
  const espac = s => (larg(s) - 2 * MARGEM) / 5;                   // distância entre cordas
  const cordaT = (c, s) => (c - 2.5) * espac(s);                   // c = 0 (6ª) … 5 (1ª)

  function resolve(A, b){   // Gauss com pivô parcial
    const n = b.length, M = A.map((l, i) => [...l, b[i]]);
    for(let i = 0; i < n; i++){ let p = i; for(let k = i + 1; k < n; k++) if(Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
      if(Math.abs(M[p][i]) < 1e-12) return null; [M[i], M[p]] = [M[p], M[i]];
      for(let k = i + 1; k < n; k++){ const f = M[k][i] / M[i][i]; for(let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
    const x = new Array(n).fill(0); for(let i = n - 1; i >= 0; i--){ let s = M[i][n]; for(let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
  }
  // homografia 3x3 (linhas) que leva src[i] → dst[i], 4 pares
  function homografia(src, dst){
    const A = [], b = [];
    for(let i = 0; i < 4; i++){ const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    const h = resolve(A, b); return h && [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  }
  function inversa(m){
    const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C; if(Math.abs(det) < 1e-12) return null;
    return [[A, -(b * i - c * h), b * f - c * e], [B, a * i - c * g, -(a * f - c * d)], [C, -(a * h - b * g), a * e - b * d]].map(l => l.map(x => x / det));
  }
  const aplica = (m, x, y) => { const w = m[2][0] * x + m[2][1] * y + m[2][2]; return [(m[0][0] * x + m[0][1] * y + m[0][2]) / w, (m[1][0] * x + m[1][1] * y + m[1][2]) / w]; };

  // o quadrilátero precisa ser convexo, não pode ser degenerado e cada lado precisa ter tamanho mínimo
  function validaCantos(c){
    if(!Array.isArray(c) || c.length !== 4 || c.some(p => !p || !isFinite(p.x) || !isFinite(p.y))) return {ok: false, motivo: 'faltam cantos'};
    let sinal = 0, area = 0;
    for(let i = 0; i < 4; i++){ const a = c[i], b = c[(i + 1) % 4], d = c[(i + 2) % 4], cr = (b.x - a.x) * (d.y - b.y) - (b.y - a.y) * (d.x - b.x);
      area += a.x * b.y - b.x * a.y; if(Math.hypot(b.x - a.x, b.y - a.y) < 12) return {ok: false, motivo: 'dois cantos estão quase no mesmo ponto'};
      const s = Math.sign(cr); if(s === 0) return {ok: false, motivo: 'três cantos em linha'}; if(sinal && s !== sinal) return {ok: false, motivo: 'a ordem dos cantos está cruzada'}; sinal = s; }
    // a ordem é pestana-grave, pestana-aguda, casa7-aguda, casa7-grave: o contorno tem de fechar nessa ordem (convexo já garante)
    if(Math.abs(area) / 2 < 1500) return {ok: false, motivo: 'área pequena demais'};
    return {ok: true};
  }

  function criaGeometria(cantos){
    const v = validaCantos(cantos); if(!v.ok) return {erro: v.motivo};
    const s7 = pos(CASA_REF), plano = [[0, -larg(0) / 2], [0, larg(0) / 2], [s7, larg(s7) / 2], [s7, -larg(s7) / 2]];
    const H = homografia(plano, cantos.map(p => [p.x, p.y])), Hi = H && inversa(H); if(!Hi) return {erro: 'cantos não formam um braço'};
    const G = {
      cantos: cantos.map(p => ({x: p.x, y: p.y})),
      paraTela: (s, t) => { const [x, y] = aplica(H, s, t); return {x, y}; },
      paraPlano: (x, y) => { const [s, t] = aplica(Hi, x, y); return {s, t}; },
      // posição em unidades de célula: c = corda contínua (0 = 6ª … 5 = 1ª), f = casa contínua (inteiro = traste)
      celula(x, y){ const {s, t} = G.paraPlano(x, y), f = casaDe(s), c = t / espac(s) + 2.5;
        return {s, t, f, c, dentro: s > 0 && f < CASAS + 0.5 && c > -0.9 && c < 5.9}; },
      // onde a ponta de um dedo está: corda 1..6 (musical) e casa 1.. (a casa é o vão antes do traste n)
      toque(x, y){ const k = G.celula(x, y); return {...k, corda: 6 - Math.round(Math.min(5, Math.max(0, k.c))), casa: Math.min(CASAS, Math.max(1, Math.ceil(k.f)))}; },
      tela: (c, f) => { const s = ESCALA * (1 - 2 ** (-f / 12)); return G.paraTela(s, cordaT(c, s)); },   // da célula contínua de volta para a tela
      espelhado: W => criaGeometria(cantos.map(p => ({x: W - p.x, y: p.y}))),          // a imagem foi espelhada: os rótulos ficam nos mesmos pontos físicos
      trocaLado: () => criaGeometria([cantos[1], cantos[0], cantos[3], cantos[2]]),      // conferi e o lado das cordas estava ao contrário
      escalaPx: () => { const a = G.paraTela(0, 0), b = G.paraTela(s7 / 2, 0); return Math.hypot(a.x - b.x, a.y - b.y) / (s7 / 2); },   // pixels por mm perto da pestana
    };
    return G;
  }
  // mexer no conjunto: dx, dy em pixels; giro em radianos; escala multiplicativa, em torno do centro
  function moveCantos(c, {dx = 0, dy = 0, giro = 0, escala = 1} = {}){
    const cx = c.reduce((a, p) => a + p.x, 0) / 4, cy = c.reduce((a, p) => a + p.y, 0) / 4, co = Math.cos(giro), si = Math.sin(giro);
    return c.map(p => { const x = (p.x - cx) * escala, y = (p.y - cy) * escala; return {x: cx + dx + x * co - y * si, y: cy + dy + x * si + y * co}; });
  }
  // braço deitado no meio da tela, pestana à esquerda, corda grave em cima (só um ponto de partida)
  function cantosPadrao(W, H){
    const x0 = W * 0.16, x1 = W * 0.84, h0 = H * 0.30, h1 = H * 0.40, cy = H * 0.5;
    return [{x: x0, y: cy - h0 / 2}, {x: x0, y: cy + h0 / 2}, {x: x1, y: cy + h1 / 2}, {x: x1, y: cy - h1 / 2}];
  }
  const api = {ESCALA, CASA_REF, CASAS, pos, casaDe, larg, espac, cordaT, homografia, inversa, aplica, validaCantos, criaGeometria, moveCantos, cantosPadrao};
  if(typeof module !== 'undefined') module.exports = api; else raiz.VCGeometria = api;
})(typeof window !== 'undefined' ? window : globalThis);
