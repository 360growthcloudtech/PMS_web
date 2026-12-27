"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { Select as MantineSelect } from "@mantine/core"
import { ArrowLeft, Cake, CalendarDays, CalendarPlus, CircleAlert, Droplet, FileSignature, Gift, IdCard, Images, Mail, MapPin, MessageCircle, MessagesSquare, Package, Pencil, Phone, Pill, Receipt, Salad, UserRound } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useCurrentUser } from "@/components/current-user"
import { ChatPanel } from "@/components/chat-panel"
import { InvoicePreview } from "@/components/invoice-preview"
import { BillDialog, CollectDialog } from "@/components/modules/shared/bill-dialog"
import { ConsentsTab, DietTab, FilesTab, LoyaltyTab, PackagesTab, PrescriptionsTab } from "@/components/modules/shared/chart-tabs"
import { ConsentDialog } from "@/components/modules/shared/consent-dialog"
import { DietDialog } from "@/components/modules/shared/diet-dialog"
import { MedicalPanel } from "@/components/modules/shared/medical-panel"
import { PackageDialog } from "@/components/modules/shared/package-dialog"
import { RecordDialog } from "@/components/modules/shared/record-dialog"
import { AddRecordMenu, BillRow, canBeBilled, Timeline, VisitCard, type Visit, type VisitActions } from "@/components/modules/shared/visit-timeline"
import { PatientAvatar } from "@/components/patient-avatar"
import { RegisterPatientDialog } from "@/components/register-patient-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useClinicRecords, withSavedConsents, withSessionsUsed } from "@/components/use-clinic-records"
import { unreadFor, useChat } from "@/components/use-chat"
import { usePatients } from "@/components/use-patients"
import {
  branchName,
  isBirthdayInCurrentMonth,
  patientConsents,
  patientDietCharts,
  patientLoyalty,
  patientNotes,
  patientPackages,
  patientPhotos,
  patientPrescriptions,
  procedureName,
  staffName,
  TODAY,
} from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { formatDate, formatINR, formatTime } from "@/lib/format"
import { NO_ALLERGIES } from "@/lib/medical"
import type { Appointment, DietChart, Invoice, Prescription, RecordKind, VisitRecord } from "@/lib/types"
import type { UserArea } from "@/lib/user-access"
import { cn } from "@/lib/utils"

const SHOW = ["All visits", "Upcoming", "Completed", "With prescription", "Not billed", "Payment due"] as const

const CLOSED = ["Cancelled", "Completed", "No Show"]

function InfoRow({ icon: Icon, children }: { icon: typeof Phone; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate" title={typeof children === "string" ? children : undefined}>
        {children}
      </span>
    </div>
  )
}

/** Everything on the patient's file, with each record and bill placed on the visit it belongs to. */
function useChart(patientId: string, hide: { bills: boolean; notes: boolean }) {
  const { bills: hideBills, notes: hideNotes } = hide
  const { appointments: all } = useAppointments()
  const session = useClinicRecords()

  return useMemo(() => {
    const appointments = all.filter((a) => a.patientId === patientId).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
    const visits: (Visit & { appointment: Appointment })[] = appointments.map((appointment) => ({ appointment, records: [], photos: [], bills: [] }))
    const loose: Visit = { records: [], photos: [], bills: [] }
    const place = (match: (a: Appointment) => boolean): Visit => visits.find((v) => match(v.appointment)) ?? loose

    // Older notes and prescriptions carry no visit id, so match them on what they do have.
    for (const n of patientNotes(patientId)) {
      const body = { kind: "note" as const, fields: [{ label: n.type, text: n.text }] }
      place((a) => a.date === n.date && a.end === n.time && procedureName(a.procedureId) === n.title).records.push({ ...body, id: n.id, patientId, byId: n.authorId, date: n.date, time: n.time })
    }
    for (const rx of patientPrescriptions(patientId)) {
      const visit = place((a) => a.date === rx.date && a.doctorId === rx.doctorId && a.type !== "Procedure" && a.status === "Completed")
      visit.records.push({ kind: "prescription", prescription: rx, id: rx.id, patientId, byId: rx.doctorId, date: rx.date, time: visit.appointment?.end ?? "" })
    }
    const photos = patientPhotos(patientId)
    // An "after" photo is taken up to a day later.
    for (const p of photos) place((a) => a.procedureId === p.procedureId && a.status === "Completed" && dayDiff(p.date, a.date) >= 0 && dayDiff(p.date, a.date) <= 1).photos.push(p)

    const added = session.records.filter((r) => r.patientId === patientId)
    for (const r of added) place((a) => a.id === r.appointmentId).records.push(r)

    const bills = session.invoices.filter((i) => i.patientId === patientId).reverse()
    for (const b of bills) place((a) => a.id === b.appointmentId).bills.push(b)

    for (const v of [...visits, loose]) {
      if (hideBills) v.bills = []
      if (hideNotes) Object.assign(v, { records: [], photos: [] })
    }
    const records = [...visits, loose].flatMap((v) => v.records)
    return {
      visits,
      loose,
      photos,
      bills,
      added: new Set(added),
      records,
      loyalty: [...session.loyalty.filter((l) => l.patientId === patientId).reverse(), ...patientLoyalty(patientId)],
      packages: withSessionsUsed(patientPackages(patientId), session.sessionsUsed),
      diet: patientDietCharts(patientId),
      consents: withSavedConsents(patientConsents(patientId), session.consents.filter((c) => c.patientId === patientId)),
    }
  }, [all, session, patientId, hideBills, hideNotes])
}

export function PatientChart({ patientId, backHref }: { patientId: string; backHref: string }) {
  const user = useCurrentUser()
  const isDoctor = user.role === "doctor"
  const patient = usePatients().find((p) => p.id === patientId)
  const { visits, loose, photos, bills, added, records, loyalty, packages, diet, consents } = useChart(patientId, { bills: !!user.levels && user.levels.billing !== "edit", notes: !!user.levels && user.levels.notes !== "edit" })

  const chat = useChat()
  const tabParam = useSearchParams().get("tab")

  const [show, setShow] = useState<(typeof SHOW)[number]>("All visits")
  const [booking, setBooking] = useState<{ procedureId?: string } | null>(null)
  const [adding, setAdding] = useState<{ kind: RecordKind; appointment?: Appointment; repeat?: Prescription } | null>(null)
  const [billing, setBilling] = useState<{ visit?: Visit; blank?: boolean } | null>(null)
  const [collecting, setCollecting] = useState<Invoice | null>(null)
  const [sellingPackage, setSellingPackage] = useState(false)
  const [dieting, setDieting] = useState<{ from?: DietChart } | null>(null)
  const [preview, setPreview] = useState<Invoice | null>(null)

  const [birthdayOpen, setBirthdayOpen] = useState(isBirthdayInCurrentMonth(patient?.dob))

  if (!patient) return <p className="text-muted-foreground">Patient not found.</p>

  const me = user.id
  // A user works only in the parts they may edit. Everyone else for now; permissions will decide later.
  const may = (area: UserArea) => !user.levels || user.levels[area] === "edit"
  const canBill = may("billing")
  const canWrite = may("notes")
  const isUpcoming = (a: Appointment) => a.date >= TODAY && !CLOSED.includes(a.status)
  const upcoming = visits.map((v) => v.appointment).filter(isUpcoming).reverse()
  const next = upcoming.at(0)
  const todayVisit = visits.find((v) => v.appointment.date === TODAY && canBeBilled(v.appointment))?.appointment
  const unbilled = canBill ? visits.filter((v) => !v.bills.length && canBeBilled(v.appointment)) : []
  // Other staff enter prescriptions on behalf of the treating doctor.
  const doctorFor = (a?: Appointment) => (isDoctor ? me : ((a ?? visits[0]?.appointment)?.doctorId ?? me))

  const shown = visits.filter((v) => {
    if (show === "Upcoming") return isUpcoming(v.appointment)
    if (show === "Completed") return v.appointment.status === "Completed"
    if (show === "With prescription") return v.records.some((r) => r.kind === "prescription")
    if (show === "Not billed") return unbilled.includes(v)
    if (show === "Payment due") return v.bills.some((b) => b.paid < b.total)
    return true
  })
  const groups = [
    { title: "Upcoming", visits: shown.filter((v) => isUpcoming(v.appointment)).reverse() },
    { title: "Past visits", visits: shown.filter((v) => !isUpcoming(v.appointment)) },
  ].filter((g) => g.visits.length)
  const hasLoose = loose.records.length + loose.photos.length + loose.bills.length > 0

  const actions: VisitActions = {
    onAdd: canWrite ? (kind, appointment) => setAdding({ kind, appointment }) : undefined,
    onBill: canBill ? (visit, blank) => setBilling({ visit, blank }) : undefined,
    onOpenBill: setPreview,
    onCollect: canBill ? setCollecting : undefined,
    isRemovable: (r: VisitRecord) => added.has(r),
  }
  const pendingConsent = (a: Appointment) => (isUpcoming(a) ? consents.find((c) => c.procedureId === a.procedureId && c.status === "Pending") : undefined)

  const billed = bills.reduce((s, b) => s + b.total, 0)
  const paid = bills.reduce((s, b) => s + b.paid, 0)
  const prescriptions = records.flatMap((r) => (r.kind === "prescription" ? [r.prescription] : [])).sort((a, b) => b.date.localeCompare(a.date))
  const fileCount = photos.length + records.reduce((n, r) => n + (r.kind === "files" ? r.files.length : 0), 0)
  const tabs = ([
    ["visits", "Visits", CalendarDays, visits.length],
    ["billing", "Billing", Receipt, bills.length],
    ["rx", "Prescriptions", Pill, prescriptions.length],
    ["files", "Files", Images, fileCount],
    ["consents", "Consents", FileSignature, consents.length],
    ["packages", "Packages", Package, packages.length],
    ["loyalty", "Loyalty", Gift, null],
    ["diet", "Diet", Salad, diet.length],
    ["chat", "Chat", MessagesSquare, unreadFor(chat, "clinic", patientId).length],
  ] as const).filter(([value]) => (value === "billing" ? canBill : value === "packages" || value === "loyalty" ? may("packages") : ["rx", "files", "consents", "diet"].includes(value) ? canWrite : true))
  // Kept in the address so notifications can link to a tab and a refresh stays on it.
  const tab = tabs.find(([value]) => value === tabParam)?.[0] ?? "visits"

  return (
    <>
      <Dialog open={birthdayOpen} onOpenChange={setBirthdayOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Cake className="size-5 text-rose-500" />
              Birthday This Month!
            </DialogTitle>
            <DialogDescription>
              {patient.name}&apos;s birthday falls in the current month ({formatDate(patient.dob)}). Wish them and share a complimentary birthday privilege!
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm">
            <p className="font-medium text-rose-700 dark:text-rose-300">Suggested offer: 15% Birthday Privilege on Skin &amp; Hair sessions</p>
            <p className="mt-1 text-xs text-muted-foreground">Phone: {patient.phone} · Loyalty balance: {patient.loyaltyPoints} pts</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBirthdayOpen(false)}>
              Dismiss
            </Button>
            <Button
              onClick={() => {
                setBirthdayOpen(false)
                toast.success(`Birthday wish & offer sent to ${patient.name}`, { description: `WhatsApp sent to ${patient.phone}` })
              }}
            >
              <MessageCircle /> Send Birthday Wish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <header className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-3">
          <div className="flex min-w-72 flex-1 items-center gap-3">
            <Button variant="ghost" size="icon-sm" title="Back to patients" asChild>
              <Link href={backHref} aria-label="Back to patients">
                <ArrowLeft />
              </Link>
            </Button>
            <PatientAvatar patient={patient} className="size-14" />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="mr-1 text-lg leading-tight font-semibold tracking-tight">{patient.name}</h1>
                <StatusBadge status={patient.status} />
                {/* VIP is on the picture. */}
                {patient.tags.filter((t) => t !== "VIP").map((t) => (
                  <Badge key={t} variant="outline">
                    {t}
                  </Badge>
                ))}
              </div>
              <p className="text-[13px] text-muted-foreground">
                <span className="font-mono text-xs text-foreground">{patient.uhid}</span> · {patient.gender}
                {patient.age > 0 && `, ${patient.age} yrs`}
                {patient.dob && ` · Born ${formatDate(patient.dob)}`}
              </p>
            </div>
          </div>
          <div className="grid min-w-64 flex-1 gap-x-4 gap-y-0.5 sm:grid-cols-2">
            <InfoRow icon={Phone}>{[patient.phone, patient.altPhone].filter(Boolean).join(", ")}</InfoRow>
            <InfoRow icon={Mail}>{patient.email || "No email"}</InfoRow>
            <InfoRow icon={MapPin}>{[patient.address, patient.city, patient.pincode, `${branchName(patient.branchId)} branch`].filter(Boolean).join(", ")}</InfoRow>
            <InfoRow icon={Droplet}>Blood group {patient.bloodGroup || "not recorded"}</InfoRow>
            {(patient.occupation || patient.language) && <InfoRow icon={UserRound}>{[patient.occupation, patient.language && `Speaks ${patient.language}`].filter(Boolean).join(" · ")}</InfoRow>}
            {patient.abhaId && <InfoRow icon={IdCard}>ABHA {patient.abhaId}</InfoRow>}
          </div>
          <dl className={cn("grid divide-x rounded-xl border bg-muted/40 max-sm:w-full max-sm:grid-cols-2 max-sm:divide-x-0", canBill ? "grid-cols-4" : "grid-cols-2")}>
            {[
              { label: "Visits", value: visits.filter((v) => v.appointment.status === "Completed").length },
              ...(canBill ? [{ label: "Lifetime value", value: formatINR(patient.totalSpent) }, { label: "Due", value: formatINR(patient.pendingDue), alert: patient.pendingDue > 0 }] : []),
              { label: "Points", value: patient.loyaltyPoints },
            ].map((s) => (
              <div key={s.label} className="px-3 py-1.5">
                <dt className="text-xs whitespace-nowrap text-muted-foreground">{s.label}</dt>
                <dd className={cn("text-sm font-semibold tabular-nums", s.alert && "text-destructive")}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {patient.allergies !== NO_ALLERGIES && (
          <p role="alert" className="flex items-center gap-2 border-t border-destructive/20 bg-destructive/10 px-4 py-1.5 text-[13px] text-destructive">
            <CircleAlert className="size-4 shrink-0" />
            <span>
              <b className="font-semibold">Allergy:</b> {patient.allergies}
            </span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-3 py-2 [&_button]:text-[13px]!">
          <Button size="sm" onClick={() => setBooking({})}>
            <CalendarPlus /> Book appointment
          </Button>
          {canBill && (
            <Button size="sm" variant="outline" onClick={() => setBilling({})}>
              <Receipt /> Counter bill
            </Button>
          )}
          <RegisterPatientDialog defaultBranch={patient.branchId} base={backHref.replace(/\/patients$/, "")} patient={patient}>
            <Button size="sm" variant="outline">
              <Pencil /> Edit profile
            </Button>
          </RegisterPatientDialog>
          {next && (
            <span className="ml-auto text-[13px] text-muted-foreground">
              Next visit{" "}
              <b className="font-medium text-foreground">
                {next.date === TODAY ? "today" : formatDate(next.date)}, {formatTime(next.start)}
              </b>{" "}
              · {procedureName(next.procedureId)}
            </span>
          )}
        </div>
      </header>

      <div className={cn("-mt-2 grid items-start gap-4", canWrite && "lg:grid-cols-[minmax(0,1fr)_280px]")}>
        <Tabs value={tab} onValueChange={(value) => window.history.replaceState(null, "", `?tab=${value}`)} className="@container min-w-0">
          <TabsList className="grid h-auto! w-full grid-cols-3 gap-1 rounded-xl border bg-card p-1 shadow-xs @min-[48rem]:flex">
            {tabs.map(([value, label, Icon, count]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="group/tab h-9 flex-auto rounded-lg px-2 text-[13px]! font-medium! text-foreground/80 hover:bg-primary/10 hover:text-primary data-active:bg-primary! data-active:text-primary-foreground! max-sm:h-13 max-sm:flex-col max-sm:gap-0.5 max-sm:px-0 max-sm:text-[11px]!"
              >
                {/* Icons make way for the labels when the row gets tight. */}
                <Icon className="text-primary group-data-active/tab:text-primary-foreground sm:hidden @min-[60rem]:block" aria-hidden />
                {label}
                {!!count && (
                  <span className={cn("min-w-5 rounded-full bg-primary/10 px-1.5 text-center text-[11px] leading-[18px] font-semibold text-primary tabular-nums group-data-active/tab:bg-white/25 group-data-active/tab:text-primary-foreground max-sm:absolute max-sm:top-0.5 max-sm:right-1 max-sm:min-w-4 max-sm:px-1 max-sm:leading-4", value === "chat" && "bg-destructive text-white")}>
                    {count}
                  </span>
                )}
                {value === "consents" && consents.some((c) => c.status === "Pending") && <span className="size-2 rounded-full bg-amber-500 ring-2 ring-card max-sm:absolute max-sm:top-1 max-sm:left-2" role="img" aria-label="Consent needed" />}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="visits" className="mt-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <MantineSelect size="xs" className="w-44" aria-label="Show visits" allowDeselect={false} data={[...SHOW]} value={show} onChange={(v) => v && setShow(v as typeof show)} />
              <span className="text-xs text-muted-foreground">
                {shown.length} of {visits.length} visits
              </span>
              <span className="ml-auto">
                {canWrite && <AddRecordMenu label="Add without a visit" onAdd={(kind) => setAdding({ kind })} />}
              </span>
            </div>
            {groups.map((g) => (
              <Timeline key={g.title} title={g.title}>
                {g.visits.map((v) => {
                  const consent = v.appointment && pendingConsent(v.appointment)
                  return (
                    <VisitCard
                      key={v.appointment?.id}
                      visit={v}
                      actions={actions}
                      consent={
                        consent && canWrite && (
                          <ConsentDialog patient={patient} consents={consents} upcoming={upcoming} procedureId={consent.procedureId}>
                            <Button size="xs" variant="outline">
                              <FileSignature /> Consent needed
                            </Button>
                          </ConsentDialog>
                        )
                      }
                    />
                  )
                })}
              </Timeline>
            ))}
            {show === "All visits" && hasLoose && (
              <Timeline title="Other records">
                <VisitCard visit={loose} actions={actions} />
              </Timeline>
            )}
            {!groups.length && !(show === "All visits" && hasLoose) && (
              <div className="rounded-xl border border-dashed p-8 text-center text-[13px] text-muted-foreground">{visits.length ? "No visits match this view." : "No visits yet. Book an appointment to start the chart."}</div>
            )}
          </TabsContent>

          <TabsContent value="billing" className="mt-1 space-y-4">
            <dl className="grid grid-cols-3 divide-x rounded-xl border bg-card">
              {[
                { label: "Billed", value: billed },
                { label: "Received", value: paid },
                { label: "Due", value: billed - paid, alert: billed > paid },
              ].map((s) => (
                <div key={s.label} className="px-4 py-2">
                  <dt className="text-xs text-muted-foreground">{s.label}</dt>
                  <dd className={cn("text-base font-semibold tabular-nums", s.alert && "text-destructive")}>{formatINR(s.value)}</dd>
                </div>
              ))}
            </dl>
            {canBill && unbilled.length > 0 && (
              <section className="overflow-hidden rounded-xl border bg-card">
                <h2 className="border-b bg-muted/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground">Visits without a bill</h2>
                <ul className="divide-y">
                  {unbilled.map((v) => (
                    <li key={v.appointment.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[13px]">
                      <span className="w-24 text-muted-foreground tabular-nums">{formatDate(v.appointment.date)}</span>
                      <span className="min-w-40 flex-1 font-medium">
                        {procedureName(v.appointment.procedureId)} <span className="text-xs font-normal text-muted-foreground">{staffName(v.appointment.doctorId)}</span>
                      </span>
                      <StatusBadge status={v.appointment.status} />
                      <Button size="sm" className="text-[13px]!" onClick={() => setBilling({ visit: v })}>
                        <Receipt /> Create bill
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="overflow-hidden rounded-xl border bg-card">
              <h2 className="border-b bg-muted/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground">Bills</h2>
              <ul className="divide-y">
                {bills.map((b) => (
                  <li key={b.id} className="space-y-0.5 px-3 py-2">
                    <BillRow bill={b} onOpen={() => setPreview(b)} onCollect={canBill ? () => setCollecting(b) : undefined} />
                    <p className="pl-6.5 text-xs text-muted-foreground">
                      {formatDate(b.date)} · {b.items.map((i) => (i.qty > 1 ? `${i.description} × ${i.qty}` : i.description)).join(", ")} · {staffName(b.doctorId)}
                    </p>
                  </li>
                ))}
                {!bills.length && <li className="px-3 py-6 text-center text-[13px] text-muted-foreground">No bills yet.</li>}
              </ul>
            </section>
          </TabsContent>

          <TabsContent value="rx" className="mt-1 space-y-4">
            <PrescriptionsTab
              prescriptions={prescriptions}
              onAdd={() => setAdding({ kind: "prescription", appointment: todayVisit })}
              onRepeat={(repeat) => setAdding({ kind: "prescription", appointment: todayVisit, repeat })}
            />
          </TabsContent>

          <TabsContent value="files" className="mt-1 space-y-4">
            <FilesTab photos={photos} records={records} onAdd={() => setAdding({ kind: "files", appointment: todayVisit })} />
          </TabsContent>

          <TabsContent value="consents" className="mt-1 space-y-4">
            <ConsentsTab patient={patient} consents={consents} upcoming={upcoming} />
          </TabsContent>

          <TabsContent value="packages" className="mt-1 space-y-4">
            <PackagesTab packages={packages} upcoming={upcoming} onBook={(procedureId) => setBooking({ procedureId })} onAdd={() => setSellingPackage(true)} />
          </TabsContent>

          <TabsContent value="loyalty" className="mt-1 space-y-4">
            <LoyaltyTab points={patient.loyaltyPoints} ledger={loyalty} bills={bills} onOpenBill={setPreview} onUse={canBill ? () => setBilling({}) : undefined} />
          </TabsContent>

          <TabsContent value="diet" className="mt-1 space-y-4">
            <DietTab charts={diet} phone={patient.phone} onAdd={() => setDieting({})} onRepeat={(from) => setDieting({ from })} />
          </TabsContent>

          <TabsContent value="chat" className="mt-1">
            <ChatPanel patientId={patient.id} authorId={me} title={`Chat with ${patient.name}`} note="The patient reads and replies in the patient app." />
          </TabsContent>
        </Tabs>
        {canWrite && <MedicalPanel patient={patient} packages={may("packages") ? packages : []} records={records.filter((r) => added.has(r))} />}
      </div>

      {booking && <BookAppointmentDialog branchId={patient.branchId} trigger={null} open onOpenChange={(o) => !o && setBooking(null)} initialPatientId={patient.id} initialProcedureId={booking.procedureId} />}
      {adding && (
        <RecordDialog
          kind={adding.kind}
          patient={patient}
          appointment={adding.appointment}
          authorId={me}
          doctorId={!isDoctor && adding.repeat ? adding.repeat.doctorId : doctorFor(adding.appointment)}
          repeat={adding.repeat}
          onOpenChange={(o) => !o && setAdding(null)}
        />
      )}
      {billing && (
        <BillDialog
          patient={patient}
          appointment={billing.visit?.appointment}
          extraProcedureIds={billing.visit?.records.flatMap((r) => (r.kind === "procedures" ? r.procedureIds : []))}
          blank={billing.blank}
          packages={packages}
          onOpenChange={(o) => !o && setBilling(null)}
          onCreated={(invoice) => {
            setBilling(null)
            setPreview(invoice)
          }}
        />
      )}
      {sellingPackage && (
        <PackageDialog
          patient={patient}
          doctorId={doctorFor(todayVisit)}
          packages={packages}
          canBill={canBill}
          onOpenChange={setSellingPackage}
          onSold={(bill) => {
            setSellingPackage(false)
            if (canBill) setCollecting(bill)
          }}
        />
      )}
      {dieting && <DietDialog patient={patient} doctorId={doctorFor(todayVisit)} chooseDoctor={!isDoctor} from={dieting.from} onOpenChange={(o) => !o && setDieting(null)} />}
      {collecting && <CollectDialog invoice={collecting} onOpenChange={(o) => !o && setCollecting(null)} />}
      <InvoicePreview invoice={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </>
  )
}
