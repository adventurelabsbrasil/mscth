"""Mapa musical de uma cena: batidas, compassos, acordes, partes, notas e ataques -> dados/<cena>-mapa.js
uso: python mapa.py cena pasta_dos_wav pasta_projeto"""
import sys, json, glob, os, warnings; warnings.filterwarnings('ignore')
import numpy as np, librosa, soundfile as sf
from scipy.signal import find_peaks
from scipy.ndimage import median_filter
CENA,S,P=sys.argv[1:4]; SR,H=22050,512
W={os.path.basename(f)[:-4]:librosa.load(f,sr=SR)[0] for f in sorted(glob.glob(S+'/*.wav')) if not os.path.basename(f).startswith('_') and os.path.basename(f)!='seg.wav'}
n=min(map(len,W.values())); W={k:v[:n] for k,v in W.items()}; DUR=n/SR
NOMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']; tem=lambda *k:[x for x in k if x in W]
def ataques(y,sep=.09,rel=.12):
    e=librosa.onset.onset_strength(y=y,sr=SR,hop_length=256); pk,_=find_peaks(e,height=np.percentile(e,99.5)*rel,distance=max(1,int(sep*SR/256)),prominence=np.percentile(e,99.5)*rel*.7)
    r=np.sqrt(librosa.feature.rms(y=y,frame_length=2048,hop_length=256)[0]); f=np.array([r[p:p+16].max() for p in pk]) if len(pk) else np.zeros(0); f=f/(np.percentile(f,95)+1e-9) if len(f) else f
    return [[round(p*256/SR,3),round(float(min(1,g)),2)] for p,g in zip(pk,f) if g>.25]
def notas(ys,lo,hi,forca=.5,quadro=.3):
    """transcrição pelo basic-pitch (Spotify, Apache 2.0): [início, duração, nota MIDI, força]"""
    import tempfile
    from basic_pitch.inference import predict
    import basic_pitch; modelo=os.path.dirname(basic_pitch.__file__)+'/saved_models/icassp_2022/nmp.onnx'
    y=sum(ys); f=tempfile.mktemp('.wav'); sf.write(f,y/(abs(y).max()+1e-9)*.9,SR)
    ev=predict(f,modelo,onset_threshold=forca,frame_threshold=quadro,minimum_note_length=80,minimum_frequency=librosa.midi_to_hz(lo),maximum_frequency=librosa.midi_to_hz(hi))[2]; os.remove(f)
    r=librosa.feature.rms(y=y,hop_length=H)[0]; piso=np.percentile(r,97)*.05
    return sorted([round(float(i),2),round(float(e-i),2),int(m),round(float(min(1,v*1.25)),2)] for i,e,m,v,_ in ev if r[int((i+.03)*SR/H):int((i+.03)*SR/H)+6].max(initial=0)>piso)
def linha(y,lo,hi,canto):
    """altura (MIDI x10, 0 = silêncio) e volume (0-99) a cada 40 ms"""
    h=SR//25; r=librosa.feature.rms(y=y,frame_length=2048,hop_length=h)[0]; r=r/(np.percentile(r,99)+1e-9)
    if canto:
        f0,v,_=librosa.pyin(y,sr=SR,fmin=lo,fmax=hi,frame_length=4096 if lo<60 else 2048,hop_length=h); m=np.where(v,librosa.hz_to_midi(np.nan_to_num(f0,nan=440)),0)
    else:
        M=abs(librosa.stft(y,n_fft=2048,hop_length=h)); f=np.fft.rfftfreq(2048,1/SR); q=(f>=lo)&(f<=hi); m=librosa.hz_to_midi(f[q][M[q].argmax(0)]); m=median_filter(m,5)
    n=min(len(r),len(m)); r,m=r[:n],m[:n]; m=np.where(r>(.05 if canto else .13),m,0); z=m>0
    for g in np.split(np.arange(n),np.where(np.diff(z.astype(int)))[0]+1):        # cala trechos de menos de 0,12 s
        if len(g) and z[g[0]] and len(g)<3: m[g]=0
    return dict(m=[int(round(float(x)*10)) for x in m],v=[int(min(99,x*99)) for x in r])
o=dict(ataques={},notas={},linhas={})
NATUREZA=CENA in('floresta','cidade')
if CENA=='cidade':
    for k,g,r in (('sino',1.8,.4),('sinos',.45,.35)): o['ataques'][k]=ataques(W[k],g,r)
    o['ataques']['estalos']=ataques(W['estalos'],.12,.15)
    for k,a,b in (('vozes',260,3000),('apitos',1500,9000)): o['linhas'][k]=linha(W[k],a,b,False)
elif CENA=='floresta':
    for k,a,b in (('tucano',1100,4700),('vissia',1200,2120),('descida',2050,4400),('arco',1400,2080),('varredura',7300,10900)): o['linhas'][k]=linha(W[k],a,b,False)
    for k,g in (('ponto',.35),('pulsos',.09),('pios',.12),('chocalho',.1)): o['ataques'][k]=ataques(W[k],g,.2)
else:
    bat=tem('bumbo','caixa','pratos','chimbal'); harm=tem('guitarra','guitarra1','guitarra2','teclado','baixo','medio','grave','agudo')
    tudo=sum(W.values()); rit=sum(W[k] for k in bat) if bat else tudo
    for k in bat: o['ataques'][k]=ataques(W[k])
    tp,bt=librosa.beat.beat_track(y=rit,sr=SR,hop_length=H,tightness=120 if bat else 60,trim=False); bt=librosa.frames_to_time(bt,sr=SR,hop_length=H); o['bpm']=round(float(np.atleast_1d(tp)[0]),1); o['batidas']=[round(float(b),3) for b in bt]
    cr=librosa.feature.chroma_cqt(y=sum(W[k] for k in harm),sr=SR,hop_length=H,bins_per_octave=36)
    fr=librosa.time_to_frames(bt,sr=SR,hop_length=H); sin=librosa.util.sync(cr,fr,aggregate=np.median); tt=np.r_[0,bt]; sin=sin[:,:len(tt)]; tt=tt[:sin.shape[1]]
    mol=np.zeros((24,12))
    for r in range(12):
        for q,iv in enumerate(((0,4,7),(0,3,7))):
            mol[r+12*q,[(r+i)%12 for i in iv]]=1
    mol/=np.sqrt(3); s=(mol@(sin/(np.linalg.norm(sin,axis=0)+1e-6))); p=np.exp(14*s); p/=p.sum(0); pr=np.full((24,24),.18/23); np.fill_diagonal(pr,.82); cam=librosa.sequence.viterbi_discriminative((lambda a:a/a.sum(0))(p.astype(float)+1e-4),pr)
    ac=[]
    for i,c in enumerate(cam):
        if not ac or ac[-1][1]!=int(c): ac.append([round(float(tt[i]),2),int(c)])
    o['acordes']=ac                                                    # 0-11 maior, 12-23 menor
    troca=np.isin(np.arange(len(tt)),[int(np.argmin(abs(tt-a[0]))) for a in ac]); o['fase']=int(np.argmax([troca[1:][i::4].sum() for i in range(4)]))  # o "1" do compasso = onde os acordes mais trocam
    # partes: repete o rótulo quando a música volta
    mf=librosa.feature.mfcc(y=tudo,sr=SR,hop_length=H,n_mfcc=13); en=np.stack([librosa.feature.rms(y=v,hop_length=H)[0][:mf.shape[1]] for v in W.values()]); en=en/(en.max(1,keepdims=True)+1e-9)
    X=np.vstack([librosa.util.normalize(cr[:,:mf.shape[1]],axis=0)*.6,(mf-mf.mean(1,keepdims=True))/(mf.std(1,keepdims=True)+1e-9)*.35,en*2.2]); q4=fr[::4]; Xs=librosa.util.sync(X,q4); k=int(np.clip(round(DUR/22),4,12)); lim=librosa.segment.agglomerative(Xs,k); tq=np.r_[0,librosa.frames_to_time(q4,sr=SR,hop_length=H),DUR]
    ini=[float(tq[i]) for i in lim]; med=[Xs[:,a:b].mean(1) for a,b in zip(lim,list(lim[1:])+[Xs.shape[1]])]; rot=[]; ref=[]
    lims=np.median([np.linalg.norm(a-b) for i,a in enumerate(med) for b in med[i+1:]])*.55
    for m in med:
        d=[np.linalg.norm(m-r) for r in ref]
        if d and min(d)<lims: rot.append(int(np.argmin(d)))
        else: ref.append(m); rot.append(len(ref)-1)
    o['partes']=[[round(a,2),r] for a,r in zip(ini,rot)]
    c2=cr[:,::4]; c2=c2/(np.percentile(c2,99)+1e-9); o['croma']=[[int(min(9,v*9)) for v in l] for l in c2.T]; o['cromaHz']=round(SR/H/4,4)
    if 'voz' in W: o['linhas']['voz']=linha(W['voz'],75,1000,True)
    if 'baixo' in W: o['linhas']['baixo']=linha(W['baixo'],32,330,True)
    for k in tem('guitarra','guitarra1','guitarra2','teclado'): o['notas'][k]=notas([W[k]],38,90,.55,.35)
    if not bat:
        for x in notas([W[k] for k in W if k!='voz'],30,102): o['notas'].setdefault('grave' if x[2]<60 else 'medio' if x[2]<(77 if CENA=='vivaldi' else 79) else 'agudo',[]).append(x)
json.dump(o,open(f'{P}/dados/{CENA}-mapa.js.tmp','w')); s=open(f'{P}/dados/{CENA}-mapa.js.tmp').read(); os.remove(f'{P}/dados/{CENA}-mapa.js.tmp'); open(f'{P}/dados/{CENA}-mapa.js','w').write(f'MAPA.{CENA}={s};')
nm=lambda c:NOMES[c%12]+('m' if c>11 else '')
print('##',CENA,'bpm',o.get('bpm'),'fase',o.get('fase'),{k:len(v) for k,v in o['ataques'].items()},{k:len(v) for k,v in o['notas'].items()}); print('  acordes',' '.join(nm(a[1]) for a in o.get('acordes',[])[:36])); print('  partes',o.get('partes'))
