// palco: entrada (MIDI, letras, mouse/toque), som e laço de desenho.
// O que aparece na tela mora em arquivos listados em vistas.json. Em localhost eles entram e se
// atualizam SEM recarregar a página: dá pra mudar o desenho enquanto alguém toca.
//
// vista = export default { nome, camadas: {id: ['nome no painel', ligada?]}, desenha(g, P, area, dt) }; P.ve('id') diz se a camada está ligada
//   area = {x, y, w, h} acima do teclado
// base  = mesmo formato, sempre desenhada por cima (o teclado); area = a tela inteira

const mods = {};   // arquivo → vista carregada
const $ = id => document.getElementById(id), tela = $('tela'), g = tela.getContext('2d');

// ---- estado que as vistas leem ----
export const P = {
  agora: 0,                 // segundos
  notas: new Map(),         // midi → {midi, vel, t0, apertada}: tudo que ainda soa (dedo ou pedal)
  historia: [],             // {midi, vel, t0, t1}: t1 = null enquanto soa (até 3000 notas)
  pedal: false,
  LO: 21, HI: 108,
  preta: m => [1,3,6,8,10].includes(m % 12),
  tecla: null,              // midi → {x, y, w, h, preta}; preenchido pelo layout
  tecladoY: 0,
  cor, forca,
  ve: () => true,           // camada ligada? (da vista que está sendo desenhada)
  mem: {},                  // gaveta livre: sobrevive à troca de versão de uma vista
};
// cores do mscth: 12 notas em 12 matizes, dó = verde (mesma conta do tunel.html)
function cor(midi, a = 1, luz = 0){
  if(!ligada('teclado.js', 'cores')) return `hsla(42,45%,${72 + luz * 0.6}%,${a})`;
  const h = (120 + (midi % 12) * 30) % 360, l = (h >= 200 && h <= 280 ? 62 : 55) + luz;
  return `hsla(${h},95%,${l}%,${a})`;
}
// quanto a nota ainda brilha: o ataque conta a força do toque, depois cai como a corda do piano
function forca(n){
  const t = P.agora - n.t0, queda = 1.6 + (108 - n.midi) / 20;
  return (0.35 + 0.65 * n.vel) * (0.25 + 0.75 * Math.exp(-t / queda)) * (n.apertada ? 1 : 0.55);
}

// ---- camadas ligadas e desligadas ----
let escolhas = {}; try{ escolhas = JSON.parse(localStorage.getItem('tocando.camadas')) || {}; } catch(e){}
// #sem=saliencia,nomes no endereço desliga só nesta aba, sem mexer no que está guardado; clicar na caixinha volta a valer
const semAgora = new Set((/[#&]sem=([\w,]+)/.exec(location.hash)?.[1] || '').split(','));
function ligada(arq, id){ return semAgora.has(id) ? false : escolhas[`${arq}.${id}`] ?? mods[arq]?.camadas?.[id]?.[1] ?? true; }
function guarda(){ localStorage.setItem('tocando.camadas', JSON.stringify(escolhas)); botoes(); }

// ---- som ----
let ac = null, saida = null, comSom = localStorage.getItem('tocando.som') !== '0';
const amostras = {}, vozes = new Map(), NOMES = ['C','Cs','D','Ds','E','F','Fs','G','Gs','A','As','B'];
function ligaSom(){
  if(!ac){
    ac = new AudioContext({latencyHint: 'interactive'});
    const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 3;
    saida = ac.createGain(); saida.gain.value = 0.8; saida.connect(c).connect(ac.destination);
    for(let m = 21; m <= 108; m += 3)   // Salamander Grand Piano · Alexander Holm · CC-BY 3.0
      fetch(`https://tonejs.github.io/audio/salamander/${NOMES[m % 12]}${Math.floor(m / 12) - 1}.mp3`)
        .then(r => { if(!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(d => { amostras[m] = d; }).catch(() => {});
    ac.onstatechange = avisa;
  }
  if(ac.state !== 'running') ac.resume();
  avisa();
}
function avisa(){ $('aviso').hidden = !comSom || (ac && ac.state === 'running'); }
function soa(m, vel){
  if(!comSom || !ac || ac.state !== 'running') return;
  cala(m, 0.04);
  const t = ac.currentTime, ganho = ac.createGain(), base = 21 + 3 * Math.round((m - 21) / 3);
  ganho.gain.value = Math.pow(vel, 1.6);
  let f;
  if(amostras[base]){ f = ac.createBufferSource(); f.buffer = amostras[base]; f.playbackRate.value = 2 ** ((m - base) / 12); }
  else {   // sem rede, ou amostra ainda chegando
    f = ac.createOscillator(); f.type = 'triangle'; f.frequency.value = 440 * 2 ** ((m - 69) / 12);
    ganho.gain.setValueAtTime(0.35 * vel, t); ganho.gain.setTargetAtTime(0, t, 0.9);
  }
  f.connect(ganho).connect(saida); f.start(); if(!f.buffer) f.stop(t + 6);
  const v = {f, ganho}; vozes.set(m, v); f.onended = () => { ganho.disconnect(); if(vozes.get(m) === v) vozes.delete(m); };
}
function cala(m, tau = 0.09){
  const v = vozes.get(m); if(!v) return; vozes.delete(m);
  const t = ac.currentTime; v.ganho.gain.cancelScheduledValues(t); v.ganho.gain.setTargetAtTime(0, t, tau); v.f.stop(t + tau * 8);
}

// ---- notas ----
const relogio = () => performance.now() / 1000;
function encerra(m){ const n = P.notas.get(m); if(!n) return; n.reg.t1 = relogio(); P.notas.delete(m); cala(m); }
export function toca(m, vel){
  if(m < P.LO || m > P.HI) return;
  const velha = P.notas.get(m); if(velha) velha.reg.t1 = relogio();
  P.agora = relogio();
  const reg = {midi: m, vel, t0: P.agora, t1: null};
  P.notas.set(m, {midi: m, vel, t0: P.agora, apertada: true, reg});
  P.historia.push(reg); if(P.historia.length > 3000) P.historia.splice(0, 500);
  soa(m, vel);
}
export function solta(m){ const n = P.notas.get(m); if(!n) return; n.apertada = false; if(!P.pedal) encerra(m); }
export function pedal(on){ P.pedal = on; if(!on) [...P.notas.values()].forEach(n => { if(!n.apertada) encerra(n.midi); }); }

// MIDI
function midiMsg(e){
  const [s, a, b] = e.data, t = s & 0xf0;
  if((s & 0x0f) === 9) return;   // canal de bateria
  if(t === 0x90 && b > 0) toca(a, b / 127);
  else if(t === 0x80 || t === 0x90) solta(a);
  else if(t === 0xB0 && a === 64) pedal(b >= 64);
  else if(t === 0xB0 && (a === 120 || a === 123)) tudoSolto();
}
function tudoSolto(){ P.pedal = false; [...P.notas.keys()].forEach(encerra); }
if(navigator.requestMIDIAccess) navigator.requestMIDIAccess().then(acc => {
  let antes = 0;
  const liga = () => {
    const ent = [...acc.inputs.values()].filter(i => i.state === 'connected'); ent.forEach(i => { i.onmidimessage = midiMsg; });
    if(ent.length < antes) tudoSolto();   // cabo saiu: nenhuma nota fica presa
    antes = ent.length;
    $('estado').textContent = ent.length ? ent.map(i => i.name).join(', ') : 'nenhum teclado MIDI ligado. Pode plugar agora, ele entra sozinho';
  };
  liga(); acc.onstatechange = liga;
}).catch(() => { $('estado').textContent = 'o navegador bloqueou o MIDI: libere no cadeado ao lado do endereço'; });
else $('estado').textContent = 'este navegador não lê MIDI: abra no Chrome';

// letras do computador: as quatro fileiras inteiras, em sequência (1 = A1, t = dó central, . = C8; Shift = a preta à direita).
// Difere do app e do túnel, que param nas letras: aqui entram - = [ ] \ ; ' , . /   Só a fileira q…p fica igual nos dois.
const letras = t => [...t].map(l => 'Key' + l), LETRAS = [...[...'1234567890'].map(d => 'Digit' + d), 'Minus', 'Equal',
  ...letras('QWERTYUIOP'), 'BracketLeft', 'BracketRight', 'Backslash', ...letras('ASDFGHJKL'), 'Semicolon', 'Quote',
  ...letras('ZXCVBNM'), 'Comma', 'Period', 'Slash'];
const PASSOS = [0,2,4,5,7,9,11], seguras = {}; let pedalLetra = false;
addEventListener('keydown', e => {
  if(e.metaKey || e.ctrlKey || e.altKey) return;
  const noBotao = /BUTTON|INPUT/.test(e.target.tagName);
  if(e.code === 'Space' && !noBotao){ e.preventDefault(); if(!e.repeat){ pedalLetra = true; pedal(true); } return; }
  const i = LETRAS.indexOf(e.code); if(i < 0) return; e.preventDefault(); if(e.repeat || seguras[e.code] != null) return;
  const j = i + 5; let m = 24 + Math.floor(j / 7) * 12 + PASSOS[j % 7];   // j conta brancas a partir de C1
  if(e.shiftKey || e.getModifierState('CapsLock')){ if([4, 11].includes(m % 12)) return; m++; }
  ligaSom(); seguras[e.code] = m; toca(m, 0.7);
});
addEventListener('keyup', e => {
  if(e.code === 'Space' && pedalLetra){ pedalLetra = false; pedal(false); }
  if(seguras[e.code] != null){ solta(seguras[e.code]); delete seguras[e.code]; }
});
addEventListener('blur', () => { Object.keys(seguras).forEach(c => { solta(seguras[c]); delete seguras[c]; }); if(pedalLetra){ pedalLetra = false; pedal(false); } });

// mouse e toque: arrastar desliza pelas teclas
const dedos = new Map();
function teclaEm(x, y){
  if(y < P.tecladoY || !ligada('teclado.js', 'teclas')) return null;
  let achou = null;
  for(let m = P.LO; m <= P.HI; m++){ const k = P.tecla(m); if(x >= k.x && x < k.x + k.w && y < k.y + k.h && (k.preta || achou == null)) achou = m; }
  return achou;
}
tela.addEventListener('pointerdown', e => { ligaSom(); tela.setPointerCapture(e.pointerId); const m = teclaEm(e.clientX, e.clientY); dedos.set(e.pointerId, m); if(m != null) toca(m, 0.7); });
tela.addEventListener('pointermove', e => { if(!dedos.has(e.pointerId)) return; const m = teclaEm(e.clientX, e.clientY), a = dedos.get(e.pointerId);
  if(m !== a){ if(a != null) solta(a); if(m != null) toca(m, 0.7); dedos.set(e.pointerId, m); } });
const tira = e => { const m = dedos.get(e.pointerId); if(m != null) solta(m); dedos.delete(e.pointerId); };
tela.addEventListener('pointerup', tira); tela.addEventListener('pointercancel', tira);

// ---- barra: some quando o mouse para ----
let quieto; const acorda = () => { $('barra').classList.remove('some'); document.body.style.cursor = ''; clearTimeout(quieto);
  quieto = setTimeout(() => { if(!$('painel').hidden) return; $('barra').classList.add('some'); document.body.style.cursor = 'none'; }, 3500); };
addEventListener('pointermove', acorda); acorda();
const pintaSom = () => $('som').setAttribute('aria-pressed', comSom);
$('som').onclick = () => { comSom = !comSom; localStorage.setItem('tocando.som', comSom ? '1' : '0'); if(comSom) ligaSom(); else [...vozes.keys()].forEach(m => cala(m)); pintaSom(); avisa(); $('som').blur(); };
$('mostrar').onclick = () => { const p = $('painel'); p.hidden = !p.hidden; $('mostrar').setAttribute('aria-expanded', !p.hidden); $('mostrar').blur(); acorda(); };
$('painel').addEventListener('click', e => { if(e.detail) setTimeout(() => document.activeElement.blur()); });   // com o mouse, devolve as letras e o espaço ao piano
$('limpar').onclick = () => { P.mem = {brilho: P.mem.brilho, limpou: relogio()}; $('limpar').blur(); };   // folha em branco: memória do alvo e terreno
$('cheia').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); $('cheia').blur(); };
pintaSom(); avisa();
// tocando no MIDI ninguém mexe no mouse: sem isto a tela apaga no meio da música
const acesa = () => { if(navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').catch(() => {}); };
acesa(); document.addEventListener('visibilitychange', acesa);

// ---- tamanho e posição das teclas ----
let W = 0, H = 0;
function mede(){
  const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  tela.width = W * d; tela.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  const brancas = []; for(let m = P.LO; m <= P.HI; m++) if(!P.preta(m)) brancas.push(m);
  const lw = W / brancas.length, alt = Math.min(H * 0.34, lw * 6.2), y = H - alt, pos = {};
  brancas.forEach((m, i) => { pos[m] = {x: i * lw, y, w: lw, h: alt, preta: false}; });
  const DESVIO = {1: -0.08, 3: 0.08, 6: -0.1, 8: 0, 10: 0.1};   // as pretas não ficam no meio exato
  for(let m = P.LO; m <= P.HI; m++) if(P.preta(m)){ const w = lw * 0.58; pos[m] = {x: pos[m - 1].x + lw - w / 2 + DESVIO[m % 12] * lw, y, w, h: alt * 0.63, preta: true}; }
  P.tecladoY = y; P.tecla = m => pos[m];
}
addEventListener('resize', mede); mede();

// ---- vistas: carregam e se atualizam com a página no ar ----
const textos = {}; let lista = {base: [], vistas: []}, atual = localStorage.getItem('tocando.vista') || '';
const pedida = /[#&]vista=(\w+)/.exec(location.hash)?.[1]; if(pedida) atual = pedida + '.js';   // #vista=relevo abre nela
async function carrega(arq){
  const r = await fetch(`tocando/${arq}`, {cache: 'no-store'}); if(!r.ok) throw new Error(`${arq}: ${r.status}`);
  const t = await r.text(); if(textos[arq] === t) return false;
  textos[arq] = t;
  const m = (await import(`./${arq}?t=${Date.now()}`)).default;   // arquivo com erro: a versão anterior continua na tela
  mods[arq] = m; return true;
}
function escolhe(arq){ atual = arq; localStorage.setItem('tocando.vista', arq); botoes(); }
// camadas: o painel "mostrar" liga e desliga cada elemento; a escolha fica guardada neste navegador
let pintado = '';
function botoes(){
  const cs = [atual, ...lista.base].filter(a => mods[a]?.camadas), marca = JSON.stringify([atual, lista.vistas.map(a => mods[a]?.nome), cs.map(a => mods[a].camadas), escolhas]);
  if(marca === pintado) return; pintado = marca;   // refazer à toa engoliria um clique no meio
  $('painel').replaceChildren(...cs.map(a => {
    const f = document.createElement('fieldset'), muda = v => { Object.keys(mods[a].camadas).forEach(id => { semAgora.delete(id); escolhas[`${a}.${id}`] = v; }); guarda(); };
    f.append(Object.assign(document.createElement('legend'), {textContent: mods[a].nome}));
    for(const [id, [nome]] of Object.entries(mods[a].camadas)){ const l = document.createElement('label'), c = Object.assign(document.createElement('input'), {type: 'checkbox', checked: ligada(a, id)});
      c.onchange = () => { semAgora.delete(id); escolhas[`${a}.${id}`] = c.checked; guarda(); }; l.append(c, nome); f.append(l); }
    for(const [t, v] of [['tudo', true], ['nada', false], ['padrão', undefined]]){ const b = document.createElement('button'); b.textContent = t; b.onclick = () => muda(v); f.append(b); }
    return f; }));
  $('vistas').replaceChildren(...(lista.vistas.length < 1 ? [] : lista.vistas.filter(a => mods[a]).concat('')).map(a => {
    const b = document.createElement('button'); b.textContent = a ? mods[a].nome : 'só o teclado'; b.setAttribute('aria-pressed', a === atual);
    b.onclick = () => { escolhe(a); b.blur(); }; return b; }));
}
let primeira = true;
async function atualiza(){
  try{
    const nova = await (await fetch('tocando/vistas.json', {cache: 'no-store'})).json(), tinha = lista.vistas;
    for(const a of [...nova.base, ...nova.vistas]) try{ await carrega(a); } catch(e){ console.error('vista', a, e); }
    lista = nova;
    const chegou = primeira ? null : nova.vistas.filter(a => !tinha.includes(a)).pop();
    if(chegou) escolhe(chegou);   // vista nova entra sozinha: quem toca não precisa largar o teclado
    else if(atual && !nova.vistas.includes(atual)) escolhe('');
    else botoes();
    primeira = false;
  } catch(e){ console.warn('vistas', e); }
}
await atualiza();
if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) (async () => { for(;;){ await new Promise(r => setTimeout(r, 1200)); await atualiza(); } })();

const falhas = new Set();
function pinta(arq, area, dt){
  const v = mods[arq]; if(!v) return;
  P.ve = id => ligada(arq, id);
  g.save(); try{ v.desenha(g, P, area, dt); } catch(e){ if(!falhas.has(v)){ falhas.add(v); console.error('vista', arq, e); } } g.restore();
}
let ult = relogio();
(function quadro(){
  P.agora = relogio(); const dt = Math.min(0.1, P.agora - ult); ult = P.agora;
  g.fillStyle = '#07070a'; g.fillRect(0, 0, W, H);
  if(atual) pinta(atual, {x: 0, y: 0, w: W, h: ligada('teclado.js', 'teclas') ? P.tecladoY : H}, dt);
  lista.base.forEach(a => pinta(a, {x: 0, y: 0, w: W, h: H}, dt));
  requestAnimationFrame(quadro);
})();
window.palco = {P, toca, solta, pedal, ligaSom, get som(){ return ac && ac.state; }};   // para testar pelo console
