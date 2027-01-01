// Leitor: dos 21 pontos da mão (ou só das pontas dos dedos) até o nome do que está montado no braço. Sem DOM.
//
// FORMATO DE SAÍDA (estável; a parte 3, o professor, lê isto):
//   leitor.atualiza(maos, t)  ou  leitor.atualizaPontas(pontas, t)   →  resultado
//   resultado = {
//     t, estado: 'vazio' | 'ok' | 'incerto' | 'fixada',
//     dedos: [{dedo, corda, casa, confianca, pestana?}],     dedo 1 indicador … 4 mindinho; corda 1 (aguda) … 6 (grave); casa 1…12; confianca 0…1
//                                                            pestana = {de, ate} (cordas musicais) quando o indicador deita sobre várias cordas
//     nome: {tipo: 'nota'|'intervalo'|'acorde'|'notas', titulo, cifra, extenso?, notas, baixo, inversao, inversaoTxt?, semitons?},
//     supostas: {soltas: [cordas], abafadas: [cordas]} | null   cordas que a imagem NÃO mostra; vêm do formato da melhor forma
//     hipoteses: [{rotulo, nome, pontuacao, origem: 'forma'|'livre', forma, custo, supostas, divergencias}]   ordenadas, pontuacao soma 1
//                'livre' = só as notas apertadas, sem suposição sobre cordas soltas
//     melhorForma: {rotulo, forma, custo, pontuacao, divergencias} | null    a forma conhecida mais próxima, mesmo que perca para 'livre'
//     fixada: rotulo | null
//   }
//   divergencias (de uma hipótese ou da melhorForma) = o que está diferente da forma:
//     {dedo, onde: {corda, casa} | null, deveria: {corda, casa} | null}
//     onde = onde o dedo está; deveria = onde a forma pede. onde null = falta um dedo; deveria null = dedo a mais.
(function(raiz){
  const Nomes = typeof module !== 'undefined' ? require('./nomes.js') : raiz.VCNomes;
  const Formas = typeof module !== 'undefined' ? require('./formas.js') : raiz.VCFormas;
  const Geo = typeof module !== 'undefined' ? require('./geometria.js') : raiz.VCGeometria;
  const {FORMAS, AFINACAO} = Formas;
  const DEDOS = [[1, 8, 5, 6, 7], [2, 12, 9, 10, 11], [3, 16, 13, 14, 15], [4, 20, 17, 18, 19]];   // dedo, ponta, nó, 1ª junta, 2ª junta (MediaPipe)
  const SIGMA = 0.5, CAP = 9, CAP_BARRA = 4, CAP_COB = 2.5, LIM_DIV = 1.7;
  const d2 = (c1, f1, c2, f2) => ((c1 - c2) / SIGMA) ** 2 + ((f1 - f2) / SIGMA) ** 2;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rot = n => n && (n.cifra || n.titulo);

  // pontas dos dedos que estão sobre o braço. reto = 1 dedo esticado, ~0.8 dedo dobrado sobre a corda.
  function extraiPontas(mao, G){
    const out = [];
    for(const [dedo, it, im, ip, id] of DEDOS){
      const tip = mao[it], mcp = mao[im], pip = mao[ip], dip = mao[id]; if(!tip || !mcp || !pip || !dip) continue;
      const k = G.celula(tip.x, tip.y); if(!k.dentro) continue;
      const osso = dist(mcp, pip) + dist(pip, dip) + dist(dip, tip), reto = osso ? dist(tip, mcp) / osso : 0;
      if(dedo === 1 && reto >= 0.85){
        const m = G.celula(mcp.x, mcp.y);   // o indicador deitado atravessa as cordas: quase todo o deslocamento é "através"
        if(Math.abs(m.t - k.t) >= 1.5 * Math.abs(m.s - k.s) && Math.abs(m.c - k.c) >= 1.5){ out.push({dedo, x: tip.x, y: tip.y, reto, barra: {x: mcp.x, y: mcp.y}}); continue; }
      }
      if(reto > 0.93) continue;   // dedo esticado no ar, não apertando
      out.push({dedo, x: tip.x, y: tip.y, reto});
    }
    return out;
  }

  function cobertura(c0, c1){ const a = Math.round(Math.min(5, Math.max(0, c0))), b = Math.round(Math.min(5, Math.max(0, c1))), r = []; for(let c = Math.min(a, b); c <= Math.max(a, b); c++) r.push(c); return r; }

  function custo(cel, obs){
    let s = 0;
    for(const h of cel){ let m = Infinity; for(const o of obs){ const v = d2(h.c, h.f, o.c, o.f); if(v < m) m = v; }
      s += h.cob ? 0.5 * Math.min(CAP_COB, m) : Math.min(h.barra ? CAP_BARRA : CAP, m); }
    for(const o of obs){ let m = Infinity; for(const h of cel){ const v = d2(h.c, h.f, o.c, o.f); if(v < m) m = v; }
      s += o.cob ? 0.5 * Math.min(CAP_COB, m) : Math.min(CAP, m); }
    return s;
  }

  // compara as células da forma com os dedos: quem está no lugar some; o resto vira divergência
  function diverge(cel, dedos){
    const H = cel.filter(x => !x.cob).map(x => ({...x, ok: false})), O = [];
    for(const d of dedos){ O.push({dedo: d.dedo, c: d.c, f: d.f, corda: d.corda, casa: d.casa, real: true, ok: false});
      if(d.pestana) for(const c of cobertura(d.c, d.cFim)) O.push({dedo: d.dedo, c, f: d.f, real: false, ok: false}); }
    const pares = []; for(const h of H) for(const o of O) pares.push([d2(h.c, h.f, o.c, o.f), h, o]);
    pares.sort((a, b) => a[0] - b[0]);
    for(const [v, h, o] of pares){ if(v > LIM_DIV) break; if(h.ok || o.ok) continue; h.ok = o.ok = true; }
    const hs = H.filter(h => !h.ok), os = O.filter(o => !o.ok && o.real), res = [];
    const par2 = []; for(const h of hs) for(const o of os) par2.push([d2(h.c, h.f, o.c, o.f), h, o]); par2.sort((a, b) => a[0] - b[0]);
    for(const [v, h, o] of par2){ if(v > 16) break; if(h.done || o.done) continue; h.done = o.done = true;
      res.push({dedo: o.dedo, onde: {corda: o.corda, casa: o.casa}, deveria: {corda: 6 - h.c, casa: h.n}}); }
    for(const h of hs) if(!h.done) res.push({dedo: h.dedo || null, onde: null, deveria: {corda: 6 - h.c, casa: h.n}});
    for(const o of os) if(!o.done) res.push({dedo: o.dedo, onde: {corda: o.corda, casa: o.casa}, deveria: null});
    return res;
  }

  function criaLeitor(opc){
    const o = Object.assign({tauPonta: 0.07, tauCusto: 0.22, T: 2.5, priorLivre: -2, corteOk: 0.6, razao: 1.6, histerese: 1.3, soltaEm: 0.5, tauVazio: 0.35, minFinger: 1}, opc);
    let G = null, suave = {}, custos = null, lider = null, pin = null, tAnt = null, vazioDesde = null, pinBaixoDesde = null, ultimo = null;
    const reinicia = () => { suave = {}; custos = null; lider = null; tAnt = null; };

    function maoDoBraco(maos){
      let melhor = null, n = -1;
      for(const m of maos || []){ const p = extraiPontas(m, G); if(p.length > n){ n = p.length; melhor = p; } }
      return melhor || [];
    }
    function atualiza(maos, t){ return atualizaPontas(G ? maoDoBraco(maos) : [], t); }

    function atualizaPontas(pontas, t){
      if(!G) return (ultimo = {t, estado: 'vazio', dedos: [], nome: null, supostas: null, hipoteses: [], melhorForma: null, fixada: pin, aviso: 'sem calibração'});
      const dt = tAnt == null ? 0 : Math.max(0, Math.min(0.2, t - tAnt)); tAnt = t;
      // 1. suaviza a posição de cada dedo no plano do braço (mm)
      const vistos = new Set();
      for(const p of pontas){ const k = G.celula(p.x, p.y), b = p.barra && G.celula(p.barra.x, p.barra.y), ant = suave[p.dedo]; vistos.add(p.dedo);
        const a = !ant || t - ant.t > 0.25 ? 1 : 1 - Math.exp(-dt / o.tauPonta);
        const mix = (x, y) => ant && a < 1 ? x + (y - x) * a : y;
        suave[p.dedo] = {t, s: ant && a < 1 ? mix(ant.s, k.s) : k.s, tt: ant && a < 1 ? mix(ant.tt, k.t) : k.t, bs: b ? (ant && ant.bs != null && a < 1 ? mix(ant.bs, b.s) : b.s) : null, bt: b ? (ant && ant.bt != null && a < 1 ? mix(ant.bt, b.t) : b.t) : null}; }
      for(const d of Object.keys(suave)) if(!vistos.has(+d)) delete suave[d];
      // 2. dedos em (corda, casa)
      const espac = Geo.espac, dedos = [];
      for(const d of Object.keys(suave).map(Number).sort()){ const z = suave[d], f = Geo.casaDe(z.s), c = z.tt / espac(z.s) + 2.5, casa = Math.min(Geo.CASAS, Math.max(1, Math.ceil(f)));
        const dc = Math.abs(c - Math.round(c)), df = Math.abs(f - (Math.ceil(f) - 0.5)), conf = Math.max(0, Math.min(1, 1 - 0.8 * ((2 * dc) ** 2 + (2 * df) ** 2) / 2));
        const r = {dedo: d, corda: 6 - Math.round(Math.min(5, Math.max(0, c))), casa, confianca: Math.round(conf * 100) / 100, c, f};
        if(z.bs != null){ const cFim = z.bt / espac(z.bs) + 2.5, cob = cobertura(c, cFim); if(cob.length >= 2){ r.pestana = {de: 6 - cob[0], ate: 6 - cob[cob.length - 1]}; r.cFim = cFim; r.cob = cob; } }
        dedos.push(r); }
      // 3. observações e a hipótese "livre" (só o que se vê)
      const obs = [], livreCel = [], vistoCel = new Set();
      for(const d of dedos){ obs.push({c: d.c, f: d.f});
        const ci = Math.round(Math.min(5, Math.max(0, d.c))), chave = ci + ':' + d.casa; if(!vistoCel.has(chave)){ vistoCel.add(chave); livreCel.push({c: ci, f: d.casa - 0.5, n: d.casa}); }
        if(d.pestana) for(const c of d.cob) if(c !== Math.round(d.c)) obs.push({c, f: d.f, cob: true}); }
      const livreCelTodas = livreCel.concat(obs.filter(x => x.cob).map(x => ({c: x.c, f: x.f, cob: true})));
      const nReal = livreCel.length;
      // vazio: zera devagar, solta o que estava fixado
      if(!nReal){ vazioDesde ??= t; if(t - vazioDesde >= o.tauVazio){ reinicia(); } if(pin && t - vazioDesde >= o.soltaEm) pin = null; pinBaixoDesde = null;
        return (ultimo = {t, estado: 'vazio', dedos: [], nome: null, supostas: null, hipoteses: [], melhorForma: null, fixada: pin}); }
      vazioDesde = null;
      // 4. custo de cada hipótese (formas + livre), suavizado no tempo
      const N = FORMAS.length, bruto = new Float64Array(N + 1);
      for(let i = 0; i < N; i++) bruto[i] = custo(FORMAS[i].cel, obs); bruto[N] = custo(livreCelTodas, obs);
      if(!custos || custos.length !== N + 1) custos = Float64Array.from(bruto); else { const a = dt ? 1 - Math.exp(-dt / o.tauCusto) : 1; for(let i = 0; i <= N; i++) custos[i] += (bruto[i] - custos[i]) * a; }
      const livreNotas = livreCel.map(x => AFINACAO[x.c] + x.n), livreNome = Nomes.nomeia(livreNotas, {simples: true}), livreRot = rot(livreNome);
      // 5. probabilidade por hipótese e por rótulo
      const logit = new Float64Array(N + 1); let mx = -Infinity;
      for(let i = 0; i < N; i++){ logit[i] = -custos[i] / o.T + FORMAS[i].prior; if(logit[i] > mx) mx = logit[i]; }
      logit[N] = -custos[N] / o.T + o.priorLivre; if(logit[N] > mx) mx = logit[N];
      let Z = 0; const pr = new Float64Array(N + 1); for(let i = 0; i <= N; i++){ pr[i] = Math.exp(logit[i] - mx); Z += pr[i]; } for(let i = 0; i <= N; i++) pr[i] /= Z;
      const grupos = new Map();
      for(let i = 0; i <= N; i++){ const rt = i < N ? FORMAS[i].rotulo : livreRot; if(!rt) continue; const g = grupos.get(rt) || {rotulo: rt, p: 0, rep: i, repP: -1}; g.p += pr[i]; if(pr[i] > g.repP){ g.repP = pr[i]; g.rep = i; } grupos.set(rt, g); }
      let lista = [...grupos.values()].sort((a, b) => b.p - a.p);
      // 6. quem lidera, com histerese, e escolha fixada
      let estado;
      if(pin && !grupos.has(pin)) pin = null;
      if(pin){ const g = grupos.get(pin); if(g.p < 0.02){ pinBaixoDesde ??= t; if(t - pinBaixoDesde > 0.3) pin = null; } else pinBaixoDesde = null; }
      if(pin){ lider = pin; estado = 'fixada'; }
      else { pinBaixoDesde = null; const topo = lista[0]; if(!lider || !grupos.has(lider) || grupos.get(lider).p * o.histerese < topo.p) lider = topo.rotulo;
        const gl = grupos.get(lider), seg = lista.find(g => g.rotulo !== lider), ok = gl.p >= o.corteOk && (!seg || gl.p / seg.p >= o.razao);
        // leva a melhor forma conhecida a só 1 dedo de distância e perde para "só as notas apertadas": é um acorde mal montado, não um acorde novo
        const mf = FORMAS.reduce((b, f, i) => !b || custos[i] - f.prior * o.T < custos[b.i] - FORMAS[b.i].prior * o.T ? {i} : b, null);
        const duvida = nReal >= 2 && grupos.get(lider).rep === N && FORMAS[mf.i].rotulo !== lider && diverge(FORMAS[mf.i].cel, dedos).length <= 1 && grupos.get(FORMAS[mf.i].rotulo).p >= 0.08;
        estado = nReal === 1 ? 'ok' : ok && !duvida ? 'ok' : 'incerto'; }
      const ord = [grupos.get(lider), ...lista.filter(g => g.rotulo !== lider)];
      // 7. monta a saída
      const sup = i => i < N ? {soltas: FORMAS[i].soltas.map(c => 6 - c), abafadas: FORMAS[i].abafadas.map(c => 6 - c)} : null;
      const hip = ord.slice(0, 4).map(g => { const i = g.rep, f = i < N ? FORMAS[i] : null;
        return {rotulo: g.rotulo, nome: f ? f.nome : livreNome, pontuacao: Math.round(g.p * 1000) / 1000, origem: f ? 'forma' : 'livre', forma: f ? f.id : null, custo: Math.round(custos[i] * 100) / 100, supostas: sup(i), divergencias: f ? diverge(f.cel, dedos) : []}; });
      let bi = -1; for(let i = 0; i < N; i++) if(bi < 0 || custos[i] - FORMAS[i].prior * o.T < custos[bi] - FORMAS[bi].prior * o.T) bi = i;
      const melhorForma = bi < 0 ? null : {rotulo: FORMAS[bi].rotulo, forma: FORMAS[bi].id, custo: Math.round(custos[bi] * 100) / 100, pontuacao: Math.round(grupos.get(FORMAS[bi].rotulo).p * 1000) / 1000, divergencias: diverge(FORMAS[bi].cel, dedos)};
      // 1 nota apertada = só a nota; nos outros casos o nome da hipótese que lidera
      const h0 = hip[0], nome = nReal === 1 ? livreNome : h0.nome, supostas = nReal === 1 ? null : h0.supostas;
      const limpos = dedos.map(({c, f, cFim, cob, ...r}) => r);
      return (ultimo = {t, estado, dedos: limpos, nome, supostas, hipoteses: nReal === 1 ? [hip.find(h => h.origem === 'livre') || hip[0]] : hip, melhorForma, fixada: pin});
    }
    return {
      definirGeometria(g){ G = g && !g.erro ? g : null; reinicia(); pin = null; },
      atualiza, atualizaPontas, reinicia,
      fixar(rotulo){ pin = rotulo; pinBaixoDesde = null; },   // vale até a mão soltar o acorde
      soltar(){ pin = null; },
      get fixada(){ return pin; }, get ultimo(){ return ultimo; },
    };
  }
  const api = {criaLeitor, extraiPontas, custo, diverge, cobertura, SIGMA}; if(typeof module !== 'undefined') module.exports = api; else raiz.VCLeitor = api;
})(typeof window !== 'undefined' ? window : globalThis);
