import { BrandLogo } from "@/components/brand-logo"
import { getPatient, staffName } from "@/lib/data"
import { billValues, lineAmounts, type BillTemplate } from "@/lib/bill-template"
import { formatDate, formatINR } from "@/lib/format"
import { fillText } from "@/lib/placeholders"
import type { Invoice } from "@/lib/types"

const paise = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const LOGO = { small: "h-[13mm]", medium: "h-[18mm]", large: "h-[24mm]" }
const PAID_BY: Record<Invoice["mode"], string> = { UPI: "by UPI", Card: "by card", Cash: "in cash", Package: "from package" }

/** The bill on A4, as printed, saved as PDF and emailed. */
export function BillPaper({ invoice, template: t }: { invoice: Invoice; template: BillTemplate }) {
  const patient = getPatient(invoice.patientId)
  const values = billValues(invoice)
  const text = (s: string) => fillText(s, values, "").trim()
  const due = invoice.total - invoice.paid
  const sections = [
    { title: "Treatments", items: invoice.items.filter((i) => i.category !== "Product") },
    { title: "Medicines & products", items: invoice.items.filter((i) => i.category === "Product") },
  ].filter((s) => s.items.length)
  const columns = 4 + Number(t.showDiscount) + Number(t.showTax)
  const totals: [string, number][] = [
    ["Subtotal", invoice.subtotal],
    ...(invoice.discount ? [["Discount", -invoice.discount] as [string, number]] : []),
    ["CGST", invoice.gstAmount / 2],
    ["SGST", invoice.gstAmount / 2],
    ...(invoice.loyaltyRedeemed ? [["Loyalty points used", -invoice.loyaltyRedeemed] as [string, number]] : []),
  ]
  const num = "px-[2mm] py-[1.6mm] text-right tabular-nums"
  return (
    <div className="space-y-[5mm] text-[9.5pt] leading-[1.4] text-black">
      <header className="flex items-start justify-between gap-[6mm] border-b-[0.7mm] pb-[4mm]" style={{ borderColor: t.accent }}>
        <div className="flex min-w-0 items-start gap-[4mm]">
          {t.logo !== "none" && <BrandLogo variant={t.logo === "full" ? "full" : "mark"} priority className={LOGO[t.logoSize]} />}
          <p className="max-w-[70mm] text-[8.5pt] break-words whitespace-pre-line">{text(t.left)}</p>
        </div>
        <p className="max-w-[60mm] text-right text-[8.5pt] break-words whitespace-pre-line">{text(t.right)}</p>
      </header>

      <div className="flex items-start justify-between gap-[6mm]">
        <div>
          <h1 className="text-[17pt] leading-tight font-semibold" style={{ color: t.accent }}>
            {t.title}
          </h1>
          <p>
            {invoice.number} · {formatDate(invoice.date)}
          </p>
          {t.showDoctor && <p>Doctor: {staffName(invoice.doctorId)}</p>}
        </div>
        <div className="text-right">
          <p className="text-[8pt] text-black/60">Billed to</p>
          <p className="text-[11pt] font-semibold">{patient?.name}</p>
          <p>{patient?.uhid}</p>
          {t.showContact && <p className="text-[8.5pt]">{[patient?.phone, patient?.email].filter(Boolean).join(" · ")}</p>}
        </div>
      </div>

      <table className="w-full border-collapse">
        <thead className="text-[8.5pt] text-white print:[print-color-adjust:exact]" style={{ background: t.accent }}>
          <tr>
            <th className="px-[2mm] py-[1.6mm] text-left font-medium">Treatments & products</th>
            <th className={`${num} font-medium`}>Unit cost</th>
            <th className={`${num} font-medium`}>Qty</th>
            {t.showDiscount && <th className={`${num} font-medium`}>Discount</th>}
            {t.showTax && <th className={`${num} font-medium`}>Tax</th>}
            <th className={`${num} font-medium`}>Total</th>
          </tr>
        </thead>
        {sections.map((s) => (
          <tbody key={s.title}>
            <tr>
              <th colSpan={columns} className="px-[2mm] pt-[2.5mm] pb-[0.5mm] text-left text-[8.5pt] font-semibold" style={{ color: t.accent }}>
                {s.title}
              </th>
            </tr>
            {s.items.map((item, i) => {
              const line = lineAmounts(invoice, item)
              return (
                <tr key={i} className="break-inside-avoid border-b border-black/15">
                  <td className="px-[2mm] py-[1.6mm]">
                    {item.description}
                    {item.rate === 0 && <span className="block text-[8pt] text-black/60">Session from package</span>}
                  </td>
                  <td className={num}>{paise.format(item.rate)}</td>
                  <td className={num}>{item.qty}</td>
                  {t.showDiscount && <td className={num}>{line.discount ? paise.format(line.discount) : "–"}</td>}
                  {t.showTax && (
                    <td className={num}>
                      {paise.format(line.tax)} <span className="text-[8pt] text-black/60">({item.gst}%)</span>
                    </td>
                  )}
                  <td className={`${num} font-medium`}>{paise.format(line.total)}</td>
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>

      <div className="flex items-start justify-between gap-[8mm] break-inside-avoid">
        <p className="max-w-[80mm] text-[8.5pt] break-words whitespace-pre-line text-black/70">{text(t.note)}</p>
        <dl className="w-[70mm] shrink-0 space-y-[0.8mm] tabular-nums">
          {totals.map(([k, v]) => (
            <div key={k} className="flex justify-between">
              <dt>{k}</dt>
              <dd>{v < 0 ? `−${paise.format(-v)}` : paise.format(v)}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t border-black/40 pt-[1mm] text-[12pt] font-semibold" style={{ color: t.accent }}>
            <dt>Total</dt>
            <dd>{formatINR(invoice.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Paid {invoice.paid ? PAID_BY[invoice.mode] : ""}</dt>
            <dd>{formatINR(invoice.paid)}</dd>
          </div>
          {due > 0 && (
            <div className="flex justify-between font-semibold">
              <dt>Balance due</dt>
              <dd>{formatINR(due)}</dd>
            </div>
          )}
        </dl>
      </div>

      {t.signature.trim() && (
        <div className="ml-auto w-[55mm] break-inside-avoid pt-[12mm] text-center text-[8.5pt]">
          <p className="border-t border-black/50 pt-[1mm]">{text(t.signature)}</p>
        </div>
      )}
      {(t.footerLeft.trim() || t.footerRight.trim()) && (
        <footer className="flex justify-between gap-[6mm] border-t border-black/30 pt-[2mm] text-[8.5pt] text-black/70">
          <p className="whitespace-pre-line">{text(t.footerLeft)}</p>
          <p className="text-right whitespace-pre-line">{text(t.footerRight)}</p>
        </footer>
      )}
    </div>
  )
}
