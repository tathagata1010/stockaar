"""Speaks lines of text with Kokoro (Apache 2.0, runs on a plain CPU, nothing is sent anywhere).

Reads {"voice", "speed", "lines": [..], "dir"} from standard input, writes line-0.wav,
line-1.wav ... into dir and prints [{"seconds", "groups": [[start, end], ..]}], one entry a
line; a group is one spoken word. A voice can be a blend: "hf_alpha*0.5+af_heart*0.5". Needs kokoro-onnx, and MARKETING_VOICE_DIR holding
kokoro-v1.0.fp16.onnx and voices-v1.0.bin (see the marketing workflow).
"""
import json
import os
import sys
import wave

import numpy as np
from kokoro_onnx import Kokoro

job = json.load(sys.stdin)
home = os.environ["MARKETING_VOICE_DIR"]
kokoro = Kokoro(os.path.join(home, "kokoro-v1.0.fp16.onnx"), os.path.join(home, "voices-v1.0.bin"))
blend = [part.split("*") for part in job["voice"].split("+")]
voice = job["voice"] if len(blend) == 1 else sum(kokoro.get_voice_style(name) * float(share) for name, share in blend)
out = []
for i, text in enumerate(job["lines"]):
    samples, rate, timings = kokoro.create_timed(text, voice=voice, speed=job.get("speed", 1.0), lang="en-us")
    groups, start, end = [], None, 0.0
    for t in [*timings, None]:
        if t is not None and t.phoneme.strip():
            start = t.start if start is None else start
            end = t.end
        elif start is not None:
            groups.append([round(start, 3), round(end, 3)])
            start = None
    with wave.open(os.path.join(job["dir"], f"line-{i}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
    out.append({"seconds": round(len(samples) / rate, 3), "groups": groups})
print(json.dumps(out))
