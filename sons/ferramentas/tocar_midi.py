"""Toca um MIDI com um .wav por instrumento (já nasce separado) e grava a frequência exata das notas.
uso: python tocar_midi.py musica.mid voz.wav pasta_amostras_mscth soundfont.sf2 pasta_saida"""
import sys, os, json, glob, re, warnings; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, librosa, pretty_midi, tinysoundfont
from scipy.signal import butter, sosfilt
MID,VOZ,AM,SF,OUT=sys.argv[1:6]; INI,DUR,SR=40,120,48000; os.makedirs(OUT,exist_ok=True); L=DUR*SR
m=pretty_midi.PrettyMIDI(MID); T={i.program if not i.is_drum else 'bat':i.notes for i in m.instruments}
def banco(p):
    return {int(re.search(r'_(\d+)',f.split('/')[-1])[1]):librosa.load(f,sr=SR)[0] for f in glob.glob(f'{AM}/{p}_*.mp3')}
def corda(notas,p,pan,g):
    b=banco(p); y=np.zeros(L+SR*6); c={}
    for n in notas:
        if n.end<INI or n.start>INI+DUR: continue
        if n.pitch not in c:
            k=min(b,key=lambda v:abs(v-n.pitch)); r=2**((n.pitch-k)/12); a=b[k]; i=np.where(abs(a)>.01*abs(a).max())[0][0]; a=a[i:]
            c[n.pitch]=np.interp(np.arange(0,len(a)-1,r),np.arange(len(a)),a)
        d=min(len(c[n.pitch]),int((n.end-n.start+.09)*SR)); z=c[n.pitch][:d]*(n.velocity/127)**1.3; f=min(d,int(.08*SR)); z[-f:]*=np.linspace(1,0,f)
        i=int((n.start-INI)*SR); 
        if i<0: z=z[-i:]; i=0
        y[i:i+len(z)]+=z[:max(0,len(y)-i)]
    y=y[:L]*g; return np.stack([y*np.cos(pan),y*np.sin(pan)],1)*1.41
def bateria(alt,g):
    s=tinysoundfont.Synth(samplerate=SR); s.sfload(SF); s.program_select(9,0,128,0,True)
    ev=sorted((n.start-INI,n.pitch,n.velocity) for n in T['bat'] if n.pitch in alt and INI<=n.start<INI+DUR); o=[]; p=0
    for t,k,v in ev+[(DUR,None,0)]:
        q=int(t*SR)-p
        if q>0: o.append(np.frombuffer(bytes(s.generate(q)),dtype='f4').reshape(-1,2)); p+=q
        if k: s.noteon(9,k,v)
    return np.concatenate(o)[:L]*g
todas={n.pitch for n in T['bat']}; bum={35,36}; cx={37,38,39,40,41,43,45,47,48,50}; hh={42,44,46}
r=dict(guitarra1=corda(T[29],'gdrive',np.pi*.14,.5),guitarra2=corda(T[30],'gdist',np.pi*.36,.42),baixo=corda(T[34],'bpick',np.pi/4,1.0),
       bumbo=bateria(bum,1),caixa=bateria(cx,1),chimbal=bateria(hh,.8),pratos=bateria(todas-bum-cx-hh,.8))
v,_=librosa.load(VOZ,sr=SR,offset=INI-.05,duration=DUR); v=np.pad(v,(0,max(0,L-len(v))))[:L]; r['voz']=np.stack([v,v],1)
alvo=dict(guitarra1=-21,guitarra2=-21,baixo=-20,bumbo=-22,caixa=-22,chimbal=-34,pratos=-29,voz=-18)
for k,y in r.items():
    e=np.sqrt((y**2).mean(1)); a=np.sqrt(np.mean(y[e>e.max()*.05]**2)); y=y*10**(alvo[k]/20)/a; sf.write(f'{OUT}/{k}.wav',y,SR,subtype='FLOAT'); print(k,'pico',round(float(abs(y).max()),2))
hz={}
for k,p in (('guitarra1',29),('guitarra2',30),('baixo',34)):          # nota mais grave soando a cada 0,1 s
    h=[]
    for i in range(DUR*10):
        t=INI+i/10+.05; s=[n.pitch for n in T[p] if n.start<=t<n.end]; h.append(round(440*2**((min(s)-69)/12),1) if s else 0)
    hz[k]=h
json.dump(hz,open(OUT+'/hz.json','w'))
