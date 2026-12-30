"""Records Siddhant's sentences for the website.

    python scripts/voice/record.py <part.json> <folder for the clips> <minutes> [run number]

The part is a list of {"id", "text", "words", "name"} written by plan.mts, the most useful first.
Each sentence is made by the same model and the same man as in the videos
(scripts/marketing/voice.py), heard back by a speech recogniser and spoken again when it does not
match. One that never comes out right is left out and tried again on the next run, which begins
from other sounds (that is what the run number is for). Writes <id>.mp3
for each sentence and list.json with how long each one lasts, in tenths of a second.

Needs MARKETING_VOICE_DIR, as the videos do, and ffmpeg.
"""
import difflib
import json
import os
import subprocess
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "marketing"))
import numpy as np
import torch
import voice

RATE, TRIES, AT_MOST = voice.RATE, 4, 12  # it goes on past four only while there is nothing to keep
RUN = int(sys.argv[4]) if len(sys.argv) > 4 else 0
LOUD = 0.11  # every sentence is as loud as the last
# Close enough to be mistaken for each other, in a sentence that is about a number.
ALIKE = {a: b for x, y in (("thirteen", "thirty"), ("fourteen", "forty"), ("fifteen", "fifty"), ("sixteen", "sixty"), ("seventeen", "seventy"), ("eighteen", "eighty"), ("nineteen", "ninety")) for a, b in ((x, y), (y, x))}
CARRIER = "THISISTHESTORYOF"


def cost(scores, words):
    """How badly the sound fits these words: lower is better."""
    ids = torch.tensor([[voice.labels.index(c) for c in "|".join(voice.letters(w) or "A" for w in words)]])
    return float(torch.nn.functional.ctc_loss(scores.transpose(0, 1), ids, torch.tensor([scores.shape[1]]), torch.tensor([ids.shape[1]]), blank=0, reduction="sum"))


def right_numbers(scores, words):
    """Whether "fifteen" sounds more like fifteen than like fifty."""
    for i, w in enumerate(words):
        other = ALIKE.get(w.lower())
        if other and cost(scores, words[:i] + [other] + words[i + 1:]) <= cost(scores, words):
            return False
    return True


def name_heard(scores, words):
    """How much of the company's name a listener would write down. The words before it are always the same."""
    ids = torch.unique_consecutive(scores[0].argmax(-1))
    heard = voice.letters("".join(voice.labels[i] for i in ids if i != 0))
    name = voice.letters("".join(words))[len(CARRIER):]
    return difflib.SequenceMatcher(None, heard[-(len(name) + 3):], name, autojunk=False).ratio()


def take(line):
    """The best of a few tries, or None. Sound, where each word is, how well it was heard, tries."""
    text, words, best = line["text"], line["words"], None
    want, seed = len(text) / 14.5, (int(line["id"], 36) + 7919 * RUN) % 2**31
    for k in range(AT_MOST):
        if k >= TRIES and best:
            break
        x = voice.make(text, seed + 17 * k)
        scores = voice.hear(x)
        if scores.shape[1] <= 1.2 * len("|".join(words)):
            continue
        like, seconds = voice.likeness(scores, words), len(x) / RATE
        spots = voice.place(scores, words, seconds)
        long, pause = (spots[-1][1] - spots[0][0]) / want, voice.stumble(x, spots, text)
        # The recogniser knows few Indian names, so a name is allowed to be spelt a little differently.
        fits = (name_heard(scores, words) if line.get("name") else 1.0)
        good = like >= 0.9 and fits >= 0.75 and pause <= voice.PAUSE
        if like < (0.7 if line.get("name") else 0.8) or fits < 0.45 or not 0.55 < long < 1.7 or not right_numbers(scores, words):
            continue
        rank = like + 0.5 * fits - max(0, pause - voice.PAUSE)
        if best is None or rank > best[0]:
            best = (rank, x, spots, min(like, fits), k + 1)
        if good:
            break
    return best and best[1:]


def tidy(x, spots):
    """Nothing before the first word or after the sound of the last, and always as loud."""
    start, end, hop, top = max(0, int((spots[0][0] - 0.06) * RATE)), int(spots[-1][1] * RATE), int(0.02 * RATE), np.abs(x).max()
    last = min(len(x), end + int(0.4 * RATE))
    while end < last and np.abs(x[end:end + hop]).max(initial=0) > top * 0.03:
        end += hop
    x = x[start:min(len(x), end + int(0.05 * RATE))].copy()
    for n, slope in ((int(0.01 * RATE), slice(None)), (int(0.03 * RATE), slice(None, None, -1))):
        n = min(n, len(x))
        ramp = np.linspace(0, 1, n)[slope]
        if slope.step == -1:
            x[-n:] *= ramp
        else:
            x[:n] *= ramp
    frames = x[:len(x) // hop * hop].reshape(-1, hop)
    level = np.sqrt((frames ** 2).mean(1))
    spoken = level[level > level.max() * 0.1]
    return x * min(LOUD / max(1e-6, float(np.sqrt((spoken ** 2).mean()))), 0.97 / max(1e-6, float(np.abs(x).max())))


def save(x, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "40k", "-map_metadata", "-1", path],
                   input=(x * 32767).astype("<i2").tobytes(), check=True)


def main():
    part, out, minutes = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2], float(sys.argv[3])
    os.makedirs(out, exist_ok=True)
    began, done, wrong, speech = time.time(), {}, [], 0.0
    for i, line in enumerate(part):
        if time.time() - began > minutes * 60:
            break
        try:
            made = take(line)
        except (RuntimeError, ValueError, IndexError) as e:  # one odd sentence should not lose the rest
            print(f"  {type(e).__name__}: {str(e)[:200]}", flush=True)
            made = None
        if not made:
            wrong.append(line["line"])
            print(f"{i + 1}/{len(part)} NOT RIGHT  {line['line']}", flush=True)
            continue
        x, spots, like, tries = made
        x = tidy(x, spots)
        save(x, os.path.join(out, f"{line['id']}.mp3"))
        done[line["id"]] = max(1, round(len(x) / RATE * 10))
        speech += len(x) / RATE
        print(f"{i + 1}/{len(part)} {like:.2f} try {tries} {len(x) / RATE:.1f}s  {line['line']}", flush=True)
        json.dump(done, open(os.path.join(out, "list.json"), "w"))  # so that a machine cut off keeps what it has
    json.dump(done, open(os.path.join(out, "list.json"), "w"))
    json.dump(wrong, open(os.path.join(out, "wrong.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(done)} recorded, {len(wrong)} came out wrong, {len(part) - len(done) - len(wrong)} left for next time; {speech / 60:.1f} minutes of speech in {(time.time() - began) / 60:.0f}", flush=True)


if __name__ == "__main__":
    main()
