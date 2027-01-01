"use client"

import { useRef, useState } from "react"
import { NumberInput, Select, Textarea, TextInput } from "@mantine/core"
import { CircleHelp, HeartPulse, ImagePlus, IndianRupee, ListOrdered, Plus, Sparkles, Star, StickyNote, Text, Trash2, UserCheck, X } from "lucide-react"
import { toast } from "sonner"
import { FormDialog, FormSection as Section, inDialog } from "@/components/form-dialog"
import { pickPhoto } from "@/components/image-field"
import { TotalCost } from "@/components/modules/admin/total-cost"
import { Button } from "@/components/ui/button"
import { SwitchRow } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { AppPage, Audience, Category, Room, Treatment } from "@/lib/api/clinic"
import { change, roomList, treatmentList } from "@/lib/clinic-data"
import { photoUrl, uploadPhoto } from "@/lib/photo"
import { discountOf, pageOf } from "@/lib/treatments"

const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "All", label: "Everyone" },
  { value: "Women", label: "Women" },
  { value: "Men", label: "Men" },
]
// The backend takes no more than these.
const MOST_PHOTOS = 8
const MOST_STEPS = 10
const MOST_FAQS = 15
const MOST_TIPS = 12

/** `name` is missing until the photo is in the storage. */
interface Photo {
  name?: string
  src: string
}

const linesOf = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean)

/** The first photo is the main one. Photos are uploaded only when the form is saved. */
function Photos({ value, onChange }: { value: Photo[]; onChange: (photos: Photo[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const add = async (files: File[]) => {
    setBusy(true)
    const fresh: Photo[] = []
    for (const file of files.slice(0, MOST_PHOTOS - value.length)) {
      const src = await pickPhoto(file)
      if (src) fresh.push({ src })
    }
    if (files.length > MOST_PHOTOS - value.length) toast.info(`A treatment can have ${MOST_PHOTOS} photos`)
    onChange([...value, ...fresh.filter((f) => !value.some((v) => v.src === f.src))])
    setBusy(false)
  }
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {value.map((photo, i) => (
        <li key={photo.src} className="relative aspect-square overflow-hidden rounded-xl border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- may be a photo just chosen */}
          <img src={photo.src} alt={`Photo ${i + 1}`} className="size-full object-cover" />
          <Button type="button" variant="secondary" size="icon-xs" className="absolute top-1.5 right-1.5" title="Remove" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(value.filter((p) => p !== photo))}>
            <X />
          </Button>
          {i === 0 ? (
            <span className="absolute bottom-1.5 left-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">Main photo</span>
          ) : (
            <Button type="button" variant="secondary" size="xs" className="absolute bottom-1.5 left-1.5" aria-label={`Make photo ${i + 1} the main photo`} onClick={() => onChange([photo, ...value.filter((p) => p !== photo)])}>
              <Star /> Make main
            </Button>
          )}
        </li>
      ))}
      {value.length < MOST_PHOTOS && (
        <li>
          <button
            type="button"
            disabled={busy}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void add([...e.dataTransfer.files])
            }}
            className="grid aspect-square w-full place-content-center justify-items-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 p-2 text-center text-xs text-primary outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ImagePlus className="size-5" aria-hidden />
            {busy ? "Reading…" : "Add photos"}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label="Add photos"
            onChange={(e) => {
              void add([...(e.target.files ?? [])])
              e.target.value = ""
            }}
          />
        </li>
      )}
    </ul>
  )
}

/** A list of small cards, each with its own fields. */
function Cards<T>({ items, most, word, blank, onChange, children }: { items: T[]; most: number; word: string; blank: T; onChange: (items: T[]) => void; children: (item: T, set: (patch: Partial<T>) => void, number: number) => React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2.5 rounded-lg bg-muted/50 p-2.5">
          <span className="mt-1.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-2">{children(item, (patch) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x))), i + 1)}</div>
          <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" title="Remove" aria-label={`Remove ${word} ${i + 1}`} onClick={() => onChange(items.filter((_, n) => n !== i))}>
            <Trash2 />
          </Button>
        </div>
      ))}
      {items.length < most && (
        <Button type="button" variant="outline" size="sm" className="text-[13px]!" onClick={() => onChange([...items, blank])}>
          <Plus /> Add {word}
        </Button>
      )}
    </div>
  )
}

/** Everything about a treatment: for the clinic, and its page in the patient app. `inCategory` is the category a new one starts in. */
export function TreatmentDialog({ treatment, inCategory, categories, rooms, treatments, onClose }: { treatment?: Treatment; inCategory?: string; categories: Category[]; rooms: Room[]; treatments: Treatment[]; onClose: () => void }) {
  const [form, setForm] = useState({
    name: treatment?.name ?? "",
    categoryId: treatment?.categoryId ?? inCategory ?? null,
    roomId: treatment?.roomId ?? null,
    price: (treatment?.price ?? "") as number | string,
    minutes: (treatment?.minutes ?? 30) as number | string,
    gst: (treatment?.gst ?? "") as number | string,
    notes: treatment?.notes ?? "",
    isBookable: treatment?.isBookable ?? true,
  })
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const [page, setPage] = useState(() => pageOf(treatment))
  const setApp = (patch: Partial<AppPage>) => setPage((p) => ({ ...p, ...patch }))
  const [photos, setPhotos] = useState<Photo[]>(() => page.photos.map((name) => ({ name, src: photoUrl(name) })))
  const [before, setBefore] = useState(() => page.beforeCare.join("\n"))
  const [after, setAfter] = useState(() => page.afterCare.join("\n"))

  const name = form.name.trim()
  const price = Number(form.price) || 0
  const tips = { beforeCare: linesOf(before), afterCare: linesOf(after) }
  // A card left empty does not count.
  const steps = page.steps.filter((s) => s.title.trim() || s.description?.trim())
  const faqs = page.faqs.filter((f) => f.question.trim() || f.answer.trim())
  const taken = treatments.some((t) => t.id !== treatment?.id && t.name.toLowerCase() === name.toLowerCase())
  const problem = [
    [!name, "Enter the treatment name"],
    [taken, "A treatment with this name already exists"],
    [!form.categoryId, "Choose the category"],
    [!form.roomId, "Choose the room needed"],
    [Number(form.minutes) < 5, "Enter the duration"],
    [!price, "Enter the price"],
    [form.gst === "", "Enter the tax. Without tax it is 0"],
    [page.originalPrice !== null && page.originalPrice <= price, "The price before the discount must be more than the price"],
    [steps.some((s) => !s.title.trim()), "Every step needs a name"],
    [Object.values(tips).some((t) => t.length > MOST_TIPS), `Up to ${MOST_TIPS} lines of care advice`],
    [Object.values(tips).some((t) => t.some((line) => line.length > 300)), "A line of the care advice is too long"],
    [faqs.some((f) => !f.question.trim() || !f.answer.trim()), "Every question needs an answer"],
  ].find(([wrong]) => wrong)?.[1] as string | undefined

  const save = async () => {
    const { categoryId, roomId } = form
    if (!categoryId || !roomId) return
    // What is uploaded is kept, so that a second try does not upload it again.
    const names: string[] = []
    for (const photo of photos) {
      const saved = photo.name ?? (await uploadPhoto("treatments", photo.src))
      names.push(saved)
      if (!photo.name) setPhotos((all) => all.map((p) => (p.src === photo.src ? { ...p, name: saved } : p)))
    }
    const treatmentDetails = { name, categoryId, roomId, price, gst: Number(form.gst), minutes: Number(form.minutes), notes: form.notes.trim(), app: { ...page, ...tips, steps, faqs, photos: names } }
    const work = async () => {
      if (!treatment) return api.treatments.add({ treatmentDetails })
      await api.treatments.save({ id: treatment.id, treatmentDetails })
      if (form.isBookable !== treatment.isBookable) await api.treatments.setBookable({ id: treatment.id, bookableRequest: { isBookable: form.isBookable } })
    }
    await change(work(), treatmentList, roomList)
    toast.success(treatment ? `${name} updated` : `${name} added`)
    onClose()
  }

  const discount = discountOf(price, page.originalPrice)
  return (
    <FormDialog className="sm:max-w-3xl" icon={Sparkles} title={treatment ? "Edit treatment" : "Add treatment"} description="For booking and billing, and the page that patients see in the app" problem={problem} submit={treatment ? "Save changes" : "Add treatment"} onSubmit={save} onClose={onClose}>
      <Section icon={Sparkles} title="Treatment">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput className="sm:col-span-2" label="Treatment name" required placeholder="Full name" maxLength={80} value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
          <Select label="Category" required searchable placeholder="Choose the category" nothingFoundMessage="Not found. Add it on the Categories page." allowDeselect={false} data={categories.map((c) => ({ value: c.id, label: c.name }))} value={form.categoryId} onChange={(categoryId) => set({ categoryId })} comboboxProps={inDialog} />
          <Select label="Room needed" required searchable placeholder="Choose the room" nothingFoundMessage="Not found. Add it on the Rooms page." allowDeselect={false} data={rooms.map((r) => ({ value: r.id, label: r.name }))} value={form.roomId} onChange={(roomId) => set({ roomId })} comboboxProps={inDialog} />
          <NumberInput label="Duration" required suffix=" min" min={5} max={600} step={5} allowDecimal={false} allowNegative={false} value={form.minutes} onChange={(minutes) => set({ minutes })} />
          <Select label="For" allowDeselect={false} data={AUDIENCES} value={page.audience ?? "All"} onChange={(v) => v && setApp({ audience: v as Audience })} comboboxProps={inDialog} />
        </div>
        {treatment && <SwitchRow label="Can be booked" hint="Switch off to hide it from booking" checked={form.isBookable} onChange={(isBookable) => set({ isBookable })} />}
      </Section>

      <Section icon={ImagePlus} title="Photos" hint={`Up to ${MOST_PHOTOS}. The main photo comes first in the app`}>
        <Photos value={photos} onChange={setPhotos} />
      </Section>

      <Section icon={IndianRupee} title="Price">
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberInput label="Price before tax" required prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls placeholder="₹0" value={form.price} onChange={(v) => set({ price: v })} />
          <NumberInput label="Tax" required suffix="%" min={0} max={100} clampBehavior="strict" decimalScale={2} allowNegative={false} hideControls placeholder="e.g. 18%" value={form.gst} onChange={(gst) => set({ gst })} />
          <NumberInput label="Price before discount" description={discount ? `Shown as ${discount}` : undefined} inputWrapperOrder={["label", "input", "description"]} prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} max={9_999_999} allowDecimal={false} allowNegative={false} hideControls placeholder="Only with an offer" value={page.originalPrice ?? ""} onChange={(v) => setApp({ originalPrice: Number(v) || null })} />
        </div>
        <TotalCost price={price} gst={Number(form.gst)} />
      </Section>

      <Section icon={Text} title="About">
        <Textarea label="Description" placeholder="What it is and what the patient gets from it" autosize minRows={3} maxRows={8} maxLength={1000} value={page.description ?? ""} onChange={(e) => setApp({ description: e.currentTarget.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput label="Helps with" placeholder="e.g. Acne and scars" maxLength={40} value={page.concern ?? ""} onChange={(e) => setApp({ concern: e.currentTarget.value })} />
          <TextInput label="Downtime" placeholder="e.g. No downtime, or 2 days" maxLength={60} value={page.downtime ?? ""} onChange={(e) => setApp({ downtime: e.currentTarget.value })} />
        </div>
      </Section>

      <Section icon={ListOrdered} title="How it works" hint="The steps of the session, in order">
        <Cards items={page.steps} most={MOST_STEPS} word="step" blank={{ title: "", description: "" }} onChange={(s) => setApp({ steps: s })}>
          {(step, change, n) => (
            <>
              <TextInput aria-label={`Name of step ${n}`} placeholder="e.g. Cleansing" maxLength={60} value={step.title} onChange={(e) => change({ title: e.currentTarget.value })} />
              <Textarea aria-label={`What happens in step ${n}`} placeholder="What happens in this step" autosize minRows={1} maxRows={4} maxLength={300} value={step.description ?? ""} onChange={(e) => change({ description: e.currentTarget.value })} />
            </>
          )}
        </Cards>
      </Section>

      <Section icon={UserCheck} title="Who it is for">
        <Textarea label="How often" placeholder="e.g. Once every 4 weeks" autosize minRows={1} maxRows={4} maxLength={500} value={page.frequency ?? ""} onChange={(e) => setApp({ frequency: e.currentTarget.value })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea label="Ideal for" placeholder="e.g. Dull or dry skin, all skin types" autosize minRows={2} maxRows={6} maxLength={500} value={page.idealFor ?? ""} onChange={(e) => setApp({ idealFor: e.currentTarget.value })} />
          <Textarea label="Not ideal for" placeholder="e.g. Open wounds or a skin infection" autosize minRows={2} maxRows={6} maxLength={500} value={page.notIdealFor ?? ""} onChange={(e) => setApp({ notIdealFor: e.currentTarget.value })} />
        </div>
      </Section>

      <Section icon={HeartPulse} title="Care" hint="Write each tip on its own line">
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea label="Before the treatment" placeholder={"Come with clean skin\nTell us about recent sunburn"} autosize minRows={3} maxRows={10} value={before} onChange={(e) => setBefore(e.currentTarget.value)} />
          <Textarea label="After the treatment" placeholder={"Use sunscreen every day\nNo steam or sauna for 24 hours"} autosize minRows={3} maxRows={10} value={after} onChange={(e) => setAfter(e.currentTarget.value)} />
        </div>
      </Section>

      <Section icon={CircleHelp} title="Questions patients ask">
        <Cards items={page.faqs} most={MOST_FAQS} word="question" blank={{ question: "", answer: "" }} onChange={(f) => setApp({ faqs: f })}>
          {(faq, change, n) => (
            <>
              <TextInput aria-label={`Question ${n}`} placeholder="e.g. Does it hurt?" maxLength={160} value={faq.question} onChange={(e) => change({ question: e.currentTarget.value })} />
              <Textarea aria-label={`Answer ${n}`} placeholder="Answer" autosize minRows={2} maxRows={6} maxLength={800} value={faq.answer} onChange={(e) => change({ answer: e.currentTarget.value })} />
            </>
          )}
        </Cards>
      </Section>

      <Section icon={StickyNote} title="Notes for staff" hint="Patients do not see this">
        <Textarea aria-label="Notes for staff" placeholder="e.g. Price is for one session. Numbing cream is included." autosize minRows={2} maxRows={5} maxLength={500} value={form.notes} onChange={(e) => set({ notes: e.currentTarget.value })} />
      </Section>
    </FormDialog>
  )
}
