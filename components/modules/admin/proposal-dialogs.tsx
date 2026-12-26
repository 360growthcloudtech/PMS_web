"use client"

import { useState } from "react"
import { NumberInput, Select } from "@mantine/core"
import { FileText, PackageCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { sellPackage } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { usePatients } from "@/components/use-patients"
import { addProposal, changeProposal } from "@/components/use-proposals"
import { addDays, type BranchFilter, doctorOptions, getProcedure, inBranch, isOffered, patientName, priceAt, procedureName, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { planTax, sellsPlan, separatePrice, splitPrice, VALID_MONTHS, validTillAfter } from "@/lib/packages"
import { itemsText, type Proposal } from "@/lib/proposals"
import type { Invoice, PackageItem, Procedure } from "@/lib/types"

const inDialog = { withinPortal: false, shadow: "md" as const }
const FOLLOW_UPS = [1, 2, 3, 7, 14].map((n) => ({ value: String(n), label: n === 1 ? "Tomorrow" : `In ${n} days` }))
const DEFAULT_SESSIONS = 6

export interface ProposalPrefill {
  patientId?: string
  doctorId?: string
  items?: PackageItem[]
}

export const withTax = (p: Pick<Proposal, "items" | "price" | "branchId">) => p.price + planTax(p.items, p.price, (x) => priceAt(x, p.branchId))

/** Rendered only while open, so every offer starts fresh. */
export function ProposalDialog({ prefill, branch, onOpenChange }: { prefill: ProposalPrefill; branch: BranchFilter; onOpenChange: (open: boolean) => void }) {
  const patients = usePatients()
  const { plans, procedures } = useClinicSetup()
  const [patientId, setPatientId] = useState(prefill.patientId ?? null)
  const [doctorId, setDoctorId] = useState(prefill.doctorId ?? "")
  const [planId, setPlanId] = useState<string | null>(null)
  const [items, setItems] = useState<PackageItem[]>(prefill.items ?? [])
  /** Null follows the regular price. */
  const [typedPrice, setTypedPrice] = useState<number | string | null>(null)
  const [months, setMonths] = useState(12)
  const [followUp, setFollowUp] = useState("2")

  const patient = patients.find((p) => p.id === patientId)
  const branchId = patient?.branchId ?? ""
  const doctors = doctorOptions(branchId)
  const doctor = doctors.some((d) => d.value === doctorId) ? doctorId : (doctors[0]?.value ?? "")
  const priceHere = (p: Procedure) => priceAt(p, branchId)
  const regular = separatePrice(items, priceHere)
  const price = Number(typedPrice ?? regular) || 0
  const plan = plans.find((p) => p.id === planId)
  const sessions = items.reduce((n, i) => n + i.sessions, 0)
  const problem = !patient ? "Choose a patient" : !items.length ? "Add a package or a treatment" : sessions < 2 ? "A package needs at least 2 sessions" : price <= 0 ? "Enter the price" : ""

  /** Changed by hand, so it is no longer the ready package. */
  const change = (next: PackageItem[]) => {
    setItems(next)
    setPlanId(null)
    setTypedPrice(null)
  }
  const choosePatient = (id: string | null) => {
    const to = patients.find((p) => p.id === id)
    if (to?.branchId !== patient?.branchId) change([])
    setPatientId(id)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl"
        // Focusing the first field would open the patient list over the form.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FileText className="size-4.5" />
          </span>
          <div className="min-w-0">
            <DialogTitle className="font-semibold">New proposal</DialogTitle>
            <DialogDescription className="text-xs">Offer a package and set when to follow up</DialogDescription>
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select size="sm" label="Patient" required searchable limit={50} placeholder="Name, UHID or phone" nothingFoundMessage="Nobody found" data={inBranch(patients, prefill.patientId ? "all" : branch).map((p) => ({ value: p.id, label: `${p.name} · ${p.uhid} · ${p.phone}` }))} value={patientId} onChange={choosePatient} comboboxProps={inDialog} />
            <Select size="sm" label="Doctor" allowDeselect={false} disabled={!patient} data={doctors} value={doctor || null} onChange={(v) => v && setDoctorId(v)} comboboxProps={inDialog} />
            <Select
              size="sm"
              label="Ready package"
              placeholder="Start from one, or build below"
              disabled={!patient}
              data={plans.filter((p) => patient && sellsPlan(p, branchId)).map((p) => ({ value: p.id, label: `${p.name} · ${formatINR(p.price)}` }))}
              value={planId}
              onChange={(id) => {
                const next = plans.find((p) => p.id === id)
                if (!next) return
                setItems(next.items)
                setPlanId(next.id)
                setTypedPrice(next.price)
                setMonths(next.months)
              }}
              comboboxProps={inDialog}
            />
            <Select size="sm" label="Add a treatment" searchable placeholder="Choose a treatment" disabled={!patient} data={procedures.filter((p) => isOffered(p, branchId) && p.roomType !== "Consultation" && !items.some((i) => i.procedureId === p.id)).map((p) => ({ value: p.id, label: p.name }))} value={null} onChange={(v) => v && change([...items, { procedureId: v, sessions: DEFAULT_SESSIONS }])} comboboxProps={inDialog} />
          </div>
          {items.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {items.map((i) => (
                <li key={i.procedureId} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate font-medium">{procedureName(i.procedureId)}</span>
                  <NumberInput size="xs" className="w-20" aria-label={`Sessions of ${procedureName(i.procedureId)}`} min={1} max={50} clampBehavior="strict" allowDecimal={false} allowNegative={false} value={i.sessions} onChange={(v) => change(items.map((x) => (x.procedureId === i.procedureId ? { ...x, sessions: Math.max(1, Number(v) || 1) } : x)))} />
                  <span className="text-xs text-muted-foreground">sessions</span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${procedureName(i.procedureId)}`} onClick={() => change(items.filter((x) => x.procedureId !== i.procedureId))}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <NumberInput size="sm" label="Price before GST" prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls disabled={!items.length} value={typedPrice ?? regular} onChange={setTypedPrice} />
            <Select size="sm" label="Valid for" allowDeselect={false} data={VALID_MONTHS} value={String(months)} onChange={(v) => v && setMonths(Number(v))} comboboxProps={inDialog} />
            <Select size="sm" label="Follow up" allowDeselect={false} data={FOLLOW_UPS} value={followUp} onChange={(v) => v && setFollowUp(v)} comboboxProps={inDialog} />
          </div>
          {items.length > 0 && (
            <p className="flex flex-wrap justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-[13px]">
              <span className="text-muted-foreground">{price < regular ? `Saves ${formatINR(regular - price)} on single sessions` : `${sessions} sessions`}</span>
              <b className="font-semibold tabular-nums">{formatINR(withTax({ items, price, branchId }))} with GST</b>
            </p>
          )}
        </div>
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
            {problem}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!!problem}
            onClick={() => {
              if (!patient) return
              addProposal({ patientId: patient.id, doctorId: doctor, branchId, items, name: plan?.name ?? itemsText(items), planId: plan?.id, price, months, followUpOn: addDays(TODAY, Number(followUp)) })
              toast.success(`Proposal added for ${patient.name}`)
              onOpenChange(false)
            }}
          >
            Add proposal
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

/** Sells the offered package: adds it to the patient and makes the bill. */
export function EnrollDialog({ proposal: p, onOpenChange, onSold }: { proposal: Proposal; onOpenChange: (open: boolean) => void; onSold: (bill: Invoice) => void }) {
  const lines = splitPrice(p.items, p.price, (x) => priceAt(x, p.branchId))
  const validTill = validTillAfter(p.months)
  const tax = lines.reduce((n, l) => n + l.gst, 0)
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center gap-2">
          <PackageCheck className="size-5 text-emerald-600" /> Enroll {patientName(p.patientId)}
        </DialogTitle>
        <DialogDescription>
          {p.name} · {staffName(p.doctorId)}
        </DialogDescription>
        <dl className="divide-y rounded-xl border text-sm">
          {lines.map((l) => (
            <div key={l.procedureId} className="flex justify-between gap-3 px-3 py-2">
              <dt className="truncate">
                {getProcedure(l.procedureId)?.name} × {l.sessions}
              </dt>
              <dd className="shrink-0 tabular-nums">{formatINR(l.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 px-3 py-2 text-muted-foreground">
            <dt>GST</dt>
            <dd className="tabular-nums">{formatINR(tax)}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3 py-2 font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatINR(p.price + tax)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">Valid till {formatDate(validTill)}. This makes the bill; you take the payment next, all of it or a part.</p>
        <Button
          onClick={() => {
            const bill = sellPackage(
              lines.map((l, i) => {
                const treatment = `${getProcedure(l.procedureId)!.name} × ${l.sessions}`
                return { patientId: p.patientId, branchId: p.branchId, name: p.planId ? `${p.name}: ${treatment}` : treatment, procedureId: l.procedureId, totalSessions: l.sessions, validTill, amount: l.amount, planId: i ? undefined : p.planId }
              }),
              p.doctorId
            )
            changeProposal(p.id, { stage: "won" })
            toast.success(`${patientName(p.patientId)} is enrolled`, { description: `Bill ${bill.number}` })
            onSold(bill)
          }}
        >
          Enroll and make bill
        </Button>
      </DialogContent>
    </Dialog>
  )
}
