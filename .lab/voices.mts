// Test only: the same lines in several voices, to choose from by ear.
import fs from "node:fs";
const { speak, mixVoice } = await import("../lib/marketing/voice");
const lines = ["Twelve tabs open to check one stock? Try one page!", "Here is TCS. Price, size and value, right at the top.", "Is it growing? Is the profit real? Is the price high?", "Pick a company, and see for yourself. Free!"];
for (const voice of ["hf_alpha", "hf_beta", "hm_omega", "hm_psi", "af_heart", "af_bella", "am_michael", "am_puck"]) for (const speed of [1.05, 1.18]) {
  const dir = `lab-out/.v`; fs.mkdirSync(dir, { recursive: true });
  const s = speak(lines, { voice, dir, speed, log: console.log });
  let at = 0; const parts = s.map((x) => { const p = { wav: x.wav, at }; at += x.seconds + 0.12; return p; });
  console.log(voice, speed, at.toFixed(1), mixVoice(parts, at, `lab-out/voice-${voice}-${speed}.wav`));
}
fs.rmSync("lab-out/.v", { recursive: true, force: true });
