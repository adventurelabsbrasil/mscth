// técnicas de guitarra: o que a mão faz além de apertar a nota.
// bend / vibrato / slide saem da curva de pitch-bend da nota ([[tempos desde o ataque, semitons]], lida no midi-parse);
// abafada (palm mute) não existe no MIDI: é inferida — guitarra "muted" (programa 28) inteira, ou, na guitarra com drive
// (29/30), notas graves curtas repetidas (o "tchug-tchug").
// sem DOM: roda na página e no Node (testes).

// curva → 'bend' | 'vibrato' | 'slide' | null
function tecClassifica(c, d){
  if(!c || !c.length) return null;
  const v = c.map(q => q[1]); let mx = -Infinity, mn = Infinity; v.forEach(x => { if(x > mx) mx = x; if(x < mn) mn = x; });
  if(Math.max(Math.abs(mx), Math.abs(mn)) < 0.2) return null;
  // vibrato: a curva vai e volta (com folga de 0,1 semitom para não contar degrau de arredondamento)
  let dir = 0, ext = v[0], vira = 0;
  for(let i = 1; i < v.length; i++){ const dv = v[i] - ext;
    if(dir >= 0 && v[i] > ext){ ext = v[i]; if(!dir && dv > 0.1) dir = 1; }
    else if(dir <= 0 && v[i] < ext){ ext = v[i]; if(!dir && dv < -0.1) dir = -1; }
    else if(dir > 0 && v[i] < ext - 0.1){ vira++; dir = -1; ext = v[i]; }
    else if(dir < 0 && v[i] > ext + 0.1){ vira++; dir = 1; ext = v[i]; } }
  if(vira >= 3) return 'vibrato';
  // slide: desce partindo da nota (a corda não "dobra" para baixo) ou sobe mais do que um bend alcança
  if(Math.abs(v[0]) < 0.25 && mn - v[0] <= -1) return 'slide';
  if(mx >= 3.5) return 'slide';
  return 'bend';
}

// semitons da curva em ds (tempos desde o ataque), interpolando; antes do 1º ponto e depois do último, segura
function tecValor(c, ds){
  if(!c || !c.length) return 0;
  if(ds <= c[0][0]) return c[0][1];
  for(let i = 1; i < c.length; i++) if(ds <= c[i][0]){ const a = c[i - 1], b = c[i], u = b[0] > a[0] ? (ds - a[0]) / (b[0] - a[0]) : 1; return a[1] + (b[1] - a[1]) * u; }
  return c[c.length - 1][1];
}

// notas de uma parte ([m, s, d, …], em ordem de s) → índices das abafadas
function tecAbafadas(notas, prog){
  const out = new Set();
  if(prog === 28){ notas.forEach((_, i) => out.add(i)); return out; }
  if(prog !== 29 && prog !== 30) return out;
  const cand = []; notas.forEach((n, i) => { if(n[2] <= 0.3 && n[0] <= 52) cand.push(i); });
  let run = [];
  const fecha = () => { if(run.length >= 3) run.forEach(i => out.add(i)); run = []; };
  cand.forEach(i => { const p = run[run.length - 1];
    if(p != null && notas[p][0] === notas[i][0] && notas[i][1] - notas[p][1] <= 1 + 1e-9) run.push(i); else { fecha(); run = [i]; } });
  fecha();
  return out;
}

if(typeof module !== 'undefined') module.exports = {tecClassifica, tecValor, tecAbafadas};
