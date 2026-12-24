"use client"

import { useState } from "react"
import { Autocomplete, MultiSelect, NumberInput, Select, TagsInput, Textarea, TextInput } from "@mantine/core"
import { ClipboardList, FileText, FlaskConical, HeartPulse, ListChecks, Paperclip, Pill, Plus, Trash2, Upload, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { addRecord } from "@/components/use-clinic-records"
import { getProcedure, inventory, procedureName, procedures, staffName, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import type { Appointment, Patient, Prescription, RecordBody, RecordKind } from "@/lib/types"

export const RECORD_KINDS: { kind: RecordKind; label: string; icon: typeof Pill }[] = [
  { kind: "vitals", label: "Vital signs", icon: HeartPulse },
  { kind: "note", label: "Clinical note", icon: FileText },
  { kind: "prescription", label: "Prescription", icon: Pill },
  { kind: "files", label: "Files & photos", icon: Paperclip },
  { kind: "lab", label: "Lab order", icon: FlaskConical },
  { kind: "plan", label: "Treatment plan", icon: ClipboardList },
  { kind: "procedures", label: "Completed procedures", icon: ListChecks },
]

const VITALS = [
  { label: "Blood pressure", unit: "mmHg", placeholder: "120/80" },
  { label: "Pulse", unit: "bpm", placeholder: "72" },
  { label: "Temperature", unit: "°F", placeholder: "98.6" },
  { label: "SpO₂", unit: "%", placeholder: "98" },
  { label: "Weight", unit: "kg", placeholder: "65" },
  { label: "Height", unit: "cm", placeholder: "165" },
]
const NOTE_FIELDS = [
  { label: "Complaints", placeholder: "What the patient reports" },
  { label: "Findings", placeholder: "Examination and observations" },
  { label: "Diagnosis", placeholder: "" },
  { label: "Treatment given", placeholder: "What was done today" },
  { label: "Next steps", placeholder: "Advice and follow-up" },
]
const LAB_TESTS = ["CBC", "Thyroid profile", "Vitamin D", "Vitamin B12", "Serum ferritin", "HbA1c", "Liver function test", "Lipid profile", "Hormone panel", "Skin biopsy", "Fungal scraping (KOH)"]
const MEDICINES = ["Adapalene 0.1% Gel", "Minoxidil 5% Solution", "Doxycycline 100mg", "Biotin 10mg", "Broad-spectrum Sunscreen SPF 50", "Ceramide Moisturiser", "Ketoconazole 2% Shampoo", "Vitamin D3 60K"]
/** Items our doctors prescribe, as marked in Inventory, join the usual names. */
const medicineNames = () => [...new Set([...MEDICINES, ...inventory.filter((i) => i.drug?.prescribe).map((i) => i.name)])]
const FREQUENCIES = ["Once daily", "Twice daily", "Three times daily", "Once at night", "Once weekly", "When needed"]

const inDialog = { withinPortal: false, shadow: "md" as const }
const procedureOptions = () => procedures.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name }))
const NEW_MEDICINE = { name: "", dosage: "", frequency: "", duration: "" }

interface FormProps {
  /** Null while the form is not ready to save. */
  onChange: (body: RecordBody | null) => void
}

function VitalsForm({ onChange }: FormProps) {
  const [values, setValues] = useState<Record<string, string>>({})
  const set = (label: string, v: string) => {
    const next = { ...values, [label]: v }
    setValues(next)
    const vitals = VITALS.filter((x) => next[x.label]?.trim()).map((x) => ({ label: x.label, value: `${next[x.label].trim()} ${x.unit}` }))
    onChange(vitals.length ? { kind: "vitals", vitals } : null)
  }
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {VITALS.map((v) => (
        <TextInput key={v.label} size="sm" label={v.label} placeholder={v.placeholder} inputMode="decimal" rightSectionWidth={52} rightSection={<span className="text-xs text-muted-foreground">{v.unit}</span>} value={values[v.label] ?? ""} onChange={(e) => set(v.label, e.currentTarget.value)} />
      ))}
    </div>
  )
}

function NoteForm({ onChange }: FormProps) {
  const [values, setValues] = useState<Record<string, string>>({})
  const set = (label: string, v: string) => {
    const next = { ...values, [label]: v }
    setValues(next)
    const fields = NOTE_FIELDS.filter((x) => next[x.label]?.trim()).map((x) => ({ label: x.label, text: next[x.label].trim() }))
    onChange(fields.length ? { kind: "note", fields } : null)
  }
  return (
    <div className="space-y-3">
      {NOTE_FIELDS.map((f) => (
        <Textarea key={f.label} size="sm" label={f.label} placeholder={f.placeholder} autosize minRows={1} maxRows={5} value={values[f.label] ?? ""} onChange={(e) => set(f.label, e.currentTarget.value)} />
      ))}
    </div>
  )
}

function PrescriptionForm({ onChange, patientId, doctorId, initial }: FormProps & { patientId: string; doctorId: string; initial?: Prescription }) {
  const [rx, setRx] = useState({ diagnosis: initial?.diagnosis ?? "", advice: initial?.advice ?? "", medicines: initial?.medicines ?? [NEW_MEDICINE] })
  const set = (patch: Partial<typeof rx>) => {
    const next = { ...rx, ...patch }
    setRx(next)
    const medicines = next.medicines.filter((m) => m.name.trim())
    onChange(
      next.diagnosis.trim() && medicines.length
        ? { kind: "prescription", prescription: { id: crypto.randomUUID(), patientId, doctorId, date: TODAY, diagnosis: next.diagnosis.trim(), medicines, advice: next.advice.trim() } }
        : null
    )
  }
  const setMed = (i: number, patch: Partial<typeof NEW_MEDICINE>) => set({ medicines: rx.medicines.map((m, x) => (x === i ? { ...m, ...patch } : m)) })
  const setName = (i: number, name: string) => {
    // How to use it, if Inventory says so, goes into the advice once.
    const how = inventory.find((x) => x.name === name && x.drug?.instructions)?.drug?.instructions
    const line = how && `${name}: ${how}`
    set({ medicines: rx.medicines.map((m, x) => (x === i ? { ...m, name } : m)), ...(line && !rx.advice.includes(line) && { advice: [rx.advice.trim(), line].filter(Boolean).join("\n") }) })
  }
  return (
    <div className="space-y-3">
      <TextInput size="sm" label="Diagnosis" required placeholder="e.g. Androgenetic alopecia" value={rx.diagnosis} onChange={(e) => set({ diagnosis: e.currentTarget.value })} />
      <div className="space-y-2">
        <p className="text-sm font-medium">
          Medicines <span className="text-destructive">*</span>
        </p>
        {rx.medicines.map((m, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-2 sm:grid-cols-[2fr_1fr_1.4fr_1fr_auto]">
            <Autocomplete size="xs" aria-label="Medicine" placeholder="Medicine" data={medicineNames()} value={m.name} onChange={(v) => setName(i, v)} comboboxProps={inDialog} />
            <TextInput size="xs" aria-label="Dosage" placeholder="Dosage" value={m.dosage} onChange={(e) => setMed(i, { dosage: e.currentTarget.value })} />
            <Autocomplete size="xs" aria-label="Frequency" placeholder="Frequency" data={FREQUENCIES} value={m.frequency} onChange={(v) => setMed(i, { frequency: v })} comboboxProps={inDialog} />
            <TextInput size="xs" aria-label="Duration" placeholder="Duration" value={m.duration} onChange={(e) => setMed(i, { duration: e.currentTarget.value })} />
            <Button variant="ghost" size="icon-sm" aria-label="Remove medicine" disabled={rx.medicines.length === 1} onClick={() => set({ medicines: rx.medicines.filter((_, x) => x !== i) })}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => set({ medicines: [...rx.medicines, NEW_MEDICINE] })}>
          <Plus /> Add medicine
        </Button>
      </div>
      <Textarea size="sm" label="Advice" placeholder="Lifestyle advice, follow-up…" autosize minRows={2} value={rx.advice} onChange={(e) => set({ advice: e.currentTarget.value })} />
    </div>
  )
}

function FilesForm({ onChange }: FormProps) {
  const [caption, setCaption] = useState("")
  const [files, setFiles] = useState<Extract<RecordBody, { kind: "files" }>["files"]>([])
  const set = (nextFiles: typeof files, nextCaption: string) => {
    setFiles(nextFiles)
    setCaption(nextCaption)
    onChange(nextFiles.length ? { kind: "files", files: nextFiles, caption: nextCaption.trim() } : null)
  }
  const take = (list: FileList | null) =>
    set([...files, ...Array.from(list ?? [], (f) => ({ name: f.name, url: URL.createObjectURL(f), image: f.type.startsWith("image/"), size: f.size }))], caption)
  return (
    <div className="space-y-3">
      <label
        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-primary/30 p-6 text-center text-sm transition-colors hover:border-primary hover:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          take(e.dataTransfer.files)
        }}
      >
        <Upload className="size-5 text-primary" />
        <span className="font-medium">Choose files or drop them here</span>
        <span className="text-xs text-muted-foreground">Photos, reports, PDFs</span>
        <input
          type="file"
          multiple
          accept="image/*,application/pdf"
          className="sr-only"
          onChange={(e) => {
            take(e.target.files)
            e.target.value = ""
          }}
        />
      </label>
      {files.map((f) => (
        <div key={f.url} className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px]">
          <Paperclip className="size-3.5 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{f.name}</span>
          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => set(files.filter((x) => x !== f), caption)}>
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      <TextInput size="sm" label="Caption" placeholder="e.g. Blood report, before photo" value={caption} onChange={(e) => set(files, e.currentTarget.value)} />
    </div>
  )
}

function LabForm({ onChange }: FormProps) {
  const [tests, setTests] = useState<string[]>([])
  const [instructions, setInstructions] = useState("")
  const set = (t: string[], text: string) => {
    setTests(t)
    setInstructions(text)
    onChange(t.length ? { kind: "lab", tests: t, instructions: text.trim() } : null)
  }
  return (
    <div className="space-y-3">
      <TagsInput size="sm" label="Tests" required placeholder={tests.length ? "" : "Choose or type a test"} data={LAB_TESTS} value={tests} onChange={(v) => set(v, instructions)} comboboxProps={inDialog} />
      <Textarea size="sm" label="Instructions" placeholder="e.g. Fasting sample" autosize minRows={2} value={instructions} onChange={(e) => set(tests, e.currentTarget.value)} />
    </div>
  )
}

function PlanForm({ onChange }: FormProps) {
  const [items, setItems] = useState<{ procedureId: string; sessions: number }[]>([])
  const [note, setNote] = useState("")
  const set = (next: typeof items, text: string) => {
    setItems(next)
    setNote(text)
    onChange(next.length ? { kind: "plan", items: next, note: text.trim() } : null)
  }
  const total = items.reduce((s, i) => s + i.sessions * (getProcedure(i.procedureId)?.price ?? 0), 0)
  return (
    <div className="space-y-3">
      <Select size="sm" label="Add procedures" placeholder="Choose a procedure" searchable value={null} data={procedureOptions().filter((o) => !items.some((i) => i.procedureId === o.value))} onChange={(v) => v && set([...items, { procedureId: v, sessions: 1 }], note)} comboboxProps={inDialog} />
      {items.map((i) => (
        <div key={i.procedureId} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-[13px]">
          <span className="min-w-0 flex-1 truncate font-medium">{procedureName(i.procedureId)}</span>
          <NumberInput size="xs" className="w-20" aria-label={`Sessions of ${procedureName(i.procedureId)}`} min={1} max={50} clampBehavior="strict" allowDecimal={false} value={i.sessions} onChange={(v) => set(items.map((x) => (x === i ? { ...x, sessions: Math.max(1, Number(v) || 1) } : x)), note)} />
          <span className="text-xs text-muted-foreground">sessions</span>
          <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => set(items.filter((x) => x !== i), note)}>
            <Trash2 />
          </Button>
        </div>
      ))}
      {total > 0 && <p className="text-right text-[13px] font-medium">Estimate {formatINR(total)} + GST</p>}
      <Textarea size="sm" label="Notes" autosize minRows={2} value={note} onChange={(e) => set(items, e.currentTarget.value)} />
    </div>
  )
}

function ProceduresForm({ onChange }: FormProps) {
  const [ids, setIds] = useState<string[]>([])
  const [note, setNote] = useState("")
  const set = (next: string[], text: string) => {
    setIds(next)
    setNote(text)
    onChange(next.length ? { kind: "procedures", procedureIds: next, note: text.trim() } : null)
  }
  return (
    <div className="space-y-3">
      <MultiSelect size="sm" label="Procedures done" required description="These are added to the visit's bill for you." placeholder={ids.length ? "" : "Choose procedures"} searchable data={procedureOptions()} value={ids} onChange={(v) => set(v, note)} comboboxProps={inDialog} />
      <Textarea size="sm" label="Notes" placeholder="Settings, area treated, response…" autosize minRows={2} value={note} onChange={(e) => set(ids, e.currentTarget.value)} />
    </div>
  )
}

/** Adds one record to a visit, or to the chart itself without one. Rendered only while open. */
export function RecordDialog({ kind, patient, appointment, authorId, doctorId, repeat, onOpenChange }: { kind: RecordKind; patient: Patient; appointment?: Appointment; authorId: string; doctorId: string; /** Earlier prescription to start from. */ repeat?: Prescription; onOpenChange: (open: boolean) => void }) {
  const [body, setBody] = useState<RecordBody | null>(() => (repeat ? { kind: "prescription", prescription: { ...repeat, id: crypto.randomUUID(), doctorId, date: TODAY } } : null))
  const { label, icon: Icon } = RECORD_KINDS.find((k) => k.kind === kind)!
  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-2xl">
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">{label}</DialogTitle>
            <DialogDescription className="text-xs">
              {patient.name} · {appointment ? `${procedureName(appointment.procedureId)}, ${formatDate(appointment.date)}` : "Not linked to a visit"} · {kind === "prescription" ? `prescribed by ${staffName(doctorId)}` : `added by ${staffName(authorId)}`}
            </DialogDescription>
          </div>
        </header>
        <div className="min-h-64 flex-1 overflow-y-auto p-5">
          {kind === "vitals" && <VitalsForm onChange={setBody} />}
          {kind === "note" && <NoteForm onChange={setBody} />}
          {kind === "prescription" && <PrescriptionForm onChange={setBody} patientId={patient.id} doctorId={doctorId} initial={repeat} />}
          {kind === "files" && <FilesForm onChange={setBody} />}
          {kind === "lab" && <LabForm onChange={setBody} />}
          {kind === "plan" && <PlanForm onChange={setBody} />}
          {kind === "procedures" && <ProceduresForm onChange={setBody} />}
        </div>
        <footer className="flex shrink-0 justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!body}
            onClick={() => {
              if (!body) return
              addRecord({ patientId: patient.id, appointmentId: appointment?.id, byId: authorId }, body)
              toast.success(`${label} saved`)
              onOpenChange(false)
            }}
          >
            Save
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
