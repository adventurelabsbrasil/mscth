// acorde em 3D: a conta do Lissajous com 3 ou 4 notas, uma direção por nota. sem DOM: roda na página e no Node (testes).
// uso: Acorde3D.porRazao(midis, fGrave) | porFrequencias(midis, hz) | fibonacci(k, fTonica) → {p, f, f0, desvio, voltas}
const Acorde3D = (() => {
  const TOLERANCIA = 20; // cents

  // a menor proporção inteira em que cada nota fica a até 20 cents do piano. Serve para qualquer combinação;
  // a partir de 43 o próprio arredondamento já garante os 20 cents, então a busca sempre termina
  function proporcao(midis){
    for(let n = 1; ; n++){
      const p = midis.map(m => Math.round(n * Math.pow(2, (m - midis[0]) / 12)));
      if(p.every((x, i) => Math.abs(1200 * Math.log2(x / n) - 100 * (midis[i] - midis[0])) <= TOLERANCIA)) return p;
    }
  }
  // desvio: quantos Hz cada nota fica longe da razão. É o que faz a forma escorregar; na razão exata ela fica parada
  const monta = (p, f, voltas) => { const f0 = f[0] / p[0]; return {p, f, f0, desvio: f.map((x, i) => x - f0 * p[i]), voltas: voltas || 1}; };
  const porRazao = (midis, fGrave) => { const p = proporcao(midis); return monta(p, p.map(x => fGrave * x / p[0])); };
  const porFrequencias = (midis, hz) => monta(proporcao(midis), hz);

  // inversão: as k notas de baixo sobem uma oitava. devolve [[semitons, índice original]] do grave ao agudo
  const inverte = (semis, k) => semis.map((s, i) => [i < k ? s + 12 : s, i]).sort((a, b) => a[0] - b[0]);

  // três vizinhos da sequência como proporção: as duas notas de baixo somadas dão a de cima, então todos os desenhos
  // moram na mesma superfície, z = sen(a + b). O último troca os inteiros por φ e nunca fecha: a página mostra 34 voltas.
  // grave: a nota mais grave em relação à tônica, para os dois primeiros soarem como o acorde maior dela
  const OURO = (1 + Math.sqrt(5)) / 2;
  const FIBONACCI = [
    {nome: '2:3:5', p: [2, 3, 5], grave: 1}, {nome: '3:5:8', p: [3, 5, 8], grave: 3 / 4}, {nome: '5:8:13', p: [5, 8, 13], grave: 5 / 4},
    {nome: '8:13:21', p: [8, 13, 21], grave: 1}, {nome: '1:φ:φ²', p: [1, OURO, OURO * OURO], grave: 1, voltas: 34},
  ];
  const fibonacci = (k, fTonica) => { const F = FIBONACCI[k]; return monta(F.p, F.p.map(x => fTonica * F.grave * x / F.p[0]), F.voltas); };

  // para onde cada nota empurra o ponto. Até 3 notas, eixos em ângulo reto. Com 4 o objeto tem 4 dimensões:
  // estas são as direções da sombra dele em 3D, os vértices de um tetraedro (nenhuma nota fica privilegiada)
  const K = .75 / Math.sqrt(3);
  const direcoes = n => n < 4 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]] : [[K, K, K], [K, -K, -K], [-K, K, -K], [-K, -K, K]];
  const ponto = (p, u) => { const d = direcoes(p.length); return [0, 1, 2].map(e => p.reduce((s, n, i) => s + d[i][e] * Math.sin(n * u), 0)); };

  // o instante t (s de tela) em câmera lenta. u: onde o ponto está na curva, de 0 a U; morre: quanto o som cai até U.
  // o desenho, o painel e os testes usam esta mesma conta
  const LENTO = 200, DUR = .37, V = 2 * Math.PI; // DUR: segundos de som no modo "som morrendo", iguais para todo acorde
  const instante = (ac, t, rastro) => { const U = rastro ? V * ac.f0 * DUR : V * ac.voltas;
    return {U, u: (V * ac.f0 * t / LENTO) % U, morre: rastro ? 2.2 : 0, taxa: rastro ? ac.f.map(f => f / ac.f0) : ac.p,
      fase: ac.desvio.map(d => rastro ? 0 : V * ((d * t / LENTO) % 1)), ms: 1000 * t / LENTO % (1000 * U / (V * ac.f0)), voltaMs: 1000 * U / (V * ac.f0)}; };
  // quanto cada nota empurra naquele ponto da curva, de -1 a 1, e a soma dos empurrões
  const empurra = (q, u) => q.taxa.map((n, i) => Math.sin(n * u + q.fase[i]) * Math.exp(-q.morre * u / q.U));
  const soma = v => { const d = direcoes(v.length); return [0, 1, 2].map(e => v.reduce((s, x, i) => s + x * d[i][e], 0)); };
  // a câmera: a mesma conta da função tela() do desenho
  const projeta = ([x, y, z], giro, inclina) => { const a = Math.cos(giro), b = Math.sin(giro), c = Math.cos(inclina), d = Math.sin(inclina);
    const X = a * x + b * z, Z = a * z - b * x, w = 4.6 - (d * y + c * Z); return [X * 2.3 / w, (c * y - d * Z) * 2.3 / w]; };

  return {TOLERANCIA, FIBONACCI, LENTO, instante, empurra, soma, projeta, proporcao, porRazao, porFrequencias, inverte, fibonacci, direcoes, ponto};
})();
if(typeof module !== 'undefined') module.exports = Acorde3D;
