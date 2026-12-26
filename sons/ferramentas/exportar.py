"""Gera, para uma cena já separada em .wav, as texturas (altura em log), os mp3 e a frequência/nota por instante.
uso: python exportar.py cena pasta_dos_wav pasta_projeto        (cena = floresta | cidade | musica)
A pasta tem um .wav por canal, e a soma deles é a gravação original."""
import sys, json, base64, io, os, subprocess
import numpy as np, soundfile as sf, librosa
from scipy.ndimage import median_filter
from PIL import Image
CENA,S,P=sys.argv[1:4]
# canal: (freq. mínima, máxima, modo)  modo: 'fundo' = relevo sobre o ruído da própria faixa; 'abs' = nível; 'voz' = nível + altura por pYIN
PIANO=dict(agudo=(650,9000,'abs'),medio=(230,1100,'abs'),grave=(40,330,'abs'))
FX=dict(
 lugar=dict(voz=(90,9000,'voz'),**PIANO), elise=PIANO,
 vivaldi=dict(brilho=(1800,12000,'abs'),agudo=(620,2400,'abs'),medio=(230,800,'abs'),grave=(45,330,'abs')),
 floresta=dict(chocalho=(8800,17500,'fundo'),varredura=(7300,11000,'fundo'),fio=(7550,8400,'camada'),parede=(5050,7750,'camada'),cordas=(4480,5180,'camada'),
  pios=(3880,4640,'fundo'),ponto=(3600,4200,'fundo'),descida=(2050,4400,'fundo'),pulsos=(2650,3560,'fundo'),zumbido=(1200,2550,'fundo'),arco=(1400,2080,'fundo'),
  vissia=(1200,2120,'fundo'),tucano=(1100,4700,'fundo'),fundo=(180,16000,'resto')),
 cidade=json.load(open(S+'/faixas.json')) if CENA=='cidade' else {},
 acdc=dict(pratos=(2500,16000,'abs'),chimbal=(3000,16000,'abs'),voz=(90,8000,'voz'),guitarra1=(75,7000,'abs'),guitarra2=(75,7000,'abs'),caixa=(120,9000,'abs'),baixo=(35,1500,'voz'),bumbo=(30,300,'abs')),
 musica=dict(pratos=(3000,16000,'abs'),voz=(90,9000,'voz'),guitarra=(80,7000,'abs'),teclado=(80,9000,'abs'),caixa=(150,7000,'abs'),baixo=(35,900,'voz'),bumbo=(30,250,'abs')))
FX=FX.get(CENA,FX['musica'])
N,H,SR=4096,480,48000
W={}; EXATO=json.load(open(S+'/hz.json')) if os.path.exists(S+'/hz.json') else {}   # notas vindas do MIDI
for k in FX:
    y,sr=sf.read(f'{S}/{k}.wav'); assert sr==SR,(k,sr); W[k]=y.astype('f4')
ganho=min(10**(-1/20)/abs(sum(W.values())).max(),4)
esp=lambda y:np.sqrt(sum(abs(librosa.stft(c,n_fft=N,hop_length=H))**2 for c in y.T)/2)
tot=esp(sum(W.values())); bg=np.percentile(tot,35,axis=1,keepdims=True)+1e-9
def altura(y,A,lo,hi,modo):
    """a cada 0,1 s: Hz da componente mais forte; negativo = ruído sem altura definida; 0 = silêncio"""
    M=esp(y); T=M.shape[1]//10; a,b=max(2,int(lo*N/SR)),min(N//2-2,int(hi*N/SR))
    B=np.stack([M[:,i*10:i*10+10].mean(1) for i in range(T)],1); fx=B[a:b]
    niv=fx.max(0); som=niv>np.percentile(niv,99.5)*10**(-26/20)
    if modo in('camada','resto'): som[:]=True
    if modo=='voz':
        f0,v,_=librosa.pyin(librosa.to_mono(y.T),sr=SR,fmin=max(lo,35),fmax=700 if hi>1000 else 330,frame_length=N if hi>1000 else 8192,hop_length=1200)
        f0=f0[:T*4].reshape(-1,4); v=v[:T*4].reshape(-1,4); r=np.zeros(T)
        for q in range(len(f0)):
            if som[q] and v[q].sum()>=2: r[q]=np.median(f0[q][v[q]])
        return r
    i=fx.argmax(0)+a; j=np.arange(T); l=lambda k:np.log(B[k,j]+1e-12)
    d=.5*(l(i-1)-l(i+1))/(l(i-1)-2*l(i)+l(i+1)-1e-12); hz=(i+np.clip(d,-.5,.5))*SR/N
    larg=np.array([(fx[:,q]>fx[:,q].max()*.5).sum() for q in range(T)])          # pico estreito = tem altura
    pico=np.array([B[max(0,i[q]-3):i[q]+4,q].max()/ (np.median(fx[:,q])+1e-9) for q in range(T)])
    est=np.r_[False,abs(1200*np.log2(hz[1:]/hz[:-1]))<40]; est=est|np.r_[est[1:],False]   # fica parada por 0,2 s
    ton=est&(larg<=9)&(pico>4); return np.where(som,np.where(ton,hz,-hz),0)
os.makedirs(f'{P}/audio/{CENA}',exist_ok=True); meta={}
for k,(lo,hi,modo) in FX.items():
    y=W[k]; M=esp(y); h=220 if modo=='resto' else 150 if modo in('abs','voz') else 96
    fr=np.geomspace(hi,lo,h)*N/SR; i=np.floor(fr).astype(int); w=(fr-i)[:,None]
    if modo in('abs','voz'):
        A=20*np.log10(M+1e-7)+3*np.log2(np.maximum(np.arange(M.shape[0]),1)*SR/N/1000)[:,None]; c=np.percentile(A[i],99.8); a=c-42
    else: A=20*np.log10(M/bg+1e-4); a,c={'camada':(-2,16),'fundo':(2,30),'resto':(3,24)}[modo]
    B=(A[i]*(1-w)+A[i+1]*w); I=(np.clip((B-a)/(c-a),0,1)**(.8 if modo not in('abs','voz') else 1.25)*255).astype('u1')
    env=np.percentile(I,97,axis=0); env=env[:len(env)//10*10].reshape(-1,10).max(1).astype(int).tolist()
    I=I[:,:len(y)//H]; img=Image.fromarray(I); img=img.resize((16000,I.shape[0]),Image.BOX) if I.shape[1]>16000 else img   # limite de largura do navegador
    o=io.BytesIO(); img.save(o,'PNG',optimize=True)
    z=y*ganho; sf.write(S+'/_t.wav',z,SR); r=np.sqrt((z[:len(z)//4800*4800].reshape(-1,4800,2)**2).mean((1,2))); forte=20*np.log10(np.percentile(r[r>r.max()*.1],80))
    subprocess.run(['ffmpeg','-v','error','-y','-i',S+'/_t.wav','-ar','32000','-b:a','112k',S+'/_t.mp3'],check=True); m=open(S+'/_t.mp3','rb').read()
    hz=np.array(EXATO[k]) if k in EXATO else altura(y,A,lo,hi,modo); ton=(hz>0).mean()
    meta[k]=dict(dur=round(len(y)/SR,2),lo=lo,hi=hi,h=h,camada=modo in('camada','resto'),reforco=round(float(np.clip(-20-forte,0,30)),1),env=env,hz=[round(float(v),1) for v in hz])
    open(f'{P}/audio/{CENA}/{k}.js','w').write(f'SOM["{CENA}/{k}"]={{img:"{base64.b64encode(o.getvalue()).decode()}",mp3:"{base64.b64encode(m).decode()}"}};')
    p=hz[hz>0]; print(f'{k:10} textura {len(o.getvalue())//1000:4} kB  reforço {meta[k]["reforco"]:4}  com altura {ton:4.0%}  mediana {np.median(p) if len(p) else 0:.0f} Hz')
os.makedirs(P+'/dados',exist_ok=True); open(f'{P}/dados/{CENA}.js','w').write(f'META.{CENA}='+json.dumps(meta)+';')
