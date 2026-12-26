"use client"

import { IndianRupee, Mail, MessageCircle, Printer, Send } from "lucide-react"
import { toast } from "sonner"
import { BillPaper } from "@/components/bill-paper"
import { PaperPreview } from "@/components/paper-preview"
import { PrintSheet } from "@/components/print-sheet"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { branchName, getPatient } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { billLinks } from "@/lib/send-bill"
import type { Invoice } from "@/lib/types"

/** A bill as the patient gets it, in the look set under Utility › Bill & email. */
export function InvoicePreview({ invoice, onOpenChange, self, onCollect }: { invoice: Invoice | null; onOpenChange: (open: boolean) => void; /** The patient is looking at their own bill. */ self?: boolean; /** Offers to take what is still due. */ onCollect?: () => void }) {
  const { bill } = useClinicSettings()
  const patient = invoice ? getPatient(invoice.patientId) : undefined
  const links = invoice && !self ? billLinks(invoice, bill) : {}
  const due = invoice ? invoice.total - invoice.paid : 0
  return (
    <Dialog open={!!invoice} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-3xl">
        {invoice && (
          <>
            <header className="flex shrink-0 items-center gap-3 border-b py-3 pr-12 pl-5">
              <div className="min-w-0 flex-1 space-y-1">
                <DialogTitle className="truncate font-semibold">{invoice.number}</DialogTitle>
                <DialogDescription className="text-xs">
                  {formatDate(invoice.date)} · {branchName(invoice.branchId)}
                </DialogDescription>
              </div>
              <StatusBadge status={invoice.status} />
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto bg-muted/60 p-4">
              <PaperPreview>
                <BillPaper invoice={invoice} template={bill} />
              </PaperPreview>
            </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
              <Button variant="outline" onClick={() => window.print()}>
                <Printer /> Print or save PDF
              </Button>
              {self ? (
                <>
                  {patient?.email && (
                    <Button variant="outline" onClick={() => toast.success("Bill sent by email", { description: patient.email })}>
                      <Mail /> Email
                    </Button>
                  )}
                  <Button onClick={() => toast.success("Bill sent on WhatsApp", { description: patient?.phone })}>
                    <Send /> Send on WhatsApp
                  </Button>
                </>
              ) : (
                <>
                  {links.email && (
                    <Button variant="outline" asChild>
                      <a href={links.email} title={`Write to ${patient?.email}`}>
                        <Mail /> Email
                      </a>
                    </Button>
                  )}
                  {links.whatsapp && (
                    <Button variant={onCollect && due > 0 ? "outline" : "default"} asChild>
                      <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" title={`Message ${patient?.phone}`}>
                        <MessageCircle /> WhatsApp
                      </a>
                    </Button>
                  )}
                  {onCollect && due > 0 && (
                    <Button onClick={onCollect}>
                      <IndianRupee /> Collect {formatINR(due)}
                    </Button>
                  )}
                </>
              )}
            </footer>
            <PrintSheet>
              <BillPaper invoice={invoice} template={bill} />
            </PrintSheet>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
