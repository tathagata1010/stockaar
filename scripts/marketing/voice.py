"""The voice of the videos: "Siddhant", an Indian man made by Maya 2 Native (Apache 2.0). He runs
on a plain CPU and nothing is sent anywhere. His makers describe him as a synthetic persona.

Reads {"dir", "lang": "en" or "hi", "lines": [{"text", "words": [..]}]} from standard input. "words" are the words as
they sound, numbers written out. Writes line-0.wav, line-1.wav ... into dir and prints
[{"seconds", "groups": [[start, end], ..]}], one group a word.

A model like this can drop, add or slur a word. Each line is therefore heard back by a speech
recogniser and spoken again if it does not match, or if he stops in the middle of a phrase. If
no try has the words right the script fails, and the video is made without a voice, which is
never posted.

The model's own engine needs a graphics card. This walks through the same model step by step,
with that engine's sampling rules. Needs MARKETING_VOICE_DIR holding code, maya2 and mimi (see
the marketing workflow).
"""
import difflib
import json
import os
import re
import sys
import time
import unicodedata
import wave

home = os.environ["MARKETING_VOICE_DIR"]
code = os.path.join(home, "code")
sys.path[:0] = [code, os.path.join(code, "scripts")]
import numpy as np
import torch
import torch.nn.functional as F
import torchaudio
from maya3 import guards
from maya3.prompt import NamedSpeakerBuilder, Voice
from scripts import s2_serve_controls as serve
from transformers import MimiModel
from tts.data.packing_v2 import PackerV2
from tts.model.depth_v2 import GROUP_OF_LEVEL, LAYERS, D, H
from tts.model.load_s3 import load_model_for_eval
from tts.tokens import AEOS_CLASS, N_CODES, N_Q

NAME = "Siddhant"
JOB = json.load(sys.stdin)
LANG = JOB.get("lang", "en")
RATE = 24000
TRIES = 4
PAUSE = 0.15  # when he talks smoothly the longest is about 0.13
torch.set_grad_enabled(False)
began = time.time()
model, _ = load_model_for_eval(os.path.join(home, "maya2"), dtype=torch.float32, cfg={"model": {"backbone": os.path.join(home, "maya2", "backbone"), "attn": "sdpa"}},
                               config=os.path.join(code, "configs", "s3_fresh_v1.yaml"), require_anchor=True, verbose=False)
mimi = MimiModel.from_pretrained(os.path.join(home, "mimi")).eval()
packer = PackerV2(model.backbone.tokenizer, model.backbone.token_ids, max_tokens=8192)
prior, longest = serve.load_prior(os.path.join(code, "configs", "text_frames_prior.json")), guards.DurationPrior()
builder = NamedSpeakerBuilder()
depth = model.depth
nobody = depth.spk_memory(torch.zeros(1, 1, 192), "ecapa", null_mask=torch.tensor([True]))
# A single speaker entry gets all of the attention, so what it adds at each layer never changes.
speaker = [c.o(c.kv(nobody).chunk(2, -1)[1]) for c in depth.cross]
if LANG == "hi":
    # A Hindi listener (MIT), which writes down letter by letter what it hears, as the English one does.
    from transformers import Wav2Vec2ForCTC
    ears_hi = Wav2Vec2ForCTC.from_pretrained(os.path.join(home, "ears-hi")).eval()
    spelling = json.load(open(os.path.join(home, "ears-hi", "vocab.json"), encoding="utf-8"))
    # In this model the sign for "nothing said" is the first one, whatever its name says.
    labels, BLANK, FILL = sorted(spelling, key=spelling.get), spelling["<s>"], "\u0905"
    ears = lambda x: (ears_hi((x - x.mean()) / (x.std() + 1e-7)).logits, None)
    HEARS = 16000
    known = {c for c in labels if len(c) == 1 and c != "|"}
    letters = lambda s: "".join(c for c in unicodedata.normalize("NFC", s) if c in known)
    # Sounds that are written in more than one way count as the same.
    fold = lambda s: s.replace("\u093c", "").translate(str.maketrans("\u0901\u0940\u0942\u0908\u090a\u0949\u0911\u0923\u0937", "\u0902\u093f\u0941\u0907\u0909\u093e\u0906\u0928\u0936"))
else:
    bundle = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
    ears, labels, HEARS, BLANK, FILL = bundle.get_model().eval(), bundle.get_labels(), bundle.sample_rate, 0, "A"
    letters = lambda s: re.sub(r"[^A-Z]", "", s.upper())
    fold = lambda s: s
say = lambda s: print(s, file=sys.stderr, flush=True)
say(f"ready in {time.time() - began:.0f} s")


def pick(logits, heat, top):
    logits = logits / heat
    return int(torch.multinomial(logits.masked_fill(logits < logits.topk(top).values[-1], -float("inf")).softmax(-1), 1))


def fine(h, first):
    """The other 31 codes of one moment of sound, each from the ones before it. The model's own
    version starts over for every code; this keeps what it has already worked out."""
    at = depth.level_emb.weight
    x = [depth.in_proj(h)[0] + at[0], depth.code_up(depth.code_lo.weight[first]) + at[1]]
    codes, group, kept = [first], None, []
    for level in range(1, N_Q):
        if GROUP_OF_LEVEL[level] != group:
            group, kept, new = GROUP_OF_LEVEL[level], [], torch.stack(x)[None]
        else:
            new = x[-1][None, None]
        n = new.shape[1]
        for i in range(LAYERS):
            b = depth.groups[group][i]
            q, k, v = (t.view(1, n, H, D // H).transpose(1, 2) for t in b.qkv(b.n1(new)).chunk(3, -1))
            if len(kept) > i:
                k, v = torch.cat([kept[i][0], k], 2), torch.cat([kept[i][1], v], 2)
                kept[i] = (k, v)
            else:
                kept.append((k, v))
            new = new + b.o(F.scaled_dot_product_attention(q, k, v, is_causal=n > 1).transpose(1, 2).reshape(1, n, D))
            new = new + b.f2(F.gelu(b.f1(b.n2(new)))) + speaker[i]
        codes.append(pick(depth.heads[level - 1](depth.norm(new[0, -1])), 0.7, 64))
        if level + 1 < N_Q:
            x.append(depth.code_up(depth.code_lo.weight[level * N_CODES + codes[-1]]) + at[level + 1])
    return torch.tensor(codes)


def make(text, seed):
    torch.manual_seed(seed)
    voice = Voice(NAME, "named", builder=builder, meta={"name": NAME})
    voice.spk_refs = np.zeros((1, 192), np.float32)
    prompt, _ = serve.prompt_from_example(builder.example(packer, voice, text, LANG), model, "cpu", torch.float32, N_Q)
    usual, spare = serve.expected_frames(prior, LANG, len(text))
    least = max(4, int(0.5 * usual))
    most = min(int(2 * (usual + spare) + 40), max(int(usual * 0.5) + 8, longest.cap_frames(text, LANG)))
    h, past = model.backbone(prompt, use_cache=True)
    frames, risk = [], 0.0
    for t in range(most):
        h = h[:, -1]
        logits = model.backbone.cb0_logits(h)[0] / 0.9
        # A sound used in the last second is a little less likely, or he gets stuck on it.
        if frames:
            logits[list({int(f[0]) for f in frames[-12:]})] -= 0.8
        logits[logits < logits.topk(64).values[-1]] = -float("inf")
        p = logits.softmax(-1)
        stop = float(p[AEOS_CLASS])
        if t >= least:
            risk = 1 - (1 - risk) * (1 - stop)
            if int(p.argmax()) == AEOS_CLASS or stop >= 0.35 or risk >= 0.6:
                break
        p[AEOS_CLASS] = 0
        frames.append(fine(h, int(torch.multinomial(p / p.sum(), 1))))
        h, past = model.backbone(model.audio_in.frames(frames[-1][None], N_Q)[None], past_key_values=past, use_cache=True)
    return mimi.decode(torch.stack(frames, -1)[None]).audio_values[0, 0].numpy()


def hear(x):
    """Letter scores for each fiftieth of a second."""
    out, _ = ears(torchaudio.functional.resample(torch.from_numpy(x)[None], RATE, HEARS))
    return torch.log_softmax(out, -1)


def likeness(scores, words):
    """How much of the line a listener would write down, 0 to 1."""
    ids = torch.unique_consecutive(scores[0].argmax(-1))
    heard = letters("".join(labels[i] for i in ids if i != BLANK))
    return difflib.SequenceMatcher(None, fold(heard), fold(letters("".join(words))), autojunk=False).ratio()


def lost(scores, words):
    """The words a listener did not write down at all. Only asked of Hindi, whose listener is the better one."""
    if LANG != "hi":
        return []
    want = [fold(letters(w)) for w in words]
    sure = [False] * len("".join(want))
    for m in difflib.SequenceMatcher(None, fold(letters(written(scores))), "".join(want), autojunk=False).get_matching_blocks():
        sure[m.b:m.b + m.size] = [True] * m.size
    at, out = 0, []
    for w, spelt in zip(words, want):
        if len(spelt) > 1 and sum(sure[at:at + len(spelt)]) < len(spelt) * 0.34:
            out.append(w)
        at += len(spelt)
    return out


def written(scores):
    """The line as the listener wrote it down."""
    return "".join(labels[i] for i in torch.unique_consecutive(scores[0].argmax(-1)) if i != BLANK).replace("|", " ")


def place(scores, words, seconds):
    """When each word starts and ends."""
    spelt = [letters(w) or FILL for w in words]
    ids = torch.tensor([[labels.index(c) for c in "|".join(spelt)]], dtype=torch.int32)
    path, score = torchaudio.functional.forced_align(scores, ids, blank=BLANK)
    spans = torchaudio.functional.merge_tokens(path[0], score[0].exp(), blank=BLANK)
    step, at, out = seconds / scores.shape[1], 0, []
    for w in spelt:
        out.append([max(0.0, spans[at].start * step - 0.03), spans[at + len(w) - 1].end * step + 0.05])
        at += len(w) + 1
    for a, b in zip(out, out[1:]):
        a[1] = min(a[1], b[0])
    return out


def stumble(x, words, text):
    """The longest silence, in seconds, between two words with no comma or full stop between them."""
    said = [w for w in text.split() if letters(w)]
    hop = int(0.01 * RATE)
    quiet = np.abs(x[:len(x) // hop * hop]).reshape(-1, hop).max(1) < 0.03 * np.abs(x).max()
    worst = 0
    for w, a, b in zip(said, words, words[1:]):
        if w[-1] in ",.?!:;\u0964":
            continue
        run = 0
        for q in quiet[int(a[0] * 100):int(b[1] * 100)]:
            run = run + 1 if q else 0
            worst = max(worst, run)
    return worst / 100


def speak(i, line):
    want = len(line["text"]) / 14.5
    best, kept = 0.0, None
    for k in range(TRIES):
        at = time.time()
        x = make(line["text"], 1000 * i + 17 * k + 7)
        scores = hear(x)
        like, seconds = likeness(scores, line["words"]), len(x) / RATE
        best = max(best, like)
        words = place(scores, line["words"], seconds) if scores.shape[1] > 2 * len("|".join(line["words"])) * 0.6 else None
        long = (words[-1][1] - words[0][0]) / want if words else 0
        pause = stumble(x, words, line["text"]) if words else 0
        gone = lost(scores, line["words"])
        say(f"line {i} try {k}: {like:.2f} alike, {long:.2f} of the usual length, stops {pause:.2f} s mid-phrase, {seconds:.1f} s of speech in {time.time() - at:.0f} s")
        say(f"  heard: {written(scores)}{' | not heard: ' + ', '.join(gone) if gone else ''}")
        if words and like >= 0.75 and 0.55 < long < 1.6 and (kept is None or (len(gone), pause) < kept[0]):
            kept = ((len(gone), pause), x, words, k + 1, like)
        # Every word right, and no stop in the middle of a phrase. Otherwise the take that stops least.
        if kept and not kept[0][0] and kept[0][1] <= PAUSE:
            break
    if kept:
        return kept[1:]
    raise SystemExit(f"line {i} came out wrong {TRIES} times (best {best:.2f}): {line['text']}")


def main():
    job, out = JOB, []
    for i, line in enumerate(job["lines"]):
        x, words, tries, like = speak(i, line)
        # Nothing before the first word, and after the last only what still sounds of it.
        start = max(0, int((words[0][0] - 0.06) * RATE))
        end, hop, loud = int(words[-1][1] * RATE), int(0.02 * RATE), np.abs(x).max()
        last = min(len(x), end + int(0.4 * RATE))
        while end < last and np.abs(x[end:end + hop]).max(initial=0) > loud * 0.03:
            end += hop
        x = x[start:min(len(x), end + int(0.05 * RATE))].copy()
        fade = min(len(x), int(0.03 * RATE))
        x[-fade:] *= np.linspace(1, 0, fade)
        x *= 0.9 / max(1e-6, np.abs(x).max())
        with wave.open(os.path.join(job["dir"], f"line-{i}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes((x * 32767).astype("<i2").tobytes())
        off = start / RATE
        out.append({"seconds": round(len(x) / RATE, 3), "tries": tries, "like": round(like, 2), "groups": [[round(max(0, a - off), 3), round(b - off, 3)] for a, b in words]})
    print(json.dumps(out))


if __name__ == "__main__":
    main()
