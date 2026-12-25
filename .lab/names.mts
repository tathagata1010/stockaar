// Test only: ways of spelling the name so that both voices say it right.
import fs from "node:fs";
const { speak } = await import("../lib/marketing/voice");
for (const voice of ["hf_alpha", "hm_omega"]) {
  const dir = `lab-out/${voice}`; fs.mkdirSync(dir, { recursive: true });
  const names = ["Bazaar dots", "Bazar dots", "Baazaar dots", "Buzzaar dots", "Bah zaar dots", "Bazaar-dots"];
  const s = speak(names.map((n) => `See how every stock did, on one map. Free on ${n}!`), { voice, dir, log: console.log });
  s.forEach((x, i) => fs.renameSync(x.wav!, `${dir}/${i}-${names[i].replace(/ /g, "_")}.wav`));
}
