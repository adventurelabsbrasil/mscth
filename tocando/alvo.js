// alvo: 12 direções como um relógio (dó = 1 hora, si = 12 horas, no topo; um semitom por hora) × um anel por oitava.
// O anel do meio é a oitava do dó central; grave mora para dentro, agudo para fora. Mesma nota em oitavas diferentes = mesmo raio.
const NOMES = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'], TAU = Math.PI * 2;
export default {
  nome: 'alvo',
  desenha(g, P, area){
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

    // horas: sempre com "h", cinza e fixas na borda. Número com cor, ou com qualidade (3M, 5J, 7m), é intervalo: nunca os dois iguais
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '11px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif'; g.fillStyle = '#8b867c';
    for(let i = 0; i < 12; i++){ const [x, y] = ponto(8.5 * passo, ang(i)); g.fillText(i + 1 + 'h', x, y); }

    // notas soando: um trecho do anel acende e o ponto brilha
    const classe = new Float32Array(12); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for(let m = P.LO; m <= P.HI; m++){ const b = B[m]; if(!b) continue;
      classe[m % 12] = Math.max(classe[m % 12], b);
      const r = raio(m), a = ang(m), [x, y] = ponto(r, a), halo = passo * (0.7 + 1.1 * b);
      const f = g.createRadialGradient(x, y, 0, x, y, halo); f.addColorStop(0, P.cor(m, 0.6 * b)); f.addColorStop(1, P.cor(m, 0));
      g.fillStyle = f; g.fillRect(x - halo, y - halo, 2 * halo, 2 * halo);
      const abre = TAU / 24 * (0.4 + 0.6 * b); g.strokeStyle = P.cor(m, Math.min(1, 0.2 + b)); g.lineWidth = 1 + 1.6 * b;
      g.beginPath(); g.arc(cx, cy, r, a - abre, a + abre); g.stroke();
      g.fillStyle = P.cor(m, Math.min(1, 0.3 + b), 18); g.beginPath(); g.arc(x, y, 2 + passo * 0.16 * b, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'source-over';

    // nomes em volta: apagados, acendem com a nota em qualquer oitava
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '15px ui-sans-serif,-apple-system,"Helvetica Neue",sans-serif';
    for(let i = 0; i < 12; i++){ const [x, y] = ponto(R + 19, ang(i)), b = classe[i];
      g.fillStyle = '#8b867c'; g.fillText(NOMES[i], x, y);
      if(b){ g.fillStyle = P.cor(i, Math.min(1, 0.3 + b), 12); g.fillText(NOMES[i], x, y); } }
  },
};
