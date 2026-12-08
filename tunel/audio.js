// modo áudio — "modelo matemático" no estilo de Lucio Arese: a gravação (não o MIDI) vira dados.
// a cada ~46 ms o som é quebrado em 36 faixas microtonais (3 por semitom, dobradas nas oitavas); uma PCA resume as 36
// faixas em 3 eixos (X, Y, Z) e cada instante vira um ponto no espaço. Sons parecidos ficam perto — não notas iguais.
// Painéis: domínio microtonal ao vivo, coordenadas PCA no tempo e mapa brilho (centroide espectral) × volume.
// carregado antes do script principal: só declara; usa ac, st, COL, rgba, $, initAudio… na hora da chamada.

const AUD = {active:false, name:'', buf:null, src:null, gain:null, t0:0, off:0, playing:false, A:null, job:null, seq:0};   // seq: cada abertura/saída invalida a anterior
const AUD_MAX_MB = 100;   // acima disso a decodificação sozinha já pesa demais no celular; recusa com aviso claro

// analisa fora da interface (Worker); sem Worker (ex.: página aberta por file://) cai na análise direta, como antes.
// devolve uma promessa e guarda o trabalho em AUD.job pra poder cancelar (trocar de música ou de arquivo cancela)
function audAnalyze(buf, onProgress){
  audCancel();
  const x = audMono(buf), sr = buf.sampleRate;
  let w = null;
  try { w = new Worker('tunel/audio-worker.js?v=20261208'); } catch(e) { w = null; }
  if(!w) return new Promise(res => setTimeout(() => res(analyzeSignal(x, sr)), 30));
  return new Promise((res, rej) => {
    const job = { w, rej }; AUD.job = job;
    const done = () => { w.terminate(); if(AUD.job === job) AUD.job = null; };
    w.onmessage = e => { const d = e.data;
      if(d.progress != null){ if(onProgress) onProgress(d.progress); return; }
      done(); if(d.error) rej(new Error(d.error)); else res(d.result); };
    w.onerror = e => { e.preventDefault(); done(); res(analyzeSignal(x, sr)); };   // Worker não subiu: análise direta
    w.postMessage({ x, sr }, [x.buffer]);
  });
}
function audCancel(){ const j = AUD.job; if(!j) return; AUD.job = null; j.w.terminate(); j.rej(Object.assign(new Error('análise cancelada'), { cancelled: true })); }
// AUD_N, AUD_HOP, AUD_BINS, analyzeSignal, analyzeAudio e audMono vêm de tunel/audio-analysis.js

// ---------- tocar ----------
function audTime(){ return AUD.playing ? ac.currentTime - AUD.t0 : AUD.off; }
function audPlay(){ if(!AUD.buf) return; initAudio(); if(ac.state === 'suspended') ac.resume();
  if(!AUD.gain){ AUD.gain = ac.createGain(); AUD.gain.connect(ac.destination); }
  AUD.gain.gain.value = st.sound ? 0.9 : 0;
  const s = ac.createBufferSource(); s.buffer = AUD.buf; s.connect(AUD.gain); if(AUD.off >= AUD.A.dur - 0.05) AUD.off = 0;
  s.start(0, AUD.off); AUD.t0 = ac.currentTime - AUD.off; AUD.src = s; AUD.playing = true;
  s.onended = () => { if(AUD.src === s){ AUD.off = Math.min(AUD.A.dur, audTime()); AUD.playing = false; AUD.src = null; audPlayBtn(); } };
  audPlayBtn(); }
function audPause(){ if(!AUD.playing) return; AUD.off = audTime(); AUD.playing = false; const s = AUD.src; AUD.src = null; try{ s.stop(); }catch(e){} audPlayBtn(); }
function audToggle(){ AUD.playing ? audPause() : audPlay(); }
function audPlayBtn(){ const b = document.getElementById('play'); if(b){ b.textContent = AUD.playing ? '❚❚ pausar' : '▶ tocar'; b.classList.toggle('on', AUD.playing); } }
function audExit(){ AUD.seq++; audCancel(); if(!AUD.active) return; audPause(); AUD.active = false; AUD.buf = null; AUD.A = null; AUD.off = 0;
  { const bl = document.getElementById('bpm'); if(bl) bl.closest('label').style.removeProperty('visibility'); const op = document.querySelector('#song option[value="audio"]'); if(op) op.remove(); }
  ['roll', 'art', 'drum', 'band', 'fretBox', 'hud'].forEach(id => { const el = document.getElementById(id); if(el) el.style.removeProperty('visibility'); }); }

const AUD_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|flac|webm|opus)$/i;
function isAudioFile(f){ return f && (AUD_EXT.test(f.name || '') || (/^audio\//.test(f.type || '') && !/midi/.test(f.type))); }
function loadAudioFile(file){
  initAudio(); if(typeof stopLive === 'function') stopLive();
  if(st.playing && typeof setPlaying === 'function') setPlaying(false);
  audExit(); const fn = document.getElementById('fname');
  if(file.size > AUD_MAX_MB * 1024 * 1024){ fn.textContent = file.name + ' tem ' + Math.round(file.size / 1048576) + ' MB — o limite do modo áudio é ' + AUD_MAX_MB + ' MB; corte um trecho ou use .mp3'; return Promise.resolve(); }
  fn.textContent = 'abrindo ' + file.name + '…';
  let t0 = 0, buf = null; const seq = AUD.seq;
  return file.arrayBuffer().then(b => ac.decodeAudioData(b)).then(decoded => {
    if(seq !== AUD.seq) throw Object.assign(new Error('análise cancelada'), { cancelled: true });   // trocou de música enquanto decodificava
    buf = decoded; t0 = performance.now();
    fn.textContent = 'analisando ' + file.name + '… 0% · escolha outra música pra cancelar';
    return audAnalyze(buf, p => { fn.textContent = 'analisando ' + file.name + '… ' + Math.round(p * 100) + '% · escolha outra música pra cancelar'; });
  }).then(A => {
    if(seq !== AUD.seq) return;
    Object.assign(AUD, {active:true, name:file.name, buf, A, off:0, playing:false});
    ['roll', 'art', 'drum', 'band', 'fretBox', 'hud'].forEach(id => { const el = document.getElementById(id); if(el) el.style.visibility = 'hidden'; });
    const mm = Math.floor(A.dur / 60), ss = Math.round(A.dur % 60);
    document.getElementById('fname').textContent = file.name + ' · áudio ' + mm + ':' + String(ss).padStart(2, '0') + ' · ' + A.on.length + ' ataques · análise em ' + Math.round(performance.now() - t0) + ' ms';
    document.getElementById('hint').textContent = 'modo áudio · 36 faixas microtonais → PCA em 3D · ponto = instante do som · perto = som parecido (não nota igual) · arraste pra girar';
    const sel = document.getElementById('song'); let op = sel.querySelector('option[value="audio"]'); if(!op){ op = document.createElement('option'); op.value = 'audio'; sel.insertBefore(op, sel.firstChild); }
    op.textContent = '🎧 ' + file.name; sel.value = 'audio';
    const bl = document.getElementById('bpm'); if(bl) bl.closest('label').style.visibility = 'hidden';
    audPlayBtn();
  }).catch(e => { if(e && e.cancelled) return; const ogg = /\.(ogg|oga|opus)$/i.test(file.name);
    document.getElementById('fname').textContent = 'não consegui abrir ' + file.name + (ogg ? ' — este navegador não lê .ogg; use .mp3, .m4a ou .wav (ou o Chrome)' : ' — formato não suportado aqui; tente .mp3, .m4a ou .wav') + ' (' + (e && e.message || e) + ')'; throw e; });
}

// ---------- desenho ----------
function drawAudio(ctx, W, H, dt, SC0){
  const A = AUD.A; if(!A) return;
  if(AUD.gain) AUD.gain.gain.value = st.sound ? 0.9 : 0;
  const t = Math.min(A.dur, audTime()), i = Math.max(0, Math.min(A.F - 1, Math.floor(t / A.hopS)));
  if(typeof drag === 'undefined' || !drag) st.yaw += dt * 2 * Math.PI / 80;   // gira devagar, como a câmera do vídeo
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 100;
  const SC = SC0, FC = 1500, CX = W * 0.5, CY = top + (H - top) * 0.5, K = 70;
  const cy = Math.cos(st.yaw), sy = Math.sin(st.yaw), cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
  const P = (x, y, z) => { const x1 = x * cy - z * sy, z1 = x * sy + z * cy; const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp; const den = FC - z2; if(den < 60) return [NaN, NaN, 0, 0]; const k = FC / den; return [CX + x1 * k * SC, CY - y2 * k * SC, z2, k]; };
  const at = f => P(A.pca[f * 3] * K, A.pca[f * 3 + 1] * K, A.pca[f * 3 + 2] * K);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0b0b0d'; ctx.fillRect(0, 0, W, H);
  // eixos fracos
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.font = '10px ui-monospace,Menlo,monospace'; ctx.fillStyle = 'rgba(255,255,255,0.25)';
  [[1, 0, 0, 'PC1'], [0, 1, 0, 'PC2'], [0, 0, 1, 'PC3']].forEach(([a, b, c, l]) => { const p = P(-a * 230, -b * 230, -c * 230), q = P(a * 230, b * 230, c * 230);
    if(!isFinite(p[0] + q[0])) return; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.fillText(l, q[0] + 4, q[1] - 4); });
  // caminho inteiro até agora (fraco) + os últimos 12 s (forte, apagando)
  const REC = Math.round(12 / A.hopS), step = Math.max(1, Math.floor(i / 2500));
  ctx.strokeStyle = 'rgba(220,220,214,0.06)'; ctx.beginPath(); let prev = null;
  for(let f = 0; f <= i - REC; f += step){ const q = at(f); if(!isFinite(q[0])){ prev = null; continue; }
    if(!prev) ctx.moveTo(q[0], q[1]); else ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2);   // curva: sem quinas
    prev = q; }
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for(let f = Math.max(1, i - REC); f < i; f++){ const a = at(f - 1), b = at(f), c = at(f + 1); if(!isFinite(a[0] + b[0] + c[0])) continue; const k = 1 - (i - f) / REC;
    ctx.strokeStyle = `rgba(225,225,218,${(0.05 + 0.4 * k * k).toFixed(3)})`; ctx.lineWidth = 0.6 + 0.8 * k;
    ctx.beginPath(); ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2); ctx.stroke(); }   // trecho curvo de meio a meio
  // nós: os ataques (cor = nota dominante, tamanho = volume); antigos ficam pequenos e fracos
  A.on.forEach(f => { if(f > i) return; const q = at(f); if(!isFinite(q[0])) return; const age = (i - f) * A.hopS, recent = Math.exp(-age / 6), p = A.pc[f];
    const c = p >= 0 ? COL[p] : [200, 200, 200], r = (1.4 + 4.5 * A.rms[f] / A.rmax) * (0.55 + 0.9 * recent) * q[3];
    ctx.fillStyle = rgba(c, 0.15 + 0.75 * recent); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fill(); });
  // agora: ponto grande com as 3 coordenadas
  { const q = at(i), p = A.pc[i], c = p >= 0 ? COL[p] : [230, 230, 230], lv = Math.min(1, A.rms[i] / A.rmax * 1.4);
    if(isFinite(q[0])){ const R = (5 + 14 * lv) * q[3], G = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R * 3);
      G.addColorStop(0, 'rgba(255,255,255,0.9)'); G.addColorStop(0.25, rgba(c, 0.5)); G.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = G; ctx.beginPath(); ctx.arc(q[0], q[1], R * 3, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(240,240,232,0.85)'; ctx.font = '11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
      ctx.fillText([0, 1, 2].map(c2 => A.pca[i * 3 + c2].toFixed(1).replace('-', '−')).join('  '), q[0] + R + 8, q[1] - R - 4); } }
  ctx.globalCompositeOperation = 'source-over';
  audPanels(ctx, W, H, top, i, t);
}

// painéis de dados (como os do vídeo): microtom à esquerda; PCA no tempo e brilho × volume à direita
function audPanels(ctx, W, H, top, i, t){
  if(W <= 700 || H <= 500) return audClock(ctx, W, H, t);   // celular: só o caminho e o tempo
  const A = AUD.A, B = AUD_BINS, ink = 'rgba(233,233,228,', mono = 'ui-monospace,Menlo,monospace';
  const head = (x, y, s) => { ctx.fillStyle = ink + '0.75)'; ctx.font = '600 10px ' + mono; ctx.textAlign = 'left'; ctx.fillText(s, x, y); };
  // 1) domínio microtonal: 36 faixas (3 por semitom) com o nome da nota a cada 3
  const NM = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  { const x = 16, y0 = top + 14, rowH = Math.max(7, Math.min(12, (H - y0 - 40) / B)), w = 70;
    head(x, y0, 'ÁUDIO · DOMÍNIO MICROTONAL'); let mx = 1e-6; for(let b = 0; b < B; b++) mx = Math.max(mx, A.mic[i * B + b]);
    ctx.font = '9px ' + mono;
    for(let b = 0; b < B; b++){ const v = A.mic[i * B + b] / mx, y = y0 + 10 + b * rowH, pcB = Math.floor(b / 3), c = COL[pcB];
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + 26, y, w, rowH - 2);
      ctx.fillStyle = rgba(c, 0.35 + 0.6 * v); ctx.fillRect(x + 26, y, w * v, rowH - 2);
      if(b % 3 === 0){ ctx.fillStyle = ink + '0.45)'; ctx.fillText(NM[pcB], x, y + rowH - 3); } } }
  // 2) coordenadas PCA nos últimos 15 s
  const px = W - 280, pw = 262;
  { const y0 = top + 14, ph = 110, span = Math.round(15 / A.hopS), f0 = Math.max(0, i - span);
    head(px, y0, 'PCA · COORDENADAS (X Y Z)');
    ctx.font = '9px ' + mono; ctx.fillStyle = ink + '0.4)'; ctx.textAlign = 'right'; ctx.fillText('cada eixo explica ' + A.explained.map(e => Math.round(e * 100) + '%').join(' · ') + ' do som', px + pw, y0 + ph + 20); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(px, y0 + 8, pw, ph);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(px, y0 + 8 + ph / 2); ctx.lineTo(px + pw, y0 + 8 + ph / 2); ctx.stroke();
    [[232, 80, 70], [90, 210, 120], [90, 140, 240]].forEach((c, k) => { ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = 1; ctx.beginPath();
      for(let f = f0; f <= i; f++){ const x = px + (f - (i - span)) / span * pw, y = y0 + 8 + ph / 2 - Math.max(-1, Math.min(1, A.pca[f * 3 + k] / 4)) * ph / 2; f === f0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke(); }); }
  // 3) brilho × volume: centroide espectral (x) por volume (y), últimos 8 s; cor = fluxo (mudança do espectro)
  { const y0 = top + 166, ph = 130, span = Math.round(8 / A.hopS), f0 = Math.max(0, i - span);
    head(px, y0, 'BRILHO × VOLUME');
    ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(px, y0 + 8, pw, ph);
    ctx.font = '9px ' + mono; ctx.fillStyle = ink + '0.35)'; ctx.fillText('centroide 0–5 kHz →', px + pw - 112, y0 + ph + 20); ctx.fillText('↑ volume', px + 2, y0 + 20);
    let fx = 1e-6; for(let f = f0; f <= i; f++) fx = Math.max(fx, A.flux[f]);
    for(let f = f0; f <= i; f++){ const k = 1 - (i - f) / span, x = px + Math.min(1, A.cent[f] / 5000) * pw, y = y0 + 8 + ph - Math.min(1, A.rms[f] / A.rmax) * ph, fl = A.flux[f] / fx;
      ctx.fillStyle = `rgba(${Math.round(120 + 135 * fl)},${Math.round(140 + 60 * (1 - fl))},${Math.round(255 - 150 * fl)},${(0.1 + 0.8 * k).toFixed(2)})`;
      ctx.fillRect(x - 1, y - 1, f === i ? 4 : 2, f === i ? 4 : 2); } }
  audClock(ctx, W, H, t);
}
function audClock(ctx, W, H, t){ const A = AUD.A;
  ctx.fillStyle = 'rgba(233,233,228,0.5)'; ctx.font = '11px ui-monospace,Menlo,monospace'; ctx.textAlign = 'right';
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  ctx.fillText(fmt(t) + ' / ' + fmt(A.dur), W - 18, H - 16); ctx.textAlign = 'left';
}
