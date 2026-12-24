import type { InvoiceItem, PatientPackage, Procedure } from "@/lib/types"

export const RETAIL_PRODUCTS = [
  { id: "RT-1", name: "Sunscreen SPF 50", price: 1250 },
  { id: "RT-2", name: "Minoxidil 5% Solution", price: 950 },
  { id: "RT-3", name: "Vitamin C Serum", price: 1800 },
  { id: "RT-4", name: "Biotin Supplements (60 tabs)", price: 700 },
]

export const GST_PCT = 18

export interface BillLine {
  /** Procedure or product id; a bill has at most one line for each. */
  ref: string
  description: string
  category: InvoiceItem["category"]
  rate: number
  qty: number
  /** Take one session from the patient's package instead of charging for it. */
  usePackage: boolean
}

export const procedureLine = (p: Procedure, doctorFee?: number): Omit<BillLine, "usePackage"> => ({
  ref: p.id,
  description: p.name,
  category: p.roomType === "Consultation" ? "Consultation" : p.category,
  rate: p.roomType === "Consultation" ? (doctorFee ?? p.price) : p.price,
  qty: 1,
})

export function billTotals(lines: BillLine[], packages: PatientPackage[], discountPct: number, redeem: number, points: number) {
  const packageFor = (l: BillLine) => (l.usePackage ? packages.find((p) => p.procedureId === l.ref) : undefined)
  const usedPackages = lines.flatMap((l) => packageFor(l) ?? [])
  const items = lines.flatMap<InvoiceItem>((l) => {
    const { description, category, rate, qty } = l
    const item = { description, category, gst: GST_PCT }
    if (!packageFor(l)) return [{ ...item, rate, qty }]
    return [{ ...item, rate: 0, qty: 1 }, ...(qty > 1 ? [{ ...item, rate, qty: qty - 1 }] : [])]
  })
  const subtotal = items.reduce((s, i) => s + i.rate * i.qty, 0)
  const discount = Math.round((subtotal * discountPct) / 100)
  const gstAmount = Math.round(((subtotal - discount) * GST_PCT) / 100)
  const maxRedeem = Math.min(points, subtotal - discount + gstAmount)
  const loyaltyRedeemed = Math.min(redeem, maxRedeem)
  return { items, usedPackages, subtotal, discount, gstAmount, maxRedeem, loyaltyRedeemed, total: subtotal - discount + gstAmount - loyaltyRedeemed }
}
