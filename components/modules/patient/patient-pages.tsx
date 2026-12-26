"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Clock,
  CreditCard,
  Download,
  Gift,
  MapPin,
  Package,
  Pill,
  Receipt,
  Salad,
  ShieldCheck,
  Star,
  Stethoscope,
} from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { useClinicRecords } from "@/components/use-clinic-records"
import { ChatPanel } from "@/components/chat-panel"
import { ClinicalPhotoTile } from "@/components/clinical-photo"
import { BookingFlow } from "@/components/modules/patient/booking"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, StatusCell } from "@/components/grid-cells"
import { InvoicePreview } from "@/components/invoice-preview"
import { PageHeader, StatCard } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  branchName,
  CURRENT_USERS,
  getBranch,
  getPatient,
  getRoom,
  patientConsents,
  patientDietCharts,
  patientInvoices,
  patientLoyalty,
  patientPackages,
  patientPhotos,
  patientPrescriptions,
  procedureName,
  staffName,
  TODAY,
} from "@/lib/data"
import { formatDate, formatINR, formatTime, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Invoice, LoyaltyTxn } from "@/lib/types"

const PATIENT_ID = CURRENT_USERS.patient.id

function useMyAppointments() {
  const { appointments } = useAppointments()
  return useMemo(
    () => appointments.filter((a) => a.patientId === PATIENT_ID).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start)),
    [appointments]
  )
}

const isUpcoming = (a: { date: string; status: string }) => a.date >= TODAY && !["Completed", "Cancelled", "No Show"].includes(a.status)

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------
export function PatientOverview() {
  const patient = getPatient(PATIENT_ID)!
  const appts = useMyAppointments()
  const upcoming = appts.filter(isUpcoming).reverse()
  const next = upcoming[0]
  const pkgs = patientPackages(PATIENT_ID)
  const rx = patientPrescriptions(PATIENT_ID)[0]
  const diet = patientDietCharts(PATIENT_ID)[0]

  return (
    <>
      <PageHeader
        title={`Hello, ${patient.name.split(" ")[0]} 👋`}
        description="Your appointments, records, bills and rewards in one place."
        actions={
          <Button asChild>
            <Link href="/patient/appointments">
              <CalendarPlus /> Book appointment
            </Link>
          </Button>
        }
      />
      {patient.pendingDue > 0 && (
        <Alert>
          <CreditCard />
          <AlertTitle>Balance due: {formatINR(patient.pendingDue)}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>Pay securely online with UPI or card. A receipt will be sent on WhatsApp.</span>
            <Button size="sm" onClick={() => toast.success("Payment successful", { description: "Receipt sent on WhatsApp" })}>
              Pay now
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Upcoming visits" value={upcoming.length} icon={CalendarDays} />
        <StatCard label="Package sessions left" value={pkgs.reduce((s, p) => s + p.totalSessions - p.usedSessions, 0)} icon={Package} tone="info" />
        <StatCard label="Loyalty points" value={patient.loyaltyPoints} icon={Gift} tone="success" hint={`Worth ${formatINR(patient.loyaltyPoints)}`} />
        <StatCard label="Total visits" value={patient.visits} icon={Stethoscope} tone="warning" />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Next appointment</CardTitle>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/patient/appointments">
                  All <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {next ? (
              <div className="flex flex-wrap items-center gap-5 rounded-xl bg-gradient-to-br from-primary/10 to-transparent p-5">
                <div className="flex size-16 flex-col items-center justify-center rounded-xl bg-background shadow-xs">
                  <span className="text-xs text-muted-foreground uppercase">{weekday(next.date)}</span>
                  <span className="text-2xl leading-none font-semibold">{Number(next.date.slice(8))}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-lg font-semibold">{procedureName(next.procedureId)}</p>
                  <p className="text-sm text-muted-foreground">
                    <Clock className="mr-1 inline size-3.5" />
                    {formatDate(next.date)}, {formatTime(next.start)} · with {staffName(next.doctorId)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <MapPin className="mr-1 inline size-3.5" />
                    {getBranch(next.branchId)?.address}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <StatusBadge status={next.status} />
                  <Button size="sm" variant="outline" onClick={() => toast.success("Reschedule request sent")}>
                    Reschedule
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming appointments.</p>
            )}
            <div className="mt-4 space-y-2">
              {upcoming.slice(1, 4).map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                  <span>
                    <span className="font-medium">{procedureName(a.procedureId)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(a.date)}, {formatTime(a.start)} · {staffName(a.doctorId)}
                    </span>
                  </span>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>My packages</CardTitle>
            <CardDescription>1 session is deducted after each procedure</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {pkgs.map((p) => (
              <div key={p.id} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{p.name}</span>
                </div>
                <Progress value={(p.usedSessions / p.totalSessions) * 100} />
                <p className="text-xs text-muted-foreground">
                  {p.totalSessions - p.usedSessions} of {p.totalSessions} left · valid till {formatDate(p.validTill)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {rx && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Pill className="size-4 text-primary" /> Latest prescription
              </CardTitle>
              <CardDescription>
                {formatDate(rx.date)} · {staffName(rx.doctorId)} · {rx.diagnosis}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {rx.medicines.map((m) => (
                <div key={m.name} className="flex justify-between gap-3">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-right text-muted-foreground">{m.frequency}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
        {diet && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Salad className="size-4 text-primary" /> {diet.title}
              </CardTitle>
              <CardDescription>Goal: {diet.goal}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-sm">
              {diet.meals.slice(0, 4).map((m) => (
                <div key={m.time} className="flex gap-3">
                  <span className="w-36 shrink-0 text-xs text-primary">{m.time}</span>
                  <span className="text-muted-foreground">{m.items}</span>
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/patient/records">
                  See full chart <ArrowRight />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5" /> Only you can see these records. Access is logged as per the DPDP Act.
      </p>
    </>
  )
}

// ---------------------------------------------------------------------------
// Appointments + online booking
// ---------------------------------------------------------------------------
export function PatientAppointments() {
  const appts = useMyAppointments()
  const upcoming = appts.filter(isUpcoming).reverse()
  const past = appts.filter((a) => !isUpcoming(a))
  return (
    <>
      <PageHeader title="Appointments" description="Book online, see upcoming visits and your visit history." />
      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="book">Book new</TabsTrigger>
          <TabsTrigger value="history">History ({past.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="upcoming" className="mt-2 grid gap-3 md:grid-cols-2">
          {upcoming.map((a) => (
            <Card key={a.id}>
              <CardHeader>
                <CardTitle className="text-base">{procedureName(a.procedureId)}</CardTitle>
                <CardDescription>
                  {weekday(a.date)}, {formatDate(a.date)} · {formatTime(a.start)}
                </CardDescription>
                <CardAction>
                  <StatusBadge status={a.status} />
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p>
                  <Stethoscope className="mr-1.5 inline size-3.5" />
                  {staffName(a.doctorId)}
                </p>
                <p>
                  <MapPin className="mr-1.5 inline size-3.5" />
                  {branchName(a.branchId)} {getRoom(a.roomId) ? `· ${getRoom(a.roomId)?.name}` : ""}
                </p>
              </CardContent>
              <CardFooter className="gap-2">
                <Button size="sm" variant="outline" onClick={() => toast.success("Reschedule request sent")}>
                  Reschedule
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => toast.success("Cancellation confirmed on WhatsApp")}>
                  Cancel
                </Button>
              </CardFooter>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="book" className="mt-2">
          <BookingFlow />
        </TabsContent>
        <TabsContent value="history" className="mt-2">
          <Card>
            <CardContent className="divide-y">
              {past.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="w-28 text-muted-foreground">{formatDate(a.date)}</span>
                  <span className="flex-1 font-medium">{procedureName(a.procedureId)}</span>
                  <span className="text-muted-foreground">{staffName(a.doctorId)}</span>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// ---------------------------------------------------------------------------
// Medical records
// ---------------------------------------------------------------------------
export function PatientRecords() {
  const rx = patientPrescriptions(PATIENT_ID)
  const photos = patientPhotos(PATIENT_ID)
  const diet = patientDietCharts(PATIENT_ID)
  const consents = patientConsents(PATIENT_ID)
  return (
    <>
      <PageHeader title="Medical records" description="Prescriptions, treatment photos, diet charts and consent forms." />
      <Tabs defaultValue="rx">
        <TabsList>
          <TabsTrigger value="rx">Prescriptions</TabsTrigger>
          <TabsTrigger value="photos">Photos</TabsTrigger>
          <TabsTrigger value="diet">Diet charts</TabsTrigger>
          <TabsTrigger value="consents">Consents</TabsTrigger>
        </TabsList>
        <TabsContent value="rx" className="mt-2 grid gap-4 md:grid-cols-2">
          {rx.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <CardTitle className="text-base">{r.diagnosis}</CardTitle>
                <CardDescription>
                  {formatDate(r.date)} · {staffName(r.doctorId)}
                </CardDescription>
                <CardAction>
                  <Button size="icon-sm" variant="ghost" aria-label="Download" onClick={() => toast.success("Prescription PDF downloaded")}>
                    <Download />
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {r.medicines.map((m) => (
                  <div key={m.name} className="rounded-lg bg-muted/40 p-2.5">
                    <p className="font-medium">{m.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.dosage} · {m.frequency} · {m.duration}
                    </p>
                  </div>
                ))}
                {r.advice && <p className="text-xs text-muted-foreground">Advice: {r.advice}</p>}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="photos" className="mt-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p) => (
              <ClinicalPhotoTile key={p.id} photo={p} />
            ))}
          </div>
        </TabsContent>
        <TabsContent value="diet" className="mt-2 space-y-4">
          {diet.map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <CardTitle>{d.title}</CardTitle>
                <CardDescription>
                  {formatDate(d.date)} · {staffName(d.doctorId)} · Goal: {d.goal}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {d.meals.map((m) => (
                  <div key={m.time} className="rounded-lg border p-3">
                    <p className="text-xs font-medium text-primary">{m.time}</p>
                    <p className="text-sm">{m.items}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="consents" className="mt-2">
          <Card>
            <CardContent className="divide-y">
              {consents.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="flex-1">
                    <span className="block font-medium">{procedureName(c.procedureId)}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(c.date)} · {c.signedVia}
                    </span>
                  </span>
                  <StatusBadge status={c.status} />
                  {c.status === "Pending" ? (
                    <Button size="sm" onClick={() => toast.success("Consent signed online")}>
                      Review &amp; sign
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => toast.success("Consent PDF downloaded")}>
                      <Download /> PDF
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

// ---------------------------------------------------------------------------
// Billing & packages
// ---------------------------------------------------------------------------
export function PatientBilling() {
  const rows = patientInvoices(PATIENT_ID)
  const pkgs = patientPackages(PATIENT_ID)
  const [preview, setPreview] = useState<Invoice | null>(null)
  const due = rows.reduce((s, i) => s + i.total - i.paid, 0)
  const cols = useMemo<ColDef<Invoice>[]>(
    () => [
      { field: "number", headerName: "Invoice", minWidth: 190 },
      { field: "date", valueFormatter: dateFormatter },
      { headerName: "For", valueGetter: (p) => p.data?.items.map((i) => i.description).join(", "), minWidth: 240 },
      { field: "total", valueFormatter: inrFormatter },
      { field: "paid", valueFormatter: inrFormatter },
      { field: "mode", maxWidth: 110 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    []
  )
  return (
    <>
      <PageHeader title="Bills & packages" description="All your invoices with GST, and the balance on your treatment packages." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total paid" value={formatINR(rows.reduce((s, i) => s + i.paid, 0))} icon={Receipt} tone="success" />
        <StatCard label="Balance due" value={formatINR(due)} icon={CreditCard} tone={due ? "danger" : "default"} />
        <StatCard label="Active packages" value={pkgs.filter((p) => p.usedSessions < p.totalSessions).length} icon={Package} tone="info" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {pkgs.map((p) => (
          <Card key={p.id}>
            <CardHeader>
              <CardTitle className="text-base">{p.name}</CardTitle>
              <CardDescription>Valid till {formatDate(p.validTill)}</CardDescription>
              <CardAction>
                <Badge variant="secondary">{p.totalSessions - p.usedSessions} left</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex gap-1">
                {Array.from({ length: p.totalSessions }, (_, i) => (
                  <span key={i} className={cn("h-2 flex-1 rounded-full", i < p.usedSessions ? "bg-primary" : "bg-muted")} />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {p.usedSessions} of {p.totalSessions} sessions used · paid {formatINR(p.amount)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <DataGrid rowData={rows} columnDefs={cols} autoHeight hideSearch onRowClicked={setPreview} />
      <InvoicePreview self invoice={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Loyalty
// ---------------------------------------------------------------------------
const LOYALTY_COLS: ColDef<LoyaltyTxn>[] = [
  { field: "date", valueFormatter: dateFormatter },
  { field: "type", cellRenderer: StatusCell },
  { field: "points", valueFormatter: (p) => (p.value > 0 ? `+${p.value}` : String(p.value)), cellClass: (p) => (p.value < 0 ? "text-rose-600" : "text-emerald-600") },
  { field: "reference", minWidth: 200 },
  { field: "balance" },
]

export function PatientLoyalty() {
  const patient = getPatient(PATIENT_ID)!
  const { loyalty } = useClinicRecords()
  const ledger = useMemo(() => [...loyalty.filter((l) => l.patientId === PATIENT_ID).reverse(), ...patientLoyalty(PATIENT_ID)], [loyalty])
  const tier = patient.loyaltyPoints >= 3000 ? "Platinum" : patient.loyaltyPoints >= 1000 ? "Gold" : "Silver"
  const nextTier = tier === "Silver" ? 1000 : 3000
  return (
    <>
      <PageHeader title="Loyalty rewards" description="Earn 1 point for every ₹100 you spend. Use points on your next bill — 1 point = ₹1." />
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <Card className="overflow-hidden bg-gradient-to-br from-primary to-teal-700 text-primary-foreground">
          <CardContent className="space-y-6 py-2">
            <div className="flex items-center justify-between">
              <span className="text-sm opacity-80">Skinfinity Derma Rewards</span>
              <Badge className="bg-white/20 text-white">{tier}</Badge>
            </div>
            <div>
              <p className="text-4xl font-semibold tabular-nums">{patient.loyaltyPoints}</p>
              <p className="text-sm opacity-80">points · worth {formatINR(patient.loyaltyPoints)}</p>
            </div>
            {tier !== "Platinum" && (
              <div className="space-y-1.5">
                <Progress value={(patient.loyaltyPoints / nextTier) * 100} className="bg-white/20 [&>*]:bg-white" />
                <p className="text-xs opacity-80">{nextTier - patient.loyaltyPoints} points to {tier === "Silver" ? "Gold" : "Platinum"}</p>
              </div>
            )}
            <p className="font-mono text-xs opacity-70">{patient.uhid}</p>
          </CardContent>
        </Card>
        <DataGrid rowData={ledger} columnDefs={LOYALTY_COLS} height={380} hideSearch pageSize={10} />
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
export function PatientFeedback() {
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const lastVisit = useMyAppointments().find((a) => a.status === "Completed")

  return (
    <>
      <PageHeader title="Feedback" description="Tell us how your last visit went. It helps us get better." />
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{lastVisit ? `${procedureName(lastVisit.procedureId)} on ${formatDate(lastVisit.date)}` : "Your last visit"}</CardTitle>
          <CardDescription>{lastVisit && `with ${staffName(lastVisit.doctorId)} at ${branchName(lastVisit.branchId)}`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {submitted ? (
            <div className="space-y-3 rounded-xl bg-emerald-500/10 p-6 text-center">
              <p className="text-lg font-semibold">Thank you! 💚</p>
              {rating === 5 ? (
                <>
                  <p className="text-sm text-muted-foreground">Would you share your experience on Google? It takes 30 seconds.</p>
                  <Button onClick={() => toast.success("Opening Google review page…")}>Review us on Google</Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Our clinic manager will reach out to you within 24 hours.</p>
              )}
            </div>
          ) : (
            <>
              <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} aria-label={`${n} stars`}>
                    <Star className={cn("size-9 transition", (hover || rating) >= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
                  </button>
                ))}
              </div>
              <Textarea rows={4} placeholder="What did you like? What could be better?" value={comment} onChange={(e) => setComment(e.target.value)} />
              <Button disabled={!rating} onClick={() => setSubmitted(true)}>
                Submit feedback
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
export function PatientChat() {
  return <ChatPanel patientId={PATIENT_ID} side="patient" authorId={PATIENT_ID} title="Chat with your clinic" note="Your doctor and the front desk both see this chat. In an emergency, please call." className="h-[calc(100dvh-7rem)]" />
}

export function PatientProfile() {
  const p = getPatient(PATIENT_ID)!
  return (
    <>
      <PageHeader
        title="My profile"
        description="Keep your details up to date. Changes to mobile number need OTP verification."
        actions={<Button onClick={() => toast.success("Profile saved")}>Save changes</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {[
              ["Full name", p.name],
              ["Mobile", p.phone],
              ["Email", p.email],
              ["Date of birth", p.dob],
              ["City", p.city],
              ["Blood group", p.bloodGroup],
            ].map(([k, v]) => (
              <div key={k} className="space-y-1.5">
                <Label>{k}</Label>
                <Input defaultValue={v} type={k === "Date of birth" ? "date" : "text"} />
              </div>
            ))}
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Allergies</Label>
              <Input defaultValue={p.allergies} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Privacy & notifications</CardTitle>
            <CardDescription>Your consent preferences under the DPDP Act, 2023</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              ["Appointment reminders on WhatsApp", true],
              ["Bills and payment receipts on WhatsApp", true],
              ["Offers and new treatments", false],
              ["Allow clinical photos to be used (anonymised) for training", false],
            ].map(([label, on]) => (
              <Label key={label as string} className="flex items-center justify-between gap-4 rounded-lg border p-3 font-normal">
                {label}
                <Switch defaultChecked={on as boolean} />
              </Label>
            ))}
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => toast.success("Your data export will be emailed within 24 hours")}>
                <Download /> Download my data
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
