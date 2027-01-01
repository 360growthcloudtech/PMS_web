"use client"

import { useRef } from "react"
import { TagsInput, Textarea, TextInput } from "@mantine/core"
import { insertAt, PlaceholderChips, Segments } from "@/components/workbench"
import type { ConsentTexts, Letterhead } from "@/lib/api/clinic"
import type { FormLanguage, TextKey } from "@/lib/consent-form"

// What is the same on every consent form of the clinic.

const ADDRESS_PLACEHOLDERS = [
  { key: "clinic", label: "Clinic and branch" },
  { key: "address", label: "Branch address" },
  { key: "phone", label: "Phone" },
  { key: "website", label: "Website" },
  { key: "gstin", label: "GSTIN" },
]

export function LetterheadEditor({ value, onChange }: { value: Letterhead; onChange: (l: Letterhead) => void }) {
  const address = useRef<HTMLTextAreaElement>(null)
  const set = (patch: Partial<Letterhead>) => onChange({ ...value, ...patch })
  return (
    <>
      <p className="rounded-xl bg-primary/5 px-3 py-2 text-xs text-muted-foreground">The same on every consent form. The logo itself is in Clinic details.</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-medium">
        Logo size
        <Segments label="Logo size" options={[{ value: "Small", label: "Small" }, { value: "Medium", label: "Medium" }, { value: "Large", label: "Large" }]} value={value.logoSize ?? "Medium"} onChange={(logoSize) => set({ logoSize })} />
      </div>
      <Textarea ref={address} size="sm" label="Address on the right" autosize minRows={4} maxRows={8} maxLength={400} value={value.address} onChange={(e) => set({ address: e.currentTarget.value })} />
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">Type your own address, or use these to fill in each branch&apos;s details by themselves</p>
        <PlaceholderChips items={ADDRESS_PLACEHOLDERS} onInsert={(token) => set({ address: insertAt(address.current, value.address, token) })} />
      </div>
    </>
  )
}

const LINES: [TextKey, string][] = [
  ["data", "How the patient's data is used"],
  ["photosRecord", "Permission: photos for the record"],
  ["photosShare", "Permission: showing photos to others"],
  ["optional", "Note under the permissions"],
  ["agree", "What the patient agrees to"],
]
const LABELS: [TextKey, string][] = [
  ["patient", "Patient"],
  ["doctor", "Doctor"],
  ["yes", "Yes"],
  ["no", "No"],
  ["signature", "Signature"],
  ["signer", "Who gives consent"],
  ["relation", "Relation"],
  ["witness", "Witness"],
  ["date", "Date"],
  ["confirmation", "In place of a signature, with OTP"],
  ["otp", "Confirmed by OTP"],
]
/** Why the lines cannot be saved yet. */
export const textsProblem = (texts: ConsentTexts) => {
  const empty = [...LINES, ...LABELS].find(([key]) => !texts[key].en.trim())
  return empty ? `Enter in English: ${empty[1]}` : !texts.relations.length ? "Enter who may sign for a patient" : ""
}
export const textsOf = (texts: ConsentTexts) => [...LINES, ...LABELS].map(([key]) => texts[key])

export function TextsEditor({ value, language, onChange }: { value: ConsentTexts; language: FormLanguage; onChange: (t: ConsentTexts) => void }) {
  const field = (key: TextKey) => ({ size: "sm", lang: language, value: value[key][language], onChange: (e: { currentTarget: { value: string } }) => onChange({ ...value, [key]: { ...value[key], [language]: e.currentTarget.value } }) }) as const
  return (
    <>
      <p className="rounded-xl bg-primary/5 px-3 py-2 text-xs text-muted-foreground">These words are the same on every consent form, below the text of the form.</p>
      {LINES.map(([key, label]) => (
        <Textarea key={key} label={label} autosize minRows={1} maxRows={5} maxLength={300} {...field(key)} />
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        {LABELS.map(([key, label]) => (
          <TextInput key={key} label={`Word for: ${label}`} maxLength={60} {...field(key)} />
        ))}
      </div>
      <TagsInput size="sm" label="Who may sign for a patient" description="Type one and press Enter" inputWrapperOrder={["label", "input", "description"]} maxTags={20} value={value.relations} onChange={(relations) => onChange({ ...value, relations })} />
    </>
  )
}
