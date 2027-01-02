// src/lib/study/rank-system.ts
export type TierDefinition = {
  tierNumber: number;
  name: string;
  minXp: number;
  maxXp: number;
  accentClass: string;
  badgeBgClass: string;
};

export type ComputedRankInfo = {
  tierNumber: number;
  tierName: string;
  roman: "I" | "II" | "III" | "IV";
  fullRankLabel: string;
  xp: number;
  tierMinXp: number;
  tierMaxXp: number;
  subDivisionMinXp: number;
  subDivisionMaxXp: number;
  progressInSubRankPct: number;
  xpToNextSubRank: number;
  accentClass: string;
  badgeBgClass: string;
};

export const SUMUHUN_TIERS: TierDefinition[] = [
  {
    tierNumber: 1,
    name: "Beginner",
    minXp: 0,
    maxXp: 10000,
    accentClass: "text-slate-700",
    badgeBgClass: "bg-slate-100 border-slate-300",
  },
  {
    tierNumber: 2,
    name: "Learner",
    minXp: 10000,
    maxXp: 20000,
    accentClass: "text-[#0B5DAB]",
    badgeBgClass: "bg-[#0B5DAB]/10 border-[#0B5DAB]/30",
  },
  // Tier 3 selisih 15.000 (20.000 -> 35.000)
  {
    tierNumber: 3,
    name: "Explorer",
    minXp: 20000,
    maxXp: 35000,
    accentClass: "text-cyan-700",
    badgeBgClass: "bg-cyan-50 border-cyan-300",
  },
  {
    tierNumber: 4,
    name: "Achiever",
    minXp: 35000,
    maxXp: 45000,
    accentClass: "text-emerald-700",
    badgeBgClass: "bg-emerald-50 border-emerald-300",
  },
  {
    tierNumber: 5,
    name: "Scholar",
    minXp: 45000,
    maxXp: 55000,
    accentClass: "text-teal-700",
    badgeBgClass: "bg-teal-50 border-teal-300",
  },
  {
    tierNumber: 6,
    name: "Expert",
    minXp: 55000,
    maxXp: 65000,
    accentClass: "text-indigo-700",
    badgeBgClass: "bg-indigo-50 border-indigo-300",
  },
  {
    tierNumber: 7,
    name: "Master",
    minXp: 65000,
    maxXp: 75000,
    accentClass: "text-purple-700",
    badgeBgClass: "bg-purple-50 border-purple-300",
  },
  {
    tierNumber: 8,
    name: "Grandmaster",
    minXp: 75000,
    maxXp: 85000,
    accentClass: "text-fuchsia-700",
    badgeBgClass: "bg-fuchsia-50 border-fuchsia-300",
  },
  {
    tierNumber: 9,
    name: "Genius",
    minXp: 85000,
    maxXp: 95000,
    accentClass: "text-amber-700",
    badgeBgClass: "bg-amber-50 border-amber-300",
  },
  {
    tierNumber: 10,
    name: "Legend",
    minXp: 95000,
    maxXp: 105000,
    accentClass: "text-[#FF7A18]",
    badgeBgClass: "bg-[#FF7A18]/10 border-[#FF7A18]/40",
  },
];

const ROMANS: Array<"I" | "II" | "III" | "IV"> = ["I", "II", "III", "IV"];

export function computeRankFromXp(rawXp: number): ComputedRankInfo {
  const xp = Math.max(0, Math.floor(Number.isFinite(rawXp) ? rawXp : 0));

  let tier = SUMUHUN_TIERS[0];
  for (const t of SUMUHUN_TIERS) {
    if (xp >= t.minXp) {
      tier = t;
    }
  }

  const tierSpan = Math.max(1, tier.maxXp - tier.minXp);
  const clampedInTier = Math.min(tier.maxXp, Math.max(tier.minXp, xp));
  const offsetInTier = clampedInTier - tier.minXp;
  const subStep = tierSpan / 4;

  const subIndex = Math.min(3, Math.floor(offsetInTier / subStep));
  const roman = ROMANS[subIndex];

  const subDivisionMinXp = Math.round(tier.minXp + subIndex * subStep);
  const subDivisionMaxXp =
    subIndex === 3
      ? tier.maxXp
      : Math.round(tier.minXp + (subIndex + 1) * subStep);

  const subSpan = Math.max(1, subDivisionMaxXp - subDivisionMinXp);
  const progressInSubRankPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(((clampedInTier - subDivisionMinXp) / subSpan) * 100)
    )
  );
  const xpToNextSubRank = Math.max(0, subDivisionMaxXp - clampedInTier);

  return {
    tierNumber: tier.tierNumber,
    tierName: tier.name,
    roman,
    fullRankLabel: `${tier.name} ${roman}`,
    xp,
    tierMinXp: tier.minXp,
    tierMaxXp: tier.maxXp,
    subDivisionMinXp,
    subDivisionMaxXp,
    progressInSubRankPct,
    xpToNextSubRank,
    accentClass: tier.accentClass,
    badgeBgClass: tier.badgeBgClass,
  };
}