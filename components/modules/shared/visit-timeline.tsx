"use client"

import { ChevronDown, FileText, Paperclip, Plus, Receipt, X } from "lucide-react"
import { toast } from "sonner"
import { ClinicalPhotoTile } from "@/components/clinical-photo"
import { RECORD_KINDS } from "@/components/modules/shared/record-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { removeRecord } from "@/components/use-clinic-records"
import { branchTeam } from "@/lib/calendar-colors"
import { getRoom, procedureName, staffName } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatDate, formatINR, formatTime, initials } from "@/lib/format"
import type { Appointment, ClinicalPhoto, Invoice, RecordKind, VisitRecord } from "@/lib/types"
import { Tip } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

/** Records and bills of one visit, or of none when `appointment` is missing. */
export interface Visit {
  appointment?: Appointment
  records: VisitRecord[]
  photos: ClinicalPhoto[]
  bills: Invoice[]
}

export const canBeBilled = (a?: Appointment) => !!a && !["Cancelled", "No Show"].includes(a.status)

export function AddRecordMenu({ onAdd, onAnotherBill, label = "Add record" }: { onAdd: (kind: RecordKind) => void; onAnotherBill?: () => void; label?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="text-[13px]!">
          <Plus /> {label} <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {RECORD_KINDS.map(({ kind, label, icon: Icon }) => (
          <DropdownMenuItem key={kind} onSelect={() => onAdd(kind)}>
            <Icon /> {label}
          </DropdownMenuItem>
        ))}
        {onAnotherBill && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onAnotherBill}>
              <Receipt /> Another bill
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Bill number, amount and status, opening the bill; collects what is still due. */
export function BillRow({ bill, onOpen, onCollect }: { bill: Invoice; onOpen: () => void; onCollect?: () => void }) {
  const due = bill.total - bill.paid
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
      <Receipt className="size-3.5 shrink-0 text-muted-foreground" />
      <button type="button" onClick={onOpen} className="rounded font-mono text-xs! text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {bill.number}
      </button>
      <span className="font-semibold tabular-nums">{formatINR(bill.total)}</span>
      <StatusBadge status={bill.status} />
      <span className="text-xs text-muted-foreground">{bill.paid > 0 || bill.mode === "Package" ? `via ${bill.mode}` : "Not paid yet"}</span>
      {due > 0 && (
        <span className="ml-auto flex items-center gap-2">
          <span className="text-xs font-medium text-destructive">{formatINR(due)} due</span>
          {onCollect && (
            <Button size="xs" variant="outline" className="text-xs!" onClick={onCollect}>
              Collect
            </Button>
          )}
        </span>
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 sm:grid-cols-[116px_1fr]">
      <dt className="text-xs leading-5 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

export function RecordView({ record: r }: { record: VisitRecord }) {
  switch (r.kind) {
    case "vitals":
      return (
        <div className="flex flex-wrap gap-1.5">
          {r.vitals.map((v) => (
            <span key={v.label} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {v.label} <b className="font-semibold text-foreground">{v.value}</b>
            </span>
          ))}
        </div>
      )
    case "note":
      return (
        <dl className="space-y-0.5 whitespace-pre-line">
          {r.fields.map((f) => (
            <Row key={f.label} label={f.label}>
              {f.text}
            </Row>
          ))}
        </dl>
      )
    case "prescription": {
      const rx = r.prescription
      return (
        <dl className="space-y-0.5">
          <Row label="Diagnosis">
            <b className="font-medium">{rx.diagnosis}</b>
          </Row>
          <Row label="Medicines">
            <ul>
              {rx.medicines.map((m, i) => (
                <li key={i}>
                  {m.name} <span className="text-xs text-muted-foreground">{[m.dosage, m.frequency, m.duration].filter(Boolean).join(" · ")}</span>
                </li>
              ))}
            </ul>
          </Row>
          {rx.advice && <Row label="Advice">{rx.advice}</Row>}
        </dl>
      )
    }
    case "files":
      return (
        <div className="space-y-1.5">
          {r.caption && <p>{r.caption}</p>}
          <div className="flex flex-wrap gap-2">
            {r.files.map((f) => (
              <a key={f.url} href={f.url} target="_blank" rel="noreferrer" title={f.name} className="overflow-hidden rounded-lg border bg-card outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
                {f.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a local file preview, nothing to optimise
                  <img src={f.url} alt={f.name} className="h-20 w-28 object-cover" />
                ) : (
                  <span className="flex h-8 max-w-56 items-center gap-1.5 px-2.5 text-xs">
                    <Paperclip className="size-3.5 shrink-0" /> <span className="truncate">{f.name}</span>
                  </span>
                )}
              </a>
            ))}
          </div>
        </div>
      )
    case "lab":
      return (
        <dl className="space-y-0.5">
          <Row label="Tests">{r.tests.join(", ")}</Row>
          {r.instructions && <Row label="Instructions">{r.instructions}</Row>}
        </dl>
      )
    case "plan":
      return (
        <dl className="space-y-0.5">
          <Row label="Procedures">
            {r.items.map((i) => (
              <p key={i.procedureId}>
                {procedureName(i.procedureId)} <span className="text-xs text-muted-foreground">× {i.sessions}</span>
              </p>
            ))}
          </Row>
          {r.note && <Row label="Notes">{r.note}</Row>}
        </dl>
      )
    case "procedures":
      return (
        <dl className="space-y-0.5">
          <Row label="Done">{r.procedureIds.map(procedureName).join(", ")}</Row>
          {r.note && <Row label="Notes">{r.note}</Row>}
        </dl>
      )
  }
}

function RecordBlock({ record, removable }: { record: VisitRecord; removable: boolean }) {
  const { label, icon: Icon } = RECORD_KINDS.find((k) => k.kind === record.kind)!
  return (
    <section className="group/record flex gap-2.5 px-3 py-2 text-[13px]">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        <h4 className="flex flex-wrap items-baseline gap-x-2 leading-5 font-semibold">
          {label}
          <span className="text-xs font-normal text-muted-foreground">
            {staffName(record.kind === "prescription" ? record.prescription.doctorId : record.byId)}, {formatDate(record.date)} {formatTime(record.time)}
          </span>
        </h4>
        <RecordView record={record} />
      </div>
      {removable && (
        <Tip label={`Remove this ${label.toLowerCase()}`}>
          <button
            type="button"
            aria-label={`Remove ${label.toLowerCase()}`}
            onClick={() => {
              const undo = removeRecord(record)
              toast(`${label} removed`, { action: { label: "Undo", onClick: undo } })
            }}
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" />
          </button>
        </Tip>
      )}
    </section>
  )
}

export interface VisitActions {
  /** Missing when this person may not add records. */
  onAdd?: (kind: RecordKind, appointment?: Appointment) => void
  /** Missing when this person may not bill. */
  onBill?: (visit: Visit, blank: boolean) => void
  onOpenBill: (bill: Invoice) => void
  onCollect?: (bill: Invoice) => void
  /** Records added this session can still be taken back. */
  isRemovable: (r: VisitRecord) => boolean
}

export function VisitCard({ visit, actions, consent }: { visit: Visit; actions: VisitActions; consent?: React.ReactNode }) {
  const { appointment: a, records, photos, bills } = visit
  const color = a && branchTeam(a.branchId).find((s) => s.id === a.doctorId)?.color
  const off = !!a && !canBeBilled(a)
  const [y, , d] = (a?.date ?? "").split("-")
  const hasBody = records.length > 0 || photos.length > 0 || bills.length > 0

  return (
    <li className="relative pl-11">
      <span
        className="absolute top-2 left-0 z-1 grid size-8 place-items-center rounded-full bg-slate-500 text-[11px] font-semibold text-white ring-4 ring-background"
        style={{ backgroundColor: color }}
        title={a ? staffName(a.doctorId) : undefined}
      >
        {a ? initials(staffName(a.doctorId)) : <FileText className="size-4" />}
      </span>
      <article className={cn("overflow-hidden rounded-xl border bg-card shadow-xs", off && "opacity-70")}>
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pr-3">
          {a && (
            <time dateTime={a.date} className="flex w-16 shrink-0 flex-col items-center self-stretch border-r bg-muted/50 py-2 leading-tight">
              <span className="text-lg font-semibold tabular-nums">{Number(d)}</span>
              <span className="text-[11px] font-medium text-muted-foreground uppercase">
                {formatDate(a.date).split(" ")[1]} &rsquo;{y.slice(2)}
              </span>
            </time>
          )}
          <div className={cn("min-w-48 flex-1 py-2", !a && "pl-3")}>
            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {a ? procedureName(a.procedureId) : "Not linked to a visit"}
              {a && <StatusBadge status={a.status} />}
              {consent}
            </h3>
            {a && (
              <p className="text-xs text-muted-foreground">
                {formatTime(a.start)}, {toMinutes(a.end) - toMinutes(a.start)} min · {staffName(a.doctorId)}
                {a.therapistId && ` with ${staffName(a.therapistId)}`} · {getRoom(a.roomId)?.name}
              </p>
            )}
          </div>
          {!off && (
            <div className="flex items-center gap-2 py-2 max-sm:pl-3">
              {actions.onAdd && <AddRecordMenu onAdd={(kind) => actions.onAdd?.(kind, a)} onAnotherBill={bills.length && actions.onBill ? () => actions.onBill?.(visit, true) : undefined} />}
              {a && !bills.length && actions.onBill && (
                <Button size="sm" className="text-[13px]!" onClick={() => actions.onBill?.(visit, false)}>
                  <Receipt /> Create bill
                </Button>
              )}
            </div>
          )}
        </header>
        {hasBody && (
          <div className="divide-y border-t">
            {records.map((r) => (
              <RecordBlock key={r.id} record={r} removable={actions.isRemovable(r)} />
            ))}
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3 py-2">
                {photos.map((p) => (
                  <ClinicalPhotoTile key={p.id} photo={p} className="w-32 rounded-lg [&_figcaption]:hidden" />
                ))}
              </div>
            )}
            {bills.map((b) => (
              <div key={b.id} className="bg-muted/30 px-3 py-2">
                <BillRow bill={b} onOpen={() => actions.onOpenBill(b)} onCollect={actions.onCollect && (() => actions.onCollect?.(b))} />
              </div>
            ))}
          </div>
        )}
      </article>
    </li>
  )
}

export function Timeline({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      {title && <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>}
      <ol className="relative space-y-3 before:absolute before:inset-y-2 before:left-4 before:w-px before:bg-border">{children}</ol>
    </section>
  )
}
