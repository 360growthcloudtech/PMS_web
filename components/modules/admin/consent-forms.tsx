"use client"

import { useRef, useState } from "react"
import dynamic from "next/dynamic"
import { MultiSelect, Textarea, TextInput } from "@mantine/core"
import { ArrowDown, ArrowUp, Eye, FileSignature, Files, ImageOff, ImageUp, Plus, Printer, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { ConsentPaper } from "@/components/modules/shared/consent-dialog"
import { PaperPreview } from "@/components/paper-preview"
import { PrintSheet } from "@/components/print-sheet"
import type { Editor } from "@/components/rich-text-editor"
import { Button } from "@/components/ui/button"
import { removeConsentForm, saveConsentForm, saveSettings, useClinicSettings } from "@/components/use-clinic-settings"
import { newId, useClinicSetup } from "@/components/use-clinic-setup"
import { BigButton, insertAt, OneScreen, Pane, PlaceholderChips, SaveBar, Segments, useDrafts } from "@/components/workbench"
import { HEADER_PLACEHOLDERS } from "@/lib/bill-template"
import { CONSENT_PLACEHOLDERS, FORM_LANGUAGES, hasText, needsConsent, NEW_TITLE, OVERALL_ID, type ConsentTemplate, type FormLanguage, type Letterhead } from "@/lib/consent-form"
import { getPatient } from "@/lib/data"
import { cn } from "@/lib/utils"

// The editor cannot be drawn on the server, so it loads in the browser.
const RichTextEditor = dynamic(() => import("@/components/rich-text-editor").then((m) => m.RichTextEditor), { ssr: false, loading: () => <div className="min-h-20 rounded-lg border bg-background" /> })

const MAX_LOGO_MB = 2
const LOGOS = [
  { value: "full", label: "Clinic logo" },
  { value: "symbol", label: "Symbol" },
  { value: "none", label: "No logo" },
] as const
const ADDRESS_PLACEHOLDERS = HEADER_PLACEHOLDERS.map((p) => (p.key === "address" ? { ...p, label: "Branch address" } : p))

const trim = (t: Record<FormLanguage, string>) => ({ en: t.en.trim(), hi: t.hi.trim() })
const tidy = (f: ConsentTemplate): ConsentTemplate => ({ ...f, name: f.name.trim(), title: trim(f.title), sections: f.sections.map((s) => ({ ...s, heading: trim(s.heading) })) })

/** Logo and address, shared by every form. */
function LetterheadEditor({ value, onChange }: { value: Letterhead; onChange: (l: Letterhead) => void }) {
  const address = useRef<HTMLTextAreaElement>(null)
  const set = (patch: Partial<Letterhead>) => onChange({ ...value, ...patch })
  const upload = async (file?: File) => {
    if (!file) return
    if (file.size > MAX_LOGO_MB * 1_048_576) return void toast.error("This picture is too big", { description: `Use one up to ${MAX_LOGO_MB} MB.` })
    const picture = await new Promise<string>((done) => {
      const reader = new FileReader()
      reader.onload = () => done(reader.result as string)
      reader.readAsDataURL(file)
    })
    try {
      await Object.assign(new Image(), { src: picture }).decode()
      set({ logo: "custom", picture })
    } catch {
      toast.error("This file is not a picture", { description: "Use a PNG, JPG or WebP file." })
    }
  }
  const tile = "flex h-22 cursor-pointer flex-col items-center justify-between rounded-xl border p-2 text-xs! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
  const chosen = "border-primary bg-primary/10 font-medium! text-primary"
  return (
    <>
      <p className="rounded-xl bg-primary/5 px-3 py-2 text-xs text-muted-foreground">The logo and address are the same on every consent form.</p>
      <div className="space-y-1.5">
        <p className="text-[13px] font-medium">Logo</p>
        <div role="group" aria-label="Logo" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {LOGOS.map(({ value: logo, label }) => (
            <button key={logo} type="button" aria-pressed={value.logo === logo} onClick={() => set({ logo })} className={cn(tile, value.logo === logo && chosen)}>
              <span className="grid flex-1 place-items-center">{logo === "none" ? <ImageOff className="size-5 text-muted-foreground" /> : <BrandLogo variant={logo === "full" ? "full" : "mark"} className="h-10" />}</span>
              {label}
            </button>
          ))}
          {value.picture && (
            <button type="button" aria-pressed={value.logo === "custom"} onClick={() => set({ logo: "custom" })} className={cn(tile, value.logo === "custom" && chosen)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded picture, nothing to optimise */}
              <img src={value.picture} alt="" className="h-10 max-w-full object-contain" />
              Your logo
            </button>
          )}
          <label
            className={cn(tile, "border-dashed border-primary/40 text-primary")}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              upload(e.dataTransfer.files[0])
            }}
          >
            <span className="grid flex-1 place-items-center">
              <ImageUp className="size-5" />
            </span>
            {value.picture ? "Change picture" : "Upload logo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                upload(e.target.files?.[0])
                e.target.value = ""
              }}
            />
          </label>
        </div>
      </div>
      {value.logo !== "none" && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-medium">
          Logo size
          <Segments label="Logo size" options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} value={value.logoSize} onChange={(logoSize) => set({ logoSize })} />
        </div>
      )}
      <Textarea ref={address} size="sm" label="Address on the right" autosize minRows={4} maxRows={8} maxLength={400} value={value.address} onChange={(e) => set({ address: e.currentTarget.value })} />
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">Type your own address, or use these to fill in each branch&apos;s details by themselves</p>
        <PlaceholderChips items={ADDRESS_PLACEHOLDERS} onInsert={(token) => set({ address: insertAt(address.current, value.address, token) })} />
      </div>
    </>
  )
}

export function ConsentFormsModule() {
  const { consentForms, consentUse, letterhead: savedLetterhead } = useClinicSettings()
  const { procedures } = useClinicSetup()
  const { list, isDirty, edit, drop } = useDrafts(consentForms)
  const [id, setId] = useState(OVERALL_ID)
  const [language, setLanguage] = useState<FormLanguage>("en")
  const [tab, setTab] = useState<"text" | "letterhead">("text")
  const [letterDraft, setLetterDraft] = useState<Letterhead | null>(null)
  const letterhead = letterDraft ?? savedLetterhead
  const [editor, setEditor] = useState<Editor | null>(null)
  /** Goes up when edits are thrown away, so the text editors load the saved words again. */
  const [reloads, setReloads] = useState(0)
  // The page is drawn on the server first, where nothing can be printed.
  const [printing, setPrinting] = useState(false)

  const title = useRef<HTMLInputElement>(null)

  const form = list.find((f) => f.id === id) ?? list[0]
  const overall = form.id === OVERALL_ID
  const isNew = !consentForms.some((f) => f.id === form.id)
  const set = (patch: Partial<ConsentTemplate>) => edit({ ...form, ...patch })
  const ready = tidy(form)
  const setSection = (sectionId: string, key: "heading" | "body", value: string) => set({ sections: form.sections.map((s) => (s.id === sectionId ? { ...s, [key]: { ...s[key], [language]: value } } : s)) })
  const moveSection = (at: number, by: number) => {
    const sections = [...form.sections]
    sections.splice(at + by, 0, ...sections.splice(at, 1))
    set({ sections })
  }

  const treatments = procedures.filter(needsConsent)
  const own = treatments.filter((p) => consentForms.some((f) => f.procedureIds.includes(p.id))).length
  const problem = !ready.name
    ? "Give the form a name"
    : list.some((f) => f.id !== form.id && f.name.trim().toLowerCase() === ready.name.toLowerCase())
      ? "Another form has this name"
      : !overall && !form.procedureIds.length
        ? "Choose the treatments it is for"
        : !ready.title.en
          ? "Enter the English title"
          : !form.sections.length
            ? "Add a section"
            : ready.sections.some((x) => !x.heading.en || !hasText(x.body.en))
              ? "Every section needs a heading and text in English"
              : ""
  const untranslated = !ready.title.hi || ready.sections.some((x) => !x.heading.hi || !hasText(x.body.hi))

  const add = () => {
    const base = consentForms.find((f) => f.id === OVERALL_ID)!
    const created: ConsentTemplate = { id: newId("CF"), name: "", procedureIds: [], title: NEW_TITLE, sections: base.sections.map((x) => (x.id === "declaration" ? x : { ...x, body: { en: "", hi: "" } })) }
    edit(created)
    setId(created.id)
    setLanguage("en")
    setTab("text")
  }
  const remove = () => {
    drop(form.id)
    setId(OVERALL_ID)
    if (isNew) return
    const undo = removeConsentForm(form.id)
    toast.success(`${form.name} deleted`, { description: "Its treatments now use the overall form.", action: { label: "Undo", onClick: undo } })
  }

  const card = (f: ConsentTemplate) => {
    const on = f.id === form.id
    const unused = consentUse === "overall" && f.id !== OVERALL_ID
    return (
      <li key={f.id}>
        <button type="button" aria-current={on || undefined} onClick={() => setId(f.id)} className={cn("flex w-full items-center gap-2.5 rounded-xl border border-transparent p-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", on && "border-primary/40 bg-primary/10 hover:bg-primary/10", unused && "opacity-60")}>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", f.id === OVERALL_ID ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-primary/10 text-primary")}>{f.id === OVERALL_ID ? <ShieldCheck className="size-4" /> : <FileSignature className="size-4" />}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{f.name || "New form"}</span>
            <span className="block truncate text-xs text-muted-foreground">{f.id === OVERALL_ID ? (consentUse === "overall" ? "For every treatment" : "For all other treatments") : `${f.procedureIds.length} ${f.procedureIds.length === 1 ? "treatment" : "treatments"}`}</span>
          </span>
          {isDirty(f.id) && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="size-2 shrink-0 rounded-full bg-amber-500" />}
        </button>
      </li>
    )
  }

  return (
    <OneScreen wide title="Consent forms">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="flex min-h-13 min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-card px-3 py-2 shadow-xs max-lg:basis-full">
          <span className="text-[13px] font-semibold">Patients sign</span>
          <Segments
            label="Patients sign"
            options={[
              { value: "treatment", label: "Form for each treatment" },
              { value: "overall", label: "One overall form" },
            ]}
            value={consentUse}
            onChange={(use) => {
              saveSettings({ consentUse: use })
              toast.success(use === "overall" ? "Every treatment now uses the overall form" : "Each treatment now uses its own form")
            }}
          />
          <span className="min-w-0 text-xs text-muted-foreground">{consentUse === "overall" ? `The overall form is used for all ${treatments.length} treatments.` : own === treatments.length ? `All ${own} treatments have their own form. New ones use the overall form until you add them to one.` : `${own} of ${treatments.length} treatments have their own form. The rest use the overall one.`}</span>
        </div>
        <BigButton main icon={Plus} onClick={add}>
          New form
        </BigButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[13rem_1fr] xl:grid-cols-[13rem_1.35fr_1fr]">
        <Pane icon={Files} title="Templates" note={`${consentForms.length} forms`} bodyClassName="p-2">
          <ul className="space-y-1">
            {list.filter((f) => f.id === OVERALL_ID).map(card)}
            <li className="px-2 pt-2 pb-0.5 text-xs font-semibold text-muted-foreground">By treatment</li>
            {list.filter((f) => f.id !== OVERALL_ID).map(card)}
          </ul>
        </Pane>

        <Pane
          icon={overall ? ShieldCheck : FileSignature}
          tone={overall ? "emerald" : "blue"}
          title={form.name || "New form"}
          note={overall ? "Covers any treatment without its own form" : "Signed before the treatments below"}
          actions={
            !overall && (
              <Button variant="ghost" size="icon-sm" aria-label="Delete this form" onClick={remove}>
                <Trash2 />
              </Button>
            )
          }
          bodyClassName="p-0"
          footer={
            tab === "letterhead" ? (
              <SaveBar
                dirty={!!letterDraft}
                problem=""
                idle="Saved. On every consent form."
                onDiscard={() => setLetterDraft(null)}
                onSave={() => {
                  saveSettings({ letterhead })
                  setLetterDraft(null)
                  toast.success("Logo and address saved", { description: "Every consent form now uses them." })
                }}
              />
            ) : (
              <SaveBar
                dirty={isDirty(form.id)}
                problem={problem}
                idle={untranslated ? "Some parts have no Hindi yet; they show in English" : "Saved. New consents use this wording."}
                onDiscard={() => {
                  drop(form.id)
                  setReloads(reloads + 1)
                }}
                onSave={() => {
                  saveConsentForm(ready)
                  drop(form.id)
                  toast.success(`${ready.name} saved`)
                }}
              />
            )
          }
        >
          <div className="sticky top-0 z-10 space-y-2 border-b bg-card px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segments
                label="Edit"
                options={[
                  { value: "text", label: "Form text" },
                  { value: "letterhead", label: <>Logo & address{letterDraft && <span role="img" aria-label="Unsaved changes" className="ml-1.5 inline-block size-2 rounded-full bg-amber-500" />}</> },
                ]}
                value={tab}
                onChange={setTab}
              />
              {tab === "text" && <Segments label="Language" options={FORM_LANGUAGES} value={language} onChange={setLanguage} />}
            </div>
          </div>
          {tab === "letterhead" ? (
            <div className="space-y-4 p-3">
              <LetterheadEditor value={letterhead} onChange={setLetterDraft} />
            </div>
          ) : (
            <div className="space-y-3 p-3">
              {!overall && (
                <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
                  <TextInput size="sm" label="Form name" placeholder="e.g. Laser treatments" value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
                  <MultiSelect
                    size="sm"
                    label="Used for"
                    searchable
                    placeholder={form.procedureIds.length ? "" : "Choose treatments"}
                    nothingFoundMessage="Nothing found"
                    data={procedures
                      .filter((p) => needsConsent(p) || form.procedureIds.includes(p.id))
                      .map((p) => {
                        const other = consentForms.find((f) => f.id !== form.id && f.procedureIds.includes(p.id))
                        return { value: p.id, label: other ? `${p.name} (now in ${other.name})` : p.name }
                      })}
                    value={form.procedureIds}
                    onChange={(procedureIds) => set({ procedureIds })}
                  />
                </div>
              )}
              <TextInput ref={title} size="sm" lang={language} label="Title" maxLength={120} value={form.title[language]} onChange={(e) => set({ title: { ...form.title, [language]: e.currentTarget.value } })} />
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Fills in by itself on each form</p>
                <PlaceholderChips
                  items={CONSENT_PLACEHOLDERS}
                  onInsert={(token) => {
                    if (editor?.isFocused) return void editor.chain().focus().insertContent(token).run()
                    // A heading being typed in; everything else goes to the title.
                    const heading = form.sections.find((x) => document.activeElement?.id === `heading-${x.id}`)
                    const field = heading ? (document.activeElement as HTMLInputElement) : title.current
                    if (heading) setSection(heading.id, "heading", insertAt(field, heading.heading[language], token))
                    else set({ title: { ...form.title, [language]: insertAt(field, form.title[language], token) } })
                  }}
                />
              </div>
              {form.sections.map((x, i) => (
                <section key={x.id} aria-label={`Section ${i + 1}`} className="space-y-2 rounded-xl border bg-muted/30 p-2.5">
                  <div className="flex items-center gap-1">
                    <TextInput id={`heading-${x.id}`} size="sm" lang={language} className="mr-1 flex-1" classNames={{ input: "font-semibold" }} aria-label={`Heading ${i + 1}`} placeholder="Heading" maxLength={120} value={x.heading[language]} onChange={(e) => setSection(x.id, "heading", e.currentTarget.value)} />
                    <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={!i} onClick={() => moveSection(i, -1)}>
                      <ArrowUp />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={i === form.sections.length - 1} onClick={() => moveSection(i, 1)}>
                      <ArrowDown />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Remove this section" onClick={() => set({ sections: form.sections.filter((y) => y.id !== x.id) })}>
                      <Trash2 />
                    </Button>
                  </div>
                  <RichTextEditor key={`${form.id}-${language}-${reloads}`} label={`Description ${i + 1}`} lang={language} html={x.body[language]} onChange={(html) => setSection(x.id, "body", html)} onActive={setEditor} />
                </section>
              ))}
              <Button variant="outline" className="w-full border-dashed text-[13px]!" onClick={() => set({ sections: [...form.sections, { id: newId("S"), heading: { en: "", hi: "" }, body: { en: "", hi: "" } }] })}>
                <Plus /> Add heading and description
              </Button>
            </div>
          )}
        </Pane>

        <Pane
          icon={Eye}
          tone="violet"
          title="Preview"
          note="With a sample patient"
          className="max-xl:md:col-span-2"
          bodyClassName="bg-muted/50"
          actions={
            <Button
              variant="outline"
              size="sm"
              className="text-[13px]!"
              onClick={() => {
                setPrinting(true)
                setTimeout(() => window.print(), 100)
              }}
            >
              <Printer /> Print
            </Button>
          }
        >
          <PaperPreview className="mx-auto max-w-2xl">
            <ConsentPaper form={ready} letterhead={letterhead} patient={getPatient("P-0001")!} procedureId={form.procedureIds[0] ?? "PR-11"} language={language} />
          </PaperPreview>
        </Pane>
      </div>
      {printing && (
        <PrintSheet>
          <ConsentPaper form={ready} letterhead={letterhead} patient={getPatient("P-0001")!} procedureId={form.procedureIds[0] ?? "PR-11"} language={language} />
        </PrintSheet>
      )}
    </OneScreen>
  )
}
