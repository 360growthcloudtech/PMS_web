"use client"

import { useState } from "react"
import { NumberInput, Select } from "@mantine/core"
import { Banknote, CreditCard, Gift, KeyRound, Package, Receipt, ShieldCheck, Smartphone, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { collectPayment, createInvoice } from "@/components/use-clinic-records"
import { emailedNote } from "@/components/use-clinic-settings"
import { billTotals, GST_PCT, procedureLine, RETAIL_PRODUCTS, type BillLine } from "@/lib/bill"
import { branches, branchName, getPatient, getProcedure, getStaff, isOffered, priceAt, procedureName, procedures, staff, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR, formatTime } from "@/lib/format"
import { DEMO_OTP } from "@/lib/otp"
import type { Appointment, CardNetwork, Invoice, Patient, PatientPackage, PaymentMode } from "@/lib/types"
import { cn } from "@/lib/utils"

const CARDS: CardNetwork[] = ["Visa Domestic", "Mastercard Domestic", "RuPay", "Visa International", "Mastercard International", "Amex (International)"]
const MODES = [
  { mode: "UPI", icon: Smartphone },
  { mode: "Card", icon: CreditCard },
  { mode: "Cash", icon: Banknote },
] as const

function ModePicker({ value, onChange }: { value: PaymentMode; onChange: (m: PaymentMode) => void }) {
  return (
    <div role="group" aria-label="Payment mode" className="grid grid-cols-3 gap-2">
      {MODES.map(({ mode, icon: Icon }) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onChange(mode)}
          className={cn(
            "flex h-9 items-center justify-center gap-1.5 rounded-lg border bg-card text-[13px]! transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50",
            value === mode && "border-primary bg-primary/10 font-medium! text-primary"
          )}
        >
          <Icon className="size-4" /> {mode}
        </button>
      ))}
    </div>
  )
}

const label = "mb-1.5 text-xs font-medium text-muted-foreground"

export interface BillDialogProps {
  patient: Patient
  /** Visit being billed. Without one the bill is a counter sale. */
  appointment?: Appointment
  /** Other procedures recorded as done in this visit. */
  extraProcedureIds?: string[]
  /** Leave the visit's own procedure off, for a second bill on the same visit. */
  blank?: boolean
  packages: PatientPackage[]
  /** For a counter sale: the clinic it is recorded at, which can then be changed. The patient's own clinic if not given. */
  saleBranchId?: string
  onOpenChange: (open: boolean) => void
  onCreated: (invoice: Invoice) => void
}

/** Rendered only while open, so every bill starts fresh. */
export function BillDialog({ patient, appointment, extraProcedureIds = [], blank, packages, saleBranchId, onOpenChange, onCreated }: BillDialogProps) {
  const [branchId, setBranchId] = useState(appointment?.branchId ?? saleBranchId ?? patient.branchId)
  const doctors = staff.filter((s) => s.role === "doctor" && s.branchId === branchId)
  const [doctorId, setDoctorId] = useState(appointment?.doctorId ?? doctors[0]?.id ?? "")
  const usable = packages.filter((p) => p.usedSessions < p.totalSessions && p.validTill >= TODAY)

  const lineFor = (ref: string, at = branchId, by = doctorId): BillLine | undefined => {
    const proc = getProcedure(ref)
    if (proc) return { ...procedureLine({ ...proc, price: priceAt(proc, at) }, getStaff(by)?.fee), usePackage: usable.some((p) => p.procedureId === ref) }
    const product = RETAIL_PRODUCTS.find((p) => p.id === ref)
    return product && { ref, description: product.name, category: "Product", rate: product.price, gst: GST_PCT, qty: 1, usePackage: false }
  }

  const [lines, setLines] = useState<BillLine[]>(() =>
    appointment && !blank ? [...new Set([appointment.procedureId, ...extraProcedureIds])].flatMap((id) => lineFor(id) ?? []) : []
  )
  const [discountPct, setDiscountPct] = useState(0)
  const [redeem, setRedeem] = useState(0)
  const [mode, setMode] = useState<PaymentMode>("UPI")
  const [card, setCard] = useState<CardNetwork>("Visa Domestic")
  const [pay, setPay] = useState<"full" | "part" | "later">("full")
  const [part, setPart] = useState<number | string>("")
  const [otp, setOtp] = useState("")

  const bill = billTotals(lines, usable, discountPct, redeem, patient.loyaltyPoints)
  const received = pay === "full" ? bill.total : pay === "later" ? 0 : Number(part) || 0
  const needsOtp = bill.usedPackages.length > 0
  const otpOk = otp === DEMO_OTP
  const partOk = pay !== "part" || (received > 0 && received < bill.total)
  const problem = !lines.length ? "Add at least one item" : needsOtp && !otpOk ? "Enter the client OTP to use the package" : !partOk ? "Enter an amount below the total" : ""

  const setLine = (ref: string, patch: Partial<BillLine>) => setLines(lines.map((l) => (l.ref === ref ? { ...l, ...patch } : l)))
  const add = (ref: string) => {
    const existing = lines.find((l) => l.ref === ref)
    if (existing) return setLine(ref, { qty: existing.qty + 1 })
    const line = lineFor(ref)
    if (line) setLines([...lines, line])
  }

  /** Prices and doctors belong to a clinic; items it does not offer leave the bill. */
  const moveTo = (id: string) => {
    const doctor = staff.find((s) => s.role === "doctor" && s.branchId === id)?.id ?? ""
    setBranchId(id)
    setDoctorId(doctor)
    setLines(
      lines.flatMap((l) => {
        const proc = getProcedure(l.ref)
        const line = proc && !isOffered(proc, id) ? undefined : lineFor(l.ref, id, doctor)
        return line ? { ...line, qty: l.qty, usePackage: l.usePackage } : []
      })
    )
  }

  const save = () => {
    const invoice = createInvoice(
      {
        appointmentId: appointment?.id,
        patientId: patient.id,
        branchId,
        doctorId,
        items: bill.items,
        subtotal: bill.subtotal,
        discount: bill.discount,
        gstAmount: bill.gstAmount,
        loyaltyRedeemed: bill.loyaltyRedeemed,
        total: bill.total,
        paid: received,
        mode: needsOtp && bill.total === 0 ? "Package" : mode,
        cardNetwork: mode === "Card" && received > 0 ? card : undefined,
      },
      bill.usedPackages
    )
    toast.success(`Bill ${invoice.number} created`, {
      description: emailedNote(bill.total > 0 && received >= bill.total, patient.email) ?? (received ? `${formatINR(received)} received${received < bill.total ? `, ${formatINR(bill.total - received)} due` : ""}` : bill.total ? `${formatINR(bill.total)} due` : "Covered by package"),
    })
    onCreated(invoice)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-4xl">
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Receipt className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">New bill for {patient.name}</DialogTitle>
            <DialogDescription className="text-xs">
              {appointment
                ? `${procedureName(appointment.procedureId)} · ${formatDate(appointment.date)}, ${formatTime(appointment.start)} · ${staffName(appointment.doctorId)}`
                : `Not linked to a visit · ${branchName(branchId)}`}
            </DialogDescription>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1.25fr_1fr]">
          <div className="space-y-4 p-5">
            {!appointment && saleBranchId && (
              <Select size="sm" label="Clinic" allowDeselect={false} data={branches.filter((b) => b.status === "Active").map((b) => ({ value: b.id, label: `${b.name}${b.id === patient.branchId ? " (patient's clinic)" : ""}` }))} value={branchId} onChange={(v) => v && moveTo(v)} comboboxProps={{ withinPortal: false }} />
            )}
            {!appointment && (
              <Select size="sm" label="Doctor" allowDeselect={false} data={doctors.map((d) => ({ value: d.id, label: d.name }))} value={doctorId} onChange={(v) => v && setDoctorId(v)} comboboxProps={{ withinPortal: false }} />
            )}
            <div>
              <p className={label}>Items</p>
              <div className="divide-y rounded-lg border bg-card">
                {lines.map((l) => {
                  const pkg = usable.find((p) => p.procedureId === l.ref)
                  const charged = l.rate * (l.usePackage && pkg ? l.qty - 1 : l.qty)
                  return (
                    <div key={l.ref} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                      <div className="min-w-40 flex-1">
                        <p className="text-[13px] font-medium">{l.description}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">{formatINR(l.rate)} each</p>
                      </div>
                      <NumberInput size="xs" className="w-16" aria-label={`Quantity of ${l.description}`} min={1} max={99} clampBehavior="strict" allowDecimal={false} value={l.qty} onChange={(v) => setLine(l.ref, { qty: Math.max(1, Number(v) || 1) })} />
                      <span className="w-20 text-right text-[13px] font-medium tabular-nums">{formatINR(charged)}</span>
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${l.description}`} onClick={() => setLines(lines.filter((x) => x !== l))}>
                        <Trash2 />
                      </Button>
                      {pkg && (
                        <label className="flex w-full cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                          <Checkbox checked={l.usePackage} onCheckedChange={(v) => setLine(l.ref, { usePackage: v === true })} />
                          <Package className="size-3.5" /> Use 1 package session ({pkg.totalSessions - pkg.usedSessions} left)
                        </label>
                      )}
                    </div>
                  )
                })}
                <div className="p-2">
                  <Select
                    size="xs"
                    aria-label="Add an item"
                    placeholder="Add a procedure or product…"
                    searchable
                    value={null}
                    onChange={(v) => v && add(v)}
                    nothingFoundMessage="Nothing found"
                    data={[
                      { group: "Procedures", items: procedures.filter((p) => isOffered(p, branchId)).map((p) => ({ value: p.id, label: p.name })) },
                      { group: "Products", items: RETAIL_PRODUCTS.map((p) => ({ value: p.id, label: p.name })) },
                    ]}
                    comboboxProps={{ withinPortal: false, shadow: "md" }}
                  />
                </div>
              </div>
            </div>

            {needsOtp && (
              <div className={cn("flex flex-wrap items-center gap-3 rounded-lg border p-3 text-xs", otpOk ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10")}>
                {otpOk ? <ShieldCheck className="size-4 text-emerald-600" /> : <KeyRound className="size-4 text-amber-600" />}
                <p className="min-w-40 flex-1">
                  <b className="block font-semibold">{otpOk ? "OTP verified" : "Client OTP needed to use a package session"}</b>
                  {!otpOk && `For ${patient.phone}. Demo OTP: ${DEMO_OTP}`}
                  {otp.length === 4 && !otpOk && <span className="block text-destructive">That OTP is not correct</span>}
                </p>
                <InputOTP maxLength={4} value={otp} onChange={setOtp} disabled={otpOk} aria-label="Client OTP">
                  <InputOTPGroup>
                    {[0, 1, 2, 3].map((i) => (
                      <InputOTPSlot key={i} index={i} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
            )}
            {patient.pendingDue > 0 && <p className="text-xs text-destructive">Earlier bills have {formatINR(patient.pendingDue)} due. It is not added to this bill.</p>}
          </div>

          <div className="space-y-4 border-t bg-muted/40 p-5 md:border-t-0 md:border-l">
            <NumberInput size="xs" label="Discount %" min={0} max={50} clampBehavior="strict" allowDecimal={false} value={discountPct} onChange={(v) => setDiscountPct(Number(v) || 0)} />
            <section aria-label="Loyalty points" className="space-y-2 rounded-lg border bg-card p-3">
              <p className="flex items-center gap-2 text-[13px]">
                <Gift className="size-4 text-primary" />
                <b className="font-semibold tabular-nums">{patient.loyaltyPoints.toLocaleString("en-IN")} points available</b>
                <span className="ml-auto text-xs text-muted-foreground">1 point = ₹1</span>
              </p>
              {patient.loyaltyPoints > 0 && (
                <>
                  <div className="flex gap-2">
                    <NumberInput size="xs" className="flex-1" aria-label="Points to use" placeholder="Points to use" min={0} max={bill.maxRedeem} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls disabled={!bill.maxRedeem} value={bill.loyaltyRedeemed || ""} onChange={(v) => setRedeem(Number(v) || 0)} />
                    {bill.loyaltyRedeemed > 0 && bill.loyaltyRedeemed === bill.maxRedeem ? (
                      <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setRedeem(0)}>
                        Clear
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" className="text-[13px]!" disabled={!bill.maxRedeem} onClick={() => setRedeem(bill.maxRedeem)}>
                        {bill.maxRedeem && bill.maxRedeem < patient.loyaltyPoints ? `Use ${bill.maxRedeem.toLocaleString("en-IN")}` : "Use all"}
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
                    {!lines.length
                      ? "Add an item first, then use points."
                      : !bill.maxRedeem
                        ? "Nothing to pay on this bill."
                        : bill.loyaltyRedeemed
                          ? `${formatINR(bill.loyaltyRedeemed)} off. ${(patient.loyaltyPoints - bill.loyaltyRedeemed).toLocaleString("en-IN")} points will remain.`
                          : bill.maxRedeem < patient.loyaltyPoints
                            ? `This bill can take up to ${bill.maxRedeem.toLocaleString("en-IN")} points.`
                            : "Type an amount or use them all."}
                  </p>
                </>
              )}
            </section>
            <dl className="space-y-1 text-[13px]">
              {[
                ["Subtotal", bill.subtotal],
                ...(bill.discount ? [["Discount", -bill.discount]] : []),
                ["GST (CGST + SGST)", bill.gstAmount],
                ...(bill.loyaltyRedeemed ? [["Points used", -bill.loyaltyRedeemed]] : []),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between text-muted-foreground">
                  <dt>{k}</dt>
                  <dd className="tabular-nums">{formatINR(Number(v))}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t pt-2 text-lg font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(bill.total)}</dd>
              </div>
            </dl>
            {bill.total > 0 && (
              <>
                <div>
                  <p className={label}>Payment</p>
                  <div role="group" aria-label="Payment" className="grid grid-cols-3 overflow-hidden rounded-lg border bg-card">
                    {([["full", "Full"], ["part", "Part"], ["later", "Pay later"]] as const).map(([k, text]) => (
                      <button key={k} type="button" aria-pressed={pay === k} onClick={() => setPay(k)} className={cn("h-8 border-r text-[13px]! outline-none last:border-r-0 hover:bg-muted focus-visible:bg-muted", pay === k && "bg-slate-600 text-white hover:bg-slate-600 focus-visible:bg-slate-700")}>
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
                {pay === "part" && (
                  <NumberInput size="xs" label="Amount received" prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={part} onChange={setPart} description={partOk ? `${formatINR(bill.total - received)} will stay due` : undefined} />
                )}
                {pay !== "later" && <ModePicker value={mode} onChange={setMode} />}
                {pay !== "later" && mode === "Card" && <Select size="xs" aria-label="Card type" allowDeselect={false} data={CARDS} value={card} onChange={(v) => v && setCard(v as CardNetwork)} comboboxProps={{ withinPortal: false }} />}
              </>
            )}
          </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
            {problem || (received >= 100 ? `Earns ${Math.floor(received / 100)} loyalty points` : "")}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!!problem} onClick={save}>
            {received > 0 ? `Collect ${formatINR(received)} & save bill` : "Save bill"}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

/** Takes money against a bill that is not fully paid. Rendered only while open. */
export function CollectDialog({ invoice, onOpenChange, onCollected }: { invoice: Invoice; onOpenChange: (open: boolean) => void; onCollected?: () => void }) {
  const due = invoice.total - invoice.paid
  const [amount, setAmount] = useState<number | string>(due)
  const [mode, setMode] = useState<PaymentMode>("UPI")
  const value = Number(amount) || 0
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogTitle>Collect payment</DialogTitle>
        <DialogDescription>
          {invoice.number} · {formatINR(due)} due of {formatINR(invoice.total)}
        </DialogDescription>
        <NumberInput label="Amount received" prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls value={amount} onChange={setAmount} error={value > due ? "More than what is due" : undefined} />
        <ModePicker value={mode} onChange={setMode} />
        <Button
          disabled={value <= 0 || value > due}
          onClick={() => {
            collectPayment(invoice, value, mode)
            toast.success(`${formatINR(value)} received`, { description: emailedNote(value >= due, getPatient(invoice.patientId)?.email) ?? `${invoice.number} · ${mode}` })
            onOpenChange(false)
            onCollected?.()
          }}
        >
          Collect {formatINR(value)}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
