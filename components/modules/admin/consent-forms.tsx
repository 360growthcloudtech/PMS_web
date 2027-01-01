"use client"

import { useRef, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { MultiSelect, TextInput } from "@mantine/core"
import { ArrowDown, ArrowUp, Eye, FileSignature, Files, Plus, Printer, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useCurrentUser } from "@/components/current-user"
import { FormDialog } from "@/components/form-dialog"
import { ConsentPaper } from "@/components/modules/shared/consent-dialog"
import { PaperPreview } from "@/components/paper-preview"
import { PrintSheet } from "@/components/print-sheet"
import type { Editor } from "@/components/rich-text-editor"
import { Button } from "@/components/ui/button"
import { Unready } from "@/components/unready"
import { newId } from "@/components/use-clinic-setup"
import { useSaving } from "@/components/use-saving"
import { BigButton, insertAt, OneScreen, Pane, PlaceholderChips, SaveBar, Segments, useDrafts } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { BothLanguages, Branch, ConsentForm, ConsentSetup, Treatment } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, change, consentSetup, treatmentList } from "@/lib/clinic-data"
import { CONSENT_PLACEHOLDERS, FORM_LANGUAGES, hasHindi, hasText, type FormLanguage } from "@/lib/consent-form"
import { cn } from "@/lib/utils"

// The editor cannot be drawn on the server, so it loads in the browser.
const RichTextEditor = dynamic(() => import("@/components/rich-text-editor").then((m) => m.RichTextEditor), { ssr: false, loading: () => <div className="min-h-20 rounded-lg border bg-background" /> })

const trim = (t: BothLanguages) => ({ en: t.en.trim(), hi: t.hi.trim() })
const tidy = (f: ConsentForm): ConsentForm => ({ ...f, name: f.name.trim(), title: trim(f.title), sections: f.sections.map((s) => ({ ...s, heading: trim(s.heading) })) })
const detailsOf = ({ name, isOverall, treatments, title, sections }: ConsentForm) => ({ name, isOverall, treatmentIds: treatments.map((t) => t.id), title, sections })
const newSection = () => ({ id: newId("S"), heading: { en: "", hi: "" }, body: { en: "", hi: "" } })
const NO_FORM = { title: { en: "", hi: "" }, sections: [] }

function DeleteDialog({ form, onDeleted, onClose }: { form: ConsentForm; onDeleted: () => void; onClose: () => void }) {
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${form.name}?`}
      description="Its treatments then use the overall form"
      submit="Delete"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.consentForms.remove({ id: form.id }), consentSetup)
        toast.success(`${form.name} deleted`)
        onDeleted()
      }}
    >
      <p className="text-[13px] text-muted-foreground">This cannot be undone. Consents already signed keep their words.</p>
    </FormDialog>
  )
}

export function ConsentFormsModule() {
  const setup = useShared(consentSetup)
  const treatments = useShared(treatmentList)
  const branches = useShared(branchList)
  if (!setup.data || !treatments.data || !branches.data)
    return <Unready title="Consent forms" problem={setup.problem ?? treatments.problem ?? branches.problem} retry={() => [consentSetup, treatmentList, branchList].forEach((list) => void list.reload())} />
  return <ConsentEditor setup={setup.data} treatments={treatments.data} branch={branches.data.find((b) => b.isOpen) ?? branches.data[0]} />
}

function ConsentEditor({ setup, treatments, branch }: { setup: ConsentSetup; treatments: Treatment[]; branch?: Branch }) {
  const { forms, use } = setup
  const { list, isDirty, edit, drop } = useDrafts(forms)
  const { busy, run } = useSaving()
  const isSuperAdmin = useCurrentUser().role === "super_admin"
  const [deleting, setDeleting] = useState(false)
  /** Null: the first form. */
  const [id, setId] = useState<string | null>(null)
  const [language, setLanguage] = useState<FormLanguage>("en")
  const [editor, setEditor] = useState<Editor | null>(null)
  /** Goes up when edits are thrown away, so the text editors load the saved words again. */
  const [reloads, setReloads] = useState(0)
  // The page is drawn on the server first, where nothing can be printed.
  const [printing, setPrinting] = useState(false)

  const title = useRef<HTMLInputElement>(null)

  // Undefined while the clinic has no form at all.
  const form: ConsentForm | undefined = list.find((f) => f.id === id) ?? list[0]
  const hasOverall = list.some((f) => f.isOverall)
  const isNew = !!form && !forms.some((f) => f.id === form.id)
  const set = (patch: Partial<ConsentForm>) => form && edit({ ...form, ...patch })
  const ready = form && tidy(form)
  const setSection = (sectionId: string, key: "heading" | "body", value: string) => set({ sections: form?.sections.map((s) => (s.id === sectionId ? { ...s, [key]: { ...s[key], [language]: value } } : s)) })
  const moveSection = (at: number, by: number) => {
    const sections = [...form!.sections]
    sections.splice(at + by, 0, ...sections.splice(at, 1))
    set({ sections })
  }

  const own = treatments.filter((t) => forms.some((f) => f.treatments.some((x) => x.id === t.id))).length
  const problem = !form || !ready
    ? ""
    : !ready.name
      ? "Give the form a name"
      : list.some((f) => f.id !== form.id && f.name.trim().toLowerCase() === ready.name.toLowerCase())
        ? "Another form has this name"
        : !form.isOverall && !form.treatments.length
          ? "Choose the treatments it is for"
          : !ready.title.en
            ? "Enter the English title"
            : !form.sections.length
              ? "Add a section"
              : ready.sections.some((x) => !x.heading.en || !hasText(x.body.en))
                ? "Every section needs a heading and text in English"
                : ""
  const untranslated = !!form && !hasHindi([form.title, ...form.sections.flatMap((x) => [x.heading, x.body])])

  /** A new form starts as a copy of the overall one. The first form of a clinic is the overall one. */
  const add = () => {
    const base = forms.find((f) => f.isOverall)
    const created: ConsentForm = { id: newId("new"), name: "", isOverall: !hasOverall, treatments: [], version: 0, title: base?.title ?? NO_FORM.title, sections: base?.sections ?? [newSection()] }
    edit(created)
    setId(created.id)
    setLanguage("en")
  }
  const save = () =>
    run(async () => {
      if (!form || !ready) return
      const consentFormDetails = detailsOf(ready)
      let savedId = form.id
      const work = async () => {
        if (isNew) savedId = await api.consentForms.add({ consentFormDetails })
        else await api.consentForms.save({ id: form.id, consentFormDetails })
      }
      await change(work(), consentSetup)
      drop(form.id)
      // Unless another form was opened meanwhile.
      setId((open) => (open === form.id ? savedId : open))
      toast.success(`${ready.name} saved`)
    })
  const card = (f: ConsentForm) => {
    const on = f.id === form?.id
    const unused = use === "Overall" && !f.isOverall
    return (
      <li key={f.id}>
        <button type="button" aria-current={on || undefined} onClick={() => setId(f.id)} className={cn("flex w-full items-center gap-2.5 rounded-xl border border-transparent p-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", on && "border-primary/40 bg-primary/10 hover:bg-primary/10", unused && "opacity-60")}>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", f.isOverall ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-primary/10 text-primary")}>{f.isOverall ? <ShieldCheck className="size-4" /> : <FileSignature className="size-4" />}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{f.name || "New form"}</span>
            <span className="block truncate text-xs text-muted-foreground">{f.isOverall ? (use === "Overall" ? "For every treatment" : "For all other treatments") : `${f.treatments.length} ${f.treatments.length === 1 ? "treatment" : "treatments"}`}</span>
          </span>
          {isDirty(f.id) && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="size-2 shrink-0 rounded-full bg-amber-500" />}
        </button>
      </li>
    )
  }

  const paper = <ConsentPaper form={ready ?? NO_FORM} setup={setup} branch={branch} names={{ treatment: form?.treatments[0]?.name }} language={language} />

  return (
    <OneScreen wide title="Consent forms">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <div className="flex min-h-13 min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-card px-3 py-2 shadow-xs max-lg:basis-full">
          <span className="text-[13px] font-semibold">{use === "Overall" ? "One overall form" : "Form for each treatment"}</span>
          <span className="min-w-0 text-xs text-muted-foreground">{!treatments.length ? "No treatments yet. Add them on the Treatments page." : use === "Overall" ? `The overall form is used for all ${treatments.length} treatments.` : own === treatments.length ? `All ${own} treatments have their own form. New ones use the overall form until you add them to one.` : `${own} of ${treatments.length} treatments have their own form. ${hasOverall ? "The rest use the overall one." : "The rest have none: add an overall form."}`}</span>
        </div>
        <BigButton main icon={Plus} onClick={add}>
          New form
        </BigButton>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[13rem_1fr] xl:grid-cols-[13rem_1.35fr_1fr]">
        <Pane icon={Files} title="Templates" note={`${forms.length} ${forms.length === 1 ? "form" : "forms"}`} bodyClassName="p-2">
          <ul className="space-y-1">
            {list.filter((f) => f.isOverall).map(card)}
            {list.some((f) => !f.isOverall) && <li className="px-2 pt-2 pb-0.5 text-xs font-semibold text-muted-foreground">By treatment</li>}
            {list.filter((f) => !f.isOverall).map(card)}
          </ul>
        </Pane>

        <Pane
          icon={form?.isOverall ? ShieldCheck : FileSignature}
          tone={form?.isOverall ? "emerald" : "blue"}
          title={form ? form.name || "New form" : "Consent forms"}
          note={!form ? "None yet" : form.isOverall ? "Covers any treatment without its own form" : "Signed before the treatments below"}
          actions={
            form &&
            (isNew || !form.isOverall) && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Delete this form"
                onClick={() => {
                  if (!isNew) return setDeleting(true)
                  drop(form.id)
                  setId(null)
                }}
              >
                <Trash2 />
              </Button>
            )
          }
          bodyClassName="p-0"
          footer={
            form && (
              <SaveBar
                dirty={isDirty(form.id)}
                busy={busy}
                problem={problem}
                idle={untranslated ? "Some parts have no Hindi yet; they show in English" : "Saved. New consents use this wording."}
                onDiscard={() => {
                  drop(form.id)
                  setReloads(reloads + 1)
                }}
                onSave={save}
              />
            )
          }
        >
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-2">
            <Segments label="Language" options={FORM_LANGUAGES} value={language} onChange={setLanguage} />
            {isSuperAdmin && (
              <Link href="/super-admin/settings" className="text-[13px] text-primary underline-offset-4 hover:underline">
                Logo, address and fixed lines
              </Link>
            )}
          </div>
          {!form ? (
            <div className="grid justify-items-center gap-3 p-10 text-center">
              <p className="max-w-xs text-[13px] text-muted-foreground">No consent form yet. Start with the overall form: it covers every treatment that has no form of its own.</p>
              <Button size="sm" className="text-[13px]!" onClick={add}>
                <Plus /> Add the overall form
              </Button>
            </div>
          ) : (
            <div className="space-y-3 p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
                <TextInput size="sm" label="Form name" placeholder={form.isOverall ? "e.g. Overall consent" : "e.g. Laser treatments"} maxLength={60} value={form.name} onChange={(e) => set({ name: e.currentTarget.value })} />
                {!form.isOverall && (
                  <MultiSelect
                    size="sm"
                    label="Used for"
                    searchable
                    placeholder={form.treatments.length ? "" : "Choose treatments"}
                    nothingFoundMessage={treatments.length ? "Nothing found" : "No treatments yet"}
                    data={treatments.map((t) => {
                      const other = forms.find((f) => f.id !== form.id && f.treatments.some((x) => x.id === t.id))
                      return { value: t.id, label: other ? `${t.name} (now in ${other.name})` : t.name }
                    })}
                    value={form.treatments.map((t) => t.id)}
                    onChange={(ids) => set({ treatments: ids.flatMap((x) => treatments.filter((t) => t.id === x).map(({ id, name }) => ({ id, name }))) })}
                  />
                )}
              </div>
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
              <Button variant="outline" className="w-full border-dashed text-[13px]!" onClick={() => set({ sections: [...form.sections, newSection()] })}>
                <Plus /> Add heading and description
              </Button>
            </div>
          )}
        </Pane>

        <Pane
          icon={Eye}
          tone="violet"
          title="Preview"
          note="As it prints, before the names are filled in"
          className="max-xl:md:col-span-2"
          bodyClassName="bg-muted/50"
          actions={
            <Button
              variant="outline"
              size="sm"
              disabled={!form}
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
          {form ? <PaperPreview className="mx-auto max-w-2xl">{paper}</PaperPreview> : <p className="p-10 text-center text-[13px] text-muted-foreground">The form shows here as it prints.</p>}
        </Pane>
      </div>
      {printing && <PrintSheet>{paper}</PrintSheet>}
      {deleting && form && (
        <DeleteDialog
          form={form}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false)
            drop(form.id)
            setId(null)
          }}
        />
      )}
    </OneScreen>
  )
}
