"use client"

import { useState } from "react"
import { NumberInput, Select } from "@mantine/core"
import { CircleAlert, Package } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { sellPackage } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { Segments } from "@/components/workbench"
import { doctorOptions, getProcedure, isOffered, priceAt, procedures, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { sellsPlan, separatePrice, splitPrice, VALID_MONTHS, validTillAfter } from "@/lib/packages"
import type { Invoice, PackageItem, Patient, PatientPackage, Procedure } from "@/lib/types"
import { cn } from "@/lib/utils"

const SESSIONS = [4, 6, 8, 10]
const options = (branchId: string) => procedures.filter((p) => isOffered(p, branchId) && p.roomType !== "Consultation").map((p) => ({ value: p.id, label: p.name }))
const KINDS = [
  { value: "ready", label: "Ready package" },
  { value: "own", label: "Make your own" },
] as const
const inDialog = { withinPortal: false, shadow: "md" as const }

interface PackageDialogProps {
  patient: Patient
  doctorId: string
  packages: PatientPackage[]
  /** Reception staff take the money right away; a doctor leaves the bill for the front desk. */
  canBill: boolean
  onOpenChange: (open: boolean) => void
  onSold: (bill: Invoice) => void
}

/** Rendered only while open, so every sale starts fresh. */
export function PackageDialog({ patient, doctorId: initialDoctor, packages, canBill, onOpenChange, onSold }: PackageDialogProps) {
  const doctors = doctorOptions(patient.branchId)
  const [doctorId, setDoctorId] = useState(canBill && !doctors.some((d) => d.value === initialDoctor) ? (doctors[0]?.value ?? "") : initialDoctor)
  const plans = useClinicSetup().plans.filter((p) => sellsPlan(p, patient.branchId))
  const [ready, setReady] = useState(plans.length > 0)
  const [planId, setPlanId] = useState<string | null>(null)
  const [procedureId, setProcedureId] = useState<string | null>(null)
  const [sessions, setSessions] = useState<number | string>(6)
  /** Null follows the regular price. */
  const [typedPrice, setTypedPrice] = useState<number | string | null>(null)
  const [months, setMonths] = useState(12)

  const priceHere = (p: Procedure) => priceAt(p, patient.branchId)
  const plan = ready ? plans.find((p) => p.id === planId) : undefined
  const procedure = !ready && procedureId ? getProcedure(procedureId) : undefined
  const count = Number(sessions) || 0
  const items: PackageItem[] = plan?.items ?? (procedure ? [{ procedureId: procedure.id, sessions: count }] : [])
  const regular = separatePrice(items, priceHere)
  const price = plan?.price ?? (Number(typedPrice ?? regular) || 0)
  const lines = splitPrice(items, price, priceHere)
  const gst = lines.reduce((sum, l) => sum + l.gst, 0)
  const total = price + gst
  const allSessions = items.reduce((sum, i) => sum + i.sessions, 0)
  const validTill = validTillAfter(plan?.months ?? months)
  const running = packages.find((p) => items.some((i) => i.procedureId === p.procedureId) && p.usedSessions < p.totalSessions && p.validTill >= TODAY)
  const problem = !items.length ? (ready ? "Choose a package" : "Choose a procedure") : allSessions < 2 ? "A package needs at least 2 sessions" : price <= 0 ? "Enter the package price" : ""

  const save = () => {
    if (problem) return
    const drafts = lines.map((l, i) => {
      const treatment = `${getProcedure(l.procedureId)!.name} × ${l.sessions}`
      return { patientId: patient.id, branchId: patient.branchId, name: plan ? `${plan.name}: ${treatment}` : treatment, procedureId: l.procedureId, totalSessions: l.sessions, validTill, amount: l.amount, planId: i ? undefined : plan?.id }
    })
    const bill = sellPackage(drafts, doctorId)
    toast.success("Package added", { description: `Bill ${bill.number}: ${formatINR(bill.total)} ${canBill ? "due" : "to be collected at the front desk"}` })
    onSold(bill)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-xl">
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Package className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">Add package</DialogTitle>
            <DialogDescription className="text-xs">
              {patient.name}
              {!canBill && ` · by ${staffName(doctorId)}`}
            </DialogDescription>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {plans.length > 0 && <Segments label="Kind of package" options={KINDS} value={ready ? "ready" : "own"} onChange={(v) => setReady(v === "ready")} />}
          {ready ? (
            <div role="radiogroup" aria-label="Package" className="max-h-64 divide-y overflow-y-auto rounded-xl border">
              {plans.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={p.id === planId} onClick={() => setPlanId(p.id)} className={cn("flex w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", p.id === planId && "bg-primary/10 hover:bg-primary/10")}>
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", p.id === planId && "border-primary")}>{p.id === planId && <span className="size-2 rounded-full bg-primary" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{p.items.map((i) => `${getProcedure(i.procedureId)?.name} × ${i.sessions}`).join(", ")}</span>
                  </span>
                  <span className="text-[13px] font-semibold tabular-nums">{formatINR(p.price)}</span>
                </button>
              ))}
            </div>
          ) : (
            <Select size="sm" label="Procedure" required searchable placeholder="Choose a procedure" nothingFoundMessage="Nothing found" data={options(patient.branchId)} value={procedureId} onChange={(v) => { setProcedureId(v); setTypedPrice(null) }} comboboxProps={inDialog} />
          )}
          {running && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
              Already has {running.name} with {running.totalSessions - running.usedSessions} left, valid till {formatDate(running.validTill)}.
            </p>
          )}
          {!ready && (
            <div>
              <p className="mb-1 text-sm font-medium">Sessions</p>
              <div className="flex flex-wrap items-center gap-2">
                {SESSIONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={count === n}
                    aria-label={`${n} sessions`}
                    onClick={() => { setSessions(n); setTypedPrice(null) }}
                    className={cn("h-9 w-12 rounded-lg border bg-card text-[13px]! tabular-nums outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", count === n && "border-primary bg-primary/10 font-semibold! text-primary")}
                  >
                    {n}
                  </button>
                ))}
                <NumberInput size="sm" className="w-24" aria-label="Number of sessions" min={1} max={50} clampBehavior="strict" allowDecimal={false} allowNegative={false} value={sessions} onChange={(v) => { setSessions(v); setTypedPrice(null) }} />
              </div>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {!ready && (
              <>
                <NumberInput
                  size="sm"
                  label="Package price (before GST)"
                  prefix="₹"
                  thousandSeparator=","
                  thousandsGroupStyle="lakh"
                  min={0}
                  allowDecimal={false}
                  allowNegative={false}
                  hideControls
                  disabled={!procedure}
                  value={typedPrice ?? regular}
                  onChange={setTypedPrice}
                  description={procedure && regular > 0 ? `Regular price ${formatINR(regular)}${price > 0 && price < regular ? `, saves ${formatINR(regular - price)}` : ""}` : "Filled in from the procedure"}
                  inputWrapperOrder={["label", "input", "description"]}
                />
                <Select
                  size="sm"
                  label="Valid for"
                  allowDeselect={false}
                  data={VALID_MONTHS}
                  value={String(months)}
                  onChange={(v) => v && setMonths(Number(v))}
                  description={`Till ${formatDate(validTill)}`}
                  inputWrapperOrder={["label", "input", "description"]}
                  comboboxProps={inDialog}
                />
              </>
            )}
            {canBill && <Select size="sm" label="Doctor" allowDeselect={false} data={doctors} value={doctorId} onChange={(v) => v && setDoctorId(v)} comboboxProps={inDialog} />}
          </div>
          <dl className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-lg border bg-muted/40 px-3 py-2.5 text-[13px] tabular-nums">
            <div className="flex gap-1.5 text-muted-foreground">
              <dt>{plan ? "Valid till" : "Per session"}</dt>
              <dd>{plan ? formatDate(validTill) : formatINR(allSessions ? Math.round(price / allSessions) : 0)}</dd>
            </div>
            <div className="flex gap-1.5 text-muted-foreground">
              <dt>GST</dt>
              <dd>{formatINR(gst)}</dd>
            </div>
            <div className="flex gap-1.5 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatINR(total)}</dd>
            </div>
          </dl>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
            {problem || (canBill ? "Next: take the payment" : "The front desk collects the payment")}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!!problem} onClick={save}>
            Add package
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
