// análise do modo áudio fora da thread da interface: a página continua respondendo enquanto a gravação é analisada.
// recebe {x: Float32Array mono, sr}; manda {progress: 0–1} de tempos em tempos e, no fim, {result} ou {error}.
importScripts('audio-analysis.js?v=20261208');
onmessage = e => {
  const { x, sr } = e.data;
  try {
    let last = -1;
    const result = analyzeSignal(x, sr, p => { const q = Math.floor(p * 100); if(q !== last){ last = q; postMessage({ progress: p }); } });
    const transfer = [result.mic, result.rms, result.cent, result.flux, result.pc, result.pca].map(a => a.buffer);
    postMessage({ result }, transfer);
  } catch(err) {
    postMessage({ error: String(err && err.message || err) });
  }
};
