import base64, json, pathlib, re, subprocess, tempfile
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
root=pathlib.Path('.')
html=root/'index.html'
s=html.read_text()
start=s.index('const lessons=[')
end=s.index(';\nconst $',start)
lessons=json.loads(subprocess.check_output(['node','-e',s[start:end]+';process.stdout.write(JSON.stringify(lessons))'],text=True))
folder=root/'audio/v1'
k=None
for l in lessons:
    n=l[0]
    path=folder/f'lesson-{n:02d}.js'
    refresh = n == 24 and l[1] == '旅行住宿：提前到店与寄存行李'
    marker = '// hotel-r2'
    if path.exists():
        if not refresh or path.read_text().startswith(marker): continue
        archive = folder/'lesson-24-meeting.js'
        if not archive.exists(): archive.write_bytes(path.read_bytes())
    if k is None: k=Kokoro('kokoro-v1.0.onnx','voices-v1.0.bin')
    def synth(t,role='A'):
        return k.create(t,voice='am_michael' if role=='B' else 'af_bella',speed=.94 if role=='B' else .93,lang='en-us')
    with tempfile.TemporaryDirectory() as tmp:
        def encode(samples,rate):
            wav=pathlib.Path(tmp)/'clip.wav'
            mp3=pathlib.Path(tmp)/'clip.mp3'
            sf.write(wav,samples,rate)
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-codec:a','libmp3lame','-b:a','64k',str(mp3)],check=True)
            subprocess.run(['ffmpeg','-v','error','-i',str(mp3),'-f','null','-'],check=True)
            return base64.b64encode(mp3.read_bytes()).decode()
        pack={}
        for i,(t,_) in enumerate(l[2]): pack[f'p{i}']=encode(*synth(t))
        parts=[]
        for i,(role,t,_) in enumerate(l[4]):
            samples,rate=synth(t,role)
            pack[f'd{i}']=encode(samples,rate)
            if parts: parts.append(np.zeros(int(rate*(.42 if i%2 else .58))))
            parts.append(samples)
        pack['full']=encode(np.concatenate(parts),rate)
        for key,idx,role in [('listen',5,'A'),('prompt',9,'A'),('answer',10,'B')]: pack[key]=encode(*synth(l[idx],role))
        path.write_text((marker+'\n' if refresh else '')+'window.EnglishAudioPacks ||= Object.create(null);\nwindow.EnglishAudioPacks['+str(n)+']='+json.dumps(pack,separators=(',',':'))+';\n')
through=0
for n in range(1,max(l[0] for l in lessons)+1):
    if not (folder/f'lesson-{n:02d}.js').exists(): break
    if n == 24 and lessons[n-1][1] == '旅行住宿：提前到店与寄存行李' and not (folder/'lesson-24.js').read_text().startswith('// hotel-r2'): break
    through=n
s2,count=re.subn(r'(player\.js\?through=)\d+',lambda m:m[1]+str(through),s)
assert count==1
html.write_text(s2)
