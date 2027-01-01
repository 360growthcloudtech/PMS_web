"use client"

import { useState } from "react"
import { Autocomplete, MultiSelect, NumberInput, Select, Textarea, TextInput } from "@mantine/core"
import { ImagePlus, IndianRupee, ListChecks, Package, Plus, StickyNote, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, FormSection, inDialog } from "@/components/form-dialog"
import { ImageField } from "@/components/image-field"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api/client"
import type { Branch, Category, PackagePlan, PlanTreatment, Treatment } from "@/lib/api/clinic"
import { change, packagePlanList } from "@/lib/clinic-data"
import { formatINR } from "@/lib/format"
import { photoUrl, uploadPhoto } from "@/lib/photo"
import { byId, packageTax, pageOf, separatePrice } from "@/lib/treatments"

const rupees = { prefix: "₹", thousandSeparator: ",", thousandsGroupStyle: "lakh", min: 0, allowDecimal: false, allowNegative: false, hideControls: true } as const

/** The main photo of a treatment. */
const photoOf = (treatment?: Treatment) => {
  const [photo] = pageOf(treatment).photos
  return photo && photoUrl(photo)
}

/** Makes a package, or changes `plan`. Packages already sold stay as they are. */
export function PlanDialog({ plan, plans, treatments, categories, branches, onClose }: { plan?: PackagePlan; plans: PackagePlan[]; treatments: Treatment[]; categories: Category[]; branches: Branch[]; onClose: () => void }) {
  const known = byId(treatments)
  const [name, setName] = useState(plan?.name ?? "")
  const [items, setItems] = useState<PlanTreatment[]>(plan?.treatments ?? [])
  /** Null follows the separate price. */
  const [typed, setTyped] = useState<number | string | null>(plan?.price ?? null)
  const [months, setMonths] = useState<number | string>(plan?.validMonths ?? "")
  const [branchIds, setBranchIds] = useState(plan?.branchIds ?? [])
  const [notes, setNotes] = useState(plan?.notes ?? "")

  /** `name` is missing until the image is in the storage. */
  const [photo, setPhoto] = useState<{ name?: string; src: string } | undefined>(plan?.photo ? { name: plan.photo, src: photoUrl(plan.photo) } : undefined)
  const [label, setLabel] = useState(plan?.label ?? "")
  const [description, setDescription] = useState(plan?.description ?? "")

  const clean = name.trim()
  const separate = separatePrice(items, known)
  const price = Number(typed ?? separate) || 0
  const off = separate && price < separate ? Math.round((1 - price / separate) * 1000) / 10 : 0
  const tax = packageTax(items, price, known)
  const sessions = items.reduce((n, i) => n + i.sessions, 0)
  const taken = plans.some((p) => p.id !== plan?.id && p.name.toLowerCase() === clean.toLowerCase())
  const problem = !clean ? "Enter the package name" : taken ? "A package with this name already exists" : !items.length ? "Add at least one treatment" : items.some((i) => !i.sessions) ? "Enter the sessions" : sessions < 2 ? "A package needs at least 2 sessions" : !price ? "Enter the package price" : !Number(months) ? "Enter for how many months it is valid" : ""

  /** 0 while the number is being typed again. */
  const setSessions = (item: PlanTreatment, sessions: number) => setItems(items.map((x) => (x === item ? { ...x, sessions } : x)))

  const save = async () => {
    const saved = photo && (photo.name ?? (await uploadPhoto("packages", photo.src)))
    // Kept, so that a second try does not upload it again.
    if (photo) setPhoto({ ...photo, name: saved })
    const packagePlanDetails = { name: clean, treatments: items, price, validMonths: Number(months), branchIds, notes: notes.trim(), photo: saved ?? null, label: label.trim(), description: description.trim() }
    await change(plan ? api.packagePlans.save({ id: plan.id, packagePlanDetails }) : api.packagePlans.add({ packagePlanDetails }), packagePlanList)
    toast.success(`${clean} ${plan ? "saved" : "created"}`)
    onClose()
  }

  /** From the list of treatments, under their categories. */
  const free = treatments.filter((t) => t.isBookable && !items.some((i) => i.treatmentId === t.id))
  const choices = categories.map((c) => ({ group: c.name, items: free.filter((t) => t.categoryId === c.id).map((t) => ({ value: t.id, label: `${t.name} · ${formatINR(t.price)}` })) })).filter((g) => g.items.length)
  const labels = [...new Set([...(off >= 1 ? [`Save ${Math.floor(off)}%`] : []), "Popular", "New", ...plans.map((p) => p.label).filter(Boolean)])]

  return (
    <FormDialog className="sm:max-w-3xl" icon={Package} title={plan ? "Edit package" : "Create package"} description="For your team to sell, and the card that patients see in the app" problem={problem} submit={plan ? "Save changes" : "Create package"} onSubmit={save} onClose={onClose}>
      <FormSection icon={ListChecks} title="Package">
        <TextInput label="Package name" required placeholder="e.g. Bridal Glow" maxLength={60} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <div className="space-y-2">
          <p className="text-sm font-medium">
            Treatments <span className="text-destructive">*</span>
          </p>
          {items.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {items.map((item) => {
                const proc = known.get(item.treatmentId)
                return (
                  <li key={item.treatmentId} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-[13px]">
                    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary">
                      {/* eslint-disable-next-line @next/next/no-img-element -- comes from the photo storage, already small */}
                      {photoOf(proc) ? <img src={photoOf(proc)} alt="" className="size-full object-cover" /> : <Package className="size-4" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{proc?.name ?? "Deleted treatment"}</span>
                      <span className="text-xs text-muted-foreground">{formatINR(proc?.price ?? 0)} each</span>
                    </span>
                    <NumberInput size="xs" className="w-28" aria-label={`Sessions of ${proc?.name}`} suffix={item.sessions === 1 ? " session" : " sessions"} min={1} max={50} allowDecimal={false} allowNegative={false} value={item.sessions || ""} onChange={(v) => setSessions(item, Math.min(50, Number(v) || 0))} onBlur={() => item.sessions || setSessions(item, 1)} />
                    <span className="w-20 text-right tabular-nums max-sm:hidden">{formatINR((proc?.price ?? 0) * item.sessions)}</span>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${proc?.name}`} onClick={() => setItems(items.filter((x) => x !== item))}>
                      <Trash2 />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
          <Select size="sm" aria-label="Add a treatment" leftSection={<Plus className="size-4" />} placeholder={items.length ? "Add another treatment…" : "Choose a treatment…"} searchable value={null} nothingFoundMessage={free.length ? "Nothing found" : "No more treatments. Add one on the Treatments page."} data={choices} onChange={(v) => v && setItems([...items, { treatmentId: v, sessions: 1 }])} comboboxProps={inDialog} />
        </div>
      </FormSection>

      <FormSection icon={IndianRupee} title="Price and validity">
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberInput label="Price before tax" required {...rupees} disabled={!items.length} value={typed ?? separate} onChange={setTyped} />
          <NumberInput label="Discount" suffix="%" min={0} max={99} clampBehavior="strict" decimalScale={1} allowNegative={false} hideControls disabled={!items.length} value={off} onChange={(v) => Number(v) !== off && setTyped(Math.round(separate * (1 - (Number(v) || 0) / 100)))} />
          <NumberInput label="Valid for" required suffix={Number(months) === 1 ? " month" : " months"} placeholder="e.g. 6 months" min={1} max={60} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={months} onChange={setMonths} />
        </div>
        <dl className="flex items-center justify-between gap-3 rounded-xl bg-linear-to-br from-primary to-sidebar px-4 py-2.5 text-white">
          <div>
            <dt className="text-sm font-semibold">Patient pays</dt>
            <dd className="text-xs text-white/75">
              {formatINR(price)} + {tax ? `${formatINR(tax)} GST` : "no tax"}
              {price < separate ? ` · saves ${formatINR(separate - price)}` : price > separate ? ` · ${formatINR(price - separate)} more than separately` : ""}
            </dd>
          </div>
          <dd className="text-xl font-semibold tabular-nums">{formatINR(price + tax)}</dd>
        </dl>
        <MultiSelect label="Sold at" placeholder={branchIds.length ? "" : "Every branch"} searchable clearable nothingFoundMessage="Nothing found" data={branches.filter((b) => b.isOpen || branchIds.includes(b.id)).map((b) => ({ value: b.id, label: b.name }))} value={branchIds} onChange={setBranchIds} comboboxProps={inDialog} />
      </FormSection>

      <FormSection icon={ImagePlus} title="In the patient app" hint="Sessions, price and discount are filled in from above">
        <ImageField label="Image" hint="One image. A square one looks best." value={photo?.src} onChange={(src) => setPhoto(src ? { src } : undefined)} />
        <Autocomplete label="Label on the image" description="Choose one or type your own. Empty: no label" inputWrapperOrder={["label", "input", "description"]} placeholder="e.g. Popular" maxLength={14} data={labels} filter={({ options }) => options} value={label} onChange={setLabel} comboboxProps={inDialog} />
        <Textarea label="Description" placeholder="Who it is for and what the patient gets from it" autosize minRows={3} maxRows={8} maxLength={1000} value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
      </FormSection>

      <FormSection icon={StickyNote} title="Notes for staff" hint="Patients do not see this">
        <Textarea aria-label="Notes for staff" placeholder="e.g. One session every 4 weeks" autosize minRows={2} maxRows={4} maxLength={300} value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
      </FormSection>
    </FormDialog>
  )
}
