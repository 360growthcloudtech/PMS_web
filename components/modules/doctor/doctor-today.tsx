"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, CalendarDays, FileSignature, PenLine, Stethoscope } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { useCurrentUser } from "@/components/current-user"
import { PatientAvatar } from "@/components/patient-avatar"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { addRecord, useClinicRecords, withSavedConsents } from "@/components/use-clinic-records"
import { Pane } from "@/components/workbench"
import { addDays, consents, getPatient, getRoom, NOW_TIME, patientNotes, procedureName, TODAY } from "@/lib/data"
import { formatDate, formatTime, weekday } from "@/lib/format"
import type { Appointment } from "@/lib/types"
import { cn } from "@/lib/utils"

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
const DAYS_AHEAD = Array.from({ length: 7 }, (_, i) => addDays(TODAY, i))
const isOver = (a: Appointment) => a.status === "Completed" || a.status === "No Show"

/** Who the doctor sees today and in the week ahead, and what needs doing before each visit. */
export function DoctorToday({ doctorId, base }: { doctorId: string; base: string }) {
  const { appointments } = useAppointments()
  const { consents: saved } = useClinicRecords()
  const [day, setDay] = useState(TODAY)
  const [selectedId, setSelectedId] = useState("")

  const week = useMemo(() => {
    const mine = appointments.filter((a) => a.doctorId === doctorId && a.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start))
    return new Map(DAYS_AHEAD.map((d) => [d, mine.filter((a) => a.date === d)]))
  }, [appointments, doctorId])
  const today = week.get(TODAY)!
  const shown = week.get(day)!
  const current = today.find((a) => a.status === "In Session")
  const next = today.filter((a) => !isOver(a) && a !== current && a.start >= NOW_TIME).slice(0, 3)
  const unsigned = useMemo(() => {
    const pending = withSavedConsents(consents, saved).filter((c) => c.status === "Pending")
    return [...week.values()].flat().flatMap((a) => (!isOver(a) && pending.some((c) => c.patientId === a.patientId && c.procedureId === a.procedureId) ? [a] : []))
  }, [week, saved])

  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-12">
      {/* As tall as the cards beside it; the list scrolls inside. */}
      <Pane
        icon={CalendarDays}
        title={day === TODAY ? "Today's schedule" : `Schedule for ${formatDate(day)}`}
        note="Click a patient to check in, start or complete the session"
        className="max-xl:max-h-[560px] lg:max-xl:col-span-2 xl:col-span-6 xl:h-0 xl:min-h-full"
        bodyClassName="flex flex-col gap-2 overflow-hidden"
      >
        <div role="group" aria-label="Day" className="grid shrink-0 grid-cols-7 gap-1 rounded-xl bg-muted/60 p-1">
          {DAYS_AHEAD.map((d) => (
            <button key={d} type="button" aria-pressed={d === day} aria-label={`${formatDate(d)}, ${week.get(d)!.length} patients`} onClick={() => setDay(d)} className={cn("rounded-lg py-1 text-center transition-colors hover:bg-card", FOCUS, d === day && "bg-primary text-primary-foreground shadow-sm hover:bg-primary")}>
              <span className="block text-[11px] leading-tight opacity-75">{d === TODAY ? "Today" : `${weekday(d)} ${Number(d.slice(8))}`}</span>
              <span className="block text-sm leading-tight font-semibold tabular-nums">{week.get(d)!.length}</span>
            </button>
          ))}
        </div>
        <ol className="-mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1">
          {shown.map((a) => {
            const p = getPatient(a.patientId)
            if (!p) return null
            return (
              <li key={a.id}>
                <button type="button" onClick={() => setSelectedId(a.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-muted", FOCUS, isOver(a) && "opacity-60", a === current && "bg-violet-500/10 ring-1 ring-violet-500/30 ring-inset hover:bg-violet-500/15")}>
                  <span className="w-16 shrink-0 text-xs font-medium text-muted-foreground tabular-nums">{formatTime(a.start)}</span>
                  <PatientAvatar patient={p} className="size-9" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {procedureName(a.procedureId)} · {getRoom(a.roomId)?.name}
                    </span>
                  </span>
                  {p.allergies !== "None known" && (
                    <Badge variant="destructive" title={p.allergies}>
                      Allergy
                    </Badge>
                  )}
                  <StatusBadge status={a.status} />
                </button>
              </li>
            )
          })}
          {!shown.length && <li className="p-8 text-center text-sm text-muted-foreground">No patients on this day.</li>}
        </ol>
      </Pane>

      <NowSeeing key={current?.id} current={current} base={base} className="xl:col-span-3" />

      <div className="flex min-w-0 flex-col gap-4 xl:col-span-3">
        <Pane icon={ArrowRight} tone="amber" title="Up next" className="shrink-0" bodyClassName="p-2">
          <VisitRows visits={next} base={base} empty="Nobody else is waiting today." note={(a) => `${formatTime(a.start)} · ${procedureName(a.procedureId)}`} badge={(a) => <StatusBadge status={a.status} />} />
        </Pane>
        <Pane icon={FileSignature} tone="rose" title="Consents to sign" note="Visits in the next 7 days" className="flex-1" bodyClassName="p-2 max-h-52">
          <VisitRows visits={unsigned} base={base} empty="All consents are signed." note={(a) => `${a.date === TODAY ? "Today" : formatDate(a.date)} · ${procedureName(a.procedureId)}`} />
        </Pane>
      </div>

      <AppointmentSheet appointment={appointments.find((a) => a.id === selectedId) ?? null} onOpenChange={(o) => !o && setSelectedId("")} patientHref={(id) => `${base}/patients/${id}`} />
    </div>
  )
}

function VisitRows({ visits, base, empty, note, badge }: { visits: Appointment[]; base: string; empty: string; note: (a: Appointment) => string; badge?: (a: Appointment) => React.ReactNode }) {
  if (!visits.length) return <p className="p-4 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <ul>
      {visits.map((a) => {
        const p = getPatient(a.patientId)
        if (!p) return null
        return (
          <li key={a.id}>
            <Link href={`${base}/patients/${p.id}`} className={cn("flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-muted", FOCUS)}>
              <PatientAvatar patient={p} className="size-8" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{note(a)}</span>
              </span>
              {badge?.(a)}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** The patient in the room, with a place to write while they talk. */
function NowSeeing({ current, base, className }: { current?: Appointment; base: string; className?: string }) {
  const user = useCurrentUser()
  const { records } = useClinicRecords()
  const [text, setText] = useState("")
  const patient = current && getPatient(current.patientId)

  if (!current || !patient)
    return (
      <Pane icon={Stethoscope} tone="violet" title="Now seeing" className={className} bodyClassName="grid place-items-center">
        <p className="py-8 text-center text-sm text-muted-foreground">No patient in session.</p>
      </Pane>
    )

  const added = records.findLast((r) => r.patientId === patient.id && r.kind === "note")
  const older = patientNotes(patient.id)[0]
  const last = added?.kind === "note" ? { date: added.date, text: added.fields.map((f) => f.text).join(" ") } : older
  return (
    <Pane
      icon={Stethoscope}
      tone="violet"
      title="Now seeing"
      note={`Until ${formatTime(current.end)}`}
      className={className}
      bodyClassName="flex flex-col gap-3"
      actions={
        <Button variant="outline" size="sm" asChild>
          <Link href={`${base}/patients/${patient.id}`}>Open chart</Link>
        </Button>
      }
    >
      <div className="flex items-center gap-3">
        <PatientAvatar patient={patient} className="size-12" />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-base font-semibold">{patient.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {patient.gender}, {patient.age} · {patient.bloodGroup} · {patient.visits} {patient.visits === 1 ? "visit" : "visits"}
          </p>
          <p className="truncate text-xs text-muted-foreground">{procedureName(current.procedureId)}</p>
        </div>
      </div>
      {patient.allergies !== "None known" && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">Allergy: {patient.allergies}</p>}
      {last && (
        <div className="rounded-lg bg-muted/60 p-3 text-xs">
          <p className="mb-1 font-medium">Last note · {formatDate(last.date)}</p>
          <p className="line-clamp-4 text-muted-foreground">{last.text}</p>
        </div>
      )}
      <Textarea aria-label="Consultation note" placeholder="Quick consultation note…" className="min-h-24 flex-1 resize-none" value={text} onChange={(e) => setText(e.target.value)} />
      <Button
        disabled={!text.trim()}
        onClick={() => {
          addRecord({ patientId: patient.id, appointmentId: current.id, byId: user.id }, { kind: "note", fields: [{ label: "Consultation", text: text.trim() }] })
          setText("")
          toast.success("Note saved", { description: `Added to ${patient.name}'s chart` })
        }}
      >
        <PenLine /> Save note
      </Button>
    </Pane>
  )
}
