import { getPatient } from "@/lib/data"
import { billValues, lineAmounts, type BillTemplate } from "@/lib/bill-template"
import { formatINR } from "@/lib/format"
import { fillText } from "@/lib/placeholders"
import type { Invoice } from "@/lib/types"

/** The bill as plain text, short enough to read in a chat. */
export function billText(invoice: Invoice) {
  const v = billValues(invoice)
  const due = invoice.total - invoice.paid
  return [
    `Hi ${v.patient ?? ""}, here is your bill from ${v.clinic}.`,
    "",
    `Bill: ${v.bill}`,
    `Date: ${v.date}`,
    "",
    ...invoice.items.map((i) => `• ${i.description}${i.qty > 1 ? ` × ${i.qty}` : ""}: ${i.rate ? formatINR(Math.round(lineAmounts(invoice, i).total)) : "from your package"}`),
    ...(invoice.loyaltyRedeemed ? [`Loyalty points used: −${formatINR(invoice.loyaltyRedeemed)}`] : []),
    "",
    `Total with GST: ${v.total}`,
    `Paid: ${v.paid}`,
    ...(due > 0 ? [`Still due: ${formatINR(due)}`] : []),
    "",
    `Questions? Call ${v.phone}`,
  ].join("\n")
}

/** WhatsApp wants the number with its country code and nothing else; 10 digits alone are Indian. */
function waNumber(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "")
  return digits.length === 10 ? `91${digits}` : digits.length > 10 ? digits : ""
}

/**
 * Links that open WhatsApp or the mail app with the bill already written; staff press send there.
 * Neither can carry a file, so the PDF itself needs a server.
 */
export function billLinks(invoice: Invoice, template: BillTemplate): { whatsapp?: string; email?: string } {
  const patient = getPatient(invoice.patientId)
  const number = waNumber(patient?.phone ?? "")
  const text = billText(invoice)
  return {
    whatsapp: number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : undefined,
    email: patient?.email ? `mailto:${encodeURIComponent(patient.email).replace("%40", "@")}?subject=${encodeURIComponent(fillText(template.subject, billValues(invoice), ""))}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}` : undefined,
  }
}
