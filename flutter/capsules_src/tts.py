import json, wave, sys, os
from piper import PiperVoice
from piper.config import SynthesisConfig
v = PiperVoice.load('/home/user/work/voix/m/fr-siwis-medium.onnx')
cfg = SynthesisConfig(length_scale=1.08)
d = json.load(open('scripts.json'))
os.makedirs('audio', exist_ok=True)
out = {}
for c in d:
    intro = f"{c['titre']}."
    items = [('00', intro)] + [(f'{i+1:02d}', s['texte']) for i, s in enumerate(c['scenes'])]
    for k, txt in items:
        p = f"audio/{c['id']}-{k}.wav"
        with wave.open(p, 'wb') as w:
            v.synthesize_wav(txt.replace('’', "'"), w, syn_config=cfg)
        with wave.open(p) as w:
            out[p] = w.getnframes() / w.getframerate()
json.dump(out, open('audio/durees.json', 'w'), indent=1)
print(len(out), round(sum(out.values())), 's')
