"use client"

import { useState } from "react"
import Link from "next/link"
import { Eye, FileSignature, Languages, MapPinned } from "lucide-react"
import { toast } from "sonner"
import { LetterheadEditor, TextsEditor, textsOf, textsProblem } from "@/components/modules/admin/consent-setup"
import { ConsentPaper } from "@/components/modules/shared/consent-dialog"
import { Rule } from "@/components/modules/super-admin/setting-rule"
import { PaperPreview } from "@/components/paper-preview"
import { Button } from "@/components/ui/button"
import { useSaving } from "@/components/use-saving"
import { Pane, SaveBar, Segments } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Branch, ConsentSetup, ConsentTexts, ConsentUse, Letterhead } from "@/lib/api/clinic"
import { change, consentSetup } from "@/lib/clinic-data"
import { FORM_LANGUAGES, hasHindi, type FormLanguage } from "@/lib/consent-form"

const NO_FORM = { title: { en: "", hi: "" }, sections: [] }

/** What is the same on every consent form. The forms themselves are on the Consent forms page. */
export function ConsentSettings({ setup, branch }: { setup: ConsentSetup; branch?: Branch }) {
  const { busy, run } = useSaving()
  const [tab, setTab] = useState<"letterhead" | "texts">("letterhead")
  const [language, setLanguage] = useState<FormLanguage>("en")
  const [letterDraft, setLetterDraft] = useState<Letterhead | null>(null)
  const [textsDraft, setTextsDraft] = useState<ConsentTexts | null>(null)
  const letterhead = letterDraft ?? setup.letterhead
  const texts = textsDraft ?? setup.texts
  const form = setup.forms.find((f) => f.isOverall) ?? setup.forms[0]

  const setUse = (use: ConsentUse) =>
    run(async () => {
      await change(api.consentForms.setUse({ consentUseRequest: { use } }), consentSetup)
      toast.success(use === "Overall" ? "Every treatment now uses the overall form" : "Each treatment now uses its own form")
    })
  const saveLetterhead = () =>
    run(async () => {
      await change(api.consentForms.setLetterhead({ letterhead }), consentSetup)
      setLetterDraft(null)
      toast.success("Top of the forms saved", { description: "Every consent form now uses them." })
    })
  const saveTexts = () =>
    run(async () => {
      await change(api.consentForms.setTexts({ consentTexts: texts }), consentSetup)
      setTextsDraft(null)
      toast.success("Fixed lines saved", { description: "Every consent form now uses them." })
    })
  const dot = <span role="img" aria-label="Unsaved changes" className="ml-1.5 inline-block size-2 rounded-full bg-amber-500" />

  return (
    <div className="grid min-h-0 gap-3 xl:grid-cols-[1.2fr_1fr]">
      <Pane
        icon={FileSignature}
        title="Consent forms"
        note="The same on every form"
        actions={
          <Button variant="outline" size="sm" className="text-[13px]!" asChild>
            <Link href="/super-admin/consent-forms">Open the forms</Link>
          </Button>
        }
        bodyClassName="p-0"
        footer={
          tab === "letterhead" ? (
            <SaveBar dirty={!!letterDraft} busy={busy} idle="Saved. On every consent form." onDiscard={() => setLetterDraft(null)} onSave={saveLetterhead} />
          ) : (
            <SaveBar dirty={!!textsDraft} busy={busy} problem={textsProblem(texts)} idle={textsProblem(texts) ? "Nobody can sign until these are filled in" : hasHindi(textsOf(texts)) ? "Saved. On every consent form." : "Some words have no Hindi yet; they show in English"} onDiscard={() => setTextsDraft(null)} onSave={saveTexts} />
          )
        }
      >
        <div className="px-3">
          <Rule title="Patients sign" text={setup.use === "Overall" ? "One form covers every treatment." : "The form of their treatment, or the overall form if it has none."}>
            <Segments label="Patients sign" options={[{ value: "Treatment", label: "Form for each treatment" }, { value: "Overall", label: "One overall form" }]} value={setup.use} onChange={(use) => use !== setup.use && void setUse(use)} />
          </Rule>
        </div>
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-y bg-card px-3 py-2">
          <Segments
            label="Edit"
            options={[
              { value: "letterhead", label: <><MapPinned className="mr-1.5 inline size-3.5" aria-hidden />Top of the form{letterDraft && dot}</> },
              { value: "texts", label: <><Languages className="mr-1.5 inline size-3.5" aria-hidden />Fixed lines{textsDraft && dot}</> },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "texts" && <Segments label="Language" options={FORM_LANGUAGES} value={language} onChange={setLanguage} />}
        </div>
        <div className="space-y-4 p-3">{tab === "letterhead" ? <LetterheadEditor value={letterhead} onChange={setLetterDraft} /> : <TextsEditor value={texts} language={language} onChange={setTextsDraft} />}</div>
      </Pane>
      <Pane icon={Eye} tone="violet" title="Preview" note={form ? form.name : "No form yet"} className="max-xl:hidden" bodyClassName="bg-muted/50">
        <PaperPreview className="mx-auto max-w-2xl">
          <ConsentPaper form={form ?? NO_FORM} setup={{ ...setup, letterhead, texts }} branch={branch} names={{ treatment: form?.treatments[0]?.name }} language={language} />
        </PaperPreview>
      </Pane>
    </div>
  )
}
