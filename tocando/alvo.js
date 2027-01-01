// alvo: 12 direções (dó no topo, um semitom por passo no sentido horário) × um anel por oitava.
// O anel do meio é a oitava do dó central; grave mora para dentro, agudo para fora. Mesma nota em oitavas diferentes = mesmo raio.
const NOMES = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'], TAU = Math.PI * 2;
const VIAGEM = 0.3, SOMBRA = 0.7, RASTRO = 3.2, MEMORIA = 15, LEMBRA = 2.5;   // segundos: voo da bolinha; sombra da nota solta; vida do caminho sem e com memória; pausa máxima entre duas notas ligadas
const mod = d => ((d % TAU) + TAU) % TAU;
const volta = d => { d = ((d % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };   // menor caminho no círculo

// fundamental do que está soando, pela lista de acordes do mscth; o baixo tem preferência (C6 × Am7). null = não é acorde conhecido
function fundamental(midis){
  if(midis.length < 2) return null;
  const pcs = [...new Set(midis.map(m => m % 12))], baixo = Math.min(...midis) % 12;
  for(const f of [baixo, ...pcs.filter(x => x !== baixo)]){ const k = pcs.map(x => (x - f + 12) % 12).sort((a, b) => a - b).join();
    if(ACORDES_TODOS.some(a => a[1].join() === k)) return f; }
  return null;
}

// quem vira quem, pelo menor caminho somado. Origem que ficou soando (o.fica) pode se dividir; a que saiu só serve a um destino
export function casa(alvos, pares){
  const gasta = [...new Set(pares.filter(p => !p.o.fica).map(p => p.o))].slice(0, 12), memo = new Map();   // as mais recentes vêm primeiro
  const op = alvos.map(m => pares.filter(p => p.m === m).map(p => ({o: p.o, custo: p.custo, j: p.o.fica ? -1 : gasta.indexOf(p.o)}))
    .filter(p => p.o.fica || p.j >= 0).sort((a, b) => a.custo - b.custo).slice(0, 5));   // cada nota só olha as 5 origens mais perto
  const vai = (i, usadas) => {
    if(i === alvos.length) return {custo: 0};
    const k = i * 4096 + usadas; if(memo.has(k)) return memo.get(k);
    let best = {custo: 99 + vai(i + 1, usadas).custo, o: null, prox: usadas};
    for(const p of op[i]){ const j = p.j; if(j >= 0 && usadas >> j & 1) continue;
      const u = j < 0 ? usadas : usadas | 1 << j, c = p.custo + vai(i + 1, u).custo; if(c < best.custo) best = {custo: c, o: p.o, prox: u}; }
    memo.set(k, best); return best; };
  const dono = new Map(); let u = 0;
  alvos.forEach((m, i) => { const r = vai(i, u); if(r.o) dono.set(m, r.o); u = r.prox; });
  return dono;
}

// viagens: cada toque liga a nota (ou o acorde) anterior ao novo. Melodia: sai da última nota, a não ser que outra voz recente esteja
// bem mais perto (baixo e canto não se embaralham). Acorde → acorde: cada voz pelo menor caminho.
function viagens(P, ang, vida){
  const M = P.mem, t = P.agora; M.visto ??= t; M.grupos ??= []; M.viagens ??= [];
  const corte = M.visto;   // fixo durante a volta: notas de um acorde podem ter exatamente o mesmo instante
  for(const reg of P.historia.slice(-40)){ if(reg.t0 <= corte) continue; M.visto = reg.t0;
    let g0 = M.grupos[0];
    if(g0 && reg.t0 - g0.t0 < 0.06) g0.ms.push(reg.midi);   // notas do mesmo acorde nunca caem no mesmo instante
    else { g0 = {t0: reg.t0, ms: [reg.midi]}; M.grupos.unshift(g0); M.grupos.length = Math.min(M.grupos.length, 5); }
    const antes = M.grupos.slice(1).filter(x => g0.t0 - x.t0 < LEMBRA || x.ms.some(m => P.notas.has(m))), blocos = g0.ms.length > 1 && antes[0]?.ms.length > 1, pares = [];
    antes.forEach((x, k) => x.ms.forEach(de => { const o = {midi: de};
      for(const m of g0.ms) pares.push({m, o, custo: (blocos ? Math.abs(volta(ang(m) - ang(de))) / TAU * 12 + Math.abs(m - de) / 24 : Math.abs(m - de)) + 12 * k}); }));
    const dur = Math.min(VIAGEM, antes[0] ? 0.85 * (g0.t0 - antes[0].t0) : VIAGEM);   // passagem rápida: a bolinha chega antes da próxima nota
    M.viagens = M.viagens.filter(v => v.g !== g0);
    for(const [m, o] of casa([...new Set(g0.ms)], pares)) if(o.midi !== m){
      if(vida === RASTRO) M.viagens = M.viagens.filter(v => v.de !== o.midi || v.m !== m);   // sem memória, caminho repetido se renova em vez de empilhar
      M.viagens.push({salta: P.ve('saliencia'), g: g0, de: o.midi, m, t0: g0.t0, dur}); } }
  return M.viagens = M.viagens.filter(v => t - v.t0 < vida).slice(-160);
}
// ponto do voo em u (0 a 1): gira pelo lado mais curto e salta um pouco para fora do anel
function voo(v, u, ang, raio, passo){
  const a0 = ang(v.de), giro = volta(ang(v.m) - a0), r0 = raio(v.de);
  return {a: a0 + giro * u, r: r0 + (raio(v.m) - r0) * u + (v.salta === false ? 0 : 1) * Math.sin(Math.PI * u) * passo * (0.35 + 0.9 * Math.abs(giro) / Math.PI)};
}
const suave = (P, v) => { const u = Math.min(1, (P.agora - v.t0) / v.dur); return 1 - (1 - u) ** 3; };

// ponteiros: um por nota soando; o da nota nova vem na ponta da bolinha
function ponteiros(P, V, ang, raio, passo){
  const t = P.agora; let H = P.mem.ponteiros2 || [];
  for(const h of H) if(h.livre == null && !P.notas.has(h.midi)) h.livre = t;
  H = H.filter(h => (h.livre == null || t - h.livre < SOMBRA) && !(h.livre != null && P.notas.has(h.midi)));
  for(const m of P.notas.keys()) if(!H.some(h => h.midi === m)) H.push({midi: m, t0: t, livre: null, grosso: 0});
  for(const h of H){ const v = V.find(v => v.m === h.midi && Math.abs(v.t0 - h.t0) < 0.1), u = v ? suave(P, v) : 1;
    const q = v ? voo(v, u, ang, raio, passo) : {a: ang(h.midi), r: raio(h.midi) * (1 - (1 - Math.min(1, (t - h.t0) / 0.15)) ** 3)};
    h.a = q.a; h.r = q.r;
    if(v && u < 1) H.forEach(x => { if(x.livre != null && x.midi === v.de) x.some = true; }); }   // a nota saiu dali: não deixa cópia para trás
  return P.mem.ponteiros2 = H.filter(h => !h.some);
}

// harmônicos 2 a 8, teóricos (o MIDI não traz o som): altura exata em semitons, sem arredondar para o piano. O 7º sai 0,31 abaixo
const HARM = 8, harm = (m, n) => m + 12 * Math.log2(n), peso = n => 1 / n ** 0.8;
// onde harmônicos de notas DIFERENTES caem na mesma altura. desvio (semitons) = quanto erram o encontro: 0 = calmo, 0,3 = áspero
export function encontros(notas){   // [{midi, b}]
  const em = new Map();
  for(const {midi, b} of notas) for(let n = 1; n <= HARM; n++){ const f = harm(midi, n), k = Math.round(f); if(!em.has(k)) em.set(k, []); em.get(k).push({midi, f, a: b * peso(n)}); }
  const out = [];
  for(const xs of em.values()){ if(new Set(xs.map(x => x.midi)).size < 2) continue;
    const as = xs.map(x => x.a).sort((p, q) => q - p), fs = xs.map(x => x.f), tot = as.reduce((p, q) => p + q); if(!(tot > 0)) continue;   // nota que ainda não acendeu
    out.push({f: xs.reduce((t, x) => t + x.f * x.a, 0) / tot, forca: tot - as[0], desvio: Math.max(...fs) - Math.min(...fs)}); }
  return out;
}

export default {
  nome: 'alvo',
  camadas: {   // id: [nome no painel, ligada de fábrica]
    recua1: ['teclas pretas recuadas 1 eixo', true], recua2: ['teclas pretas recuadas 2 eixos', false],
    onda: ['anéis ondulam pelas pretas', true], ponte: ['ponte mi-fá e si-dó', true],
    aneis: ['anéis das oitavas', true], meio: ['anel do meio', true], nomes: ['nomes das notas', true],
    pontos: ['pontos das notas', true], brilho: ['brilho ao tocar', true], ponteiros: ['ponteiros', true], fundamental: ['fundamental mais grossa', true],
    mancha: ['mancha de cor', true], oitavas: ['mancha segue as oitavas', false], caminhos: ['caminhos', true], saliencia: ['caminho salta para fora', true], memoria: ['caminhos ficam como memória', true], gira: ['memória gira', true], afasta: ['memória se afasta', true], bolinha: ['bolinha voando', true], sombra: ['sombra da nota solta', true],
    harmonicos: ['harmônicos', true], faiscas: ['faísca onde harmônicos se encontram', true],
  },
  desenha(g, P, area, dt){
    P.mem.feixeCurto = P.agora;   // pede ao teclado feixes baixos, para não cobrir o alvo
    const B = P.mem.brilho; if(!B) return;
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, R = Math.min(area.w, area.h) / 2 - 36, passo = R / 9;
    // entre dois anéis cabem 3 eixos: as brancas ficam no anel, as pretas recuam 1 ou 2 para dentro, sem chegar na oitava de baixo
    const recuo = P.ve('recua2') ? 2 / 3 : P.ve('recua1') ? 1 / 3 : 0, raio = m => (Math.floor(m / 12) - (P.preta(m) ? recuo : 0)) * passo, ang = m => (m % 12) / 12 * TAU - TAU / 4;   // oitava 0 → anel 1 … oitava 8 → anel 9
    const ponto = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

    // raio do anel da oitava o (1 a 9) em qualquer ângulo: mergulha em cada preta e fica liso onde duas brancas se encostam (mi-fá, si-dó)
    const ondula = recuo && P.ve('onda'), fundo = i => P.preta(((i % 12) + 12) % 12) ? recuo : 0;
    const anel = (o, a) => { if(!ondula) return o * passo; const x = mod(a + TAU / 4) / TAU * 12, i = Math.floor(x), u = x - i, e = u * u * (3 - 2 * u); return (o - fundo(i) * (1 - e) - fundo(i + 1) * e) * passo; };
    const traco = (o, de, ate, n) => { g.beginPath(); for(let j = 0; j <= n; j++){ const a = de + (ate - de) * j / n; g.lineTo(...ponto(anel(o, a), a)); } };

    // anéis e marcas das 12 notas
    for(let o = 1; o <= 9; o++){ const meio = o === 5; if(!P.ve(meio ? 'meio' : 'aneis')) continue;
      g.strokeStyle = meio ? 'rgba(232,226,212,.6)' : 'rgba(232,226,212,.13)'; g.lineWidth = meio ? 1.2 : 0.8; traco(o, 0, TAU, 144); g.stroke(); }
    if(recuo && !ondula && P.ve('meio')){ g.strokeStyle = 'rgba(232,226,212,.3)'; g.lineWidth = 0.8; g.setLineDash([2, 5]); g.beginPath(); g.arc(cx, cy, raio(61), 0, TAU); g.stroke(); g.setLineDash([]); }
    g.fillStyle = 'rgba(232,226,212,.75)';
    if(P.ve('meio')) for(let i = 0; i < 12; i++){ const [x, y] = ponto(raio(60 + i), ang(i)); g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); }

    const F = fundamental([...P.notas.keys()]), vidaV = P.ve('memoria') ? MEMORIA : RASTRO, V = viagens(P, ang, vidaV), ps = ponteiros(P, V, ang, raio, passo), vivos = ps.filter(h => h.livre == null).sort((x, y) => mod(x.a) - mod(y.a));

    // mancha: redonda, no anel do meio (mesmo acorde = mesma figura); com 'oitavas', a borda vai até a ponta de cada nota.
    // a abertura entre vizinhas é o intervalo. Oitavas da mesma nota contam como uma direção só
    const dir = [];
    for(const h of vivos){ const u = dir[dir.length - 1]; if(u && Math.abs(volta(h.a - u.a)) < 0.03){ if(h.r > u.r) u.r = h.r; u.b = Math.max(u.b, B[h.midi]); } else dir.push({a: h.a, r: h.r, b: B[h.midi], m: h.midi}); }
    if(dir.length > 1 && Math.abs(volta(dir[0].a - dir[dir.length - 1].a)) < 0.03){ const u = dir.pop(); dir[0].r = Math.max(dir[0].r, u.r); }
    const segue = P.ve('oitavas'); if(!segue) for(const d of dir) d.r = 5 * passo;
    if(P.ve('mancha') && dir.length > 1) dir.forEach((d, i) => { const q = dir[(i + 1) % dir.length], abre = mod(q.a - d.a);
      if(dir.length === 2 && (abre > Math.PI + 1e-3 || (abre > Math.PI - 1e-3 && i))) return;   // duas notas: só o lado menor
      const alfa = 0.12 + 0.3 * Math.min(1, Math.min(d.b, q.b)), f = g.createConicGradient(d.a, cx, cy);
      f.addColorStop(0, P.cor(d.m, alfa)); f.addColorStop(Math.min(1, abre / TAU), P.cor(q.m, alfa));
      g.fillStyle = f; g.beginPath(); g.moveTo(cx, cy);
      for(let j = 0; j <= 32; j++){ const u = j / 32, e = u * u * (3 - 2 * u); const a = d.a + abre * u; g.lineTo(...ponto(segue ? d.r + (q.r - d.r) * e : anel(5, a), a)); }
      g.fill(); });

    // ponteiros: vão do centro ao anel da nota (baixo = o mais curto); o da fundamental é o grosso. Nota que saiu deixa uma sombra breve
    for(const h of ps){ if(h.livre != null && !P.ve('sombra')) continue; const some = h.livre == null ? 1 : 1 - (P.agora - h.livre) / SOMBRA, b = h.livre == null ? Math.min(1, 0.35 + B[h.midi]) : 0.3 * some;
      h.grosso += ((h.livre == null && h.midi % 12 === F && P.ve('fundamental') ? 1 : 0) - h.grosso) * Math.min(1, dt * 12);
      const lg = 0.9 + 2.6 * h.grosso, [x, y] = ponto(h.r, h.a), nx = -Math.sin(h.a), ny = Math.cos(h.a), f = g.createLinearGradient(cx, cy, x, y);
      f.addColorStop(0, P.cor(h.midi, 0.35 * b)); f.addColorStop(1, P.cor(h.midi, b, 8)); g.fillStyle = f;
      if(P.ve('ponteiros')){ g.beginPath(); g.moveTo(cx - nx * lg * 0.5, cy - ny * lg * 0.5); g.lineTo(x - nx * lg, y - ny * lg); g.lineTo(x + nx * lg, y + ny * lg); g.lineTo(cx + nx * lg * 0.5, cy + ny * lg * 0.5); g.fill(); }
      if(h.livre == null && P.ve('pontos')){ g.fillStyle = P.cor(h.midi, 1, 18); g.beginPath(); g.arc(x, y, 2.5 + passo * 0.16 * B[h.midi] + 1.5 * h.grosso, 0, TAU); g.fill(); } }
    if(P.ve('ponteiros')){ g.fillStyle = '#e8e2d4'; g.beginPath(); g.arc(cx, cy, 2.2, 0, TAU); g.fill(); }

    // caminhos: a curva que a bolinha fez, da cor de onde saiu à cor de onde chegou. As notas ficam paradas; o passado é que
    // gira no sentido horário e se afasta, então quanto mais longe do alvo, mais antigo
    if(P.ve('caminhos')) for(const v of V){ const ate = suave(P, v), idade = P.agora - v.t0, vida = 1 - idade / vidaV, solto = P.ve('memoria') ? Math.max(0, idade - 0.8) : 0;
      const gira = P.ve('gira') ? solto * TAU / 48 : 0, longe = P.ve('afasta') ? 1 + solto * 0.075 : 1, N = Math.max(2, Math.ceil(26 * ate));
      const em = u => { const q = voo(v, u, ang, raio, passo); return ponto(q.r * longe, q.a + gira); }, [x0, y0] = em(0), [x1, y1] = em(1);
      const novo = Math.max(0, 1 - idade / 2.5), a = vida * (0.42 + 0.5 * novo), f = g.createLinearGradient(x0, y0, x1, y1);
      f.addColorStop(0, P.cor(v.de, a * (0.25 + 0.5 * (1 - novo)), 10)); f.addColorStop(1, P.cor(v.m, a, 10));
      g.strokeStyle = f; g.lineWidth = 1 + 2 * novo; g.beginPath(); g.moveTo(x0, y0);
      for(let j = 1; j <= N; j++) g.lineTo(...em(ate * j / N)); g.stroke(); }

    // notas soando: um trecho do anel acende no instante do toque, antes de o ponteiro chegar
    g.lineCap = 'round';
    const classe = new Float32Array(12); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for(let m = P.LO; m <= P.HI; m++){ const b = B[m]; if(!b) continue;
      classe[m % 12] = Math.max(classe[m % 12], b);
      if(!P.ve('brilho')) continue;
      const r = raio(m), a = ang(m), [x, y] = ponto(r, a), halo = passo * (0.7 + 1.1 * b);
      const f = g.createRadialGradient(x, y, 0, x, y, halo); f.addColorStop(0, P.cor(m, 0.6 * b)); f.addColorStop(1, P.cor(m, 0));
      g.fillStyle = f; g.fillRect(x - halo, y - halo, 2 * halo, 2 * halo);
      const abre = TAU / 24 * (0.4 + 0.6 * b); g.strokeStyle = P.cor(m, Math.min(1, 0.2 + b)); g.lineWidth = 1 + 1.6 * b;
      g.beginPath(); g.arc(cx, cy, r, a - abre, a + abre); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';

    // pontes: os dois semitons entre brancas. Em repouso, um traço firme no anel; acendem com as duas notas juntas ou quando a melodia atravessa
    if(P.ve('ponte')) for(const [x, y] of [[4, 5], [11, 0]]){
      const par = Math.min(classe[x], classe[y]), v = V.filter(v => (v.de % 12 === x && v.m % 12 === y) || (v.de % 12 === y && v.m % 12 === x)).pop();
      const luz = Math.min(1, Math.max(Math.sqrt(par), v ? Math.max(0, 1 - (P.agora - v.t0) / 1.6) : 0)), a0 = ang(x), a1 = a0 + TAU / 12, [x0, y0] = ponto(5 * passo, a0), [x1, y1] = ponto(5 * passo, a1);
      const f = g.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, P.cor(x, luz, 14)); f.addColorStop(1, P.cor(y, luz, 14));
      traco(5, a0, a1, 12); g.strokeStyle = 'rgba(232,226,212,.5)'; g.lineWidth = 2.4; g.stroke();
      if(luz){ g.strokeStyle = f; g.globalAlpha = 0.25; g.lineWidth = 4 + 16 * luz; g.stroke(); g.globalAlpha = 1; g.lineWidth = 2.4 + 3 * luz; g.stroke(); } }

    // harmônicos: saem da nota e pousam na direção e na oitava deles. Faísca = duas notas dividindo o mesmo harmônico;
    // se o encontro não é exato ela pulsa (sempre abaixo de 3 vezes por segundo, para não piscar forte na vista)
    const lugar = f => [raio(Math.round(f)), ang(f)], soam = [...P.notas.values()].map(n => ({midi: n.midi, b: Math.sqrt(B[n.midi]), t0: n.t0}));
    if(P.ve('harmonicos')) for(const n of soam) for(let k = 2; k <= HARM; k++){ const f = harm(n.midi, k), [r1, a1] = lugar(f); if(r1 > R + 1) break;
      const u = Math.min(1, Math.max(0, (P.agora - n.t0 - 0.03 * k) / 0.35)), e = 1 - (1 - u) ** 3; if(!u) continue;
      const a0 = ang(n.midi), r0 = raio(n.midi), b = Math.min(1, n.b * peso(k) * 2.4), [x, y] = ponto(r0 + (r1 - r0) * e, a0 + volta(a1 - a0) * e);
      g.fillStyle = P.cor(n.midi, b, 12); g.beginPath(); g.arc(x, y, 1.4 + 2.4 * b, 0, TAU); g.fill(); }
    if(P.ve('faiscas')) for(const c of encontros(soam)){ const [r1, a1] = lugar(c.f); if(r1 > R + 1) continue;
      const aspero = Math.min(1, c.desvio / 0.15), pulsa = 1 - 0.65 * aspero * (0.5 + 0.5 * Math.sin(P.agora * TAU * Math.min(2.8, 0.8 + 7 * c.desvio))), b = Math.min(1, c.forca * 2.2) * pulsa;
      const [x, y] = ponto(r1, a1), h = passo * (0.3 + 0.95 * b), l = g.createRadialGradient(x, y, 0, x, y, h);
      l.addColorStop(0, `rgba(255,246,222,${0.85 * b})`); l.addColorStop(0.25, `rgba(255,232,180,${0.35 * b})`); l.addColorStop(1, 'rgba(255,232,180,0)');
      g.fillStyle = l; g.fillRect(x - h, y - h, 2 * h, 2 * h);
      g.strokeStyle = `rgba(255,246,222,${0.8 * b})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - h * 0.8, y); g.lineTo(x + h * 0.8, y); g.moveTo(x, y - h * 0.8); g.lineTo(x, y + h * 0.8); g.stroke(); }

    // a bolinha em voo, por cima de tudo
    if(P.ve('bolinha')) for(const v of V){ const f = P.agora - v.t0 - v.dur; if(f > 0.18) continue;
      const q = voo(v, suave(P, v), ang, raio, passo), [x, y] = ponto(q.r, q.a), b = f > 0 ? 1 - f / 0.18 : 1, h = passo * 0.9, l = g.createRadialGradient(x, y, 0, x, y, h);
      l.addColorStop(0, `rgba(255,250,235,${0.75 * b})`); l.addColorStop(0.35, P.cor(v.m, 0.5 * b, 10)); l.addColorStop(1, P.cor(v.m, 0));
      g.fillStyle = l; g.fillRect(x - h, y - h, 2 * h, 2 * h); g.fillStyle = `rgba(255,252,244,${b})`; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); }

    // nomes em volta: apagados, acendem com a nota em qualquer oitava
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '15px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif';
    if(P.ve('nomes')) for(let i = 0; i < 12; i++){ const [x, y] = ponto(R + 19, ang(i)), b = classe[i];
      g.fillStyle = '#8b867c'; g.fillText(NOMES[i], x, y);
      if(b){ g.fillStyle = P.cor(i, Math.min(1, 0.3 + b), 12); g.fillText(NOMES[i], x, y); } }
  },
};
