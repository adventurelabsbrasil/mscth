// o teclado iluminado: sala escura, a tecla tocada vira a fonte de luz. Forte = mais luz; a luz morre com a corda;
// solta mas presa no pedal = acesa, mais fraca. O apagar é suave, nunca um corte.
export default {
  nome: 'teclado',
  camadas: { teclas: ['teclado', true], feixes: ['feixes de luz', true], vaza: ['luz nas teclas vizinhas', true], cores: ['uma cor por nota', true] },
  desenha(g, P, area, dt){
    const B = P.mem.brilho || (P.mem.brilho = new Float32Array(128)), Y = P.tecladoY, H = area.h, ms = [];
    for(let m = P.LO; m <= P.HI; m++){
      const n = P.notas.get(m), alvo = n ? P.forca(n) : 0;
      B[m] = alvo > B[m] ? alvo : Math.max(alvo, B[m] * Math.exp(-dt / 0.14)); if(B[m] < 0.004) B[m] = 0;
      ms.push(m);
    }
    const acesas = ms.filter(m => B[m]), desce = m => P.notas.get(m)?.apertada ? 3 : 0;

    if(!P.ve('teclas')) return;   // escondido: o brilho de cada nota continua calculado, as vistas leem daqui

    // feixe que sobe da tecla
    const curto = P.agora - (P.mem.feixeCurto ?? -9) < 0.3 ? 0.2 : 1;   // a vista de cima pediu espaço
    g.globalCompositeOperation = 'lighter';
    if(P.ve('feixes')) for(const m of acesas){
      const k = P.tecla(m), c = k.x + k.w / 2, alt = Y * (0.35 + 0.5 * B[m]) * curto;
      for(let i = 1; i <= 7; i++){   // camadas da mais estreita à mais larga: borda macia, sem recorte
        const u = i / 7, b = k.w * (0.15 + 0.5 * u), t = k.w * (0.3 + 1.9 * u), f = g.createLinearGradient(0, Y, 0, Y - alt);
        f.addColorStop(0, P.cor(m, 0.13 * B[m])); f.addColorStop(0.35, P.cor(m, 0.04 * B[m])); f.addColorStop(1, P.cor(m, 0));
        g.fillStyle = f; g.beginPath(); g.moveTo(c - b, Y); g.lineTo(c - t, Y - alt); g.lineTo(c + t, Y - alt); g.lineTo(c + b, Y); g.fill(); }
    }
    g.globalCompositeOperation = 'source-over';

    // brancas
    for(const m of ms){ if(P.preta(m)) continue;
      const k = P.tecla(m), d = desce(m), f = g.createLinearGradient(0, Y, 0, H);
      f.addColorStop(0, '#2a2826'); f.addColorStop(1, '#5a564f');
      g.fillStyle = f; g.beginPath(); g.roundRect(k.x + 0.6, Y + d, k.w - 1.2, k.h - 3, [0, 0, 4, 4]); g.fill();
      if(B[m]) acende(g, P, m, k, d, B[m]);
    }
    if(P.ve('vaza')) derrama(g, P, acesas.filter(m => !P.preta(m)), B, Y, H);

    // pretas
    for(const m of ms){ if(!P.preta(m)) continue;
      const k = P.tecla(m), d = desce(m);
      g.fillStyle = '#050506'; g.beginPath(); g.roundRect(k.x - 1, Y, k.w + 2, k.h + 2, [0, 0, 4, 4]); g.fill();
      g.fillStyle = '#17171a'; g.beginPath(); g.roundRect(k.x + 1, Y + d, k.w - 2, k.h - 4, [0, 0, 3, 3]); g.fill();
      if(B[m]) acende(g, P, m, {...k, x: k.x + 1, w: k.w - 2}, d, B[m]);
    }
    if(P.ve('vaza')) derrama(g, P, acesas.filter(P.preta), B, Y, H);

    // friso do fundo das teclas, que recebe a luz
    g.fillStyle = '#000'; g.fillRect(0, Y - 3, area.w, 3);
    for(const m of acesas){ const k = P.tecla(m); g.fillStyle = P.cor(m, Math.min(1, 1.2 * B[m]), 15); g.fillRect(k.x, Y - 3, k.w, 3); }
  },
};
function acende(g, P, m, k, d, b){
  const f = g.createLinearGradient(0, k.y, 0, k.y + k.h), a = Math.min(1, 0.25 + b);
  f.addColorStop(0, P.cor(m, a * 0.75, -8)); f.addColorStop(0.75, P.cor(m, a, 4)); f.addColorStop(1, P.cor(m, a, 22));
  g.fillStyle = f; g.beginPath(); g.roundRect(k.x + 0.6, k.y + d, k.w - 1.2, k.h - 3, [0, 0, 4, 4]); g.fill();
}
// luz que escapa para as teclas vizinhas
function derrama(g, P, ms, B, Y, H){
  g.save(); g.beginPath(); g.rect(0, Y, 1e5, H - Y); g.clip(); g.globalCompositeOperation = 'lighter';
  for(const m of ms){ const k = P.tecla(m), x = k.x + k.w / 2, y = k.y + k.h * 0.75, r = (H - Y) * 0.75, f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, P.cor(m, 0.3 * B[m])); f.addColorStop(1, P.cor(m, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.restore();
}
