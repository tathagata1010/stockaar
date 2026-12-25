"""The livelier voice: Chatterbox (MIT, runs on a plain CPU, nothing is sent anywhere).

Reads {"ref", "dir", "lines": [{"text", "words": [..]}]} from standard input. "ref" is a
recording it takes the voice from; ours is made by Kokoro, so no real person is copied.
"words" are the words as they sound, numbers written out. Writes line-0.wav, line-1.wav ...
into dir and prints [{"seconds", "groups": [[start, end], ..]}], one group a word.

A model like this can drop, add or slur a word. Each line is therefore heard back by a
speech recogniser and spoken again if it does not match; if it still does not after a few
tries the script fails, and the caller uses the plain voice for the whole video.
Needs MARKETING_LIVE_DIR with the model's files (see the marketing workflow).
"""
import difflib
import json
import os
import re
import sys
import wave

import numpy as np
import torch
import torchaudio
from chatterbox.tts import ChatterboxTTS

TRIES = 4
job = json.load(sys.stdin)
model = ChatterboxTTS.from_local(os.environ["MARKETING_LIVE_DIR"], "cpu")
model.prepare_conditionals(job["ref"], exaggeration=0.55)
bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
ears, labels, rate = bundle.get_model().eval(), bundle.get_labels(), model.sr
letters = lambda s: re.sub(r"[^A-Z]", "", s.upper())


def hear(x):
    """Letter scores for each fiftieth of a second."""
    with torch.inference_mode():
        out, _ = ears(torchaudio.functional.resample(torch.from_numpy(x)[None], rate, bundle.sample_rate))
    return torch.log_softmax(out, -1)


def likeness(scores, words):
    """How much of the line a listener would write down, 0 to 1."""
    ids = torch.unique_consecutive(scores[0].argmax(-1))
    heard = letters("".join(labels[i] for i in ids if i != 0))
    return difflib.SequenceMatcher(None, heard, letters("".join(words)), autojunk=False).ratio()


def place(scores, words, seconds):
    """When each word starts and ends."""
    spelt = [letters(w) or "A" for w in words]
    ids = torch.tensor([[labels.index(c) for c in "|".join(spelt)]], dtype=torch.int32)
    path, score = torchaudio.functional.forced_align(scores, ids, blank=0)
    spans = torchaudio.functional.merge_tokens(path[0], score[0].exp())
    step, at, out = seconds / scores.shape[1], 0, []
    for w in spelt:
        out.append([max(0.0, spans[at].start * step - 0.03), spans[at + len(w) - 1].end * step + 0.05])
        at += len(w) + 1
    for a, b in zip(out, out[1:]):
        a[1] = min(a[1], b[0])
    return out


def speak(i, line):
    want = len(line["text"]) / 14.5
    best = 0.0
    for k in range(TRIES):
        torch.manual_seed(1000 * i + 17 * k + 7)
        x = model.generate(line["text"], exaggeration=0.55, cfg_weight=0.45, temperature=0.75).squeeze(0).numpy().astype(np.float32)
        scores = hear(x)
        like, seconds = likeness(scores, line["words"]), len(x) / rate
        best = max(best, like)
        words = place(scores, line["words"], seconds) if scores.shape[1] > 2 * len("|".join(line["words"])) * 0.6 else None
        long = (words[-1][1] - words[0][0]) / want if words else 0
        print(f"line {i} try {k}: {like:.2f} alike, {long:.2f} of the usual length", file=sys.stderr, flush=True)
        if words and like >= 0.75 and 0.55 < long < 1.6:
            return x, words, k + 1, like
    raise SystemExit(f"line {i} came out wrong {TRIES} times (best {best:.2f}): {line['text']}")


out = []
for i, line in enumerate(job["lines"]):
    x, words, tries, like = speak(i, line)
    # Nothing before the first word, and after the last only what still sounds of it.
    start = max(0, int((words[0][0] - 0.06) * rate))
    end, hop, loud = int(words[-1][1] * rate), int(0.02 * rate), np.abs(x).max()
    last = min(len(x), end + int(0.4 * rate))
    while end < last and np.abs(x[end:end + hop]).max(initial=0) > loud * 0.03:
        end += hop
    x = x[start:min(len(x), end + int(0.05 * rate))].copy()
    fade = min(len(x), int(0.03 * rate))
    x[-fade:] *= np.linspace(1, 0, fade)
    x *= 0.9 / max(1e-6, np.abs(x).max())
    with wave.open(os.path.join(job["dir"], f"line-{i}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    off = start / rate
    out.append({"seconds": round(len(x) / rate, 3), "tries": tries, "like": round(like, 2), "groups": [[round(max(0, a - off), 3), round(b - off, 3)] for a, b in words]})
print(json.dumps(out))
