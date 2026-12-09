// estéreo e ambiente de uma gravação (só faz sentido com áudio de 2 canais: as faixas separadas):
// pan = balanço esquerda/direita pela energia (−1 esquerda … 1 direita) · larg = abertura (1 − correlação entre L e R: 0 mono, 1 lados
// independentes, como guitarra dobrada) · amb = abertura que sobra enquanto o som decai (a cauda larga do reverb).
// sai um valor por quadro (dt segundos), suavizado. sem DOM: roda na página e no Node (testes).

function estereoQuadros(L, R, sr, dt, F){
  const pan = new Float32Array(F), larg = new Float32Array(F), amb = new Float32Array(F), en = new Float32Array(F);
  const W = Math.max(8, Math.round(0.1 * sr)), passo = Math.max(1, Math.floor(W / 512));   // janela de 0,1 s (amostrada, pra ser leve)
  let emax = 1e-12;
  for(let f = 0; f < F; f++){ const c = Math.round(f * dt * sr), a = Math.max(0, c - (W >> 1)), b = Math.min(L.length, a + W);
    let el = 0, er = 0, lr = 0, n = 0; for(let i = a; i < b; i += passo){ const l = L[i], r = R[i]; el += l * l; er += r * r; lr += l * r; n++; }
    if(!n) continue; el /= n; er /= n; lr /= n; en[f] = el + er; if(en[f] > emax) emax = en[f];
    const sl = Math.sqrt(el), sq = Math.sqrt(er);
    if(sl + sq < 1e-6) continue;
    pan[f] = (sq - sl) / (sq + sl);
    larg[f] = el * er > 1e-14 ? Math.max(0, Math.min(1, 1 - lr / Math.sqrt(el * er))) : 0; }
  // silêncio relativo não conta (abaixo de ~−45 dB do pico)
  for(let f = 0; f < F; f++) if(en[f] < emax * 3e-5){ pan[f] = 0; larg[f] = 0; }
  // ambiente: abertura nos quadros em que a energia está caindo (abaixo de metade do pico dos últimos 0,5 s)
  const back = Math.max(1, Math.round(0.5 / dt));
  for(let f = 0; f < F; f++){ let pk = 0; for(let g = Math.max(0, f - back); g <= f; g++) if(en[g] > pk) pk = en[g];
    amb[f] = en[f] > emax * 3e-5 && en[f] < 0.5 * pk ? larg[f] : 0; }
  // suaviza (~0,25 s), ida e volta
  const k = 1 - Math.exp(-dt / 0.12);
  [pan, larg, amb].forEach(a => { for(let f = 1; f < F; f++) a[f] = a[f - 1] + k * (a[f] - a[f - 1]); for(let f = F - 2; f >= 0; f--) a[f] = a[f + 1] + k * (a[f] - a[f + 1]); });
  return {pan, larg, amb};
}

if(typeof module !== 'undefined') module.exports = {estereoQuadros};
