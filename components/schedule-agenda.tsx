"use client"

import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { addDays, patientName, procedureName, staffName, TODAY } from "@/lib/data"
import { formatDateShort, formatTime, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment, AppointmentStatus } from "@/lib/types"

type Channel = "All" | "Online" | "Offline"
type Stage = "total" | "waiting" | "engaged" | "done"

const STAGES: { key: Stage; label: string; statuses?: AppointmentStatus[]; className: string }[] = [
  { key: "total", label: "Total", className: "bg-slate-600" },
  { key: "waiting", label: "Waiting", statuses: ["Arrived", "Waiting"], className: "bg-red-600" },
  { key: "engaged", label: "Engaged", statuses: ["In Session"], className: "bg-cyan-700" },
  { key: "done", label: "Done", statuses: ["Completed"], className: "bg-green-700" },
]

/** Right-hand list of one day's appointments with queue counts. */
export function ScheduleAgenda({
  appointments,
  onSelect,
}: {
  appointments: Appointment[]
  onSelect: (a: Appointment, anchor: HTMLElement) => void
}) {
  const [day, setDay] = useState(TODAY)
  const [channel, setChannel] = useState<Channel>("All")
  const [stage, setStage] = useState<Stage>("total")

  const items = appointments
    .filter((a) => a.date === day && a.status !== "Cancelled" && (channel === "All" || (a.source === "Online") === (channel === "Online")))
    .sort((a, b) => a.start.localeCompare(b.start))
  const inStage = (s: Stage) => {
    const statuses = STAGES.find((x) => x.key === s)?.statuses
    return statuses ? items.filter((a) => statuses.includes(a.status)) : items
  }
  const visible = inStage(stage)

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex h-12 shrink-0 items-center justify-between border-b pr-1 pl-4">
        <p className="truncate text-sm font-medium">{day === TODAY ? "Today's Schedule" : `${weekday(day)}, ${formatDateShort(day)}`}</p>
        <div className="flex">
          <Button variant="ghost" size="icon-sm" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Next day" onClick={() => setDay(addDays(day, 1))}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="flex shrink-0 bg-muted">
        {(["All", "Online", "Offline"] as const).map((c) => (
          <button
            key={c}
            aria-pressed={channel === c}
            onClick={() => setChannel(c)}
            className={cn("flex-1 border-b-2 border-transparent py-2 text-sm! text-muted-foreground", channel === c && "border-amber-500 font-semibold! text-foreground")}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid shrink-0 grid-cols-4 border-b px-1 py-2.5">
        {STAGES.map((s) => (
          <button key={s.key} aria-pressed={stage === s.key} onClick={() => setStage(s.key)} className="flex flex-col items-center gap-1">
            <span className={cn("text-[10px] uppercase text-muted-foreground", stage === s.key && "font-semibold text-foreground")}>{s.label}</span>
            <span className={cn("min-w-9 rounded px-1.5 py-0.5 text-center text-xs font-semibold text-white tabular-nums", s.className, stage === s.key && "ring-2 ring-ring/50 ring-offset-1 ring-offset-card")}>
              {inStage(s.key).length}
            </span>
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 divide-y overflow-y-auto">
        {visible.map((a) => (
          <button key={a.id} onClick={(e) => onSelect(a, e.currentTarget)} className="flex w-full gap-2.5 px-3 py-3 text-left transition hover:bg-muted/50">
            <span className="w-14 shrink-0 pt-0.5 text-right text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">{formatTime(a.start)}</span>
            <span className="min-w-0 flex-1 space-y-1">
              <span className="block truncate text-[13px] font-semibold">{patientName(a.patientId)}</span>
              <span className="block truncate text-xs text-muted-foreground">{procedureName(a.procedureId)}</span>
              <span className="block truncate text-xs text-muted-foreground">{staffName(a.doctorId)}</span>
            </span>
          </button>
        ))}
        {!visible.length && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No appointments here.</p>}
      </div>
    </div>
  )
}
