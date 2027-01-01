// relevo: cada nota levanta o chão onde ela mora (direção = nota, distância do centro = oitava, igual ao alvo).
// Altura = quanto tempo e com que força ela soou. Tudo sai de P.historia, então a mesma música pode virar as duas esculturas:
// parada (a repetição empilha e vira pico) ou andando (a flor caminha em espiral e a escultura cresce com a música).
const NOMES = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'], TAU = Math.PI * 2, N = 200;
const EROSAO = 45, PASSO = 0.11, VOLTA = 0.22;   // segundos de música até o terreno velho cair a um terço; unidades por segundo; abertura da espiral

export function lugar(m, preta){ const r = (Math.floor(m / 12) - (preta ? 1 / 3 : 0)) / 9, a = (m % 12) / 12 * TAU - TAU / 4; return [r * Math.cos(a), r * Math.sin(a)]; }
export function centro(s){ const t = Math.sqrt(2 * PASSO * s / VOLTA); return [VOLTA * t * Math.cos(t), VOLTA * t * Math.sin(t)]; }
// energia da nota depois de d segundos: a mesma queda de brilho do palco, somada no tempo
export function energia(m, vel, d){ const q = 1.6 + (108 - m) / 20; return (0.35 + 0.65 * vel) * (0.25 * d + 0.75 * q * (1 - Math.exp(-d / q))); }

function rgb(P, m){ const [h, s, l] = P.cor(m).match(/[\d.]+/g).map(Number), a = s / 100 * Math.min(l / 100, 1 - l / 100), f = n => { const k = (n + h / 30) % 12; return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }

function soma(S, x, y, q, c){   // morro = pico estreito + sopé largo, para vizinhos se juntarem em serra
  const {F, C, box} = S, cel = 2 * box.r / (N - 1), gx = (x - box.x + box.r) / cel, gy = (y - box.y + box.r) / cel;
  for(const [sig, p] of [[0.05, 1], [0.12, 0.3]]){ const sg = Math.max(sig / cel, 0.9), k = Math.ceil(sg * 3), i0 = Math.max(0, Math.ceil(gx - k)), i1 = Math.min(N - 1, Math.floor(gx + k));
    const ex = []; for(let i = i0; i <= i1; i++) ex.push(Math.exp(-((i - gx) ** 2) / (2 * sg * sg)));
    for(let j = Math.max(0, Math.ceil(gy - k)); j <= Math.min(N - 1, Math.floor(gy + k)); j++){ const ey = q * p * Math.exp(-((j - gy) ** 2) / (2 * sg * sg));
      for(let i = i0; i <= i1; i++){ const v = ey * ex[i - i0], o = j * N + i; F[o] += v; C[o * 3] += v * c[0]; C[o * 3 + 1] += v * c[1]; C[o * 3 + 2] += v * c[2]; } } }
}

export function terreno(P){
  const M = P.mem; let S = M.relevo; const ini = M.limpou || 0;
  if(!S || S.ini !== ini) S = M.relevo = {ini, D: [], ult: ini, s: 0, chave: '', box: null, cam: null};
  const corte = S.ult;   // fixo durante a volta: notas de um acorde podem ter exatamente o mesmo instante
  for(const reg of P.historia){ if(reg.t0 <= corte) continue;
    if(S.D.length) S.s += Math.min(1.5, reg.t0 - S.ult);   // silêncio longo não faz a escultura andar
    S.ult = reg.t0; S.D.push({reg, m: reg.midi, s: S.s, q: 0}); }
  const anda = P.ve('caminha'), chave = [anda, P.ve('erosao'), P.ve('cores') && P.cor(0)].join();
  let refaz = chave !== S.chave; S.chave = chave;
  const onde = d => { const p = lugar(d.m, P.preta(d.m)); if(anda){ const c = centro(d.s); p[0] += c[0]; p[1] += c[1]; } return p; };
  // moldura: só cresce (com folga), para o mapa não tremer
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for(const d of S.D){ const [x, y] = d.p && !refaz ? d.p : d.p = onde(d); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const nx = S.D.length ? (x0 + x1) / 2 : 0, ny = S.D.length ? (y0 + y1) / 2 : 0, nr = Math.max(0.6, S.D.length ? Math.max(x1 - x0, y1 - y0) / 2 + 0.36 : 0), b = S.box;
  if(refaz || !b || x0 - 0.3 < b.x - b.r || x1 + 0.3 > b.x + b.r || y0 - 0.3 < b.y - b.r || y1 + 0.3 > b.y + b.r){ S.box = {x: nx, y: ny, r: nr * (b && !refaz ? 1.15 : 1.02)}; refaz = true; }
  if(refaz){ S.F = new Float32Array(N * N); S.C = new Float32Array(N * N * 3); S.D.forEach(d => { d.q = 0; }); S.suja = true; }
  for(const d of S.D){ if(d.fim && !refaz) continue;
    const q = energia(d.m, d.reg.vel, (d.reg.t1 ?? P.agora) - d.reg.t0) * (P.ve('erosao') ? Math.exp(d.s / EROSAO) : 1);   // erosão = o novo pesa mais que o velho; no silêncio nada muda
    if(q - d.q > 1e-4){ soma(S, ...d.p, q - d.q, P.ve('cores') ? rgb(P, d.m) : [0.75, 0.68, 0.55]); d.q = q; S.suja = true; } d.fim = d.reg.t1 != null; }
  let mx = 1e-6; for(const v of S.F) if(v > mx) mx = v; S.mx = Math.max(mx, 1e-6);
  S.cam ??= {...S.box}; for(const k of ['x', 'y', 'r']) S.cam[k] += (S.box[k] - S.cam[k]) * 0.07;
  return S;
}
const alt = (S, o) => (S.F[o] / S.mx) ** 0.6;

function picos(S){ const c = [];
  for(let j = 2; j < N - 2; j++) for(let i = 2; i < N - 2; i++){ const o = j * N + i, v = S.F[o]; if(v < S.mx * 0.1) continue;
    if(v >= S.F[o - 1] && v > S.F[o + 1] && v >= S.F[o - N] && v > S.F[o + N] && v >= S.F[o - N - 1] && v > S.F[o + N + 1]) c.push({i, j, h: alt(S, o)}); }
  c.sort((a, b) => b.h - a.h); const out = [], cel = 2 * S.box.r / (N - 1);
  for(const p of c){ if(out.length >= 8) break; if(out.some(q => Math.hypot(p.i - q.i, p.j - q.j) < 14)) continue;
    p.x = S.box.x - S.box.r + p.i * cel; p.y = S.box.y - S.box.r + p.j * cel; let best = 9;
    for(const d of S.D){ const k = Math.hypot(d.p[0] - p.x, d.p[1] - p.y); if(k < best){ best = k; p.m = d.m; } } out.push(p); }
  return out;
}

function carta(S, P){   // mapa visto de cima: cor pela nota, luz vinda do noroeste, curvas de nível (a cada 5, uma mestra)
  const im = S.im || (S.im = Object.assign(document.createElement('canvas'), {width: N, height: N})), mapa = S.mapa || (S.mapa = Object.assign(document.createElement('canvas'), {width: 1000, height: 1000}));
  const ig = im.getContext('2d'), px = ig.createImageData(N, N), H = S.H = new Float32Array(N * N); for(let o = 0; o < N * N; o++) H[o] = alt(S, o);
  const luz = P.ve('sombra');
  for(let j = 0; j < N; j++) for(let i = 0; i < N; i++){ const o = j * N + i, h = H[o]; if(h < 0.02) continue;
    const dx = H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], dy = H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i];
    const s = luz ? Math.max(0.35, Math.min(1.7, 1 + 9 * (dx + dy) / Math.hypot(1, 4 * dx, 4 * dy))) : 1, t = (0.16 + 0.72 * h) * s, neve = Math.max(0, h - 0.72) * 1.6, f = S.F[o] || 1;
    for(let k = 0; k < 3; k++) px.data[o * 4 + k] = 255 * Math.min(1, S.C[o * 3 + k] / f * t + neve * s * 0.6); px.data[o * 4 + 3] = 255 * Math.min(1, h * 7); }
  ig.putImageData(px, 0, 0);
  const c = mapa.getContext('2d'), e = 1000 / (N - 1); c.clearRect(0, 0, 1000, 1000); c.imageSmoothingQuality = 'high'; c.drawImage(im, -e / 2, -e / 2, 1000 + e, 1000 + e);
  if(P.ve('curvas')){ const fina = new Path2D(), mestra = new Path2D(), L = 20;
    for(let j = 0; j < N - 1; j++) for(let i = 0; i < N - 1; i++){ const o = j * N + i, a = H[o] * L, b = H[o + 1] * L, d = H[o + N + 1] * L, f = H[o + N] * L, mn = Math.min(a, b, d, f), mx = Math.max(a, b, d, f);
      for(let n = Math.max(1, Math.ceil(mn)); n < mx; n++){ const p = []; const corta = (u, v, x0, y0, x1, y1) => { if((u < n) !== (v < n)){ const t = (n - u) / (v - u); p.push([(x0 + (x1 - x0) * t) * e, (y0 + (y1 - y0) * t) * e]); } };
        corta(a, b, i, j, i + 1, j); corta(b, d, i + 1, j, i + 1, j + 1); corta(d, f, i + 1, j + 1, i, j + 1); corta(f, a, i, j + 1, i, j);
        const q = n % 5 ? fina : mestra; for(let k = 0; k + 1 < p.length; k += 2){ q.moveTo(...p[k]); q.lineTo(...p[k + 1]); } } }
    c.strokeStyle = 'rgba(240,232,214,.28)'; c.lineWidth = 1.1; c.stroke(fina); c.strokeStyle = 'rgba(240,232,214,.7)'; c.lineWidth = 1.7; c.stroke(mestra); }
  S.picos = picos(S); S.suja = false; S.feito = P.agora;
}

function etiqueta(g, P, x, y, p){ const t = NOMES[p.m % 12] + (Math.floor(p.m / 12) - 1); g.font = '15px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#f0e8d6'; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4.5, y + 3); g.lineTo(x - 4.5, y + 3); g.fill();
  g.lineWidth = 3.5; g.strokeStyle = 'rgba(7,7,10,.85)'; g.lineJoin = 'round'; g.strokeText(t, x + 8, y); g.fillText(t, x + 8, y); }

export default {
  nome: 'relevo',
  camadas: { caminha: ['a escultura anda com o tempo', false], erosao: ['erosão (o antigo se desgasta)', true], lado: ['ver de lado', false], gira: ['girar quando de lado', true],
    curvas: ['curvas de nível', true], cores: ['cores das notas', true], sombra: ['luz e sombra', true], picos: ['nomes dos picos', true], soando: ['notas soando', true] },
  desenha(g, P, area){
    P.mem.feixeCurto = P.agora; const S = terreno(P), cx = area.x + area.w / 2, cy = area.y + area.h / 2; if(!S.D.length) return;
    const ve = [P.ve('curvas'), P.ve('sombra')].join(); if(ve !== S.ve){ S.ve = ve; S.suja = true; }
    if(!S.mapa || (S.suja && P.agora - S.feito > 0.06)) carta(S, P);
    const vivas = P.ve('soando') ? S.D.filter(d => d.reg.t1 == null) : [], cam = S.cam, box = S.box;
    let tela;   // mundo + altura → tela
    if(!P.ve('lado')){ const k = Math.min(area.w, area.h) / 2 * 0.98 / cam.r; tela = (x, y) => [cx + (x - cam.x) * k, cy + (y - cam.y) * k];
      const [x0, y0] = tela(box.x - box.r, box.y - box.r); g.imageSmoothingQuality = 'high'; g.drawImage(S.mapa, x0, y0, 2 * box.r * k, 2 * box.r * k); }
    else { const fi = P.ve('gira') ? P.agora * 0.13 : 0.5, co = Math.cos(fi), si = Math.sin(fi), W = Math.min(area.w * 0.46, area.h * 0.95), D = area.h * 0.3, A = area.h * 0.42, base = area.y + area.h * 0.64, cel = 2 * box.r / (N - 1);
      const le = (vet, x, y, k = 1, o = 0) => { const gx = (x - box.x + box.r) / cel, gy = (y - box.y + box.r) / cel, i = Math.floor(gx), j = Math.floor(gy); if(i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0; const u = gx - i, v = gy - j, z = (a, b) => vet[(b * N + a) * k + o];
        return (z(i, j) * (1 - u) + z(i + 1, j) * u) * (1 - v) + (z(i, j + 1) * (1 - u) + z(i + 1, j + 1) * u) * v; };
      tela = (x, y, h = 0) => { const dx = (x - cam.x) / cam.r, dy = (y - cam.y) / cam.r, u = dx * co + dy * si, v = -dx * si + dy * co, p = 1 + 0.16 * v; return [cx + u * W * p, base + v * D * p - h * A]; };
      const R = 96, Q = 150, fundoCor = '#07070a';
      for(let j = 0; j <= R; j++){ const v = -1 + 2 * j / R, meia = Math.sqrt(Math.max(0, 1 - v * v)); if(meia < 0.02) continue; const pts = [], gr = [];
        for(let i = 0; i <= Q; i++){ const u = -meia + 2 * meia * i / Q, x = cam.x + (u * co - v * si) * cam.r, y = cam.y + (u * si + v * co) * cam.r, h = le(S.H, x, y); pts.push(tela(x, y, h));
          if(i % 6 === 0){ const f = le(S.F, x, y) || 1, c = [0, 1, 2].map(k => Math.round(255 * Math.min(1, (h > 0.01 ? le(S.C, x, y, 3, k) / f : 0.6) * (0.55 + 0.6 * h) + Math.max(0, h - 0.72))));
            gr.push([i / Q, `rgba(${c},${Math.min(1, 0.12 + 1.5 * h)})`]); } }
        const f = g.createLinearGradient(pts[0][0], 0, pts[Q][0], 0); gr.forEach(([t, c]) => f.addColorStop(t, c));
        g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.strokeStyle = f; g.lineWidth = 1.3;
        g.save(); g.lineTo(pts[Q][0], pts[Q][1] + 40); g.lineTo(pts[0][0], pts[0][1] + 40); g.closePath(); g.fillStyle = fundoCor; g.fill(); g.globalAlpha = 0.16; g.fillStyle = f; g.fill(); g.restore();
        g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke(); }
      for(const d of vivas) d.h = le(S.H, ...d.p); S.picos.forEach(p => { p.h = le(S.H, p.x, p.y); }); }
    g.globalCompositeOperation = 'lighter';
    for(const d of vivas){ const [x, y] = tela(...d.p, d.h), b = Math.min(1, 0.3 + P.forca({midi: d.m, vel: d.reg.vel, t0: d.reg.t0, apertada: true})), r = 34 * b, l = g.createRadialGradient(x, y, 0, x, y, r);
      l.addColorStop(0, `rgba(255,250,235,${0.8 * b})`); l.addColorStop(0.25, P.cor(d.m, 0.5 * b, 10)); l.addColorStop(1, P.cor(d.m, 0)); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.globalCompositeOperation = 'source-over';
    if(P.ve('picos')) for(const p of S.picos) if(p.m != null) etiqueta(g, P, ...tela(p.x, p.y, p.h), p);
  },
};
