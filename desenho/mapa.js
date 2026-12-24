// desenho sonoro · núcleo puro (sem DOM): ponto da tela → nota do campo harmônico.
//
// O espaço em volta de um centro é um instrumento. Duas formas de ler o ponto:
//   roda     o ângulo escolhe o grau (a tônica em cima, girando no sentido do relógio) e o anel escolhe a oitava;
//   espiral  a altura sobe sem salto: uma volta = uma oitava, mais longe do centro = mais agudo (o piano circular do
//            mscth ao contrário: lá a nota vira ponto; aqui o ponto vira nota).
// O furo do meio é o respiro (silêncio). Fora do raio máximo também não soa.
// Notas permitidas: as da escala do modo, ou só as do acorde do grau escolhido (improviso "dentro do acorde").

const LETRAS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
// nome da tônica em cada classe de altura (♭ nas teclas pretas, menos F♯, como de costume)
const TONICA_NOME = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const TAU = Math.PI * 2;

const mod = (n, m) => ((n % m) + m) % m;

// notas da escala como classes de altura
function escala(tonica, intervalos){ return intervalos.map(i => mod(tonica + i, 12)); }

// grafia uma letra por grau (modos de 7 notas); nos outros, a letra mais próxima da tônica para cima
function grafia(tonica, intervalos){
  const tn = TONICA_NOME[mod(tonica, 12)];
  const l0 = LETRAS.indexOf(tn[0]);
  return intervalos.map((iv, g) => {
    const pc = mod(tonica + iv, 12);
    let passo;
    if(intervalos.length === 7) passo = g;
    else passo = Math.round(iv * 7 / 12);   // aproxima o grau da escala-mãe
    const letra = (l0 + passo) % 7;
    let acc = mod(pc - NATURAL[letra] + 6, 12) - 6;   // -6..5
    if(Math.abs(acc) > 2){ return TONICA_NOME[pc]; }   // grafia impossível: cai no nome simples
    const s = acc > 0 ? '♯'.repeat(acc) : '♭'.repeat(-acc);
    return LETRAS[letra] + s;
  });
}

// acorde de um grau do campo harmônico, empilhando terças da própria escala: índices de grau na escala
function acordeGraus(intervalos, grau, notas){
  const n = intervalos.length, out = [];
  for(let k = 0; k < (notas || 3); k++) out.push((grau + 2 * k) % n);
  return out;
}

// qualidade do acorde (para a cifra): pela 3ª e 5ª
function qualidade(intervalos, grau){
  const n = intervalos.length;
  const st = k => mod(intervalos[(grau + 2 * k) % n] - intervalos[grau], 12);
  const t = st(1), q = st(2);
  if(t === 4 && q === 7) return '';
  if(t === 3 && q === 7) return 'm';
  if(t === 3 && q === 6) return '°';
  if(t === 4 && q === 8) return '+';
  return '?';
}

// cifra do acorde do grau: "Dm", "G", "B°"
function cifra(tonica, intervalos, grau){
  return grafia(tonica, intervalos)[grau] + qualidade(intervalos, grau);
}

// numeral romano com caixa pela qualidade (ii, V, vii°)
function romano(intervalos, grau){
  const q = qualidade(intervalos, grau), r = ROMANOS[grau] || String(grau + 1);
  if(q === 'm') return r.toLowerCase();
  if(q === '°') return r.toLowerCase() + '°';
  if(q === '+') return r + '+';
  return r;
}

// ponto → coordenadas polares normalizadas: volta (0..1, 0 = em cima, sentido do relógio) e raio (0..1 entre rMin e rMax)
// r < 0 = no furo do meio; r > 1 = fora da roda
function polar(p, geo){
  const dx = p.x - geo.cx, dy = p.y - geo.cy;
  const d = Math.hypot(dx, dy);
  const volta = mod(Math.atan2(dx, -dy) / TAU, 1);
  const r = (d - geo.rMin) / (geo.rMax - geo.rMin);
  return {volta, r, d};
}

// graus permitidos (índices na escala): todos, ou só os do acorde
function permitidos(cfg){
  const n = cfg.intervalos.length;
  if(cfg.filtro === 'acorde') return acordeGraus(cfg.intervalos, cfg.grau || 0, cfg.notasAcorde || 3).slice().sort((a, b) => a - b);
  return Array.from({length: n}, (_, i) => i);
}

// fatias da roda: cada grau permitido ganha uma fatia igual, a tônica (ou o 1º permitido) centrada em cima
function fatias(cfg){
  const gs = permitidos(cfg), n = gs.length;
  return gs.map((g, i) => ({grau: g, ini: mod((i - 0.5) / n, 1), meio: i / n, fim: mod((i + 0.5) / n, 1), larg: 1 / n}));
}

// midi de um grau numa oitava (oitava 0 = a oitava da tônica que começa em cfg.base)
function midiDe(cfg, grau, oitava){
  return cfg.base + mod(cfg.tonica, 12) + cfg.intervalos[grau] + 12 * oitava;
}

// ROda: volta + raio → {grau, oitava, midi}; null no respiro ou fora
function leRoda(pol, cfg){
  if(pol.r < 0 || pol.r > 1) return null;
  const fs = fatias(cfg), n = fs.length;
  const i = mod(Math.round(pol.volta * n), n);
  const oitava = Math.min(cfg.oitavas - 1, Math.floor(pol.r * cfg.oitavas));
  const grau = fs[i].grau;
  return {grau, oitava, fatia: i, midi: midiDe(cfg, grau, oitava)};
}

// alturas permitidas (midi) no intervalo das oitavas da espiral, em ordem
function alturas(cfg){
  const gs = permitidos(cfg), out = [];
  for(let o = 0; o <= cfg.oitavas; o++) for(const g of gs){
    const m = midiDe(cfg, g, o);
    if(m <= cfg.base + mod(cfg.tonica, 12) + 12 * cfg.oitavas) out.push({grau: g, oitava: o, midi: m});
  }
  return out.sort((a, b) => a.midi - b.midi);
}

// ESpiral: a altura contínua (em semitons acima da tônica da base) cuja volta bate com o ângulo do ponto e cujo raio
// fica mais perto do raio do ponto; depois encaixa na altura permitida mais próxima
function alturaContinua(pol, cfg){
  const total = cfg.oitavas;   // voltas da espiral
  // na espiral, raio(s) = s / total, com s = voltas desde o início (s = k + volta)
  const k = Math.round(pol.r * total - pol.volta);
  const s = Math.max(0, Math.min(total, k + pol.volta));
  return s * 12;
}
function leEspiral(pol, cfg){
  if(pol.r < -0.04 || pol.r > 1.04) return null;
  const st = alturaContinua(pol, cfg);
  const alvo = cfg.base + mod(cfg.tonica, 12) + st;
  let melhor = null;
  for(const a of alturas(cfg)) if(!melhor || Math.abs(a.midi - alvo) < Math.abs(melhor.midi - alvo)) melhor = a;
  return melhor && {grau: melhor.grau, oitava: melhor.oitava, midi: melhor.midi, continuo: alvo};
}

function le(p, geo, cfg){
  const pol = polar(p, geo);
  return cfg.forma === 'espiral' ? leEspiral(pol, cfg) : leRoda(pol, cfg);
}

// posição de uma altura na espiral (para desenhar a guia e marcar onde está cada nota)
function pontoEspiral(st, geo, cfg){
  const s = st / 12, volta = mod(s, 1), r = s / cfg.oitavas;
  const d = geo.rMin + r * (geo.rMax - geo.rMin), a = volta * TAU;
  return {x: geo.cx + Math.sin(a) * d, y: geo.cy - Math.cos(a) * d};
}

// seguidor com histerese: a nota só troca quando o ponto passa da fronteira com folga
// (sem isso, o tremor da mão na beira de uma fatia vira metralhadora de notas)
function seguidor(folga){
  folga = folga === undefined ? 0.18 : folga;
  let atual = null;
  const f = function(p, geo, cfg){
    const n = le(p, geo, cfg);
    if(!atual || !n){ atual = n; return {nota: n, nova: !!n}; }
    if(n.midi === atual.midi) return {nota: atual, nova: false};
    // confere se a troca resiste a um empurrão de volta: se o ponto deslocado de folga da fatia (ou do anel) na
    // direção da nota atual ainda dá a nota nova, troca
    const pol = polar(p, geo);
    const nf = cfg.forma === 'espiral' ? alturas(cfg).length / (cfg.oitavas || 1) : fatias(cfg).length;
    const passoVolta = folga / nf, passoR = folga / (cfg.oitavas || 1);
    const testes = [
      {volta: pol.volta + passoVolta, r: pol.r}, {volta: pol.volta - passoVolta, r: pol.r},
      {volta: pol.volta, r: pol.r + passoR}, {volta: pol.volta, r: pol.r - passoR},
    ];
    const ler = q => cfg.forma === 'espiral' ? leEspiral(q, cfg) : leRoda(q, cfg);
    const firme = testes.every(q => { const m = ler({volta: mod(q.volta, 1), r: q.r}); return !m || m.midi !== atual.midi; });
    if(!firme) return {nota: atual, nova: false};
    atual = n;
    return {nota: n, nova: true};
  };
  f.solta = () => { atual = null; };   // caneta levantou: a próxima encostada toca de novo
  return f;
}

// ---------- forma "duas mãos": escada de acordes (esquerda) + teclado horizontal (direita) ----------
// Pela câmera, um eixo por mão é o mais fácil: x e y da imagem são precisos, a profundidade não.
//   esquerda  faixas de baixo pra cima = graus I..VII (subir o braço = subir no campo); x = inversão (para o centro, mais agudo)
//   direita   colunas da esquerda pra direita = notas da escala nas oitavas; a altura da mão não muda a nota (descansa o braço)
function zonas(geo){
  const W = geo.W, H = geo.H, y0 = H * 0.07, y1 = H * 0.93;
  return {esq: {x0: W * 0.03, x1: W * 0.33, y0, y1}, dir: {x0: W * 0.39, x1: W * 0.97, y0, y1}};
}
const dentro = (p, z) => p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1;
function zonaDe(p, geo){ const z = zonas(geo); return dentro(p, z.esq) ? 'esq' : dentro(p, z.dir) ? 'dir' : null; }

// escada: ponto → {grau, inv}; inversões 0..2 em terços da largura
function leEscada(p, geo, cfg){
  const z = zonas(geo).esq;
  if(!dentro(p, z)) return null;
  const n = cfg.intervalos.length;
  const grau = Math.min(n - 1, Math.floor((z.y1 - p.y) / (z.y1 - z.y0) * n));
  const inv = Math.min(2, Math.floor((p.x - z.x0) / (z.x1 - z.x0) * 3));
  return {grau, inv, chave: grau * 10 + inv};
}

// teclas do teclado: as notas da escala nas oitavas (mais a tônica de cima), sempre nas mesmas posições
function teclas(cfg){ return alturas(Object.assign({}, cfg, {filtro: 'escala'})); }

// teclado: ponto → nota; com filtro "acorde" a tecla fora do acorde cai na nota do acorde mais próxima
// (as teclas não mudam de lugar quando o acorde muda: a mão não perde a referência)
function leTeclado(p, geo, cfg){
  const z = zonas(geo).dir;
  if(!dentro(p, z)) return null;
  const ts = teclas(cfg), i = Math.min(ts.length - 1, Math.floor((p.x - z.x0) / (z.x1 - z.x0) * ts.length));
  let t = ts[i];
  if(cfg.filtro === 'acorde'){
    const ok = new Set(acordeGraus(cfg.intervalos, cfg.grau || 0, cfg.notasAcorde || 3));
    let melhor = null;
    for(const u of ts) if(ok.has(u.grau) && (!melhor || Math.abs(u.midi - t.midi) < Math.abs(melhor.midi - t.midi))) melhor = u;
    t = melhor || t;
  }
  return {grau: t.grau, oitava: t.oitava, midi: t.midi, tecla: i, chave: t.midi};
}

// voicing do acorde: tríade fechada a partir de `base`, com a inversão pedida; baixo = fundamental uma oitava abaixo
function voicing(cfg, grau, inv, base){
  const n = cfg.intervalos.length, t = mod(cfg.tonica, 12);
  const gs = acordeGraus(cfg.intervalos, grau, 3);
  let notas = [], ant = -1;
  for(const g of gs){ let m = base + t + cfg.intervalos[g]; while(m <= ant) m += 12; notas.push(m); ant = m; }
  for(let k = 0; k < (inv || 0); k++){ const m = notas.shift(); notas.push(m + 12); }
  // a mão esquerda fica na mesma região: a nota mais grave sempre entre base e base + 11
  while(notas[0] >= base + 12) notas = notas.map(m => m - 12);
  return notas;
}
function baixo(cfg, grau, base){ return base + mod(cfg.tonica + cfg.intervalos[grau], 12); }

// histerese genérica: `ler(p)` dá {chave,...} ou null; troca só se nenhum dos `vizinhos(p)` ainda der a chave atual
function histerese(ler, vizinhos){
  let atual = null;
  const f = function(p){
    const n = ler(p);
    if(!atual || !n){ atual = n; return {nota: n, nova: !!n}; }
    if(n.chave === atual.chave) return {nota: atual, nova: false};
    const firme = vizinhos(p).every(q => { const m = ler(q); return !m || m.chave !== atual.chave; });
    if(!firme) return {nota: atual, nova: false};
    atual = n;
    return {nota: n, nova: true};
  };
  f.solta = () => { atual = null; };
  return f;
}
// vizinhos em pixels: folga × tamanho da faixa/coluna em cada direção
function vizinhosEscada(geo, cfg, folga){
  const z = zonas(geo).esq, dy = folga * (z.y1 - z.y0) / cfg.intervalos.length, dx = folga * (z.x1 - z.x0) / 3;
  return p => [{x: p.x, y: p.y + dy}, {x: p.x, y: p.y - dy}, {x: p.x + dx, y: p.y}, {x: p.x - dx, y: p.y}];
}
function vizinhosTeclado(geo, cfg, folga){
  const z = zonas(geo).dir, dx = folga * (z.x1 - z.x0) / teclas(cfg).length;
  return p => [{x: p.x + dx, y: p.y}, {x: p.x - dx, y: p.y}];
}

// pinça com histerese: fecha abaixo de `fecha`, abre acima de `abre` (fração do tamanho da mão)
function pinca(fecha, abre){
  let fechada = false;
  return function(razao){
    if(fechada && razao > abre) fechada = false;
    else if(!fechada && razao < fecha) fechada = true;
    return fechada;
  };
}

// força do toque pela velocidade do pincel (px/s) → 0.25..1
function forca(vel, ref){
  const v = Math.max(0, vel) / (ref || 1600);
  return Math.max(0.25, Math.min(1, 0.25 + 0.75 * Math.sqrt(v)));
}

// filtro 1€ (Casiez et al.): tira o tremor parado sem atrasar o gesto rápido
function umEuro(minCorte, beta, dCorte){
  minCorte = minCorte || 1.0; beta = beta || 0.01; dCorte = dCorte || 1.0;
  let xAnt = null, dxAnt = 0, tAnt = null;
  const alfa = (corte, dt) => { const tau = 1 / (TAU * corte); return 1 / (1 + tau / dt); };
  return function(x, tMs){
    if(xAnt === null){ xAnt = x; tAnt = tMs; return x; }
    const dt = Math.max(1e-3, (tMs - tAnt) / 1000); tAnt = tMs;
    const dx = (x - xAnt) / dt;
    const dxF = dxAnt + alfa(dCorte, dt) * (dx - dxAnt); dxAnt = dxF;
    const corte = minCorte + beta * Math.abs(dxF);
    xAnt = xAnt + alfa(corte, dt) * (x - xAnt);
    return xAnt;
  };
}

// cor da nota: a volta no círculo das quintas vira matiz (vizinhas no círculo, cores vizinhas)
function corPc(pc, luz){
  const h = mod(pc * 7, 12) * 30;
  return 'hsl(' + h + ',78%,' + (luz || 62) + '%)';
}

const NOMES_MIDI = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const nomeMidi = m => NOMES_MIDI[mod(m, 12)] + (Math.floor(m / 12) - 1);

const DESENHO = {escala, grafia, acordeGraus, qualidade, cifra, romano, polar, permitidos, fatias, midiDe, leRoda,
  alturas, alturaContinua, leEspiral, le, pontoEspiral, seguidor, pinca, forca, umEuro, corPc, nomeMidi, TONICA_NOME,
  zonas, zonaDe, leEscada, teclas, leTeclado, voicing, baixo, histerese, vizinhosEscada, vizinhosTeclado};
if(typeof module !== 'undefined') module.exports = DESENHO;
if(typeof window !== 'undefined') window.DESENHO = DESENHO;
