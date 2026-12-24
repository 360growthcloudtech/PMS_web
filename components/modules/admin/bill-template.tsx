"use client"

import { useState } from "react"
import { Textarea, TextInput } from "@mantine/core"
import { Check, Eye, FileText, Mail, PanelBottom, PanelTop, Printer, Rows3, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { BillPaper } from "@/components/bill-paper"
import { BrandLogo } from "@/components/brand-logo"
import { PaperPreview } from "@/components/paper-preview"
import { PrintSheet } from "@/components/print-sheet"
import { Button } from "@/components/ui/button"
import { saveSettings, useClinicSettings } from "@/components/use-clinic-settings"
import { insertAt, OneScreen, Pane, PlaceholderChips, SaveBar, Segments, SwitchRow } from "@/components/workbench"
import { billTotals } from "@/lib/bill"
import { BILL_ACCENTS, BILL_TEMPLATE, billValues, EMAIL_PLACEHOLDERS, HEADER_PLACEHOLDERS, type BillTemplate } from "@/lib/bill-template"
import { getPatient, ORGANISATION, TODAY } from "@/lib/data"
import { fillText } from "@/lib/placeholders"
import type { Invoice } from "@/lib/types"
import { cn } from "@/lib/utils"

const line = (description: string, category: Invoice["category"], rate: number, gst: number, qty = 1) => ({ ref: description, description, category, rate, gst, qty, usePackage: false })
const { items, subtotal, discount, gstAmount, total } = billTotals(
  [line("HydraFacial", "Aesthetic", 5500, 18), line("Chemical Peel", "Skin", 3500, 18), line("Sunscreen SPF 50", "Product", 1250, 18), line("Adapalene 0.1% Gel", "Product", 250, 5, 2)],
  [],
  10,
  0,
  0
)
const SAMPLE: Invoice = { id: "sample", number: "INV/MUM/26-27/00148", patientId: "P-0001", branchId: "BR-MUM", doctorId: "ST-001", date: TODAY, items, subtotal, discount, gstAmount, loyaltyRedeemed: 0, total, paid: total, mode: "UPI", status: "Paid", category: "Aesthetic" }

type Tab = "header" | "table" | "footer" | "email"
type TextKey = "left" | "right" | "note" | "footerLeft" | "footerRight" | "subject" | "message"

const TABS = [
  { value: "header", label: "Header", icon: PanelTop },
  { value: "table", label: "Bill", icon: Rows3 },
  { value: "footer", label: "Footer", icon: PanelBottom },
  { value: "email", label: "Email", icon: Mail },
] as const

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
      <span className="font-medium">{label}</span>
      {children}
    </div>
  )
}

export function BillTemplateModule() {
  const saved = useClinicSettings().bill
  const [draft, setDraft] = useState<BillTemplate | null>(null)
  const [tab, setTab] = useState<Tab>("header")
  const [printing, setPrinting] = useState(false)
  /** The text field used last, where the chips write. */
  const [last, setLast] = useState<{ key: TextKey; field: HTMLTextAreaElement | HTMLInputElement } | null>(null)

  const t = draft ?? saved
  const set = (patch: Partial<BillTemplate>) => setDraft({ ...t, ...patch })
  const values = billValues(SAMPLE)
  const patient = getPatient(SAMPLE.patientId)!
  const showEmail = tab === "email"

  /** The chips write into the field used last, or into this tab's main one. */
  const insert = (fallback: TextKey, token: string) => {
    const at = last?.field.isConnected ? last : { key: fallback, field: null }
    set({ [at.key]: insertAt(at.field, t[at.key], token) })
  }
  const text = (key: TextKey) => ({
    size: "sm" as const,
    value: t[key],
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => set({ [key]: e.currentTarget.value }),
    onFocus: (e: React.FocusEvent<HTMLTextAreaElement | HTMLInputElement>) => setLast({ key, field: e.currentTarget }),
  })
  const chips = (list: typeof HEADER_PLACEHOLDERS, fallback: TextKey) => (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">Fills in by itself on each bill, with that branch&apos;s details</p>
      <PlaceholderChips items={list} onInsert={(token) => insert(fallback, token)} />
    </div>
  )

  return (
    <OneScreen title="Bill and email template">
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[19rem_1fr] xl:grid-cols-[26rem_1fr]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div role="group" aria-label="Part of the template" className="grid shrink-0 grid-cols-4 gap-1 border-b p-1.5">
            {TABS.map(({ value, label, icon: Icon }) => (
              <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)} className={cn("flex h-10 items-center justify-center gap-1.5 rounded-xl text-[13px]! text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", tab === value && "bg-primary font-medium! text-primary-foreground hover:bg-primary")}>
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {tab === "header" && (
              <>
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium">Logo</p>
                  <div role="group" aria-label="Logo" className="grid grid-cols-3 gap-2">
                    {(["full", "symbol", "none"] as const).map((logo) => (
                      <button key={logo} type="button" aria-pressed={t.logo === logo} onClick={() => set({ logo })} className={cn("flex h-20 flex-col items-center justify-between rounded-xl border p-2 text-xs! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", t.logo === logo && "border-primary bg-primary/10 font-medium! text-primary")}>
                        <span className="grid flex-1 place-items-center">{logo === "none" ? <span className="text-lg text-muted-foreground">–</span> : <BrandLogo variant={logo === "full" ? "full" : "mark"} className="h-9" />}</span>
                        {{ full: "Full logo", symbol: "Symbol only", none: "No logo" }[logo]}
                      </button>
                    ))}
                  </div>
                </div>
                {t.logo !== "none" && (
                  <Row label="Logo size">
                    <Segments label="Logo size" options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} value={t.logoSize} onChange={(logoSize) => set({ logoSize })} />
                  </Row>
                )}
                <Row label="Colour">
                  <div role="group" aria-label="Colour" className="flex gap-2">
                    {BILL_ACCENTS.map((c, i) => (
                      <button key={c} type="button" aria-label={["Blue", "Green", "Maroon", "Violet", "Black"][i]} aria-pressed={t.accent === c} onClick={() => set({ accent: c })} className="grid size-7 place-items-center rounded-full text-white outline-none focus-visible:ring-3 focus-visible:ring-ring/50" style={{ background: c }}>
                        {t.accent === c && <Check className="size-4" />}
                      </button>
                    ))}
                  </div>
                </Row>
                <TextInput size="sm" label="Title" maxLength={40} value={t.title} onChange={(e) => set({ title: e.currentTarget.value })} />
                <Textarea label="Left side" autosize minRows={2} maxRows={5} {...text("left")} />
                <Textarea label="Right side" autosize minRows={3} maxRows={5} {...text("right")} />
                {chips(HEADER_PLACEHOLDERS, "left")}
              </>
            )}
            {tab === "table" && (
              <>
                <div className="divide-y rounded-xl border [&>*]:px-3 [&>*]:py-2.5">
                  <SwitchRow label="Patient's phone and email" hint="Under the name and UHID" checked={t.showContact} onChange={(showContact) => set({ showContact })} />
                  <SwitchRow label="Doctor's name" checked={t.showDoctor} onChange={(showDoctor) => set({ showDoctor })} />
                  <SwitchRow label="Discount on each line" checked={t.showDiscount} onChange={(showDiscount) => set({ showDiscount })} />
                  <SwitchRow label="Tax on each line" hint="The tax total always shows" checked={t.showTax} onChange={(showTax) => set({ showTax })} />
                </div>
                <Textarea label="Note" description="Beside the totals" autosize minRows={3} maxRows={6} maxLength={400} {...text("note")} />
                <p className="rounded-xl bg-primary/5 px-3 py-2 text-xs text-muted-foreground">Treatments come first, then medicines and products bought with them.</p>
              </>
            )}
            {tab === "footer" && (
              <>
                <TextInput size="sm" label="Signature line" description="Leave empty for no signature" maxLength={60} value={t.signature} onChange={(e) => set({ signature: e.currentTarget.value })} />
                <Textarea label="Left side" autosize minRows={2} maxRows={4} {...text("footerLeft")} />
                <Textarea label="Right side" autosize minRows={2} maxRows={4} {...text("footerRight")} />
                {chips(HEADER_PLACEHOLDERS, "footerLeft")}
              </>
            )}
            {tab === "email" && (
              <>
                <div className="rounded-xl border px-3 py-2.5">
                  <SwitchRow label="Email the bill when it is paid" hint="As soon as the full amount is received" checked={t.autoEmail} onChange={(autoEmail) => set({ autoEmail })} />
                </div>
                <TextInput label="Subject" maxLength={120} {...text("subject")} />
                <Textarea label="Message" autosize minRows={8} maxRows={14} maxLength={2000} {...text("message")} />
                {chips(EMAIL_PLACEHOLDERS, "message")}
              </>
            )}
          </div>
          <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-2">
            <SaveBar
              dirty={!!draft}
              problem={!t.title.trim() ? "Enter a title" : !t.subject.trim() ? "Enter the email subject" : ""}
              idle="Saved. Every bill uses this look."
              onDiscard={() => setDraft(null)}
              onSave={() => {
                saveSettings({ bill: t })
                setDraft(null)
                toast.success("Template saved", { description: "Old and new bills now open in this look." })
              }}
            />
          </footer>
        </section>

        <Pane
          icon={showEmail ? Mail : Eye}
          tone="violet"
          title={showEmail ? "Email preview" : "Bill preview"}
          note="With a sample bill"
          bodyClassName="bg-muted/60 p-4"
          actions={
            <>
              <Button variant="ghost" size="icon-sm" aria-label="Go back to the original template" onClick={() => setDraft(BILL_TEMPLATE)}>
                <RotateCcw />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-[13px]!"
                onClick={() => {
                  setPrinting(true)
                  setTimeout(() => window.print(), 100)
                }}
              >
                <Printer /> Print or save PDF
              </Button>
            </>
          }
        >
          {showEmail ? (
            <article className="mx-auto max-w-2xl overflow-hidden rounded-2xl border bg-card text-[13px] shadow-md">
              <div className="h-1.5" style={{ background: t.accent }} />
              <header className="space-y-2 border-b p-4">
                <h3 className="text-base font-semibold break-words">{fillText(t.subject, values)}</h3>
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white ring-1 ring-black/10">
                    <BrandLogo variant="mark" className="h-6" />
                  </span>
                  <p className="min-w-0">
                    <b className="block font-medium">{ORGANISATION.name}</b>
                    <span className="block truncate text-xs text-muted-foreground">
                      to {patient.name} ({patient.email})
                    </span>
                  </p>
                </div>
              </header>
              <p className="p-4 leading-relaxed break-words whitespace-pre-wrap">{fillText(t.message, values)}</p>
              <div className="border-t p-4">
                <div className="flex w-fit items-center gap-3 rounded-xl border bg-muted/50 py-2 pr-4 pl-2">
                  <span className="grid size-10 place-items-center rounded-lg bg-rose-500/10 text-rose-600">
                    <FileText className="size-5" />
                  </span>
                  <span>
                    <b className="block font-medium">{SAMPLE.number.replaceAll("/", "-")}.pdf</b>
                    <span className="text-xs text-muted-foreground">The bill, in the look set here</span>
                  </span>
                </div>
              </div>
            </article>
          ) : (
            <PaperPreview className="mx-auto max-w-3xl">
              <BillPaper invoice={SAMPLE} template={t} />
            </PaperPreview>
          )}
        </Pane>
      </div>
      {printing && (
        <PrintSheet>
          <BillPaper invoice={SAMPLE} template={t} />
        </PrintSheet>
      )}
    </OneScreen>
  )
}
