import { getBranch, getPatient, ORGANISATION, staffName } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import type { Invoice } from "@/lib/types"

/** How every bill looks on paper and in the email it goes out with. */
export interface BillTemplate {
  logo: "full" | "symbol" | "none"
  logoSize: "small" | "medium" | "large"
  title: string
  left: string
  right: string
  accent: string
  showContact: boolean
  showDoctor: boolean
  showDiscount: boolean
  showTax: boolean
  note: string
  footerLeft: string
  footerRight: string
  /** Name printed under the signature line; no line when empty. */
  signature: string
  /** Send the PDF as soon as a bill is fully paid. */
  autoEmail: boolean
  subject: string
  message: string
}

/** The first is the clinic's own blue. */
export const BILL_ACCENTS = ["#1f5fa8", "#0f766e", "#7a1f3d", "#5b3fa6", "#1f2937"]

export const BILL_TEMPLATE: BillTemplate = {
  logo: "full",
  logoSize: "medium",
  title: "Tax invoice",
  left: "{clinic}\n{address}",
  right: "{phone}\n{website}\nGSTIN {gstin}",
  accent: BILL_ACCENTS[0],
  showContact: true,
  showDoctor: true,
  showDiscount: true,
  showTax: true,
  note: "Medicines once sold cannot be returned. Please keep this bill for your records.",
  footerLeft: "Thank you for visiting {clinic}.",
  footerRight: "Questions? Call {phone}",
  signature: "Authorised signatory",
  autoEmail: true,
  subject: "Your bill {bill} from {clinic}",
  message: "Hi {patient},\n\nThank you for your visit on {date}. We have received {paid}. Your bill is attached as a PDF.\n\nYou can also see it any time in the patient app under Bills & packages.\n\nTake care,\n{clinic}",
}

export const HEADER_PLACEHOLDERS = [
  { key: "clinic", label: "Clinic" },
  { key: "address", label: "Address" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "gstin", label: "GSTIN" },
]
export const EMAIL_PLACEHOLDERS = [
  { key: "patient", label: "Patient name" },
  { key: "bill", label: "Bill number" },
  { key: "date", label: "Bill date" },
  { key: "total", label: "Total" },
  { key: "paid", label: "Amount paid" },
  { key: "doctor", label: "Doctor" },
  { key: "clinic", label: "Clinic" },
  { key: "phone", label: "Phone" },
]

export function billValues(invoice: Invoice): Record<string, string | undefined> {
  const branch = getBranch(invoice.branchId)
  return {
    clinic: `${ORGANISATION.name}${branch ? `, ${branch.name}` : ""}`,
    address: branch?.address,
    phone: branch?.phone ?? ORGANISATION.supportPhone,
    website: ORGANISATION.website,
    gstin: branch?.gstin ?? ORGANISATION.gstin,
    patient: getPatient(invoice.patientId)?.name,
    bill: invoice.number,
    date: formatDate(invoice.date),
    total: formatINR(invoice.total),
    paid: formatINR(invoice.paid),
    doctor: staffName(invoice.doctorId),
  }
}

/** One bill line after its share of the discount, with its own tax. */
export function lineAmounts(invoice: Invoice, item: Invoice["items"][number]) {
  const gross = item.rate * item.qty
  const discount = invoice.subtotal ? (gross * invoice.discount) / invoice.subtotal : 0
  const tax = ((gross - discount) * item.gst) / 100
  return { discount, tax, total: gross - discount + tax }
}
