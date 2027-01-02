import { randomInt } from "node:crypto";
import { SUMUHUN_TIERS } from "./rank-system";
export function matchQuestions(tier=1,publicMatch=false) {
  const objects = ["pensil", "buku", "apel", "jeruk", "stiker"];
  return objects.map((o, i) => {
    const n = randomInt(2, 12),
      unit = randomInt(2 + tier, 12 + tier*4),
      m = randomInt(1, n);
    const correct = m * unit;
    const choices = [correct, correct + unit, correct + 1, correct - 1];
    for (let j = 3; j > 0; j--) {
      const k = randomInt(j + 1);
      [choices[j], choices[k]] = [choices[k], choices[j]];
    }
    return {
      tier: SUMUHUN_TIERS[tier-1].name, publicMatch,
      prompt:
        i % 2
          ? "Ada " +
            n +
            " kelompok, masing-masing berisi " +
            unit +
            " " +
            o +
            ". Berapa " +
            o +
            " di " +
            m +
            " kelompok?"
          : "Harga " +
            n +
            " " +
            o +
            " adalah Rp" +
            (n * unit * 1000).toLocaleString("id-ID") +
            ". Berapa ribu rupiah harga " +
            m +
            " " +
            o +
            "?",
      choices,
      key: choices.indexOf(correct),
    };
  });
}
