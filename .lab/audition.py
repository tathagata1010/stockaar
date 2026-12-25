# Test only: blended Kokoro voices, and Chatterbox (MIT) speaking with a voice made by Kokoro.
import os, sys, time, wave
import numpy as np
LINES = ["Twelve tabs open to check one stock? Try one page!", "Here is TCS. Price, size and value, right at the top.", "Is it growing? Is the profit real? Is the price high?", "Pick a company, and see for yourself. Free!"]
os.makedirs("lab-out", exist_ok=True)
def save(name, parts, rate):
    gap = np.zeros(int(rate * 0.12), dtype=np.float32)
    x = np.concatenate([p for s in parts for p in (np.asarray(s, dtype=np.float32).reshape(-1), gap)])
    x = x / max(1e-6, np.abs(x).max()) * 0.9
    with wave.open(f"lab-out/{name}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((x * 32767).astype("<i2").tobytes())
    return len(x) / rate
if sys.argv[1] == "kokoro":
    from kokoro_onnx import Kokoro
    h = os.environ["MARKETING_VOICE_DIR"]; k = Kokoro(f"{h}/kokoro-v1.0.fp16.onnx", f"{h}/voices-v1.0.bin")
    v = k.get_voice_style
    mixes = {"alpha50heart50": v("hf_alpha") * .5 + v("af_heart") * .5, "alpha30heart70": v("hf_alpha") * .3 + v("af_heart") * .7, "beta40bella60": v("hf_beta") * .4 + v("af_bella") * .6, "omega50puck50": v("hm_omega") * .5 + v("am_puck") * .5, "psi30fenrir70": v("hm_psi") * .3 + v("am_fenrir") * .7, "heart": v("af_heart"), "puck": v("am_puck")}
    for n, m in mixes.items():
        for s in (1.12, 1.2):
            print(n, s, round(save(f"k-{n}-{s}", [k.create(t, voice=m, speed=s, lang="en-us")[0] for t in LINES], 24000), 1), flush=True)
    long = "Every company has a story, and most of it is hidden in long reports. I like to look at sales first, then at profit, and then I ask what the managers said on their last call. It takes a minute, and it is quite fun once you begin."
    for n in ("alpha50heart50", "omega50puck50"):
        save(f"ref-{n}", [k.create(long, voice=mixes[n], speed=1.05, lang="en-us")[0]], 24000)
else:
    import torch
    torch.manual_seed(7)
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu")
    for ref in (None, "alpha50heart50", "omega50puck50"):
        for ex, cfg in ((0.5, 0.5), (0.8, 0.35)):
            t = time.time()
            out = [m.generate(l, exaggeration=ex, cfg_weight=cfg, **({"audio_prompt_path": f"lab-out/ref-{ref}.wav"} if ref else {})).squeeze(0).numpy() for l in LINES]
            print("chatterbox", ref, ex, round(save(f"c-{ref or 'own'}-{ex}", out, m.sr), 1), "s of speech, made in", round(time.time() - t), "s", flush=True)
