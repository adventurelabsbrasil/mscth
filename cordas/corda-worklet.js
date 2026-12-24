// corda dedilhada por Karplus-Strong (1983), num AudioWorklet.
// um laço de atraso do tamanho de um período: a palhetada enche o laço de ruído, e a média de duas
// amostras vizinhas a cada volta tira os agudos aos poucos, como a corda de verdade.
// o comprimento do laço (a frequência) pode mudar com a corda soando: é o traste (legato), o slide e o bend.
// mensagens: {tipo:'palheta', vel 0..1, f? (Hz, pra corda recém-criada), brilho? 0..1 (corda grossa = mais escura)}; {tipo:'abafa'}. Devolve {energia} ~60×/s pra desenhar a vibração.

class CordaKS extends AudioWorkletProcessor {
  static get parameterDescriptors(){
    return [{name: 'freq', defaultValue: 82.41, minValue: 20, maxValue: 5000, automationRate: 'a-rate'}];
  }
  constructor(){
    super();
    this.N = 8192; this.buf = new Float32Array(this.N); this.w = 0;
    this.exc = null; this.ei = 0; this.lp = 0;        // ruído da palhetada, entrando no laço
    this.abafar = 0;                                   // amostras restantes de abafamento
    this.dc = 0; this.dcIn = 0;                        // bloqueio de DC na saída
    this.soma = 0; this.cont = 0;
    this.port.onmessage = e => {
      const m = e.data;
      if(m.tipo === 'palheta') this.palheta(m.vel, m.f, m.brilho);
      else if(m.tipo === 'abafa') this.abafar = Math.round(sampleRate * 0.08);
    };
  }
  palheta(vel, fMsg, brilho = 1){
    // um período de ruído; palhetada forte = ruído mais brilhante e mais alto
    const f = fMsg || this.fAtual || 82.41, n = Math.max(2, Math.round(sampleRate / f));
    const a = (0.15 + 0.8 * vel) * brilho, g = 0.25 + 0.75 * vel;   // brilho < 1: ruído mais escuro (corda grossa)
    const e = new Float32Array(n); let s = 0;
    for(let i = 0; i < n; i++){ s += a * ((Math.random() * 2 - 1) - s); e[i] = s * g; }
    this.exc = e; this.ei = 0; this.abafar = 0;
  }
  ler(p){
    while(p < 0) p += this.N;
    const i = Math.floor(p), fr = p - i, b = this.buf;
    return b[i % this.N] * (1 - fr) + b[(i + 1) % this.N] * fr;
  }
  process(_in, outs, par){
    const out = outs[0][0], F = par.freq, N = this.N;
    for(let k = 0; k < out.length; k++){
      const f = F.length > 1 ? F[k] : F[0];
      this.fAtual = f;
      // a média de duas vizinhas atrasa meia amostra: o laço tem D + 0.5 amostras
      const D = sampleRate / f - 0.5;
      const a = this.ler(this.w - D), b = this.ler(this.w - D - 1);
      // perda por volta para a corda cair 60 dB em ~6 s (mais rápido no agudo, pela própria média)
      let g = Math.pow(10, -3 / (f * 6));
      if(this.abafar > 0){ g *= 0.985; this.abafar--; }
      let y = g * 0.5 * (a + b);
      if(this.exc){ y += this.exc[this.ei++]; if(this.ei >= this.exc.length) this.exc = null; }
      this.buf[this.w] = y; this.w = (this.w + 1) % N;
      // saída sem DC
      const o = y - this.dcIn + 0.995 * this.dc; this.dcIn = y; this.dc = o;
      out[k] = o;
      this.soma += o * o; this.cont++;
    }
    if(this.cont >= sampleRate / 60){
      this.port.postMessage({energia: Math.sqrt(this.soma / this.cont)});
      this.soma = 0; this.cont = 0;
    }
    return true;
  }
}
registerProcessor('corda-ks', CordaKS);
