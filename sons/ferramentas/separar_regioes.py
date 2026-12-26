"""Reparte um som por região de altura (para um instrumento só). A soma volta ao original.
uso: python separar_regioes.py original pasta_saida nome1:corte1:nome2:corte2:nome3 [voz.wav]
do grave ao agudo; com voz.wav, ela vira canal próprio e o repartido é original - voz"""
import sys, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import stft, istft
SRC,OUT,SPEC=sys.argv[1:4]; SR=48000; os.makedirs(OUT,exist_ok=True)
def le(p):
    subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-ac','2','-ar',str(SR),OUT+'/_a.wav'],check=True); y=sf.read(OUT+'/_a.wav')[0]; os.remove(OUT+'/_a.wav'); return y
o=le(SRC); y=o
if len(sys.argv)>4: v=le(sys.argv[4]); n=min(len(o),len(v)); o,v=o[:n],v[:n]; y=o-v; sf.write(OUT+'/voz.wav',v,SR,subtype='FLOAT')
p=SPEC.split(':'); nomes,cortes=p[::2],[float(c) for c in p[1::2]]
f,_,Z=stft(y.T,SR,nperseg=4096,noverlap=3072); sobe=[1/(1+np.exp(-(np.log2(np.maximum(f,1)/c))*14))[:,None] for c in cortes]
soma=0
for i,n in enumerate(nomes):
    M=(sobe[i-1] if i else 1.)-(sobe[i] if i<len(cortes) else 0.); r=istft(Z*M,SR,nperseg=4096,noverlap=3072)[1][:,:len(y)].T; soma=soma+r; sf.write(f'{OUT}/{n}.wav',r,SR,subtype='FLOAT')
print(OUT.split('/')[-1],'erro da soma dB',round(float(20*np.log10(np.std(soma-y)/np.std(y))),0))
