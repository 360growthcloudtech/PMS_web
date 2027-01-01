"use client"

import { useState } from "react"
import { Select, TextInput } from "@mantine/core"
import { Building2 } from "lucide-react"
import { toast } from "sonner"
import { ImageField } from "@/components/image-field"
import { PhoneInput } from "@/components/phone-input"
import { useSaving } from "@/components/use-saving"
import { Pane, SaveBar } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { ClinicDetails } from "@/lib/api/clinic"
import { change, clinicDetails, consentSetup } from "@/lib/clinic-data"
import { emailProblem, gstinProblem, savedWebsite, websiteProblem } from "@/lib/contact"
import { phoneForForm, phoneProblem, savedPhone } from "@/lib/phone"
import { photoUrl, uploadPhoto } from "@/lib/photo"

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((label, i) => ({ value: String(i + 1), label }))
type TextField = "name" | "legalName" | "gstin" | "phone" | "email" | "website"

/** Name, logo and contact of the clinic. `draft` is null while nothing is changed. */
export function ClinicSettings({ saved, draft, setDraft }: { saved: ClinicDetails; draft: ClinicDetails | null; setDraft: (d: ClinicDetails | null) => void }) {
  const { busy, run } = useSaving()
  /** After a press on Save every mistake is shown at its field. Before that only at fields that were left. */
  const [tried, setTried] = useState(false)
  const [left, setLeft] = useState<TextField[]>([])
  const now = draft ?? { ...saved, phone: phoneForForm(saved.phone ?? "") }
  const set = (patch: Partial<ClinicDetails>) => setDraft({ ...now, ...patch })
  const problems: Record<TextField, string> = {
    name: now.name.trim() ? "" : "Enter the clinic name",
    legalName: now.legalName.trim() ? "" : "Enter the name for bills",
    phone: phoneProblem(now.phone ?? "", "any"),
    email: emailProblem(now.email ?? ""),
    website: websiteProblem(now.website ?? ""),
    gstin: gstinProblem(now.gstin ?? ""),
  }
  const wrong = Object.values(problems).filter(Boolean).length
  const state = (key: TextField) => ({ size: "sm", value: now[key] ?? "", error: ((tried || left.includes(key)) && problems[key]) || undefined, onBlur: () => setLeft((fields) => [...fields, key]) }) as const
  const text = (key: TextField, maxLength: number) => ({ ...state(key), maxLength, onChange: (e: { currentTarget: { value: string } }) => set({ [key]: e.currentTarget.value }) })
  const close = () => {
    setDraft(null)
    setTried(false)
    setLeft([])
  }

  const save = () => {
    setTried(true)
    if (wrong) return
    void run(async () => {
      const logo = now.logo?.startsWith("data:") ? await uploadPhoto("logos", now.logo) : now.logo
      // Kept, so that a second try does not upload the logo again.
      setDraft({ ...now, logo })
      await change(api.settings.saveClinic({ clinicDetails: { ...now, logo, phone: savedPhone(now.phone ?? ""), email: now.email?.trim() || null, website: savedWebsite(now.website ?? "") || null, gstin: now.gstin || null } }), clinicDetails, consentSetup)
      close()
      toast.success("Clinic details saved", { description: "Consent forms now use them." })
    })
  }

  return (
    <Pane icon={Building2} title="Clinic details" note="The same for every branch" footer={<SaveBar dirty={!!draft} busy={busy} problem={tried && wrong ? `Correct the ${wrong === 1 ? "field" : `${wrong} fields`} marked in red` : ""} idle="Saved" onDiscard={close} onSave={save} />}>
      <div className="grid max-w-3xl items-start gap-x-4 gap-y-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <ImageField label="Logo" hint="A PNG, JPG or WebP file. It is on your consent forms." whole value={now.logo ? (now.logo.startsWith("data:") ? now.logo : photoUrl(now.logo)) : undefined} onChange={(src) => set({ logo: src ?? null })} />
        </div>
        <TextInput label="Clinic name" description="What patients and staff see" required {...text("name", 60)} />
        <TextInput label="Name on bills" description="The registered name of the business" required {...text("legalName", 120)} />
        <PhoneInput label="Phone" {...state("phone")} onChange={(phone) => set({ phone })} />
        <TextInput label="Email" type="email" placeholder="hello@yourclinic.com" {...text("email", 254)} />
        <TextInput label="Website" placeholder="yourclinic.com" {...text("website", 120)} />
        <TextInput label="GSTIN" placeholder="27ABCDE1234F1Z5" {...text("gstin", 15)} onChange={(e) => set({ gstin: e.currentTarget.value.toUpperCase().replace(/\s/g, "") })} />
        <Select size="sm" label="Financial year starts in" description="It cannot change after the first bill" allowDeselect={false} data={MONTHS} value={String(now.yearStartsIn)} onChange={(v) => v && set({ yearStartsIn: Number(v) })} />
      </div>
    </Pane>
  )
}
