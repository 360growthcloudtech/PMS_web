import { BadgeCheck, CalendarDays, Clock, HeartHandshake, House, Leaf, Lock, ShieldCheck, Sparkles, Star, Stethoscope, User, type LucideIcon } from "lucide-react"

/** Icons that can be picked for a promise. */
export const PROMISE_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  doctor: { label: "Doctor", icon: Stethoscope },
  shield: { label: "Safe", icon: ShieldCheck },
  badge: { label: "Certified", icon: BadgeCheck },
  heart: { label: "Care", icon: HeartHandshake },
  sparkles: { label: "Glow", icon: Sparkles },
  clock: { label: "Time", icon: Clock },
  star: { label: "Rating", icon: Star },
  leaf: { label: "Natural", icon: Leaf },
  lock: { label: "Private", icon: Lock },
}

export const APP_ICONS: Record<string, LucideIcon> = {
  ...Object.fromEntries(Object.entries(PROMISE_ICONS).map(([key, { icon }]) => [key, icon])),
  home: House,
  services: Sparkles,
  book: CalendarDays,
  profile: User,
}
