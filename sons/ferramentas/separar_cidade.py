"""Cidade: separa pela forma do som (linhas = sinos e apitos; riscos verticais = estalos; o resto por região).
Só processamento de sinal, sem modelo. Máscaras somam 1: canais somados = gravação original.
uso: python separar_cidade.py gravacao.mp3 pasta_saida"""
import sys, os, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import stft, istft, find_peaks
from scipy.ndimage import median_filter, gaussian_filter, gaussian_filter1d, maximum_filter
SRC,OUT=sys.argv[1:3]; INI,DUR,SR,N,H=10,120,48000,4096,960; os.makedirs(OUT,exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(INI),'-t',str(DUR),'-i',SRC,'-ar',str(SR),OUT+'/_seg.wav'],check=True)
x=sf.read(OUT+'/_seg.wav')[0].T; _,_,Z=stft(x,SR,nperseg=N,noverlap=N-H); M=np.sqrt((abs(Z)**2).mean(0)); F,T=M.shape
b=lambda hz:int(round(hz*N/SR)); FPS=SR/H; q=lambda s:int(round(s*FPS)); fz=np.arange(F)*SR/N; tz=np.arange(T)/FPS
bg=np.percentile(M,30,axis=1,keepdims=True)+1e-9
Hm=median_filter(M,(1,17)); Pm=median_filter(M,(31,1))                      # o que dura na horizontal x o que é risco vertical
viz=median_filter(Hm,(25,1))                                                # vizinhança em altura, p/ achar linha fina
s=lambda v,c,l:1/(1+np.exp(-(v-c)*l))
linha=s(np.log2(Hm/(viz+1e-9)),.75,6)*s(np.log2(Hm/bg),1.0,4)
faixa=lambda lo,hi:gaussian_filter1d(((fz>=lo)&(fz<hi)).astype(float),1.5)[:,None]
quando=lambda a,c:gaussian_filter1d(((tz>=a)&(tz<c)).astype(float),1.2)[None]
# batidas do sino: subida brusca das linhas entre 250 Hz e 6 kHz
e=np.log(M[b(250):b(6000)]*linha[b(250):b(6000)]+1e-7).mean(0); d=np.maximum(0,e-np.roll(e,3)); d[:3]=0
pk,_=find_peaks(d*((tz>44.5)&(tz<91)),height=np.percentile(d,97),distance=q(.55)); print('batidas (s):',(pk/FPS).round(1))
gol=np.zeros((1,T)); 
for p in pk: gol[0,max(0,p-3):p+4]=1
gol=gaussian_filter1d(gol,1)
VIRA=60.85                                                                  # aqui param os pequenos e começa o grande
grandes=[min(pk/FPS,key=lambda v:abs(v-(61.1+2.576*i))) for i in range(12)]; print('sino grande:',np.round(grandes,1))
gol=np.zeros((1,T)); eco=np.zeros((1,T))
for v in [v for v in pk/FPS if v<VIRA]+grandes:                             # batida (seca) + eco que morre em ~1 s
    gol[0,q(v-.06):q(v+.08)]=1; dt=tz-v+.06; tau=.45 if v>VIRA else .22; eco=np.maximum(eco,np.where(dt>=0,np.exp(-dt/tau),0)[None])
gol=gaussian_filter1d(gol,1)
corpo=np.maximum.reduce([linha,gol*s(np.log2(M/bg),1.2,3)*.95,np.minimum(1,eco*1.6)*s(np.log2(M/bg),.6,4)*.95])*faixa(190,9000)
estalo=s(np.log2(Pm/(Hm+1e-9)),.3,5)*s(np.log2(M/bg),1.3,4)*faixa(1800,24000)
fio=faixa(5290,5400)*s(np.log2(median_filter(M,(1,101))/(median_filter(M,(41,1))+1e-9)),.05,8)
apito=gaussian_filter(s(np.log2(gaussian_filter(M,(1.5,2))/bg),1.15,6),(1,1))*faixa(2300,9000)*(1-estalo)
fala=s(np.log2(gaussian_filter(M,(.8,1))/bg),.75,4)*faixa(260,2300)
resto=np.ones((F,T)); mk={}
for k,m in [('sinos',corpo*quando(45,VIRA)),('sino',corpo*quando(VIRA,104)),('zunido',fio),('estalos',estalo),('apitos',apito),('vozes',fala),('rumor',faixa(0,260))]:
    v=np.clip(m,0,1)*resto; mk[k]=v; resto=resto-v
mk['resto']=resto; assert abs(sum(mk.values())-1).max()<1e-6
rec=0
for k,m in mk.items():
    y=istft(Z*m[None],SR,nperseg=N,noverlap=N-H)[1][:,:x.shape[1]]; rec=rec+y; sf.write(f'{OUT}/{k}.wav',y.T,SR,subtype='FLOAT'); print(k,round(float(20*np.log10(np.std(y)/np.std(x))),1),'dB')
print('erro de reconstrução dB',20*np.log10(np.std(rec-x)/np.std(x)))
json.dump(dict(estalos=(1800,16000,'fundo'),apitos=(2300,9000,'fundo'),zunido=(5000,5700,'camada'),sinos=(230,8000,'fundo'),sino=(190,6000,'fundo'),vozes=(260,2300,'fundo'),rumor=(40,270,'camada'),resto=(180,16000,'resto')),open(OUT+'/faixas.json','w'))
