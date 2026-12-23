export const TIERS = [
  { name: "Silver", min: 0, perk: "1 pt per ₹100" },
  { name: "Gold", min: 1000, perk: "1.25× points, priority booking" },
  { name: "Platinum", min: 3000, perk: "1.5× points, free consult every quarter" },
]

export function tierFor(points: number) {
  const tier = TIERS.findLast((t) => points >= t.min) ?? TIERS[0]
  return { tier, next: TIERS[TIERS.indexOf(tier) + 1] }
}
