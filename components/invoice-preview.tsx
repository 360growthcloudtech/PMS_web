"use client"

import { Printer, Send } from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { getBranch, getPatient, ORGANISATION, staffName } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { StatusBadge } from "@/components/status-badge"
import type { Invoice } from "@/lib/types"

/** GST invoice layout (CGST + SGST split) for preview, print and WhatsApp share. */
export function InvoicePreview({ invoice, onOpenChange }: { invoice: Invoice | null; onOpenChange: (open: boolean) => void }) {
  const patient = invoice ? getPatient(invoice.patientId) : undefined
  const branch = invoice ? getBranch(invoice.branchId) : undefined
  return (
    <Dialog open={!!invoice} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {invoice && (
          <>
            <DialogHeader>
              <DialogTitle>Tax invoice {invoice.number}</DialogTitle>
              <DialogDescription>
                {formatDate(invoice.date)} · {branch?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 rounded-lg border p-5 text-sm">
              <div className="flex flex-wrap justify-between gap-4">
                <div className="space-y-1">
                  <BrandLogo className="h-16" />
                  <p className="font-semibold">{ORGANISATION.name}</p>
                  <p className="max-w-64 text-xs text-muted-foreground">{branch?.address}</p>
                  <p className="text-xs text-muted-foreground">GSTIN {ORGANISATION.gstin}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{patient?.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{patient?.uhid}</p>
                  <p className="text-xs text-muted-foreground">{patient?.phone}</p>
                  <div className="mt-1">
                    <StatusBadge status={invoice.status} />
                  </div>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead className="border-b text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1.5 text-left font-medium">Item</th>
                    <th className="py-1.5 text-right font-medium">Qty</th>
                    <th className="py-1.5 text-right font-medium">Rate</th>
                    <th className="py-1.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((it, i) => (
                    <tr key={i} className="border-b border-dashed last:border-0">
                      <td className="py-1.5">
                        {it.description}
                        {it.rate === 0 && <span className="ml-1 text-xs text-emerald-600">(package session)</span>}
                        <span className="block text-[11px] text-muted-foreground">SAC 999312 · {it.category}</span>
                      </td>
                      <td className="py-1.5 text-right">{it.qty}</td>
                      <td className="py-1.5 text-right">{formatINR(it.rate)}</td>
                      <td className="py-1.5 text-right">{formatINR(it.qty * it.rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Separator />
              <div className="ml-auto max-w-64 space-y-1">
                {[
                  ["Subtotal", invoice.subtotal],
                  ["Discount", 0 - invoice.discount],
                  ["CGST 9%", invoice.gstAmount / 2],
                  ["SGST 9%", invoice.gstAmount / 2],
                  ["Loyalty redeemed", 0 - invoice.loyaltyRedeemed],
                ].map(([k, v]) => (
                  <div key={k as string} className="flex justify-between text-muted-foreground">
                    <span>{k}</span>
                    <span className="tabular-nums">{formatINR(v as number)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t pt-1 font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(invoice.total)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Paid ({invoice.mode})</span>
                  <span className="tabular-nums">{formatINR(invoice.paid)}</span>
                </div>
                {invoice.total - invoice.paid > 0 && (
                  <div className="flex justify-between font-medium text-rose-600">
                    <span>Balance due</span>
                    <span className="tabular-nums">{formatINR(invoice.total - invoice.paid)}</span>
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Treating doctor: {staffName(invoice.doctorId)}</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer /> Print
              </Button>
              <Button onClick={() => toast.success("Invoice link sent on WhatsApp", { description: patient?.phone })}>
                <Send /> Send on WhatsApp
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
