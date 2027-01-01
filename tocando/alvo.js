// alvo: 12 direções como um relógio (dó = 1 hora, si = 12 horas, no topo; um semitom por hora) × um anel por oitava.
// O anel do meio é a oitava do dó central; grave mora para dentro, agudo para fora. Mesma nota em oitavas diferentes = mesmo raio.
const NOMES = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'], TAU = Math.PI * 2;
const DESLIZE = 0.3, MEMORIA = 0.7;   // segundos: viagem do ponteiro; quanto tempo a nota solta ainda pode "virar" a próxima
const mod = d => ((d % TAU) + TAU) % TAU;
const volta = d => { d = ((d % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };   // menor caminho no relógio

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
  const gasta = [...new Set(pares.filter(p => !p.o.fica).map(p => p.o))].slice(-12), memo = new Map();
  const vai = (i, usadas) => {
    if(i === alvos.length) return {custo: 0};
    const k = i * 4096 + usadas; if(memo.has(k)) return memo.get(k);
    let best = {custo: 99 + vai(i + 1, usadas).custo, o: null, prox: usadas};
    for(const p of pares){ if(p.m !== alvos[i]) continue; const j = p.o.fica ? -1 : gasta.indexOf(p.o); if(!p.o.fica && (j < 0 || usadas >> j & 1)) continue;
      const u = j < 0 ? usadas : usadas | 1 << j, c = p.custo + vai(i + 1, u).custo; if(c < best.custo) best = {custo: c, o: p.o, prox: u}; }
    memo.set(k, best); return best; };
  const dono = new Map(); let u = 0;
  alvos.forEach((m, i) => { const r = vai(i, u); if(r.o) dono.set(m, r.o); u = r.prox; });
  return dono;
}

// ponteiros: um por nota. Nota nova nasce de onde estava a mais próxima que acabou de sair (ou se abre de uma vizinha que ficou)
function ponteiros(P, ang, raio){
  const t = P.agora, dur = P.mem.deslize || DESLIZE; let H = P.mem.ponteiros || [];
  for(const h of H){
    const u = Math.min(1, (t - h.t0) / dur), e = 1 - (1 - u) ** 3;
    h.a = h.de.a + volta(ang(h.midi) - h.de.a) * e; h.r = h.de.r + (raio(h.midi) - h.de.r) * e;
    if(h.livre == null && !P.notas.has(h.midi)) h.livre = t;
  }
  H = H.filter(h => h.livre == null || t - h.livre < MEMORIA);
  let novas = [...P.notas.keys()].filter(m => !H.some(h => h.livre == null && h.midi === m));
  novas = novas.filter(m => { const h = H.find(h => h.livre != null && h.midi === m); if(h) h.livre = null; return !h; });   // mesma nota de novo: fica onde está
  if(novas.length){
    // as notas de um acorde nunca caem no mesmo instante: quem chegou há menos de 80 ms entra de novo na divisão
    const grupo = H.filter(h => h.livre == null && t - h.t0 < 0.08), origens = [];
    for(const h of grupo) if(h.origem) origens.push(h.origem);
    H = H.filter(h => !grupo.includes(h));
    for(const h of H) if(h.livre != null) origens.push({a: h.a, r: h.r, midi: h.midi, sai: h});
      else origens.push({a: h.a, r: h.r, midi: h.midi, fica: true});
    const alvos = [...grupo.map(h => h.midi), ...novas], pares = [];
    for(const m of alvos) for(const o of origens){ const horas = Math.abs(volta(ang(m) - o.a)) / TAU * 12;
      if(!o.fica || horas < 4.5) pares.push({m, o, custo: horas + Math.abs(m - o.midi) / 24 + (o.fica ? 3 : 0)}); }
    const dono = casa(alvos, pares), usadas = new Set(dono.values());
    for(const m of alvos){ const o = dono.get(m), de = o ? {a: o.a, r: o.r} : {a: ang(m), r: 0};   // sem de onde vir: cresce do centro
      H.push({midi: m, de, origem: o, t0: t, a: de.a, r: de.r, livre: null, grosso: 0}); }
    H = H.filter(h => ![...usadas].some(o => o.sai === h));
  }
  return P.mem.ponteiros = H;
}

export default {
  nome: 'alvo',
  desenha(g, P, area, dt){
    P.mem.feixeCurto = P.agora;   // pede ao teclado feixes baixos, para não cobrir o alvo
    const B = P.mem.brilho; if(!B) return;
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, R = Math.min(area.w, area.h) / 2 - 36, passo = R / 9;
    const raio = m => (Math.floor(m / 12)) * passo, ang = m => (m % 12 + 1) / 12 * TAU - TAU / 4;   // oitava 0 → anel 1 … oitava 8 → anel 9
    const ponto = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

    // anéis e marcas das 12 notas
    for(let o = 1; o <= 9; o++){ const meio = o === 5;
      g.strokeStyle = meio ? 'rgba(232,226,212,.6)' : 'rgba(232,226,212,.13)'; g.lineWidth = meio ? 1.2 : 0.8;
      g.beginPath(); g.arc(cx, cy, o * passo, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(232,226,212,.75)';
    for(let i = 0; i < 12; i++){ const [x, y] = ponto(5 * passo, ang(i)); g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); }

    const F = fundamental([...P.notas.keys()]), ps = ponteiros(P, ang, raio), vivos = ps.filter(h => h.livre == null).sort((x, y) => mod(x.a) - mod(y.a));

    // fatias: a abertura entre vizinhas é o intervalo. Oitavas da mesma nota contam como uma direção só
    const dir = [];
    for(const h of vivos){ const u = dir[dir.length - 1]; if(u && Math.abs(volta(h.a - u.a)) < 0.03){ if(h.r > u.r) u.r = h.r; u.b = Math.max(u.b, B[h.midi]); } else dir.push({a: h.a, r: h.r, b: B[h.midi], m: h.midi}); }
    if(dir.length > 1 && Math.abs(volta(dir[0].a - dir[dir.length - 1].a)) < 0.03){ const u = dir.pop(); dir[0].r = Math.max(dir[0].r, u.r); }
    if(dir.length > 1) dir.forEach((d, i) => { const q = dir[(i + 1) % dir.length], abre = mod(q.a - d.a);
      if(dir.length === 2 && (abre > Math.PI + 1e-3 || (abre > Math.PI - 1e-3 && i))) return;   // duas notas: só o lado menor
      const alfa = 0.12 + 0.3 * Math.min(1, Math.min(d.b, q.b)), f = g.createConicGradient(d.a, cx, cy);
      f.addColorStop(0, P.cor(d.m, alfa)); f.addColorStop(Math.min(1, abre / TAU), P.cor(q.m, alfa));
      g.fillStyle = f; g.beginPath(); g.moveTo(cx, cy);
      for(let j = 0; j <= 32; j++){ const u = j / 32, e = u * u * (3 - 2 * u); g.lineTo(...ponto(d.r + (q.r - d.r) * e, d.a + abre * u)); }
      g.fill(); });

    // horas: sempre com "h", cinza e fixas na borda. Número com cor, ou com qualidade (3M, 5J, 7m), é intervalo: nunca os dois iguais
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif'; g.fillStyle = '#8b867c';
    for(let i = 0; i < 12; i++){ const [x, y] = ponto(8.5 * passo, ang(i)); g.fillText(i + 1 + 'h', x, y); }

    // ponteiros: vão do centro ao anel da nota (baixo = o mais curto); o da fundamental é o grosso. Nota que saiu deixa uma sombra breve
    for(const h of ps){ const some = h.livre == null ? 1 : 1 - (P.agora - h.livre) / MEMORIA, b = h.livre == null ? Math.min(1, 0.35 + B[h.midi]) : 0.3 * some;
      h.grosso += ((h.livre == null && h.midi % 12 === F ? 1 : 0) - h.grosso) * Math.min(1, dt * 12);
      const lg = 0.9 + 2.6 * h.grosso, [x, y] = ponto(h.r, h.a), nx = -Math.sin(h.a), ny = Math.cos(h.a), f = g.createLinearGradient(cx, cy, x, y);
      f.addColorStop(0, P.cor(h.midi, 0.35 * b)); f.addColorStop(1, P.cor(h.midi, b, 8)); g.fillStyle = f;
      g.beginPath(); g.moveTo(cx - nx * lg * 0.5, cy - ny * lg * 0.5); g.lineTo(x - nx * lg, y - ny * lg); g.lineTo(x + nx * lg, y + ny * lg); g.lineTo(cx + nx * lg * 0.5, cy + ny * lg * 0.5); g.fill();
      if(h.livre == null){ g.fillStyle = P.cor(h.midi, 1, 18); g.beginPath(); g.arc(x, y, 2.5 + passo * 0.16 * B[h.midi] + 1.5 * h.grosso, 0, TAU); g.fill(); } }
    g.fillStyle = '#e8e2d4'; g.beginPath(); g.arc(cx, cy, 2.2, 0, TAU); g.fill();

    // notas soando: um trecho do anel acende no instante do toque, antes de o ponteiro chegar
    const classe = new Float32Array(12); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for(let m = P.LO; m <= P.HI; m++){ const b = B[m]; if(!b) continue;
      classe[m % 12] = Math.max(classe[m % 12], b);
      const r = raio(m), a = ang(m), [x, y] = ponto(r, a), halo = passo * (0.7 + 1.1 * b);
      const f = g.createRadialGradient(x, y, 0, x, y, halo); f.addColorStop(0, P.cor(m, 0.6 * b)); f.addColorStop(1, P.cor(m, 0));
      g.fillStyle = f; g.fillRect(x - halo, y - halo, 2 * halo, 2 * halo);
      const abre = TAU / 24 * (0.4 + 0.6 * b); g.strokeStyle = P.cor(m, Math.min(1, 0.2 + b)); g.lineWidth = 1 + 1.6 * b;
      g.beginPath(); g.arc(cx, cy, r, a - abre, a + abre); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';

    // nomes em volta: apagados, acendem com a nota em qualquer oitava
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '15px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif';
    for(let i = 0; i < 12; i++){ const [x, y] = ponto(R + 19, ang(i)), b = classe[i];
      g.fillStyle = '#8b867c'; g.fillText(NOMES[i], x, y);
      if(b){ g.fillStyle = P.cor(i, Math.min(1, 0.3 + b), 12); g.fillText(NOMES[i], x, y); } }
  },
};
