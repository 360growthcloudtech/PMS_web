"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import { Select } from "@mantine/core"
import { Link2, Printer } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { Branch } from "@/lib/types"

const linkFor = (b: Branch) => `https://skinfinityderma.in/register?b=${encodeURIComponent(b.code)}`

// Only the poster goes on paper. It is well short of the sheet because Safari keeps
// extra room for its own header and footer, and must still end up on one page.
const PRINT_CSS = `@media print {
  @page { size: A4 portrait; margin: 14mm; }
  html, body { height: auto !important; min-height: 0 !important; background: #fff !important; }
  body > :not([data-print-poster]) { display: none !important; }
}`

/** Front-desk sheet with the branch's code. Never shown on screen. */
function QrPoster({ branch }: { branch: Branch }) {
  const link = linkFor(branch)
  return createPortal(
    <div data-print-poster aria-hidden className="hidden text-center text-black print:block">
      <style>{PRINT_CSS}</style>
      <div className="flex h-[210mm] break-inside-avoid flex-col items-center justify-between rounded-[8mm] border-2 border-black/70 px-[12mm] py-[10mm]">
        {/* Loaded up front: a lazy image would still be missing when the print starts. */}
        <BrandLogo priority className="h-[22mm]" />
        <div>
          <p className="text-[30pt] leading-tight font-semibold">New here? Register yourself</p>
          <p className="mt-[3mm] text-[14pt]">Scan the code with your phone camera and fill in your details</p>
        </div>
        <QRCodeSVG value={link} level="M" marginSize={4} className="size-[95mm]" />
        <p className="text-[12pt]">
          Or open <span className="font-mono">{link.replace("https://", "")}</span>
        </p>
        <div className="w-full border-t border-black/30 pt-[5mm] text-[12pt]">
          <p className="text-[15pt] font-semibold">
            {branch.name}, {branch.city}
          </p>
          <p>{branch.address}</p>
          <p>{branch.phone}</p>
        </div>
      </div>
    </div>,
    document.body
  )
}

/** `children` is the button that opens the dialog. */
export function SelfRegistrationDialog({ children }: { children: React.ReactNode }) {
  const { branch: current, branchList } = useBranch()
  const [picked, setPicked] = useState<string | null>(null)
  const active = branchList.filter((b) => b.status === "Active")
  const branch = active.find((b) => b.id === picked) ?? active.find((b) => b.id === current) ?? active[0]
  if (!branch) return null
  const link = linkFor(branch)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Link copied")
    } catch {
      toast.error("Could not copy the link", { description: "Select it and copy it yourself." })
    }
  }

  return (
    <Dialog onOpenChange={(open) => open && setPicked(null)}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Self-registration</DialogTitle>
          <DialogDescription>Patients scan at the front desk or open the link to fill their own details.</DialogDescription>
        </DialogHeader>
        <Select
          size="sm"
          label="Branch"
          allowDeselect={false}
          data={active.map((b) => ({ value: b.id, label: `${b.name}, ${b.city}` }))}
          value={branch.id}
          onChange={setPicked}
          comboboxProps={{ withinPortal: false, shadow: "md" }}
        />
        <QRCodeSVG value={link} level="M" marginSize={4} title={`Registration code for ${branch.name}`} className="mx-auto size-48 rounded-lg border" />
        <div className="flex items-center gap-2">
          <Input readOnly value={link} aria-label="Registration link" className="font-mono text-xs" />
          <Button variant="outline" size="icon" onClick={copy} aria-label="Copy link" title="Copy link">
            <Link2 />
          </Button>
        </div>
        <Button onClick={() => window.print()}>
          <Printer /> Print A4 poster
        </Button>
        <QrPoster branch={branch} />
      </DialogContent>
    </Dialog>
  )
}
