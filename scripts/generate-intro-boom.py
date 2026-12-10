"""Original Golden Rama cinematic impact. No sampled or third-party recordings.
Rebuild: python3 scripts/generate-intro-boom.py /tmp/golden-rama-intro.wav
Then: afconvert -f m4af -d aac -b 192000 input.wav assets/audio/golden-rama-intro-boom.m4a
The 1.75-second lead-in matches the logo animation; the impact has mono-safe bass.
"""
import math, random, struct, sys, wave
from pathlib import Path
rate = 44100
lead, tail = 1.75, 2.8
rng = random.Random(440)
noise = [rng.uniform(-1, 1) for _ in range(round(tail * rate))]
def lowpass(values, hz):
    alpha = 1 - math.exp(-2 * math.pi * hz / rate)
    out, state = [], 0.0
    for value in values:
        state += alpha * (value-state)
        out.append(state)
    return out
low, body, air = lowpass(noise, 95), lowpass(noise, 1000), lowpass(noise, 6500)
phase, samples = 0.0, []
for i in range(len(noise)):
    t = i / rate
    phase += 2 * math.pi * (43 + 66 * math.exp(-t * 12)) / rate
    bass = (math.sin(phase) + .32 * math.sin(2 * phase) + .15 * math.sin(3 * phase)) * math.exp(-t * 2.1)
    crack = air[i] * math.exp(-t * 24) * 1.6
    blast = body[i] * math.exp(-t * 4.5) * 2.8
    rumble = low[i] * 7 * math.exp(-t * 1.9) * (1 + .2 * math.sin(2*math.pi*7*t))
    attack = min(1, t/.002)
    fade = min(1, (tail-t)/.3)
    samples.append(math.tanh((bass * .8 + crack + blast + rumble * .65) * 1.2) * attack * fade)
# A few diffuse echoes retain the impact while adding a broad, decaying tail.
stereo = []
for i, dry in enumerate(samples):
    channels = []
    for spread in (0, 37):
        wet = sum(samples[i-delay] * gain if i >= delay else 0 for delay,gain in [(round(.083*rate)+spread,.18),(round(.151*rate)+spread,.12),(round(.263*rate)+spread,.08)])
        channels.append(dry + wet)
    stereo.append(channels)
peak = max(abs(x) for pair in stereo for x in pair)
scale = 10**(-3/20)/peak
frames = b'\0\0\0\0' * round(lead*rate) + b''.join(struct.pack('<hh',*(round(x*scale*32767) for x in pair)) for pair in stereo)
path = Path(sys.argv[1]); path.parent.mkdir(parents=True,exist_ok=True)
with wave.open(str(path),'wb') as wav:
    wav.setnchannels(2);wav.setsampwidth(2);wav.setframerate(rate);wav.writeframes(frames)
print(f'{path}: {lead+tail:.2f}s, stereo, peak -3dBFS; impact at {lead}s')
