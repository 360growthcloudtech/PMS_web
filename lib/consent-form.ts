import type { BothLanguages, Branch, ConsentClinic, ConsentSetup, ConsentTexts } from "@/lib/api/clinic"
import { fillText } from "@/lib/placeholders"
import type { ConsentWording } from "@/lib/types"

// Every word of the forms comes from the backend. Here is only how they are put together.

export type FormLanguage = keyof BothLanguages

export const FORM_LANGUAGES: { value: FormLanguage; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी" },
]

/** The form a patient signs for a treatment. Undefined: the clinic has none for it. */
export function formFor(treatment: string, { forms, use }: ConsentSetup) {
  const name = treatment.trim().toLowerCase()
  const own = use === "Treatment" ? forms.find((f) => f.treatments.some((t) => t.name.toLowerCase() === name)) : undefined
  return own ?? forms.find((f) => f.isOverall)
}

/** Whether the rich text has any words in it. */
export const hasText = (html: string) => !!html.replace(/<[^>]*>|&nbsp;/g, "").trim()

export const CONSENT_PLACEHOLDERS = [
  { key: "treatment", label: "Treatment" },
  { key: "patient", label: "Patient name" },
  { key: "doctor", label: "Doctor" },
  { key: "clinic", label: "Clinic" },
]

export const BLANK = "____________"
const LANGUAGES: FormLanguage[] = ["en", "hi"]
const each = (make: (l: FormLanguage) => string): BothLanguages => ({ en: make("en"), hi: make("hi") })
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** The form for one patient: names filled in, with a line to write on where one is not known. */
export function fillWording(form: ConsentWording, values: Record<string, string | undefined>): ConsentWording {
  const safe = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v && escapeHtml(v)]))
  return {
    title: each((l) => fillText(form.title[l], values, BLANK)),
    sections: form.sections.map((s) => ({ id: s.id, heading: each((l) => fillText(s.heading[l], values, BLANK)), body: each((l) => fillText(s.body[l], safe, BLANK)) })),
  }
}

/** Words not translated yet show in English. */
export const wordsIn = (words: BothLanguages, l: FormLanguage) => words[l].trim() || words.en

/** The form in one language. */
export const inLanguage = (form: ConsentWording, l: FormLanguage) => ({
  title: wordsIn(form.title, l),
  sections: form.sections.map((s) => ({ id: s.id, heading: wordsIn(s.heading, l), body: hasText(s.body[l]) ? s.body[l] : s.body.en })).filter((s) => s.heading || hasText(s.body)),
})

/** A name of one of the fixed lines. */
export type TextKey = Exclude<keyof ConsentTexts, "relations">
/** The fixed lines in one language. */
export const textsIn = (texts: ConsentTexts, l: FormLanguage) => Object.fromEntries(Object.entries(texts).flatMap(([key, words]) => (Array.isArray(words) ? [] : [[key, wordsIn(words, l)]]))) as Record<TextKey, string>
export const hasHindi = (words: BothLanguages[]) => words.every((w) => LANGUAGES.every((l) => hasText(w[l])))

/** Nobody can sign before the clinic has written the fixed lines. */
export const areTextsReady = (texts: ConsentTexts) => !!texts.agree.en && texts.relations.length > 0

/** What the address at the top of a form fills in by itself. */
export const clinicValues = (clinic: ConsentClinic, branch?: Branch) => ({
  clinic: [clinic.name, branch?.name].filter(Boolean).join(", "),
  address: branch?.address,
  phone: branch?.phone || clinic.phone,
  website: clinic.website,
  gstin: branch?.gstin || clinic.gstin,
})
