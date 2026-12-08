// voz gravada junto com o MIDI: um arquivo de áudio (wav, mp3…) com a voz cantada toca em sincronia com a banda.
// a trilha de voz do MIDI continua no desenho (túnel, constelação, teia) e só deixa de soar: o som vem da gravação.
// a gravação tem que começar no tempo 0 do MIDI (ex.: exportada do OpenUtau a partir do mesmo arquivo).
// carregado antes do script principal: só declara; usa ac, master, st, LOOP, PARTS, SONG… na hora da chamada.

const VOZ = {buf: null, nome: '', song: null, bpm0: 120, src: null, g: null, t0: 0, off0: 0, rate: 1, parte: -1, vol: 1, mute: false};
const VOZ_GANHO = 2.5;   // a gravação passa pelo mesmo master da banda (0.22): sobe pra ficar no nível de uma guitarra

// onde a gravação deve estar (s) neste instante da música (tempos): o túnel repete a música, a voz acompanha
function vozAlvo(now, loop, bpm0){ const x = loop > 0 ? ((now % loop) + loop) % loop : now; return x * 60 / bpm0; }

function vozPos(){ return VOZ.off0 + (ac.currentTime - VOZ.t0) * VOZ.rate; }
function vozStop(){ if(VOZ.src){ try { VOZ.src.stop(); } catch(e){} VOZ.src.disconnect(); VOZ.src = null; } }
function vozTira(){ vozStop(); VOZ.buf = null; VOZ.nome = ''; VOZ.song = null; vozMarca(-1); renderBand(); }
function vozMarca(i){ VOZ.parte = i; PARTS.forEach((p, k) => { p.gravada = k === i; }); }   // a parte marcada fica muda no som (desenho segue)

// chamado a cada quadro: liga, desliga e ressincroniza a gravação com o tempo da música
function vozSync(){
  if(!VOZ.buf || !ac) return;
  if(VOZ.song !== SONG){ vozTira(); return; }   // trocou de música: a voz era da outra
  const ativo = st.playing && st.sound && !VOZ.mute && !LIVE && !(typeof AUD !== 'undefined' && AUD.active);
  if(!ativo){ vozStop(); return; }
  const alvo = vozAlvo(st.now, LOOP, VOZ.bpm0), rate = st.bpm / VOZ.bpm0;
  if(alvo >= VOZ.buf.duration){ vozStop(); return; }
  if(VOZ.src && (Math.abs(vozPos() - alvo) > 0.15 || Math.abs(rate - VOZ.rate) > 1e-3)) vozStop();   // pulou, deu a volta ou mudou o bpm
  if(VOZ.src) return;
  const src = ac.createBufferSource(); src.buffer = VOZ.buf; src.playbackRate.value = rate;
  if(!VOZ.g){ VOZ.g = ac.createGain(); VOZ.g.connect(master); }
  VOZ.g.gain.value = VOZ_GANHO * VOZ.vol;
  src.connect(VOZ.g); src.start(ac.currentTime, alvo);
  VOZ.src = src; VOZ.t0 = ac.currentTime; VOZ.off0 = alvo; VOZ.rate = rate;
}

function vozCarrega(f){
  initAudio();
  f.arrayBuffer().then(b => ac.decodeAudioData(b)).then(buf => {
    vozStop(); VOZ.buf = buf; VOZ.nome = f.name; VOZ.song = SONG; VOZ.bpm0 = st.bpm; VOZ.mute = false;
    const v = PARTS.findIndex(p => p.vocal && !p.drums); vozMarca(v);   // por padrão, no lugar da trilha de voz do MIDI
    renderBand();
  }).catch(e => { const el = document.getElementById('bandSrc'); if(el) el.textContent = 'voz: não abriu (' + e.message + ')'; });
}

// linha da voz no quadro da banda (no topo da lista)
function vozRow(list){
  if(!VOZ.buf) return;
  const opts = '<option value="-1">tocar junto (não substitui)</option>' + PARTS.map((p, i) => p.drums ? '' : `<option value="${i}"${i === VOZ.parte ? ' selected' : ''}>no lugar de: ${p.name}</option>`).join('');
  const vol = Math.round(VOZ.vol * 100), dur = Math.round(VOZ.buf.duration);
  const row = document.createElement('div');
  row.className = 'ch voz' + (VOZ.mute ? ' off' : '');
  row.title = 'voz gravada · ' + VOZ.nome + ' · ' + Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0') + ' · começa no tempo 0 da música';
  row.innerHTML = `<span class="meter"><i style="background:rgb(255,214,150)"></i></span>` +
    `<span class="nm"><b>🎤 voz gravada</b><small>${VOZ.nome.replace(/[<>&"]/g, '')}</small><select class="bk" id="vozSub" aria-label="a voz gravada substitui qual trilha">${opts}</select></span>` +
    `<input type="range" class="fd" id="vozVol" min="0" max="150" step="5" value="${vol}" title="volume: ${vol}%" aria-label="volume da voz gravada">` +
    `<button class="led m${VOZ.mute ? ' on' : ''}" id="vozM" title="calar a voz gravada" aria-pressed="${VOZ.mute}">M</button>` +
    `<button class="led" id="vozX" title="tirar a voz gravada">✕</button>`;
  list.prepend(row);
  row.querySelector('#vozSub').onchange = e => { vozMarca(+e.target.value); renderBand(); };
  const r = row.querySelector('#vozVol'); r.oninput = () => { VOZ.vol = +r.value / 100; r.title = 'volume: ' + r.value + '%'; if(VOZ.g) VOZ.g.gain.value = VOZ_GANHO * VOZ.vol; }; r.onchange = () => r.blur();
  row.querySelector('#vozM').onclick = () => { VOZ.mute = !VOZ.mute; renderBand(); };
  row.querySelector('#vozX').onclick = vozTira;
}

function bindVoz(){
  const btn = document.getElementById('vozBtn'); if(!btn) return;
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*,.wav,.mp3,.m4a,.ogg,.flac'; inp.hidden = true; document.body.appendChild(inp);
  btn.onclick = () => inp.click();
  inp.onchange = () => { const f = inp.files[0]; if(f) vozCarrega(f); inp.value = ''; };
}

if(typeof module !== 'undefined') module.exports = {vozAlvo};
