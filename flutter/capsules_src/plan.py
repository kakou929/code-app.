import json, wave
d=json.load(open('scripts.json')); du=json.load(open('audio/durees.json'))
with wave.open('audio/fin.wav') as w: dfin=w.getnframes()/w.getframerate()
plans=[]
for n,c in enumerate(d,1):
    tl=[]; t=0.0; audio=[]
    a0=du[f"audio/{c['id']}-00.wav"]
    tl.append({'vue':'titre','debut':0,'fin':a0+1.4,'texte':c['titre'],'index':0}); audio.append((f"audio/{c['id']}-00.wav",0.5)); t=a0+1.4
    for i,s in enumerate(c['scenes'],1):
        a=du[f"audio/{c['id']}-{i:02d}.wav"]; dur=a+0.9
        x=dict(s); x.update(debut=round(t,3),fin=round(t+dur,3),index=i); tl.append(x); audio.append((f"audio/{c['id']}-{i:02d}.wav",t+0.35)); t+=dur
    tl.append({'vue':'fin','debut':round(t,3),'fin':round(t+dfin+1.2,3),'texte':'Bonne route avec Mondial Code !','index':len(c['scenes'])+1}); audio.append(('audio/fin.wav',t+0.3)); t+=dfin+1.2
    plans.append({'id':c['id'],'titre':c['titre'],'num':n,'nbScenes':len(c['scenes']),'duree':round(t,2),'timeline':tl,'audio':audio})
json.dump(plans,open('plans.json','w'),ensure_ascii=False,indent=1)
print([p['duree'] for p in plans])
