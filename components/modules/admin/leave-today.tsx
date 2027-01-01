"use client"

import Link from "next/link"
import dayjs from "dayjs"
import { ArrowRight, CalendarCheck, CalendarOff } from "lucide-react"
import { Nothing, Tile } from "@/components/modules/admin/dashboard-tiles"
import { PersonMark } from "@/components/modules/admin/leave"
import { useShared } from "@/lib/api/list"
import { leaveList, staffList } from "@/lib/clinic-data"
import { backOn, dayText, leaveDays, leavesOf, type StaffLeave } from "@/lib/leave"

export const LEAVE_PAGE = "/super-admin/staff/leave"

const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
function whoIsAway(away: StaffLeave[]) {
  const doctors = away.filter((l) => l.person.kind === "Doctor").length
  const others = away.length - doctors
  return [doctors && counted(doctors, "doctor", "doctors"), others && counted(others, "other staff", "other staff")].filter(Boolean).join(", ")
}

/** On the staff page: one line with everybody who is away today. It opens the page of all leave. */
export function LeaveBar({ leaves }: { leaves: StaffLeave[] }) {
  const away = leaves.filter((l) => l.when === "now")
  const next = leaves.filter((l) => l.when === "coming").sort((a, b) => a.from.localeCompare(b.from))[0]
  return (
    <Link href={LEAVE_PAGE} className="group flex min-h-14 shrink-0 items-center gap-3 rounded-2xl border bg-card py-1.5 pr-3 pl-2 text-[13px] shadow-xs transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${away.length ? "bg-rose-500/10 text-rose-600 dark:text-rose-400" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"}`}>{away.length ? <CalendarOff className="size-[18px]" aria-hidden /> : <CalendarCheck className="size-[18px]" aria-hidden />}</span>
      <span className="shrink-0 leading-tight">
        <b className="block text-sm font-semibold">On leave today</b>
        <span className="text-xs text-muted-foreground">{away.length ? whoIsAway(away) : "Nobody"}</span>
      </span>
      <span className="flex h-11 min-w-0 flex-1 flex-wrap gap-2 overflow-hidden max-md:hidden">
        {away.map((l) => (
          <span key={l.id} className="flex h-11 max-w-64 items-center gap-2 rounded-xl bg-muted/60 pr-3 pl-1.5">
            <PersonMark person={l.person} className="size-8" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-medium">{l.person.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {l.reason} · back {backOn(l)}
              </span>
            </span>
          </span>
        ))}
        {!away.length && next && (
          <span className="self-center truncate text-muted-foreground">
            Next: {next.person.name}, {leaveDays(next)}
          </span>
        )}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1.5 font-medium text-primary">
        All leave <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  )
}

/** On the dashboard: who is away today, doctors first, and who will be in the next 7 days. */
export function LeaveTile({ className }: { className?: string }) {
  const staffNow = useShared(staffList)
  const leavesNow = useShared(leaveList)
  const ready = staffNow.data && leavesNow.data
  const leaves = ready ? leavesOf(leavesNow.data!, staffNow.data!) : []
  const away = leaves.filter((l) => l.when === "now")
  const weekEnd = dayText(dayjs().add(7, "day"))
  const soon = leaves.filter((l) => l.when === "coming" && l.from <= weekEnd).sort((a, b) => a.from.localeCompare(b.from))
  return (
    <Tile icon={CalendarOff} tone="rose" title="On leave today" note={ready ? whoIsAway(away) || "Nobody is away" : undefined} href={LEAVE_PAGE} className={className}>
      {!ready ? (
        <Nothing>{staffNow.problem ?? leavesNow.problem ?? "Loading…"}</Nothing>
      ) : (
        <>
          {away.length ? (
            <ul aria-label="On leave today" className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {away.map((l) => (
                <li key={l.id} className="flex items-center gap-3 rounded-xl border p-3">
                  <PersonMark person={l.person} className="size-10 text-sm" />
                  <span className="min-w-0 flex-1 leading-snug">
                    <b className="block truncate text-sm font-medium">{l.person.name}</b>
                    <span className="block truncate text-xs text-muted-foreground">
                      {l.person.speciality || l.person.role} · {l.person.branch}
                    </span>
                    <span className="block truncate text-xs text-rose-700 dark:text-rose-400">
                      {l.reason} · back {backOn(l)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center justify-center gap-1.5 py-2 text-sm text-muted-foreground">
              <CalendarCheck className="size-4 text-emerald-600" aria-hidden /> Everybody is here today
            </p>
          )}
          {soon.length > 0 && (
            <p className="border-t pt-3 text-[13px] text-muted-foreground">
              <span className="font-medium text-foreground">Next 7 days: </span>
              {soon.map((l) => `${l.person.name} (${leaveDays(l)})`).join(", ")}
            </p>
          )}
        </>
      )}
    </Tile>
  )
}
