"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import {
  ArrowLeft,
  Cake,
  CalendarPlus,
  CircleAlert,
  ClipboardList,
  Droplet,
  Mail,
  MapPin,
  MessageCircle,
  PenLine,
  Phone,
  Plus,
  Receipt,
  Salad,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { ClinicalPhotoTile } from "@/components/clinical-photo"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, StatusCell, timeFormatter } from "@/components/grid-cells"
import { SignaturePad } from "@/components/signature-pad"
import { StatusBadge } from "@/components/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  branchName,
  CURRENT_USERS,
  getPatient,
  getRoom,
  isBirthdayInCurrentMonth,
  patientAppointments,
  patientConsents,
  patientDietCharts,
  patientInvoices,
  patientLoyalty,
  patientNotes,
  patientPackages,
  patientPhotos,
  patientPrescriptions,
  procedureName,
  staffName,
  TODAY,
} from "@/lib/data"
import { formatDate, formatINR, formatTime, initials, ROLE_LABELS } from "@/lib/format"
import { getStaff } from "@/lib/data"
import type { Appointment, ClinicalNote, Invoice, LoyaltyTxn, Prescription } from "@/lib/types"

type Mode = "admin" | "doctor"

function InfoRow({ icon: Icon, children }: { icon: typeof Phone; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </div>
  )
}

function NewPrescriptionDialog({ onSave }: { onSave: (rx: Prescription) => void }) {
  const [open, setOpen] = useState(false)
  const [diagnosis, setDiagnosis] = useState("")
  const [advice, setAdvice] = useState("")
  const [meds, setMeds] = useState([{ name: "", dosage: "", frequency: "", duration: "" }])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <ClipboardList /> New prescription
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New prescription</DialogTitle>
          <DialogDescription>Appears instantly in the patient portal and can be shared on WhatsApp.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Diagnosis</Label>
            <Input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="e.g. Androgenetic alopecia" />
          </div>
          <div className="space-y-2">
            <Label>Medicines</Label>
            {meds.map((m, i) => (
              <div key={i} className="grid grid-cols-[2fr_1fr_1.5fr_1fr_auto] gap-2">
                {(["name", "dosage", "frequency", "duration"] as const).map((k) => (
                  <Input
                    key={k}
                    placeholder={k[0].toUpperCase() + k.slice(1)}
                    value={m[k]}
                    onChange={(e) => setMeds(meds.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                  />
                ))}
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setMeds(meds.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setMeds([...meds, { name: "", dosage: "", frequency: "", duration: "" }])}>
              <Plus /> Add medicine
            </Button>
          </div>
          <div className="space-y-2">
            <Label>Advice</Label>
            <Textarea value={advice} onChange={(e) => setAdvice(e.target.value)} placeholder="Lifestyle advice, follow-up…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!diagnosis}
            onClick={() => {
              onSave({
                id: `RX-NEW-${Date.now()}`,
                patientId: "",
                doctorId: CURRENT_USERS.doctor.id,
                date: TODAY,
                diagnosis,
                medicines: meds.filter((m) => m.name),
                advice,
              })
              setOpen(false)
              setDiagnosis("")
              setAdvice("")
              setMeds([{ name: "", dosage: "", frequency: "", duration: "" }])
              toast.success("Prescription saved", { description: "Shared to patient portal and WhatsApp" })
            }}
          >
            Save &amp; share
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConsentDialog({ procedure }: { procedure: string }) {
  const [signed, setSigned] = useState(false)
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <PenLine /> Sign on tablet
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Informed consent — {procedure}</DialogTitle>
          <DialogDescription>Hand the tablet to the patient. The signed copy is stored against this procedure.</DialogDescription>
        </DialogHeader>
        <div className="max-h-32 space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          <p>
            I confirm that the nature, purpose, expected results, risks (including redness, swelling, bruising, infection and
            pigmentation changes) and alternatives of the above procedure have been explained to me in a language I understand.
          </p>
          <p>I consent to clinical photographs being taken for my medical record. These will not be shared without my permission.</p>
          <p>I understand my data is processed in line with the Digital Personal Data Protection Act, 2023.</p>
        </div>
        <SignaturePad onChange={setSigned} />
        <DialogFooter>
          <Button
            disabled={!signed}
            onClick={() => {
              setOpen(false)
              toast.success("Consent signed", { description: `Saved against ${procedure} with timestamp & device ID` })
            }}
          >
            Save signed consent
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PatientChart({ patientId, mode, backHref }: { patientId: string; mode: Mode; backHref: string }) {
  const patient = getPatient(patientId)
  const [extraNotes, setExtraNotes] = useState<ClinicalNote[]>([])
  const [extraRx, setExtraRx] = useState<Prescription[]>([])
  const [noteText, setNoteText] = useState("")
  const [noteType, setNoteType] = useState<ClinicalNote["type"]>("Consultation")

  const data = useMemo(
    () => ({
      appointments: patientAppointments(patientId),
      invoices: patientInvoices(patientId),
      packages: patientPackages(patientId),
      loyalty: patientLoyalty(patientId),
      notes: patientNotes(patientId),
      prescriptions: patientPrescriptions(patientId),
      consents: patientConsents(patientId),
      photos: patientPhotos(patientId),
      diet: patientDietCharts(patientId),
    }),
    [patientId]
  )

  const apptCols = useMemo<ColDef<Appointment>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, sort: "desc", maxWidth: 130 },
      { field: "start", headerName: "Time", valueFormatter: timeFormatter, maxWidth: 110 },
      { field: "procedureId", headerName: "Procedure", valueFormatter: (p) => procedureName(p.value), minWidth: 200 },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value) },
      { field: "therapistId", headerName: "Therapist", valueFormatter: (p) => staffName(p.value) },
      { field: "roomId", headerName: "Room", valueFormatter: (p) => getRoom(p.value)?.name ?? "" },
      { field: "status", cellRenderer: StatusCell, maxWidth: 130 },
    ],
    []
  )
  const invCols = useMemo<ColDef<Invoice>[]>(
    () => [
      { field: "number", headerName: "Invoice", minWidth: 180 },
      { field: "date", valueFormatter: dateFormatter, sort: "desc" },
      { headerName: "Items", valueGetter: (p) => p.data?.items.map((i) => i.description).join(", "), minWidth: 220 },
      { field: "total", valueFormatter: inrFormatter },
      { field: "paid", valueFormatter: inrFormatter },
      { field: "mode", maxWidth: 110 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 110 },
    ],
    []
  )
  const loyaltyCols = useMemo<ColDef<LoyaltyTxn>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter },
      { field: "type", cellRenderer: StatusCell },
      { field: "points", cellClass: (p) => (p.value < 0 ? "text-rose-600" : "text-emerald-600") },
      { field: "reference", minWidth: 200 },
      { field: "balance" },
    ],
    []
  )

  if (!patient) return <p className="text-muted-foreground">Patient not found.</p>

  const notes = [...extraNotes, ...data.notes]
  const prescriptions = [...extraRx, ...data.prescriptions]
  const upcoming = data.appointments.filter((a) => a.date >= TODAY && !["Cancelled", "Completed", "No Show"].includes(a.status)).at(-1)
  const hasAllergy = patient.allergies !== "None known"
  const isBirthdayMonth = isBirthdayInCurrentMonth(patient.dob)
  const [birthdayOpen, setBirthdayOpen] = useState(isBirthdayMonth)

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
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href={backHref}>
            <ArrowLeft /> Back
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-start gap-6">
          <Avatar className="size-16">
            <AvatarFallback className="bg-primary/10 text-lg text-primary">{initials(patient.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-56 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{patient.name}</h1>
              <StatusBadge status={patient.status} />
              {patient.tags.map((t) => (
                <Badge key={t} variant="outline">
                  {t}
                </Badge>
              ))}
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {patient.uhid} · {patient.gender}, {patient.age} yrs · DOB {formatDate(patient.dob)}
            </p>
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <InfoRow icon={Phone}>{patient.phone}</InfoRow>
              <InfoRow icon={Mail}>{patient.email}</InfoRow>
              <InfoRow icon={MapPin}>
                {patient.city} · Home branch: {branchName(patient.branchId)}
              </InfoRow>
              <InfoRow icon={Droplet}>Blood group {patient.bloodGroup}</InfoRow>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Visits", value: patient.visits },
              { label: "Lifetime value", value: formatINR(patient.totalSpent) },
              { label: "Pending due", value: formatINR(patient.pendingDue), alert: patient.pendingDue > 0 },
              { label: "Loyalty points", value: patient.loyaltyPoints },
            ].map((s) => (
              <div key={s.label} className="min-w-28 rounded-lg border bg-muted/30 px-3 py-2">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className={`font-semibold tabular-nums ${s.alert ? "text-rose-600 dark:text-rose-400" : ""}`}>{s.value}</p>
              </div>
            ))}
          </div>
          <div className="flex w-full flex-wrap gap-2 border-t pt-4">
            <Button size="sm" variant="outline" onClick={() => toast.success("Appointment booking opened")}>
              <CalendarPlus /> Book appointment
            </Button>
            {mode === "admin" && (
              <Button size="sm" variant="outline" onClick={() => toast.success("Invoice draft created")}>
                <Receipt /> New invoice
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => toast.success("WhatsApp message queued", { description: patient.phone })}>
              <MessageCircle /> WhatsApp
            </Button>
            {patient.pendingDue > 0 && (
              <Button size="sm" variant="outline" onClick={() => toast.success("Payment reminder sent", { description: "WhatsApp + SMS with pay link" })}>
                <CircleAlert /> Send payment reminder
              </Button>
            )}
            {upcoming && (
              <span className="ml-auto self-center text-sm text-muted-foreground">
                Next visit: <span className="font-medium text-foreground">{formatDate(upcoming.date)}, {formatTime(upcoming.start)}</span> ·{" "}
                {procedureName(upcoming.procedureId)}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {hasAllergy && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>Allergy alert</AlertTitle>
          <AlertDescription>{patient.allergies}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue={mode === "doctor" ? "notes" : "visits"}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="visits">Visits ({data.appointments.length})</TabsTrigger>
          <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
          <TabsTrigger value="rx">Prescriptions ({prescriptions.length})</TabsTrigger>
          <TabsTrigger value="photos">Photos ({data.photos.length})</TabsTrigger>
          <TabsTrigger value="consents">Consents ({data.consents.length})</TabsTrigger>
          <TabsTrigger value="packages">Packages ({data.packages.length})</TabsTrigger>
          <TabsTrigger value="billing">Bills ({data.invoices.length})</TabsTrigger>
          <TabsTrigger value="loyalty">Loyalty</TabsTrigger>
          <TabsTrigger value="diet">Diet charts</TabsTrigger>
        </TabsList>

        <TabsContent value="visits">
          <DataGrid rowData={data.appointments} columnDefs={apptCols} autoHeight hideSearch />
        </TabsContent>

        <TabsContent value="notes" className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle>Clinical notes</CardTitle>
              <CardDescription>Consultation and session notes with author and history</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-5 border-l pl-6">
                {notes.map((n) => {
                  const author = getStaff(n.authorId)
                  return (
                    <li key={n.id} className="relative">
                      <span className="absolute top-1.5 -left-[29px] size-2.5 rounded-full border-2 border-background bg-primary" />
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{formatDate(n.date)}</span>
                        <span>{formatTime(n.time)}</span>
                        <Badge variant="secondary">{n.type}</Badge>
                        <span>
                          by {author?.name ?? "—"} ({author ? ROLE_LABELS[author.role] : ""})
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium">{n.title}</p>
                      <p className="text-sm text-muted-foreground">{n.text}</p>
                    </li>
                  )
                })}
              </ol>
            </CardContent>
          </Card>
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Add note</CardTitle>
              <CardDescription>Signed as {mode === "doctor" ? CURRENT_USERS.doctor.name : CURRENT_USERS["super-admin"].name}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select value={noteType} onValueChange={(v) => setNoteType(v as ClinicalNote["type"])}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Consultation", "Session", "Counselling"].map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Textarea rows={6} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Findings, treatment given, advice, next steps…" />
              <Button
                className="w-full"
                disabled={!noteText.trim()}
                onClick={() => {
                  setExtraNotes([
                    {
                      id: `NT-NEW-${extraNotes.length}`,
                      patientId,
                      authorId: mode === "doctor" ? CURRENT_USERS.doctor.id : CURRENT_USERS["super-admin"].id,
                      date: TODAY,
                      time: "12:30",
                      type: noteType,
                      title: `${noteType} note`,
                      text: noteText,
                    },
                    ...extraNotes,
                  ])
                  setNoteText("")
                  toast.success("Note saved to patient history")
                }}
              >
                Save note
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rx" className="space-y-4">
          {mode === "doctor" && (
            <div className="flex justify-end">
              <NewPrescriptionDialog onSave={(rx) => setExtraRx([{ ...rx, patientId }, ...extraRx])} />
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {prescriptions.map((rx) => (
              <Card key={rx.id}>
                <CardHeader>
                  <CardTitle className="text-base">{rx.diagnosis}</CardTitle>
                  <CardDescription>
                    {formatDate(rx.date)} · {staffName(rx.doctorId)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-1.5 text-sm">
                    {rx.medicines.map((m) => (
                      <li key={m.name} className="flex justify-between gap-3 border-b border-dashed pb-1.5 last:border-0">
                        <span className="font-medium">{m.name}</span>
                        <span className="text-right text-muted-foreground">
                          {m.dosage} · {m.frequency} · {m.duration}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {rx.advice && <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">Advice: {rx.advice}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="photos">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {data.photos.map((p) => (
              <ClinicalPhotoTile key={p.id} photo={p} />
            ))}
          </div>
          {!data.photos.length && <p className="text-sm text-muted-foreground">No photos yet.</p>}
        </TabsContent>

        <TabsContent value="consents">
          <Card>
            <CardContent className="divide-y">
              {data.consents.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{procedureName(c.procedureId)}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(c.date)} · via {c.signedVia} · witness {c.witness}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                  {c.status === "Pending" && <ConsentDialog procedure={procedureName(c.procedureId)} />}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="packages" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.packages.map((pk) => {
            const left = pk.totalSessions - pk.usedSessions
            return (
              <Card key={pk.id}>
                <CardHeader>
                  <CardTitle className="text-base">{pk.name}</CardTitle>
                  <CardDescription>
                    Bought {formatDate(pk.purchasedOn)} · valid till {formatDate(pk.validTill)}
                  </CardDescription>
                  <CardAction>
                    <Badge variant={left ? "secondary" : "outline"}>{left ? `${left} left` : "Used up"}</Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Progress value={(pk.usedSessions / pk.totalSessions) * 100} />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      {pk.usedSessions} of {pk.totalSessions} sessions used
                    </span>
                    <span>{formatINR(pk.amount)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">1 session is auto-deducted each time this procedure is billed.</p>
                </CardContent>
              </Card>
            )
          })}
          {!data.packages.length && <p className="text-sm text-muted-foreground">No packages purchased.</p>}
        </TabsContent>

        <TabsContent value="billing">
          <DataGrid rowData={data.invoices} columnDefs={invCols} autoHeight hideSearch />
        </TabsContent>

        <TabsContent value="loyalty">
          <DataGrid rowData={data.loyalty} columnDefs={loyaltyCols} height={420} hideSearch pageSize={10} />
        </TabsContent>

        <TabsContent value="diet" className="space-y-4">
          {mode === "doctor" && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => toast.success("Diet chart sent on WhatsApp", { description: patient.phone })}>
                <Salad /> Issue diet chart
              </Button>
            </div>
          )}
          {data.diet.map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <CardTitle className="text-base">{d.title}</CardTitle>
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
          {!data.diet.length && <p className="text-sm text-muted-foreground">No diet charts issued.</p>}
        </TabsContent>
      </Tabs>
    </>
  )
}
