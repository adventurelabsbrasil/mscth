// demonstração: toca as três rodadas sozinha (forma, caminho, música), com legenda ao lado do alvo
import './palco.js?v=5';   // mesma URL da página: é a mesma instância, e garante que o palco já terminou de carregar
const { toca, solta, pedal, ligaSom } = window.palco, leg = document.getElementById('legenda'), bot = document.getElementById('demo'), bach = document.getElementById('bach');
let vez = 0;
const diz = (t, s = '') => { leg.hidden = !t; leg.replaceChildren(t, Object.assign(document.createElement('small'), {textContent: s})); };

async function roda(soBach){
  const eu = ++vez, soando = new Set();
  const espera = s => new Promise((ok, para) => setTimeout(() => eu === vez ? ok() : para('parou'), s * 1000));
  const nota = (m, v) => { toca(m, v); soando.add(m); }, larga = () => { soando.forEach(solta); soando.clear(); };
  const acorde = async (nome, sub, ms, dur = 1.7) => { larga(); await espera(0.05); diz(nome, sub); for(const m of ms){ nota(m, 0.62); await espera(0.012); } await espera(dur); };
  bach.hidden = true; bot.textContent = 'parar'; bot.setAttribute('aria-pressed', true);
  try{
    [...document.querySelectorAll('#vistas button')].find(b => b.textContent === 'alvo')?.click();
    if(!soBach){
    diz('1. Forma', 'a mesma forma, girando'); await espera(2.2);
    for(const [n, f] of [['C', 60], ['F', 65], ['G', 67]]) await acorde(n, 'maior: o ponteiro do meio fica 4 semitons depois do grosso', [f, f + 4, f + 7]);
    for(const [n, f] of [['Am', 57], ['Dm', 62], ['Em', 64]]) await acorde(n, 'menor: o do meio chega 1 semitom mais cedo', [f, f + 3, f + 7]);
    for(const [n, t] of [['C', 4], ['Cm', 3], ['C', 4], ['Cm', 3]]) await acorde(n, 'maior e menor lado a lado: só um ponteiro anda', [60, 60 + t, 67], 1.3);
    larga(); diz('2. Caminho', 'C F G C pulando com a mão'); await espera(2.4);
    for(const [n, f] of [['C', 60], ['F', 65], ['G', 67], ['C', 72]]) await acorde(n, 'pulando: a forma inteira muda de lugar e de anel', [f, f + 4, f + 7]);
    larga(); diz('2. Caminho', 'os mesmos acordes, com a mão quase parada'); await espera(2.4);
    for(const [n, s, ms] of [['C', '', [60, 64, 67]], ['F/C', 'o dó fica, os outros dois andam pouco', [60, 65, 69]], ['G/B', 'todas descem para a nota vizinha', [59, 62, 67]], ['C', 'e voltam para casa', [60, 64, 67]]]) await acorde(n, s, ms, 2);
    }
    larga(); diz(soBach ? 'Bach' : '3. Música', 'Prelúdio em dó maior, primeiros 11 compassos'); await espera(2.6);
    for(const [n, ...c] of [['C',60,64,67,72,76], ['Dm7/C',60,62,69,74,77], ['G7/B',59,62,67,74,77], ['C',60,64,67,72,76], ['Am/C',60,64,69,76,81], ['D7/C',60,62,66,69,74],
      ['G/B',59,62,67,74,79], ['C7M/B',59,60,64,67,72], ['Am7',57,60,64,67,72], ['D7',50,57,62,66,72], ['G',55,59,62,67,71]]){
      pedal(false); larga(); diz(n, 'Bach, Prelúdio em dó maior'); pedal(true);
      for(let volta = 0; volta < 2; volta++) for(const i of [0, 1, 2, 3, 4, 2, 3, 4]){ nota(c[i], i === 0 ? 0.62 : 0.45); await espera(0.18); solta(c[i]); soando.delete(c[i]); }
    }
    await espera(2); diz('Agora você', soBach ? '' : 'qual das três te mostrou algo novo?'); pedal(false); await espera(5); diz('');
  } catch(e){ if(e !== 'parou') throw e; }
  finally { larga(); if(eu === vez || bot.dataset.parou){ pedal(false); bach.hidden = false; bot.textContent = 'demonstração'; bot.setAttribute('aria-pressed', false); delete bot.dataset.parou; } }
}
bot.onclick = () => { bot.blur(); ligaSom(); if(bot.textContent === 'parar'){ vez++; bot.dataset.parou = 1; diz(''); } else roda(); };
bach.onclick = () => { bach.blur(); ligaSom(); roda(true); };
if(/^#(demo|bach)\b/.test(location.hash)) addEventListener('pointerup', () => setTimeout(() => { if(!vez) roda(location.hash.startsWith('#bach')); }, 700), {once: true});   // o 1º clique libera o som e começa
