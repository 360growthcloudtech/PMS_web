"use client"

import { useMemo } from "react"
import { CalendarX, IndianRupee, Receipt, Repeat, Star, Stethoscope, Target, TrendingUp, Users } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { SimpleBarChart } from "@/components/charts"
import { StatCard } from "@/components/page-header"
import { useClinicRecords } from "@/components/use-clinic-records"
import { useReviews } from "@/components/use-reviews"
import { Pane } from "@/components/workbench"
import { addDays, doctorTargetsByBucket, patientName, procedureName, TODAY } from "@/lib/data"
import { formatDate, formatDateShort, formatINR, formatINRCompact, formatPercent } from "@/lib/format"

const FROM = addDays(TODAY, -29)
const DAYS = Array.from({ length: 30 }, (_, i) => addDays(FROM, i))
const MOST_ROWS = 8

/** How the doctor did in the last 30 days, today included. */
export function DoctorResults({ doctorId }: { doctorId: string }) {
  const { appointments } = useAppointments()
  const { invoices } = useClinicRecords()
  const reviews = useReviews()

  const r = useMemo(() => {
    const bills = invoices.filter((i) => i.doctorId === doctorId && i.date >= FROM && i.date <= TODAY)
    const visits = appointments.filter((a) => a.doctorId === doctorId && a.date >= FROM && a.date <= TODAY)
    const done = visits.filter((a) => a.status === "Completed")
    const missed = visits.filter((a) => a.status === "No Show").length
    const perPatient = Map.groupBy(done, (a) => a.patientId)
    const perTreatment = [...Map.groupBy(done, (a) => a.procedureId)].map(([id, list]) => ({ label: procedureName(id), value: list.length })).sort((a, b) => b.value - a.value)
    const rest = perTreatment.slice(MOST_ROWS - 1)
    return {
      collected: bills.reduce((n, b) => n + b.paid, 0),
      billed: bills.reduce((n, b) => n + b.total, 0),
      bills: bills.length,
      done: done.length,
      patients: perPatient.size,
      returning: [...perPatient.values()].filter((v) => v.length > 1).length,
      missed,
      ended: done.length + missed,
      daily: DAYS.map((d) => ({ day: formatDateShort(d), collected: bills.filter((b) => b.date === d).reduce((n, b) => n + b.paid, 0) })),
      treatments: rest.length > 1 ? [...perTreatment.slice(0, MOST_ROWS - 1), { label: `${rest.length} others`, value: rest.reduce((n, t) => n + t.value, 0) }] : perTreatment,
      targets: doctorTargetsByBucket(doctorId).sort((a, b) => b.pct - a.pct),
    }
  }, [appointments, invoices, doctorId])

  const mine = useMemo(() => reviews.filter((f) => f.doctorId === doctorId).sort((a, b) => b.date.localeCompare(a.date)), [reviews, doctorId])
  const rating = mine.length ? mine.reduce((n, f) => n + f.rating, 0) / mine.length : 0
  const achieved = r.targets.reduce((n, t) => n + t.achieved, 0)
  const target = r.targets.reduce((n, t) => n + t.target, 0)
  const top = Math.max(1, ...r.treatments.map((t) => t.value))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Collected" value={formatINRCompact(r.collected)} icon={IndianRupee} tone="success" hint={`of ${formatINRCompact(r.billed)} billed`} />
        <StatCard label="Visits done" value={r.done} icon={Stethoscope} hint={`${r.patients} patients`} />
        <StatCard label="Average bill" value={r.bills ? formatINR(Math.round(r.billed / r.bills)) : "—"} icon={Receipt} tone="info" hint={`${r.bills} bills`} />
        <StatCard label="Came back" value={r.patients ? formatPercent(r.returning / r.patients) : "—"} icon={Repeat} hint={`${r.returning} had 2 or more visits`} />
        <StatCard label="No-shows" value={r.ended ? formatPercent(r.missed / r.ended, 1) : "—"} icon={CalendarX} tone="warning" hint={`${r.missed} missed visits`} />
        <StatCard label="Patient rating" value={mine.length ? rating.toFixed(1) : "—"} icon={Star} tone="warning" hint={`${mine.length} reviews in total`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Pane icon={TrendingUp} tone="emerald" title="Collected each day" note={`${formatDate(FROM)} – ${formatDate(TODAY)}`} className="xl:col-span-7">
          <SimpleBarChart data={r.daily} xKey="day" className="h-72 w-full" valueFormatter={formatINRCompact} bars={[{ key: "collected", label: "Collected" }]} />
        </Pane>
        <Pane icon={Users} tone="violet" title="Treatments done" note={`${r.done} finished visits`} className="xl:col-span-5" bodyClassName="flex flex-col justify-between gap-2">
          {r.treatments.map((t) => (
            <div key={t.label} className="flex items-center gap-3 text-sm">
              <span className="w-[42%] shrink-0 truncate" title={t.label}>
                {t.label}
              </span>
              <span className="h-3 min-w-0 flex-1">
                <span className="block h-full min-w-0.5 rounded-r bg-primary" style={{ width: `${(t.value / top) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right font-semibold tabular-nums">{t.value}</span>
            </div>
          ))}
          {!r.treatments.length && <p className="m-auto text-sm text-muted-foreground">No finished visits in these days.</p>}
        </Pane>

        <Pane icon={Target} title="Targets" note={`${formatINRCompact(achieved)} of ${formatINRCompact(target)}, before discounts and GST`} className="xl:col-span-7" bodyClassName="grid content-between gap-x-8 gap-y-3 sm:grid-cols-2">
          {r.targets.map((t) => (
            <div key={t.bucket} className="space-y-1">
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate" title={t.bucket}>
                  {t.bucket}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatPercent(t.pct)}</span>
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-primary/15">
                <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, t.pct * 100)}%` }} />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatINRCompact(t.achieved)} of {formatINRCompact(t.target)}
              </p>
            </div>
          ))}
        </Pane>
        <Pane icon={Star} tone="amber" title="Patient reviews" note={mine.length ? `${rating.toFixed(1)} average from ${mine.length}, newest first` : undefined} className="max-xl:max-h-96 xl:col-span-5 xl:h-0 xl:min-h-full" bodyClassName="divide-y py-0">
          {mine.slice(0, 20).map((f) => (
            <div key={f.id} className="space-y-0.5 py-2.5 text-sm">
              <p className="flex items-center justify-between gap-3">
                <span className="truncate font-medium">{patientName(f.patientId)}</span>
                <span className="shrink-0 text-amber-500" role="img" aria-label={`${f.rating} out of 5`}>
                  {"★".repeat(f.rating)}
                  <span className="text-muted-foreground/30">{"★".repeat(5 - f.rating)}</span>
                </span>
              </p>
              <p className="text-[13px] text-muted-foreground">{f.comment}</p>
              <p className="text-xs text-muted-foreground">{formatDate(f.date)}</p>
            </div>
          ))}
          {!mine.length && <p className="py-8 text-center text-sm text-muted-foreground">No reviews yet.</p>}
        </Pane>
      </div>
    </div>
  )
}
