"""Junta a saída do Demucs (htdemucs_6s) em 7 canais; a bateria é repartida por altura. A soma volta ao original.
uso: python separar_musica.py original.mp3 pasta_demucs pasta_saida [inicio duracao]   (Mombojó: 55 120; sem isso, a música inteira)"""
import sys, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import stft, istft
SRC,D,OUT=sys.argv[1:4]; INI,DUR,SR=(float(sys.argv[4]),float(sys.argv[5]),48000) if len(sys.argv)>5 else (0,1e5,48000); os.makedirs(OUT,exist_ok=True)
def le(p,t):
    subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-af',f'atrim=start={INI}:duration={DUR},asetpts=N/SR/TB','-ar',str(SR),t],check=True); return sf.read(t)[0]
t=OUT+'/_a.wav'; o=le(SRC,t); s={k:le(f'{D}/{k}.wav',t) for k in 'vocals drums bass guitar piano other'.split()}; os.remove(t)
n=min([len(o)]+[len(v) for v in s.values()]); o=o[:n]; s={k:v[:n] for k,v in s.items()}
f,_,Z=stft(s['drums'].T,SR,nperseg=2048,noverlap=1536); deg=lambda c,l:1/(1+np.exp(-(np.log2(np.maximum(f,1)/c))*l))[:,None]
b=1-deg(140,14); p=deg(4500,6); m=1-b-p*(1-b)
inv=lambda M:istft(Z*M,SR,nperseg=2048,noverlap=1536)[1][:,:n].T
r=dict(voz=s['vocals'],guitarra=s['guitar'],baixo=s['bass'],bumbo=inv(b),pratos=inv(p*(1-b)),caixa=inv(m))
r['teclado']=o-sum(r.values())            # teclados, efeitos e a sobra: garante a soma exata
for k,v in r.items(): sf.write(f'{OUT}/{k}.wav',v,SR,subtype='FLOAT')
print('nível dB',{k:round(float(20*np.log10(np.std(v)+1e-9)),1) for k,v in r.items()},'soma-original',abs(sum(r.values())-o).max())
