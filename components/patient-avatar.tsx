import { Crown } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

const BACKDROPS = ["#cfe3f5", "#d3ecdf", "#f6dfd3", "#e2dcf3", "#f7e8c3", "#f5d7df", "#cdeaea"]
const SKINS = [["#f2c9a5", "#dfae86"], ["#e3ad82", "#cc9468"], ["#c98d62", "#b0764d"], ["#a86f49", "#8f5b39"]]
const HAIR = ["#1f1a1c", "#2d2020", "#3c2920", "#4b3024"]
const GREY = ["#8d8f96", "#a9abb1"]
const TOPS = ["#2f6db5", "#3b8f86", "#c26a5a", "#6c5fa8", "#c98f2f", "#475a75", "#b4557d"]

/** Stand-in portrait, always the same for the same patient, used until a real photo is on file. */
function Portrait({ patient }: { patient: Patient }) {
  let h = 7
  for (const c of patient.uhid + patient.name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const pick = <T,>(list: T[], shift: number) => list[(h >>> shift) % list.length]
  const [skin, shade] = pick(SKINS, 3)
  const hair = patient.age >= 55 ? pick(GREY, 5) : pick(HAIR, 5)
  const long = patient.gender === "Female" || (patient.gender === "Other" && h % 2 === 0)
  const style = (h >>> 9) % 3
  const glasses = (h >>> 12) % 4 === 0

  return (
    <svg viewBox="0 0 64 64" className="size-full" aria-hidden>
      <rect width="64" height="64" fill={pick(BACKDROPS, 1)} />
      {long && style === 0 && <path d="M15 32c0-13 7-21 17-21s17 8 17 21v15c0 4-3 6-6 6H21c-3 0-6-2-6-6z" fill={hair} />}
      {long && style === 1 && <path d="M17 30c0-12 6-19 15-19s15 7 15 19v7c0 4-3 6-6 6H23c-3 0-6-2-6-6z" fill={hair} />}
      {long && style === 2 && <circle cx="32" cy="10" r="6.5" fill={hair} />}
      <path d="M9 66c0-13 9-18 23-18s23 5 23 18z" fill={pick(TOPS, 7)} />
      <path d="M26.5 38h11v10.5a5.5 5.5 0 0 1-11 0z" fill={shade} />
      <circle cx="20.8" cy="31" r="2.6" fill={shade} />
      <circle cx="43.2" cy="31" r="2.6" fill={shade} />
      <ellipse cx="32" cy="29.5" rx="11.5" ry="13.5" fill={skin} />
      {!long && style === 1 && <path d="M20.5 30c1 9 5 14.5 11.5 14.5S42.5 39 43.5 30c-2 4-5 5.5-11.5 5.5S22.5 34 20.5 30z" fill={hair} />}
      {long ? (
        <path d="M19.5 31C19 19 24 12.5 32 12.5S45 19 44.5 31c-4-2-7.5-5.5-9.5-10-3 5-8.5 9-15.5 10z" fill={hair} />
      ) : (
        <path d="M20 29c-2-11 4-17.5 12.5-17.5C41 11.5 46 18 44 29c-1-3.5-2-6-4-8-5 1.2-11 1-15.5-1-2.3 2.3-3.5 5-4.5 9z" fill={hair} />
      )}
      <circle cx="27.5" cy="30.5" r="1.4" fill="#2a2224" />
      <circle cx="36.5" cy="30.5" r="1.4" fill="#2a2224" />
      {glasses && (
        <g fill="none" stroke="#39404d" strokeWidth="1.1">
          <circle cx="27.5" cy="30.5" r="3.7" />
          <circle cx="36.5" cy="30.5" r="3.7" />
          <path d="M31.2 30.5h1.6" />
        </g>
      )}
      <path d="M28.5 37.5c2 1.9 5 1.9 7 0" fill="none" stroke={!long && style === 1 ? "#f4e3d6" : "#8c4a3c"} strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

/** VIP patients (group "VIP" on their profile) get a gold ring and a tag on the picture. */
export function PatientAvatar({ patient, className }: { patient: Patient; className?: string }) {
  const vip = patient.tags.includes("VIP")
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar className={cn("size-10", vip && "ring-2 ring-amber-400", className)}>
        {patient.photo && <AvatarImage src={patient.photo} alt="" />}
        <AvatarFallback className="overflow-hidden">
          <Portrait patient={patient} />
        </AvatarFallback>
      </Avatar>
      {vip && (
        <span title="VIP patient" className="absolute -top-1.5 left-1/2 flex h-3.5 -translate-x-1/2 items-center gap-0.5 rounded-full bg-amber-400 px-1.5 text-[9px] leading-none font-bold tracking-wide text-amber-950 shadow-sm ring-1 ring-card">
          <Crown className="size-2.5" strokeWidth={2.5} aria-hidden /> VIP
        </span>
      )}
    </span>
  )
}
