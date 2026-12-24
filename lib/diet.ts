import type { DietChart } from "@/lib/types"

export const DIET_TITLES = ["Clear Skin Diet Plan", "Hair Growth Nutrition Plan", "Anti-inflammatory Diet", "Glow Diet – 4 Weeks"]
export const DIET_GOALS = ["Reduce acne flare-ups", "Support hair regrowth", "Improve skin texture", "Reduce inflammation"]

/** The clinic's general plan; each meal's `time` is "HH:mm · name". */
export const STANDARD_MEALS: DietChart["meals"] = [
  { time: "07:30 · Early morning", items: "Warm water with lemon, 5 soaked almonds, 2 walnuts" },
  { time: "09:00 · Breakfast", items: "Vegetable poha or moong dal chilla, 1 bowl curd, seasonal fruit" },
  { time: "11:30 · Mid-morning", items: "Coconut water or amla juice, handful of pumpkin seeds" },
  { time: "13:30 · Lunch", items: "2 multigrain rotis, dal, green sabzi, salad, buttermilk" },
  { time: "17:00 · Evening", items: "Green tea, roasted chana or sprouts chaat" },
  { time: "20:00 · Dinner", items: "Grilled paneer/fish, quinoa or brown rice, sautéed vegetables" },
]
