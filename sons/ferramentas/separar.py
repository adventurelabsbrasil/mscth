"""Separa a gravação em canais por forma no plano tempo x frequência.
Máscaras somam 1 em cada célula: canais somados = gravação original.
uso: python separar.py original.mp3 pasta_saida"""
import sys, json, subprocess, os
import numpy as np, soundfile as sf
from scipy.signal import stft, istft, find_peaks
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter, percentile_filter
SRC, OUT = sys.argv[1], sys.argv[2]
INI, DUR, SR, N, H = 370, 120, 48000, 2048, 480
os.makedirs(OUT, exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(INI),'-t',str(DUR),'-i',SRC,'-ar',str(SR),f'{OUT}/seg.wav'],check=True)
x,_ = sf.read(f'{OUT}/seg.wav'); x = x.T
f,t,Z = stft(x, SR, nperseg=N, noverlap=N-H)          # (canal, freq, tempo)
M = np.sqrt((abs(Z)**2).mean(0)); FPS = SR/H
b = lambda hz: int(round(hz*N/SR)); q = lambda s: int(round(s*FPS))
F,T = M.shape
bg = np.percentile(M,35,axis=1,keepdims=True)+1e-9
Ms = gaussian_filter(M,(.7,.8))
G = np.clip(1-(1.7*bg/Ms)**2,0,1)                      # quanto sobressai do fundo
L = np.clip(20*np.log10(Ms/bg)-3,0,25)                 # relevo em dB, p/ comparar formas

def molde(t0,t1,f0,f1,lim,passo,shift=2):
    """acha repetições da forma recortada em t0..t1/f0..f1"""
    P = L[b(f0):b(f1),q(t0):q(t1)]; P0 = P-P.mean(); n = np.linalg.norm(P0); w = P.shape[1]
    best = np.full(T-w,-1.)
    for d in range(-shift,shift+1):
        A = L[b(f0)+d:b(f1)+d]
        W = np.lib.stride_tricks.sliding_window_view(A,w,axis=1)[:, :T-w]
        num = np.einsum('fw,ftw->t',P0,W); W2=(W**2).sum((0,2)); mu=W.mean((0,2))
        best = np.maximum(best,num/(n*np.sqrt(np.maximum(W2-mu**2*P.size,1e-9))))
    pk,_ = find_peaks(best,height=lim,distance=q(passo))
    return pk,best[pk],P
def regiao(pk,P,f0,rel=5,cresce=(5,9)):
    S = maximum_filter((gaussian_filter(P,1)>rel).astype(float),cresce); R=np.zeros((F,T))
    for p in pk: R[b(f0):b(f0)+S.shape[0],p:p+S.shape[1]] = np.maximum(R[b(f0):b(f0)+S.shape[0],p:p+S.shape[1]],S)
    return np.clip(gaussian_filter(R,(1,1.5)),0,1)
def faixa(f0,f1,s=2.):
    v=np.zeros(F); v[b(f0):b(f1)]=1; return gaussian_filter1d(v,s)[:,None]*np.ones((1,T))
def caixa(t0,t1,f0,f1):
    R=np.zeros((F,T)); R[b(f0):b(f1),q(t0):q(t1)]=1; return gaussian_filter(R,(1.5,4))
def linha(pts,larg):
    """região em volta de um contorno desenhado: [(t,f)...]"""
    R=np.zeros((F,T)); ts=[p[0] for p in pts]
    for k in range(q(ts[0]),q(ts[-1])):
        c=np.interp(k/FPS,ts,[p[1] for p in pts]); R[b(c-larg):b(c+larg),k]=1
    return gaussian_filter(R,(1.2,2))

reg, ev = {}, {}
def add(nome,R,eventos=()): reg[nome]=np.clip(R,0,1); ev[nome]=[round(float(e),2) for e in eventos]
def uniao(*r): return np.maximum.reduce(r)

# ordem = prioridade na disputa de uma mesma célula
pk,sc,P = molde(5.6,7.1,1300,2500,.62,3);  add('zumbido',caixa(5.45,7.2,1250,2480),[5.45])
a = [molde(*z,.55,3) for z in ((15.6,19.0,1250,2050),(30.4,33.2,1250,2150))]
pv = []
for p,s in sorted([(p,s) for k in a for p,s in zip(k[0],k[1])],key=lambda z:-z[1]):
    if all(abs(p-o)>q(3) for o in pv): pv.append(p)
Rv=np.zeros((F,T))
for p in pv: Rv=np.maximum(Rv,linha([(p/FPS-.1,1330),(p/FPS+.9,1540),(p/FPS+2.1,1760),(p/FPS+3.3,1800)],190))
print('vissia',[(round(p/FPS,1)) for p in sorted(pv)]); add('vissia',Rv,sorted(np.array(pv)/FPS))
pk,sc,P = molde(75.5,77.0,1150,3300,.36,1.6); print('tucano',[(round(p/FPS,1),round(float(s),2)) for p,s in zip(pk,sc)])
pk=np.sort(np.append(pk,q(97.3)))   # chamado sob o vissiá, marcado a olho no espectrograma
Rt=np.zeros((F,T))
for p in pk:
    for h in range(1,7): Rt=np.maximum(Rt,caixa(p/FPS-.1,p/FPS+1.3,1450*h-(230 if h<3 else 130),1450*h+(130 if h<3 else 100))*(1 if h<4 else .8))
add('tucano',Rt,pk/FPS)
pk,sc,P = molde(65.1,65.6,7700,10700,.55,.9,3); print('varredura',len(pk),[(round(p/FPS,1),round(float(s),2)) for p,s in zip(pk,sc)])
Rz=regiao(pk,P,7700,4,(9,13))
for p in pk: Rz=np.maximum(Rz,caixa(p/FPS-.12,p/FPS+.28,7350,8450))   # pé do risco, senão vaza p/ o canal 'fio'
add('varredura',Rz,pk/FPS)
pk,sc,P = molde(65.25,65.95,2150,4300,.42,1.2,3); print('descida',len(pk),[(round(p/FPS,1),round(float(s),2)) for p,s in zip(pk,sc)])
add('descida',regiao(pk,P,2150,5,(5,7)),pk/FPS)
pk,sc,P = molde(52.25,52.5,3650,4120,.42,.7,2); print('ponto',len(pk),[(round(p/FPS,1),round(float(s),2)) for p,s in zip(pk,sc)][:40])
add('ponto',regiao(pk,P,3650,5,(5,7)),pk/FPS)
pk,sc,P = molde(8.0,9.2,1500,2000,.50,1.8,3); pk=[p for p in pk if all(abs(p-v)>q(1.2) and not(0<p-v<q(3.2)) for v in pv) and not q(4.5)<p<q(7)]
print('arco',len(pk),[round(p/FPS,1) for p in pk]); add('arco',regiao(np.array(pk,int),P,1500,4,(5,9)),np.array(pk)/FPS)
add('pulsos',faixa(2720,3480)); add('pios',faixa(3950,4570))
alto = gaussian_filter1d(M[b(10800):b(15800)].mean(0)/np.median(M[b(10800):b(15800)].mean(0)),8)
gate = gaussian_filter1d(maximum_filter((alto>1.35).astype(float),q(.4)),6)
add('chocalho',faixa(8900,20000)*gate)

# distribui: cada célula é repartida por prioridade; a sobra vai p/ camadas contínuas
resto=np.ones((F,T)); mk={}
for k,R in reg.items():
    m=G*R*resto; mk[k]=m; resto=resto-m
c1=faixa(4540,5120); c3=faixa(7650,8330); c2=faixa(5120,7650)
s=lambda v:np.clip(v,0,1)
mk['cordas']=resto*c1; mk['parede']=resto*c2; mk['fio']=resto*c3
mk['fundo']=resto*s(1-c1-c2-c3)
soma=sum(mk.values()); assert abs(soma-1).max()<1e-6, abs(soma-1).max()
rec=np.zeros_like(x); stems={}
for k,m in mk.items():
    _,y=istft(Z*m[None],SR,nperseg=N,noverlap=N-H); y=y[:,:x.shape[1]]; stems[k]=y; rec[:,:y.shape[1]]+=y
    sf.write(f'{OUT}/{k}.wav',y.T,SR)
print('erro de reconstrução dB',20*np.log10(np.std(rec-x)/np.std(x)))
np.savez_compressed(f'{OUT}/mascaras.npz',M=M.astype('f4'),bg=bg.astype('f4'),**{'m_'+k:(v*255).astype('u1') for k,v in mk.items()})
json.dump(ev,open(f'{OUT}/eventos.json','w'))
