"""A second pair of ears for Siddhant's clips, which had no part in choosing them.

    python scripts/voice/listen.py <part.json> <folder with the clips>

Writes down what it hears in every clip (Whisper, on the machine itself) and holds it against the
sentence. Writes heard.json: for each clip the sentence, what was heard, how alike the two are, and
whether every number is the same. It only reports; it never removes a clip.
"""
import difflib
import json
import os
import re
import subprocess
import sys

import numpy as np

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
ORDER = {"first": "one", "second": "two", "third": "three", "fifth": "five", "eighth": "eight", "ninth": "nine", "twelfth": "twelve", "twentieth": "twenty", "thirtieth": "thirty"}
NUMBERS = {*ONES, *TENS[2:], "hundred", "thousand", "lakh", "crore", "million", "billion", "point"}


def words_of(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        return TENS[n // 10] + (" " + ONES[n % 10] if n % 10 else "")
    for size, name in ((10**7, "crore"), (10**5, "lakh"), (1000, "thousand"), (100, "hundred")):
        if n >= size:
            return f"{words_of(n // size)} {name}" + (f" {words_of(n % size)}" if n % size else "")


def number(m):
    whole, _, part = m.group(0).replace(",", "").partition(".")
    year = re.fullmatch(r"(?:19|20)\d\d", m.group(0)) and not part and int(whole) >= 2010
    said = f"twenty {words_of(int(whole) % 100)}" if year else words_of(int(whole)) if len(whole) < 12 else whole
    return f" {said}" + (" point " + " ".join(ONES[int(c)] for c in part) if part else "") + " "


def plain(s):
    """The same words however they were written: 8,500 or eight thousand five hundred, % or percent."""
    s = re.sub(r"(\d)(?:st|nd|rd|th)\b", r"\1", s.lower().replace("%", " percent ").replace("&", " and ").replace("₹", " "))
    s = re.sub(r"\d[\d,]*(?:\.\d+)?", number, s).replace("per cent", "percent")
    s = re.sub(r"\btwo thousand (?:and )?(?=twenty\b)", "twenty ", re.sub(r"\s+", " ", s))  # a year, said either way
    out = []
    for w in re.findall(r"[a-z]+", re.sub(r"['’]", "", s)):
        w = ORDER.get(w) or (w[:-2] if w.endswith("th") and w[:-2] in NUMBERS else w)
        out.append({"lakhs": "lakh", "crores": "crore"}.get(w, w))
    return out


def compare(want, heard):
    a, b = plain(want), plain(heard)
    figures = [[w for w in x if w in NUMBERS] for x in (a, b)]
    return round(difflib.SequenceMatcher(None, "".join(a), "".join(b), autojunk=False).ratio(), 2), figures[0] == figures[1]


def sound(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", "16000", "-ac", "1", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def main():
    from faster_whisper import WhisperModel

    part, folder = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2]
    ears, heard = WhisperModel(sys.argv[3], device="cpu", compute_type="int8"), {}
    for line in part:
        clip = os.path.join(folder, f"{line['id']}.mp3")
        if not os.path.exists(clip):
            continue
        text = " ".join(s.text.strip() for s in ears.transcribe(sound(clip), language="en", beam_size=5, condition_on_previous_text=False)[0])
        like, figures = compare(line["text"], text)
        heard[line["id"]] = {"line": line["line"], "heard": text, "like": like, "figures": figures}
        if like < 0.85 or not figures:
            print(f"{like:.2f} {'' if figures else 'FIGURE '} {line['line']}  >  {text}", flush=True)
    json.dump(heard, open(os.path.join(folder, "heard.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(heard)} heard again, {sum(h['like'] >= 0.85 and h['figures'] for h in heard.values())} just as written", flush=True)


if __name__ == "__main__":
    main()
