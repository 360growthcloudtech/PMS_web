"use client"

import { useState } from "react"
import { CalendarCheck, CalendarPlus, Coffee, CupSoda, FileText, Gift, Hourglass, ImageIcon, MessageCircle, Minus, Moon, MoveHorizontal, PenLine, Pill, Plus, Receipt, RotateCcw, Salad, Sun, Sunrise, Utensils } from "lucide-react"
import { toast } from "sonner"
import { ClinicalPhotoTile, photoBackground } from "@/components/clinical-photo"
import { SignaturePad } from "@/components/signature-pad"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { signConsent } from "@/components/use-clinic-records"
import { addDays, procedureName, staffName, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { formatDate, formatDateShort, formatINR, formatTime } from "@/lib/format"
import { tierFor } from "@/lib/loyalty"
import type { Appointment, ClinicalPhoto, Consent, DietChart, Invoice, LoyaltyTxn, PatientPackage, Prescription, VisitRecord } from "@/lib/types"
import { cn } from "@/lib/utils"

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

interface Stat {
  label: string
  value: React.ReactNode
  hint?: string
  tone?: "alert" | "warn"
}

/** The tab's answer at a glance, with its main action on the right. */
export function StatStrip({ stats, action }: { stats: Stat[]; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card pr-3 max-sm:pb-3">
      <dl className="grid min-w-0 flex-1 auto-cols-fr grid-flow-col divide-x max-sm:min-w-full max-sm:grid-flow-row max-sm:grid-cols-2 max-sm:divide-x-0">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0 px-4 py-2">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className={cn("text-base leading-snug font-semibold tabular-nums", s.tone === "alert" && "text-destructive", s.tone === "warn" && "text-amber-700 dark:text-amber-300")}>
              {s.value} {s.hint && <span className="text-xs font-normal text-muted-foreground">{s.hint}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {action && <div className="flex gap-2 max-sm:pl-3">{action}</div>}
    </div>
  )
}

function Panel({ title, note, children, className }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <h2 className="flex flex-wrap items-baseline gap-x-2 border-b bg-muted/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
        {title} {note && <span className="font-normal">{note}</span>}
      </h2>
      {children}
    </section>
  )
}

function Empty({ icon: Icon, title, children }: { icon: typeof Pill; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card/50 p-8 text-center text-[13px] text-muted-foreground">
      <Icon className="size-6 text-primary/60" aria-hidden />
      <p className="font-medium text-foreground">{title}</p>
      {children}
    </div>
  )
}

function DateBlock({ date }: { date: string }) {
  const [day, month] = formatDate(date).split(" ")
  return (
    <time dateTime={date} className="flex w-16 shrink-0 flex-col items-center justify-center self-stretch border-r bg-muted/50 py-2 leading-tight">
      <span className="text-lg font-semibold tabular-nums">{day}</span>
      <span className="text-[11px] font-medium text-muted-foreground uppercase">
        {month} &rsquo;{date.slice(2, 4)}
      </span>
    </time>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

// ---------------------------------------------------------------------------
// Prescriptions
// ---------------------------------------------------------------------------

type Medicine = Prescription["medicines"][number]

const DAYS = { day: 1, week: 7, month: 30 }

/** Length of a course in days, or null when the written duration does not say. */
function courseDays(duration: string) {
  const m = /^\s*(\d+)\s*(day|week|month)s?\b/i.exec(duration)
  return m ? Number(m[1]) * DAYS[m[2].toLowerCase() as keyof typeof DAYS] : null
}

const isFinished = (rx: Prescription, m: Medicine) => {
  const days = courseDays(m.duration)
  return days !== null && addDays(rx.date, days) <= TODAY
}

/** What the patient should be taking now. The newest prescription of a medicine wins. */
function currentMedicines(prescriptions: Prescription[]) {
  const seen = new Set<string>()
  return prescriptions
    .flatMap((rx) => rx.medicines.map((m) => ({ rx, m })))
    .filter(({ m }) => {
      const key = m.name.trim().toLowerCase()
      return !seen.has(key) && seen.add(key)
    })
    .filter(({ rx, m }) => !isFinished(rx, m))
}

export function PrescriptionsTab({ prescriptions, onAdd, onRepeat }: { prescriptions: Prescription[]; onAdd: () => void; onRepeat: (rx: Prescription) => void }) {
  const add = (
    <Button size="sm" className="text-[13px]!" onClick={onAdd}>
      <Plus /> New prescription
    </Button>
  )
  if (!prescriptions.length)
    return (
      <Empty icon={Pill} title="No prescriptions yet">
        {add}
      </Empty>
    )

  const current = currentMedicines(prescriptions)
  const latest = prescriptions[0]
  return (
    <>
      <StatStrip
        stats={[
          { label: "Current medicines", value: current.length },
          { label: "Latest diagnosis", value: latest.diagnosis },
          { label: "Last prescribed", value: formatDate(latest.date), hint: staffName(latest.doctorId) },
        ]}
        action={add}
      />
      {current.length > 0 && (
        <Panel title="Current medicines" note="from all prescriptions, by date and duration">
          <ul className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-3">
            {current.map(({ rx, m }) => {
              const days = courseDays(m.duration)
              const left = days === null ? null : dayDiff(addDays(rx.date, days), TODAY)
              return (
                <li key={m.name} className="flex gap-2.5 bg-card px-3 py-2.5 text-[13px]">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <Pill className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{[m.dosage, m.frequency].filter(Boolean).join(" · ")}</p>
                    {days !== null && left !== null ? (
                      <div className="mt-1.5 flex items-center gap-2 text-xs">
                        <Progress value={((days - left) / days) * 100} aria-label={`${m.name} course`} className="flex-1" />
                        <span className={cn("whitespace-nowrap tabular-nums", left <= 7 && "font-medium text-amber-700 dark:text-amber-300")}>{plural(left, "day")} left</span>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs">
                        {/ongoing/i.test(m.duration) ? "Ongoing" : `Duration: ${m.duration || "not written"}`} since {formatDateShort(rx.date)}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
            {/* Keeps the unfilled end of the last row the same colour as the cells. */}
            <li aria-hidden className={cn("bg-card max-sm:hidden", current.length % 2 === 0 && "sm:hidden", current.length % 3 === 0 ? "xl:hidden" : "xl:block", current.length % 3 === 1 && "xl:col-span-2")} />
          </ul>
        </Panel>
      )}
      <ol className="space-y-3">
        {prescriptions.map((rx) => (
          <li key={rx.id} className="flex overflow-hidden rounded-xl border bg-card shadow-xs">
            <DateBlock date={rx.date} />
            <div className="min-w-0 flex-1">
              <header className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <div className="min-w-40 flex-1">
                  <h3 className="text-sm font-semibold">{rx.diagnosis}</h3>
                  <p className="text-xs text-muted-foreground">
                    {staffName(rx.doctorId)} · {plural(rx.medicines.length, "medicine")}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="text-[13px]!" title="Start a new prescription with these medicines" onClick={() => onRepeat(rx)}>
                  <RotateCcw /> Repeat
                </Button>
              </header>
              <table className="w-full border-t text-left text-[13px]">
                <thead className="text-xs text-muted-foreground max-sm:sr-only">
                  <tr className="[&>th]:px-3 [&>th]:pt-1.5 [&>th]:font-normal">
                    <th className="w-[34%]">Medicine</th>
                    <th className="w-[18%]">Dosage</th>
                    <th className="w-[24%]">When</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rx.medicines.map((m, i) => (
                    <tr key={i} className="max-sm:block max-sm:py-1.5 sm:[&>td]:py-1.5 [&>td]:px-3 max-sm:[&>td]:block">
                      <td className="font-medium">{m.name}</td>
                      <td>{m.dosage || "–"}</td>
                      <td>{m.frequency || "–"}</td>
                      <td>
                        {m.duration || "–"} {isFinished(rx, m) && <span className="ml-1 text-xs text-muted-foreground">(finished)</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rx.advice && (
                <p className="border-t bg-muted/30 px-3 py-1.5 text-[13px]">
                  <span className="text-xs text-muted-foreground">Advice</span> {rx.advice}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

// ---------------------------------------------------------------------------
// Photos & files
// ---------------------------------------------------------------------------

/** Before and after on top of each other; dragging the handle shows more of either. */
function BeforeAfter({ before, after }: { before: ClinicalPhoto; after: ClinicalPhoto }) {
  const [split, setSplit] = useState(50)
  const name = procedureName(before.procedureId)
  const gap = dayDiff(after.date, before.date)
  const tag = "pointer-events-none absolute top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
  return (
    <figure className="overflow-hidden rounded-xl border bg-card">
      <div className="relative aspect-[16/10] has-focus-visible:ring-3 has-focus-visible:ring-ring/50" style={{ background: photoBackground(after) }}>
        <div className="absolute inset-0" style={{ background: photoBackground(before), clipPath: `inset(0 ${100 - split}% 0 0)` }} />
        <span className={cn(tag, "left-2 bg-zinc-900/70")}>Before</span>
        <span className={cn(tag, "right-2 bg-emerald-600")}>After</span>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow" style={{ left: `${split}%` }}>
          <span className="absolute top-1/2 left-1/2 grid size-7 -translate-1/2 place-items-center rounded-full bg-white text-slate-700 shadow-md">
            <MoveHorizontal className="size-4" />
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label={`Compare before and after, ${name}`}
          className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <figcaption className="px-3 py-2">
        <p className="truncate text-[13px] font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">
          {before.area} · {formatDateShort(before.date)} to {formatDate(after.date)}
          {gap > 0 && ` (${plural(gap, "day")})`}
        </p>
      </figcaption>
    </figure>
  )
}

const fileSize = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export function FilesTab({ photos, records, onAdd }: { photos: ClinicalPhoto[]; records: VisitRecord[]; onAdd: () => void }) {
  const files = records.flatMap((r) => (r.kind === "files" ? r.files.map((f) => ({ ...f, record: r })) : [])).reverse()
  const add = (
    <Button size="sm" className="text-[13px]!" onClick={onAdd}>
      <Plus /> Add files
    </Button>
  )
  if (!photos.length && !files.length)
    return (
      <Empty icon={ImageIcon} title="No photos or files yet">
        {add}
      </Empty>
    )

  // Each "before" goes with the first "after" of the same procedure and area taken since.
  const paired = new Set<ClinicalPhoto>()
  const pairs = photos
    .filter((p) => p.label === "Before")
    .flatMap((before) => {
      const after = photos.find((p) => p.label === "After" && !paired.has(p) && p.procedureId === before.procedureId && p.area === before.area && p.date >= before.date)
      if (!after) return []
      paired.add(before).add(after)
      return [{ before, after }]
    })
    .sort((a, b) => b.after.date.localeCompare(a.after.date))
  const single = photos.filter((p) => !paired.has(p))
  const lastDate = [...photos.map((p) => p.date), ...files.map((f) => f.record.date)].sort().at(-1)!

  return (
    <>
      <StatStrip
        stats={[
          { label: "Before and after", value: pairs.length, hint: pairs.length === 1 ? "set" : "sets" },
          { label: "Files", value: files.length },
          { label: "Last added", value: formatDate(lastDate) },
        ]}
        action={add}
      />
      {pairs.length > 0 && (
        <Panel title="Before and after" note="drag the line on a photo to compare">
          <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {pairs.map((p) => (
              <BeforeAfter key={p.before.id} {...p} />
            ))}
          </div>
        </Panel>
      )}
      {single.length > 0 && (
        <Panel title="Other photos">
          <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 xl:grid-cols-5">
            {single.map((p) => (
              <ClinicalPhotoTile key={p.id} photo={p} />
            ))}
          </div>
        </Panel>
      )}
      {files.length > 0 && (
        <Panel title="Files" note="open in a new tab">
          <ul className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
            {files.map((f) => (
              <li key={f.url}>
                <a href={f.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-lg border p-2 outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
                  {f.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local file preview, nothing to optimise
                    <img src={f.url} alt="" className="size-14 shrink-0 rounded-md object-cover" />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                      <FileText className="size-6" />
                    </span>
                  )}
                  <span className="min-w-0 text-[13px]">
                    <b className="block truncate font-semibold">{f.record.caption || f.name}</b>
                    {f.record.caption && <span className="block truncate text-xs text-muted-foreground">{f.name}</span>}
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(f.record.date)} · {fileSize(f.size)}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Consents
// ---------------------------------------------------------------------------

function ConsentText() {
  return (
    <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
      <p>
        I confirm that the nature, purpose, expected results, risks (including redness, swelling, bruising, infection and pigmentation
        changes) and alternatives of the above procedure have been explained to me in a language I understand.
      </p>
      <p>I consent to clinical photographs being taken for my medical record. These will not be shared without my permission.</p>
      <p>I understand my data is processed in line with the Digital Personal Data Protection Act, 2023.</p>
    </div>
  )
}

export function SignConsentDialog({ consent }: { consent: Consent }) {
  const [signed, setSigned] = useState(false)
  const [open, setOpen] = useState(false)
  const procedure = procedureName(consent.procedureId)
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
        <ConsentText />
        <SignaturePad onChange={setSigned} />
        <DialogFooter>
          <Button
            disabled={!signed}
            onClick={() => {
              setOpen(false)
              signConsent(consent.id)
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

const witness = (c: Consent) => (c.witness === "—" ? "Not recorded" : c.witness)

function ViewConsentDialog({ consent: c }: { consent: Consent }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-[13px]!" aria-label={`View consent for ${procedureName(c.procedureId)}`}>
          <FileText /> View
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Informed consent — {procedureName(c.procedureId)}</DialogTitle>
          <DialogDescription>What the patient agreed to.</DialogDescription>
        </DialogHeader>
        <ConsentText />
        <dl className="grid grid-cols-3 gap-3 text-[13px]">
          {[
            ["Signed on", formatDate(c.date)],
            ["Signed by", c.signedVia],
            ["Witness", witness(c)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}

export function ConsentsTab({ consents, upcoming, phone }: { consents: Consent[]; upcoming: Appointment[]; phone: string }) {
  if (!consents.length)
    return (
      <Empty icon={PenLine} title="No consents yet">
        <p>A consent form appears here when a procedure is booked.</p>
      </Empty>
    )
  const pending = consents.filter((c) => c.status === "Pending")
  const signed = consents.filter((c) => c.status === "Signed").sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <StatStrip
        stats={[
          { label: "To be signed", value: pending.length, tone: pending.length ? "warn" : undefined },
          { label: "Signed", value: signed.length },
          { label: "Last signed", value: signed.length ? formatDate(signed[0].date) : "–" },
        ]}
      />
      {pending.map((c) => {
        const visit = upcoming.find((a) => a.procedureId === c.procedureId)
        return (
          <section key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <PenLine className="size-4.5" />
            </span>
            <div className="min-w-48 flex-1">
              <h3 className="text-sm font-semibold">{procedureName(c.procedureId)}</h3>
              <p className="text-[13px]">{visit ? `Needs a signature before ${visit.date === TODAY ? "today" : formatDate(visit.date)}, ${formatTime(visit.start)} with ${staffName(visit.doctorId)}` : "Not signed yet"}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => toast.success("Consent link sent", { description: `WhatsApp to ${phone}` })}>
              <MessageCircle /> Send link
            </Button>
            <SignConsentDialog consent={c} />
          </section>
        )
      })}
      {signed.length > 0 && (
        <Panel title="Signed consents">
          <ul className="divide-y">
            {signed.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2 text-[13px]">
                <span className="min-w-44 flex-2 font-semibold">{procedureName(c.procedureId)}</span>
                <span className="w-24 tabular-nums">{formatDate(c.date)}</span>
                <span className="w-24">{c.signedVia}</span>
                <span className="min-w-36 flex-1 text-muted-foreground">Witness: {witness(c)}</span>
                <StatusBadge status={c.status} />
                <ViewConsentDialog consent={c} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------

const EXPIRY_WARNING_DAYS = 30

export function PackagesTab({ packages, upcoming, onBook }: { packages: PatientPackage[]; upcoming: Appointment[]; onBook: (procedureId: string) => void }) {
  if (!packages.length)
    return (
      <Empty icon={Gift} title="No packages bought">
        <p>Packages sold to this patient show their sessions and validity here.</p>
      </Empty>
    )
  const rows = packages
    .map((p) => {
      const left = p.totalSessions - p.usedSessions
      const daysLeft = dayDiff(p.validTill, TODAY)
      return { p, left, daysLeft, state: left <= 0 ? "Used up" : daysLeft < 0 ? "Expired" : "Active" }
    })
    .sort((a, b) => Number(b.state === "Active") - Number(a.state === "Active") || a.p.validTill.localeCompare(b.p.validTill))
  const active = rows.filter((r) => r.state === "Active")
  const first = active[0]
  return (
    <>
      <StatStrip
        stats={[
          { label: "Active packages", value: active.length },
          { label: "Sessions left", value: active.reduce((s, r) => s + r.left, 0) },
          { label: "Value left", value: formatINR(Math.round(active.reduce((s, r) => s + (r.left * r.p.amount) / r.p.totalSessions, 0))) },
          { label: "First to expire", value: first ? formatDate(first.p.validTill) : "–", tone: first && first.daysLeft <= EXPIRY_WARNING_DAYS ? "warn" : undefined },
        ]}
      />
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map(({ p, left, daysLeft, state }) => {
          const next = upcoming.find((a) => a.procedureId === p.procedureId)
          const soon = state === "Active" && daysLeft <= EXPIRY_WARNING_DAYS
          return (
            <article key={p.id} className={cn("flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs", state !== "Active" && "opacity-75")}>
              <header className="flex items-start gap-3 px-3 pt-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    Bought {formatDate(p.purchasedOn)} for {formatINR(p.amount)}
                  </p>
                </div>
                {state === "Active" ? (
                  <p className="text-right text-xs text-muted-foreground">
                    <b className="block text-xl leading-none font-semibold text-foreground tabular-nums">{left}</b> left
                  </p>
                ) : (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{state}</span>
                )}
              </header>
              <div className="space-y-1.5 px-3 py-3">
                <div className="flex gap-1" aria-hidden>
                  {Array.from({ length: p.totalSessions }, (_, i) => (
                    <span key={i} className={cn("h-2.5 min-w-0 flex-1 rounded-sm", i < p.usedSessions ? "bg-primary" : "border border-primary/40 bg-primary/10")} />
                  ))}
                </div>
                <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
                  <span>
                    {p.usedSessions} of {p.totalSessions} sessions used
                  </span>
                  <span className={cn("flex items-center gap-1", soon && "font-medium text-amber-700 dark:text-amber-300")}>
                    {soon && <Hourglass className="size-3" />}
                    {daysLeft < 0 ? "Expired" : "Valid till"} {formatDate(p.validTill)}
                    {state === "Active" && ` (${plural(daysLeft, "day")})`}
                  </span>
                </div>
              </div>
              {state === "Active" && (
                <footer className="mt-auto flex flex-wrap items-center gap-2 border-t bg-muted/30 px-3 py-2 text-[13px]">
                  <span className="flex min-w-40 flex-1 items-center gap-1.5">
                    <CalendarCheck className="size-3.5 text-muted-foreground" />
                    {next ? (
                      <span>
                        Next session <b className="font-medium">{next.date === TODAY ? "today" : formatDateShort(next.date)}, {formatTime(next.start)}</b>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No session booked</span>
                    )}
                  </span>
                  <Button size="sm" variant={next ? "outline" : "default"} className="text-[13px]!" onClick={() => onBook(p.procedureId)}>
                    <CalendarPlus /> Book session
                  </Button>
                </footer>
              )}
            </article>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">One session is taken off when the visit&apos;s bill uses the package.</p>
    </>
  )
}

// ---------------------------------------------------------------------------
// Loyalty
// ---------------------------------------------------------------------------

const POINT_VIEWS = ["All", "Added", "Used"] as const

export function LoyaltyTab({ points, ledger, bills, onOpenBill, onUse }: { points: number; ledger: LoyaltyTxn[]; bills: Invoice[]; onOpenBill: (b: Invoice) => void; onUse?: () => void }) {
  const [view, setView] = useState<(typeof POINT_VIEWS)[number]>("All")
  const { tier, next } = tierFor(points)
  const sum = (sign: 1 | -1) => ledger.reduce((s, l) => s + Math.max(0, l.points * sign), 0)
  // Counted back from today's balance, so every row adds up whatever order entries were made in.
  const rows = ledger.map((l, i) => ({ ...l, balance: points - ledger.slice(0, i).reduce((s, x) => s + x.points, 0) }))
  const shown = rows.filter((l) => view === "All" || (view === "Added" ? l.points > 0 : l.points < 0))
  return (
    <>
      <StatStrip
        stats={[
          { label: "Balance", value: `${points} points`, hint: `worth ${formatINR(points)}` },
          { label: "Total added", value: sum(1) },
          { label: "Total used", value: sum(-1) },
        ]}
        action={
          onUse &&
          points > 0 && (
            <Button size="sm" className="text-[13px]!" onClick={onUse}>
              <Receipt /> Use on a bill
            </Button>
          )
        }
      />
      <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-card px-4 py-3 text-[13px]">
        <div>
          <p className="text-sm font-semibold">{tier.name} member</p>
          <p className="text-xs text-muted-foreground">{tier.perk}</p>
        </div>
        {next ? (
          <div className="min-w-52 flex-1 space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                <b className="font-semibold text-foreground">{next.min - points} more points</b> to {next.name}
              </span>
              <span>{next.perk}</span>
            </div>
            <Progress className="h-2" value={(points / next.min) * 100} aria-label={`Progress to ${next.name}`} />
          </div>
        ) : (
          <p className="flex-1 text-xs text-muted-foreground">This is the highest level.</p>
        )}
      </section>
      <section className="overflow-hidden rounded-xl border bg-card">
        <header className="flex items-center justify-between gap-3 border-b bg-muted/60 px-3 py-1.5">
          <h2 className="text-xs font-semibold text-muted-foreground">Points history</h2>
          <div role="group" aria-label="Show points" className="flex overflow-hidden rounded-md border bg-card">
            {POINT_VIEWS.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("h-6 border-r px-2.5 text-xs! outline-none last:border-r-0 hover:bg-muted focus-visible:bg-muted", view === v && "bg-slate-600 text-white hover:bg-slate-600 focus-visible:bg-slate-700")}>
                {v}
              </button>
            ))}
          </div>
        </header>
        <ul className="max-h-[420px] divide-y overflow-y-auto">
          {shown.map((l) => {
            const bill = bills.find((b) => b.number === l.reference)
            const added = l.points > 0
            return (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", added ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 text-rose-700 dark:text-rose-300")}>
                  {l.type === "Bonus" ? <Gift className="size-3.5" /> : added ? <Plus className="size-3.5" /> : <Minus className="size-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {l.type}{" "}
                    {bill ? (
                      <button type="button" onClick={() => onOpenBill(bill)} className="rounded font-mono text-xs! text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                        {l.reference}
                      </button>
                    ) : (
                      <span className="font-normal text-muted-foreground">{l.reference}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDate(l.date)}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className={cn("font-semibold", added ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
                    {added ? "+" : "−"}
                    {Math.abs(l.points)}
                  </p>
                  <p className="text-xs text-muted-foreground">Balance {l.balance}</p>
                </div>
              </li>
            )
          })}
          {!shown.length && <li className="px-3 py-6 text-center text-[13px] text-muted-foreground">{ledger.length ? "Nothing to show here." : "No points yet. Paid bills add 1 point for every ₹100."}</li>}
        </ul>
      </section>
      <p className="text-xs text-muted-foreground">1 point = ₹1 off a bill. Points expire after 12 months.</p>
    </>
  )
}

// ---------------------------------------------------------------------------
// Diet charts
// ---------------------------------------------------------------------------

const mealIcon = (hour: number) => (hour < 9 ? Sunrise : hour < 11 ? Coffee : hour < 13 ? CupSoda : hour < 16 ? Sun : hour < 19 ? Utensils : Moon)

export function DietTab({ charts, phone, canIssue }: { charts: DietChart[]; phone: string; canIssue: boolean }) {
  const send = () => toast.success("Diet chart sent on WhatsApp", { description: phone })
  if (!charts.length)
    return (
      <Empty icon={Salad} title="No diet chart yet">
        {canIssue ? (
          <Button size="sm" className="text-[13px]!" onClick={send}>
            <Salad /> Issue diet chart
          </Button>
        ) : (
          <p>Doctors issue diet charts from their own portal.</p>
        )}
      </Empty>
    )
  return charts.map((d) => (
    <article key={d.id} className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center gap-3 border-b px-3 py-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
          <Salad className="size-4.5" />
        </span>
        <div className="min-w-48 flex-1">
          <h3 className="text-sm font-semibold">{d.title}</h3>
          <p className="text-xs text-muted-foreground">
            {staffName(d.doctorId)}, {formatDate(d.date)}
          </p>
        </div>
        <p className="text-[13px]">
          <span className="block text-xs text-muted-foreground">Goal</span>
          <b className="font-semibold">{d.goal}</b>
        </p>
        <Button size="sm" variant="outline" className="text-[13px]!" onClick={send}>
          <MessageCircle /> Send on WhatsApp
        </Button>
      </header>
      <ol className="divide-y">
        {d.meals.map((m) => {
          const [time, name] = m.time.split(" · ")
          const Icon = mealIcon(Number(time.slice(0, 2)))
          return (
            <li key={m.time} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-[13px]">
              <Icon className="size-4 shrink-0 text-amber-600" aria-hidden />
              <time dateTime={time} className="w-16 font-semibold tabular-nums">
                {formatTime(time)}
              </time>
              <span className="w-28 text-muted-foreground">{name}</span>
              <ul className="flex min-w-60 flex-1 flex-wrap gap-1.5">
                {m.items.split(", ").map((item) => (
                  <li key={item} className="rounded-md bg-muted px-2 py-0.5 first-letter:uppercase">
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
    </article>
  ))
}
