"use client"

import Link from "next/link"
import { useState } from "react"
import { BriefcaseMedical, CalendarDays, Clock, GraduationCap, IndianRupee, MapPin, PenLine } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { DoctorsOnly, useCurrentUser } from "@/components/current-user"
import { DoctorPatientList } from "@/components/modules/doctor/doctor-patient-list"
import { DoctorResults } from "@/components/modules/doctor/doctor-results"
import { DoctorToday } from "@/components/modules/doctor/doctor-today"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useClinicRecords } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { branchName, filterName, inBranch, TODAY } from "@/lib/data"
import { formatDate, formatINR, initials, ROLE_LABELS } from "@/lib/format"
import { DAYS, dayIndex, shiftOn, shiftText, shortTime } from "@/lib/schedule"
import type { Staff } from "@/lib/types"
import { cn } from "@/lib/utils"

/** In the clinic portal: a doctor sees their own dashboard, the super admin any doctor's. */
export function DoctorDashboardPage({ base }: { base: string }) {
  const { role } = useCurrentUser()
  if (role === "doctor") return <DoctorDashboard base={base} />
  if (role === "super_admin") return <AnyDoctorDashboard base={base} />
  return <DoctorsOnly />
}

/** The signed-in doctor's home page. */
export function DoctorDashboard({ base }: { base: string }) {
  const user = useCurrentUser()
  const { staff } = useClinicSetup()
  const doctor = staff.find((s) => s.id === user.id)
  if (!doctor) return null
  return (
    <Dashboard
      doctor={doctor}
      base={base}
      action={
        <Button variant="outline" size="sm" className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20" asChild>
          <Link href={`${base}/profile`}>
            <PenLine /> Edit profile
          </Link>
        </Button>
      }
    />
  )
}

/** The same dashboard for a chosen doctor of the branch picked in the header. */
function AnyDoctorDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const { staff } = useClinicSetup()
  const [chosen, setChosen] = useState("")
  const doctors = inBranch(staff, branch).filter((s) => s.role === "doctor" && s.status !== "Inactive")
  const doctor = doctors.find((d) => d.id === chosen) ?? doctors[0]
  if (!doctor)
    return (
      <>
        <PageHeader title="Doctor dashboard" description={filterName(branch)} />
        <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">No doctors in this branch yet.</p>
      </>
    )
  return (
    <Dashboard
      doctor={doctor}
      base={base}
      action={
        <Select value={doctor.id} onValueChange={setChosen}>
          <SelectTrigger className="w-80 max-w-full border-white/25 bg-white/10 text-white hover:bg-white/20 dark:border-white/25 dark:bg-white/10 dark:hover:bg-white/20 [&_svg]:text-white/80!" aria-label="Doctor">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {doctors.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name} · {branchName(d.branchId)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    />
  )
}

/** Everything about one doctor on one page: who they are, their day, their patients and their results. */
function Dashboard({ doctor, base, action }: { doctor: Staff; base: string; action: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <Hero doctor={doctor} action={action} />
      {/* Keyed so that nothing chosen or half-written for one doctor stays for the next. */}
      <DoctorToday key={`today-${doctor.id}`} doctorId={doctor.id} base={base} />
      <Section title="Patients" note="Everyone seen or booked. Click a patient to open the chart.">
        <DoctorPatientList key={doctor.id} doctorId={doctor.id} base={base} />
      </Section>
      <Section title="Performance" note="Last 30 days">
        <DoctorResults doctorId={doctor.id} />
      </Section>
    </div>
  )
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      {children}
    </section>
  )
}

function Hero({ doctor, action }: { doctor: Staff; action: React.ReactNode }) {
  const { appointments } = useAppointments()
  const { invoices } = useClinicRecords()
  const { leaves } = useClinicSetup()
  const today = appointments.filter((a) => a.doctorId === doctor.id && a.date === TODAY && a.status !== "Cancelled")
  const count = (...statuses: string[]) => today.filter((a) => statuses.includes(a.status)).length
  const collected = invoices.filter((i) => i.doctorId === doctor.id && i.date === TODAY).reduce((n, i) => n + i.paid, 0)
  const { shift, reason } = shiftOn(doctor, TODAY, leaves)
  const facts = [
    { icon: MapPin, text: branchName(doctor.branchId) },
    { icon: GraduationCap, text: doctor.qualification },
    { icon: BriefcaseMedical, text: `${doctor.experience} years` },
    { icon: IndianRupee, text: doctor.fee ? `${formatINR(doctor.fee)} consultation` : undefined },
    { icon: Clock, text: shift ? `Today ${shiftText(shift)}` : `Today: ${reason}` },
  ].filter((f) => f.text)
  const stats = [
    { label: "Patients today", value: today.length },
    { label: "Seen", value: count("Completed") },
    { label: "Waiting now", value: count("Waiting", "Arrived") },
    { label: "Still to come", value: count("Booked", "Confirmed") },
    { label: "Collected today", value: formatINR(collected) },
  ]
  return (
    <header className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#0b1f38] via-[#153a66] to-[#2d5f9a] text-white shadow-lg shadow-primary/15">
      <div aria-hidden className="pointer-events-none absolute -top-32 right-0 size-96 rounded-full bg-[#6bc3b6]/25 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-4 p-5">
        <span aria-hidden className="grid size-18 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl font-semibold ring-1 ring-white/25">
          {initials(doctor.name)}
        </span>
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">{doctor.name}</h1>
          <p className="text-sm text-white/80">{doctor.speciality ?? ROLE_LABELS.doctor}</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-white/85">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5">
                <Icon className="size-3.5 text-[#9fe0d5]" aria-hidden /> {text}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2.5 max-md:w-full md:items-end">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-[13px] text-white/80">
              <CalendarDays className="size-3.5" aria-hidden /> {formatDate(TODAY)}
            </span>
            {action}
          </div>
          <ol aria-label="Weekly hours" className="flex gap-1">
            {doctor.hours.map((h, i) => (
              <li key={DAYS[i]} title={h ? `${DAYS[i]}: ${shiftText(h)}` : `${DAYS[i]}: day off`} className={cn("min-w-0 flex-1 rounded-lg md:w-13 py-1 text-center leading-tight", h ? "bg-white/12" : "text-white/50", i === dayIndex(TODAY) && "ring-1 ring-[#9fe0d5]")}>
                <span className="block text-[11px] font-medium">{DAYS[i]}</span>
                <span className="block text-[10px] text-white/75">{h ? shortTime(h.start) : "Off"}</span>
                {h && <span className="block text-[10px] text-white/75">{shortTime(h.end)}</span>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <dl className="relative grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 sm:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse bg-[#0b1f38]/45 px-5 py-3 max-sm:last:col-span-2">
            <dt className="text-xs text-white/75">{s.label}</dt>
            <dd className="text-2xl leading-tight font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
    </header>
  )
}
