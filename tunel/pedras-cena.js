// vista pedras (protótipo): a cena. A geometria e o estado da pedra moram em tunel/pedras.js.
// camadas, de trás para a frente: chão com a roda de 12 notas · ondas do ritmo · sombra (o acorde visto de cima) · colar das pedras
// passadas · pedra do centro · teia e esfera da melodia. A câmera balança de leve tocando e só dá a volta quando a música para.

const PED = {S: null, segs: null, tl: null, base: null, cor: null, giro: 0, mel: {p: null, fora: 0, a: 0, h: null}, rastro: [], ant: null, tp: 0, chave: ''};
const PED_COLAR = 14;   // quantas pedras passadas ficam na cena
const pedCorSuave = (a, b, k) => a ? mix(a, b, k) : b.slice();

function pedraSegs(){   // trechos do acorde com as notas e a pedra pronta de cada um (refeito quando a música muda; ao vivo cresce)
  if(PED.tl !== TL || PED.base !== BASE){ PED.tl = TL; PED.base = BASE; PED.segs = new Map(); PED.S = pedraNova(); PED.rastro = []; }
  return s => { let o = PED.segs.get(s); if(!o || (LIVE && o.n !== s.ms.length)){ const al = pedraNotas(s, LIVE ? [] : BASE); o = {al, n: s.ms.length, g: null}; PED.segs.set(s, o); } return o; };
}

// enquadramento: a maior área livre entre "acima dos quadros de baixo" e "ao lado dos quadros da esquerda"
function pedraFit(){
  if(PHONE()) return freeBand();
  const vis = id => { const q = document.getElementById(id).getBoundingClientRect(); return q.width > 0 && q.height > 0 ? q : null; }, [tl, tr, bl, bc, br] = ['slot-tl', 'slot-tr', 'slot-bl', 'slot-bc', 'slot-br'].map(vis);
  const topo = document.getElementById('ui').getBoundingClientRect().bottom + 8, dirT = tr ? tr.left - 10 : innerWidth - 8, esqT = tl ? tl.right + 10 : 8, baixo = Math.min(innerHeight - 8, ...[bl, bc, br].filter(Boolean).map(q => q.top - 8));
  const ops = [[esqT, topo, dirT, baixo], [Math.max(8, ...[bl, bc].filter(Boolean).map(q => q.right + 10)), Math.max(topo, tr ? tr.bottom + 8 : 0), innerWidth - 8, innerHeight - 8]];
  if(tl || tr) ops.push([8, Math.max(topo, ...[tl, tr].filter(Boolean).map(q => q.bottom + 8)), innerWidth - 8, baixo]);
  return ops.map(([a, b, c, d]) => { const sc = Math.max(0.2, Math.min((c - a) / 560, (d - b) / 305)); return {cx: (a + c) / 2, cy: (b + d) / 2 - 24 * sc, sc}; }).sort((a, b) => b.sc - a.sc)[0]; }

function drawPedras(NOW, dt){
  const x = LIVE ? NOW : ((NOW % LOOP) + LOOP) % LOOP, seg = 60 / st.bpm, mov = !(RODA_MOV && RODA_MOV.matches), toca = st.playing, de = pedraSegs();
  // câmera: balanço leve tocando; parada, dá a volta devagar; ao voltar a tocar, retorna pelo caminho curto
  PED.tp += dt;
  if(!mov || drag) { if(!mov) PED.giro = 0; } else if(toca){ const alvo = 0.24 * Math.sin(PED.tp / 7); let d = (alvo - PED.giro) % (2 * Math.PI); if(d > Math.PI) d -= 2 * Math.PI; if(d < -Math.PI) d += 2 * Math.PI; PED.giro += d * (1 - Math.exp(-dt / 0.6)); }
  else PED.giro += dt * 0.35;
  const yaw = st.yaw + PED.giro, FB = pedraFit(), SC = FB.sc * st.zoom, FC = 1100;
  const CX = (FB.cx != null ? FB.cx : W * 0.5) + st.panX, CY = FB.cy + st.panY, px = Math.max(0.75, SC / 0.9);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
  const P = v => { const x1 = v[0] * cy - v[2] * sy, z1 = v[0] * sy + v[2] * cy, y2 = v[1] * cp - z1 * sp, z2 = v[1] * sp + z1 * cp, k = FC / Math.max(80, FC - z2); return [CX + x1 * k * SC, CY - y2 * k * SC, z2, k]; };
  const giraN = n => { const x1 = n[0] * cy - n[2] * sy, z1 = n[0] * sy + n[2] * cy; return [x1, n[1] * cp - z1 * sp, n[1] * sp + z1 * cp]; };
  const linha = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
  const chao = (r, n) => { ctx.beginPath(); for(let i = 0; i <= (n || 72); i++){ const a = i / (n || 72) * 2 * Math.PI, q = P([r * Math.cos(a), PED_CHAO, r * Math.sin(a)]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } };
  const fonte = (n, b) => { ctx.font = (b ? '600 ' : '') + Math.round(n * px) + 'px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; };

  const am = acordeMostra(NOW), ci = am && am.ci, inf = am && de(am), S = PED.S;
  pedraPasso(S, inf && inf.al, am ? am.t0 + '|' + am.name + '|' + inf.al.length : '', x, dt, mov);
  if(ci) PED.cor = pedCorSuave(PED.cor, chordColor(ci), mov ? 1 - Math.exp(-dt / 0.18) : 1);
  const cor = PED.cor || [255, 255, 255], soa = q => x >= q.s - 1e-6;
  const dentro = new Set(S.a > 0.3 && ci ? S.pts.filter(soa).map(q => q.pc) : []);

  // chão e ritmo: cada tempo solta uma onda; a do 1 do compasso é mais forte e vai mais longe
  ctx.setLineDash([]); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'source-over';
  chao(PED_R); ctx.fillStyle = 'rgba(255,255,255,0.018)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = px; ctx.stroke();
  if(L.pulso && !LIVE && mov) pulsoJanela(NOW - 1.3 / seg, NOW + 1e-6).forEach(b => { const u = (NOW - b.t) * seg / (b.n === 0 ? 1.2 : 0.7); if(u < 0 || u >= 1) return;
    chao(18 + (b.n === 0 ? 175 : 95) * Math.sqrt(u)); ctx.strokeStyle = 'rgba(226,222,208,' + (b.n === 0 ? 0.42 : 0.2) * (1 - u) * (1 - u) + ')'; ctx.lineWidth = (b.n === 0 ? 2.2 : 1.2) * px; ctx.stroke(); });
  for(let pc = 0; pc < 12; pc++){ const p = pedraPonto(pc, 0, PED_R + 20), q = P([p[0], PED_CHAO, p[2]]), on = dentro.has(pc); fonte(on ? 14 : 10, on); ctx.fillStyle = on ? col(pc, 0.95) : 'rgba(255,255,255,0.3)'; ctx.fillText(nm(pc), q[0], q[1]); }

  // colar: as pedras anteriores recuam do centro e ficam em volta, da mais nova (atrás) à mais antiga
  const lista = TL.filter(s => s.t0 <= x + 1e-6 && (s.t1 - s.t0) * seg > 0.12), n = lista.length, ult = lista[n - 1], ent = ult ? (mov ? 1 - Math.exp(-(x - ult.t0) * seg / 0.35) : 1) : 1;
  const colar = []; for(let k = Math.min(PED_COLAR, n - 1); k >= 1; k--){ const s = lista[n - 1 - k], o = de(s), kk = k - 1 + ent; if(!o.g) o.g = pedraFaces(o.al.map(q => pedraPonto(q.pc, q.m)));
    const u = Math.min(1, kk), th = -Math.PI / 2 - 0.3 - Math.max(0, kk - 1) * 0.36, R = 232 * u, e = 1 - 0.74 * u, base = [R * Math.cos(th), 0, R * Math.sin(th)], y0 = PED_CHAO + 24;
    const T = v => [base[0] + v[0] * e, u * y0 + (1 - u) * v[1] + (v[1] - pedY(50)) * e * u, base[2] + v[2] * e];
    colar.push({g: o.g, T, c: chordColor(s.ci), al: (1 - (kk / (PED_COLAR + 1)) * 0.75) * (u < 1 ? 0.5 + 0.5 * u : 1), z: P(T([0, pedY(50), 0]))[2], meio: P([base[0], y0 * u, base[2]]), u}); }
  const pedra = (g, T, c, al, viva) => {   // facetas de trás para a frente, com luz fixa vindo de cima à esquerda
    g.facetas.map(f => { const v = f.v.map(q => P(T ? T(q) : q)), N = giraN(f.n); return {v, N, z: (v[0][2] + v[1][2] + v[2][2]) / 3}; }).sort((a, b) => a.z - b.z).forEach(f => {
      const luz = Math.max(0, -0.45 * f.N[0] + 0.68 * f.N[1] + 0.58 * f.N[2]), fr = f.N[2] > 0, bri = Math.pow(luz, 7);
      ctx.fillStyle = rgba(mix(scale(c, 0.22 + 0.72 * luz), [255, 255, 255], 0.5 * bri), (fr ? 0.62 : 0.34) * al); ctx.beginPath(); ctx.moveTo(f.v[0][0], f.v[0][1]); ctx.lineTo(f.v[1][0], f.v[1][1]); ctx.lineTo(f.v[2][0], f.v[2][1]); ctx.closePath(); ctx.fill();
      if(viva){ ctx.strokeStyle = rgba(mix(c, [255, 255, 255], 0.45), (fr ? 0.2 : 0.07) * al); ctx.lineWidth = 0.6 * px; ctx.stroke(); } });
    g.arestas.forEach(([a, b]) => { const A = P(T ? T(a) : a), B = P(T ? T(b) : b); ctx.strokeStyle = rgba(mix(c, [255, 255, 255], 0.5), (viva ? 0.75 : 0.4) * al); ctx.lineWidth = (viva ? 1.5 : 0.8) * px; linha(A, B); }); };
  const frente = colar.filter(o => o.z > 60), tras = colar.filter(o => o.z <= 60).sort((a, b) => a.z - b.z);
  if(colar.length > 1){ ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = px; ctx.beginPath(); colar.forEach((o, i) => i ? ctx.lineTo(o.meio[0], o.meio[1]) : ctx.moveTo(o.meio[0], o.meio[1])); ctx.stroke(); }
  tras.forEach(o => pedra(o.g, o.T, o.c, 0.75 * o.al));

  // sombra: o acorde visto de cima, na roda · prumos: de cada ponta até o nome da nota
  const V = S.pts.map(q => ({q, v: pedraPonto(q.p, q.h)}));
  if(S.a > 0.02 && V.length){
    const so = V.slice().sort((a, b) => p12(a.q.p) - p12(b.q.p)).map(o => P([o.v[0], PED_CHAO, o.v[2]])); ctx.beginPath(); so.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
    ctx.fillStyle = rgba(cor, 0.13 * S.a); ctx.fill(); ctx.setLineDash(chordDash(ci || {}).map(d => d * px)); ctx.strokeStyle = rgba(cor, 0.4 * S.a); ctx.lineWidth = 1.1 * px; ctx.stroke(); ctx.setLineDash([]);
    V.forEach(o => { if(!soa(o.q)) return; ctx.strokeStyle = col(o.q.pc, 0.28 * S.a); ctx.lineWidth = px; linha(P(o.v), P([o.v[0], PED_CHAO, o.v[2]])); }); }

  // melodia: onde a esfera está (altura de verdade; flutua por fora na extensão, treme no atrito)
  const M = !LIVE && L.melRoda ? melodiaDe() : null, s = melodiaEm(M, x), E = PED.mel, nasce = E.p == null || E.a < 0.02;
  if(PED.ant != null && (x < PED.ant - 1e-6 || x - PED.ant > 2)) PED.rastro = []; PED.ant = x;
  melodiaPasso(E, s, dt, mov); if(s) E.h = nasce || !mov || E.h == null ? s.m : E.h + (s.m - E.h) * (1 - Math.exp(-dt / 0.05));
  const treme = s && s.tipo === 'atrito' && toca && mov, esf = E.p == null || E.h == null ? null : pedraPonto(E.p + (treme ? 0.09 * Math.sin(x * seg * 69) : 0), E.h, PED_R + 42 * E.fora);
  const esfera = () => { if(!esf || E.a < 0.02) return; const e = P(esf), pc = s ? s.pc : p12(Math.round(E.p)), enc = s && s.tipo === 'acorde'; ctx.globalCompositeOperation = 'lighter';
    if(mov) for(let i = 1; i < PED.rastro.length; i++){ const a = PED.rastro[i - 1], b = PED.rastro[i], u = 1 - b.i / 0.9; if(a.i - b.i > 0.12) continue; ctx.strokeStyle = col(b.pc, 0.55 * u * u); ctx.lineWidth = (0.6 + 4 * u) * px; linha(P(a.v), P(b.v)); }
    const pe = P([esf[0], PED_CHAO, esf[2]]); ctx.strokeStyle = col(pc, 0.16 * E.a); ctx.lineWidth = 0.8 * px; ctx.setLineDash([2 * px, 5 * px]); linha(e, pe); ctx.setLineDash([]);
    const vt = V.filter(o => soa(o.q)).map(o => ({o, p: P(o.v)}));
    if(enc && S.a > 0.05 && vt.length){   // teia: um fio até cada ponta da pedra e dois anéis ligando os fios
      const w = (mov ? Math.min(1, (x - s.t0) * seg / 0.18) : 1) * E.a * S.a, ord = vt.slice().sort((a, b) => Math.atan2(a.p[1] - e[1], a.p[0] - e[0]) - Math.atan2(b.p[1] - e[1], b.p[0] - e[0]));
      const no = (q, u) => [e[0] + (q[0] - e[0]) * u, e[1] + (q[1] - e[1]) * u + 16 * px * u * (1 - u)];
      ord.forEach(({o, p}) => { const mesma = o.q.pc === s.pc, g = ctx.createLinearGradient(e[0], e[1], p[0], p[1]); g.addColorStop(0, 'rgba(255,255,255,' + 0.5 * w + ')'); g.addColorStop(1, col(o.q.pc, (mesma ? 0.95 : 0.45) * w));
        ctx.strokeStyle = g; ctx.lineWidth = (mesma ? 2 : 0.9) * px; ctx.beginPath(); for(let i = 0; i <= 12; i++){ const q = no(p, i / 12 * w); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); });
      if(ord.length > 1) [0.34, 0.62].forEach(u => { ctx.strokeStyle = 'rgba(255,255,255,' + 0.2 * w + ')'; ctx.lineWidth = 0.7 * px; ctx.beginPath(); ord.forEach(({p}, i) => { const q = no(p, u * w); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); if(ord.length > 2) ctx.closePath(); ctx.stroke(); }); }
    if(s && s.tipo === 'atrito'){ const al = V.find(o => o.q.pc === s.alvo), b = P(al ? [al.v[0], al.v[1], al.v[2]] : pedraPonto(s.alvo, E.h)), dx = b[0] - e[0], dy = b[1] - e[1], l = Math.hypot(dx, dy) || 1; ctx.strokeStyle = 'rgba(255,190,150,0.9)'; ctx.lineWidth = 1.5 * px; ctx.beginPath();
      const nz = Math.max(6, Math.round(l / (9 * px))); for(let i = 0; i <= nz; i++){ const u = i / nz, z = i && i < nz ? (i % 2 ? 1 : -1) * 3 * px : 0; i ? ctx.lineTo(e[0] + dx * u - dy / l * z, e[1] + dy * u + dx / l * z) : ctx.moveTo(e[0], e[1]); } ctx.stroke(); }
    const rs = M && melAntes(M.res, x, 't'), ir = rs ? (x - rs.t) * seg / 0.8 : 9; if(ir < 1){ ctx.strokeStyle = 'rgba(255,232,196,' + 0.85 * (1 - ir) * (1 - ir) + ')'; ctx.lineWidth = (3 - 2 * ir) * px; ctx.beginPath(); ctx.arc(e[0], e[1], (9 + 34 * Math.sqrt(ir)) * px, 0, 7); ctx.stroke(); }
    const r = (enc ? 9 : 7.5) * e[3] * px, G = ctx.createRadialGradient(e[0], e[1], 0, e[0], e[1], r * 3); G.addColorStop(0, col(pc, 0.5 * E.a)); G.addColorStop(1, col(pc, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(e[0], e[1], r * 3, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; const B = ctx.createRadialGradient(e[0] - r * 0.35, e[1] - r * 0.4, r * 0.1, e[0], e[1], r); B.addColorStop(0, 'rgba(255,255,255,' + E.a + ')'); B.addColorStop(0.5, rgba(mix(COL[pc], [255, 255, 255], 0.35), E.a)); B.addColorStop(1, rgba(scale(COL[pc], 0.6), E.a)); ctx.fillStyle = B; ctx.beginPath(); ctx.arc(e[0], e[1], r, 0, 7); ctx.fill();
    if(s && s.tipo === 'extensao'){ fonte(11, true); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillText(melodiaGrau(s), e[0], e[1] - r - 10 * px); } };
  PED.rastro.forEach(q => { q.i += dt; }); PED.rastro = PED.rastro.filter(q => q.i < 0.9); if(s && toca && dt > 0 && esf) PED.rastro.push({v: esf, pc: s.pc, i: 0});

  // pedra do centro: transforma-se; a ponta acende quando a nota dela soa
  const centro = () => { if(S.a < 0.02) return; ctx.globalCompositeOperation = 'source-over'; pedra(pedraFaces(V.map(o => o.v)), null, cor, S.a, true); ctx.globalCompositeOperation = 'lighter';
    V.map(o => ({o, p: P(o.v)})).sort((a, b) => a.p[2] - b.p[2]).forEach(({o, p}) => { const on = soa(o.q), hot = on && mov ? Math.exp(-(x - o.q.s) * seg / 0.25) : 0, r = ((on ? 4.6 : 2.6) + 5 * hot) * p[3] * px;
      ctx.fillStyle = col(o.q.pc, (on ? 0.22 + 0.4 * hot : 0.08) * S.a); ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.3, 0, 7); ctx.fill(); ctx.fillStyle = col(o.q.pc, (on ? 1 : 0.4) * S.a); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill(); });
    ctx.globalCompositeOperation = 'source-over'; };
  if(esf && P(esf)[2] < -20){ esfera(); centro(); } else { centro(); esfera(); }
  ctx.globalCompositeOperation = 'source-over'; frente.sort((a, b) => a.z - b.z).forEach(o => pedra(o.g, o.T, o.c, 0.55 * o.al));

  if($('hint').dataset.c !== 'pedras'){ $('hint').dataset.c = 'pedras'; $('hint').textContent = 'pedras ◆ (protótipo) · em volta = qual nota · altura = grave ou agudo · a sombra no chão é o acorde visto de cima · esfera = melodia · pause para dar a volta · arraste pra girar'; }
  return {live: [], cur: am, curC: chordColor(ci)};
}
