"use client"

import { useState } from "react"
import { Select, TextInput } from "@mantine/core"
import { DateInput } from "@mantine/dates"
import { Camera, FileSignature, FileText, FileUp, KeyRound, Printer, ShieldCheck, X } from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { PrintSheet } from "@/components/print-sheet"
import { RichTextView } from "@/components/rich-text-view"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { saveConsent } from "@/components/use-clinic-records"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { Segments } from "@/components/workbench"
import { FORM_LANGUAGES, FORM_TEXT, fillWording, formFor, inLanguage, needsConsent, type FormLanguage, type Letterhead } from "@/lib/consent-form"
import { getBranch, getProcedure, NOW_TIME, ORGANISATION, procedureName, procedures, staff, staffName, TODAY } from "@/lib/data"
import { formatDate, formatTime } from "@/lib/format"
import { fillText } from "@/lib/placeholders"
import { DEMO_OTP } from "@/lib/otp"
import type { Appointment, Consent, ConsentWording, Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

type Details = NonNullable<Consent["details"]>
type Page = Details["pages"][number]
export type ConsentMethod = "digital" | "paper"

const RELATIONS = ["Parent", "Guardian", "Spouse", "Son or daughter", "Other"]
const MAX_FILE_MB = 10

const inDialog = { withinPortal: false, shadow: "md" as const }

/** The wording itself, the same on screen and on paper. */
function FormWording({ form, language }: { form: ConsentWording; language: FormLanguage }) {
  return (
    <div lang={language} className="space-y-3">
      {inLanguage(form, language).sections.map((s) => (
        <section key={s.id}>
          <h3 className="font-semibold">{s.heading}</h3>
          <RichTextView html={s.body} />
        </section>
      ))}
      <p>{FORM_TEXT[language].data}</p>
    </div>
  )
}

const formValues = (patient: Patient, procedureId: string, doctorId?: string) => ({ treatment: procedureName(procedureId), patient: patient.name, doctor: doctorId && staffName(doctorId), clinic: `${ORGANISATION.name}, ${getBranch(patient.branchId)?.name}` })
const LOGO = { small: "h-[10mm]", medium: "h-[14mm]", large: "h-[20mm]" }

interface PaperProps {
  form: ConsentWording
  letterhead: Letterhead
  patient: Patient
  procedureId: string
  language: FormLanguage
  doctorId?: string
  consent?: Consent
}

/** One A4 page. Blank for signing by hand, or filled in when `consent` was given by OTP. */
export function ConsentPaper({ form: template, letterhead, patient, procedureId, language, doctorId, consent }: PaperProps) {
  const t = FORM_TEXT[language]
  const d = consent?.details
  const branch = getBranch(patient.branchId)
  const form = fillWording(template, formValues(patient, procedureId, doctorId))
  const address = fillText(letterhead.address, { clinic: `${ORGANISATION.name}, ${branch?.name}`, address: branch?.address, phone: branch?.phone, website: ORGANISATION.website, gstin: branch?.gstin ?? ORGANISATION.gstin }, "")
  const tick = (label: string, value?: boolean) => (
    <p className="flex justify-between gap-[4mm]">
      <span>{label}</span>
      <span className="shrink-0">
        {d ? <b>{value ? t.yes : t.no}</b> : <>☐ {t.yes} &nbsp; ☐ {t.no}</>}
      </span>
    </p>
  )
  const line = (label: string, value?: React.ReactNode) => (
    <div>
      <div className="flex h-[13mm] items-end border-b border-black/60 pb-[1mm] font-medium">{value}</div>
      <p className="mt-[0.5mm] text-[8.5pt]">{label}</p>
    </div>
  )
  return (
      <div lang={language} className="space-y-[3mm] text-[10pt] leading-[1.35]">
        <header className="flex items-center justify-between gap-[6mm] border-b border-black/40 pb-[3mm]">
          {letterhead.logo === "custom" && letterhead.picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture, nothing to optimise
            <img src={letterhead.picture} alt="Clinic logo" className={cn("max-w-[70mm] object-contain object-left", LOGO[letterhead.logoSize])} />
          ) : (
            <span>{(letterhead.logo === "full" || letterhead.logo === "symbol") && <BrandLogo variant={letterhead.logo === "full" ? "full" : "mark"} priority className={LOGO[letterhead.logoSize]} />}</span>
          )}
          <p className="max-w-[90mm] text-right text-[8.5pt] break-words whitespace-pre-line">{address.trim()}</p>
        </header>
        <h1 className="text-[15pt] font-semibold">
          {inLanguage(form, language).title}
        </h1>
        <p>
          {t.patient}: <b>{patient.name}</b> ({patient.uhid})
          {doctorId && (
            <>
              {" "}
              · {t.doctor}: <b>{staffName(doctorId)}</b>
            </>
          )}
        </p>
        <FormWording form={form} language={language} />
        <div className="space-y-[1mm] border-y border-black/40 py-[2mm]">
          {tick(t.photosRecord, d?.photosRecord)}
          {tick(t.photosShare, d?.photosShare)}
          <p className="text-[8.5pt]">{t.optional}</p>
        </div>
        <p className="font-semibold">
          {t.agree}
          {language === "hi" ? "।" : "."}
          {d?.otpPhone && ` ${t.otp}: ${d.otpPhone}`}
        </p>
        <div className="grid break-inside-avoid grid-cols-3 gap-x-[8mm] gap-y-[1mm]">
          {line(consent ? t.confirmation : t.signature, d?.otpPhone && t.otp)}
          {line(t.signer, d?.signedBy.name)}
          {line(t.relation, d?.signedBy.relation)}
          <div className="col-span-2">{line(t.witness, consent?.witness)}</div>
          {line(t.date, consent && `${formatDate(consent.date)}${d?.time ? `, ${formatTime(d.time)}` : ""}`)}
        </div>
      </div>
  )
}

function PageTile({ page, onRemove }: { page: Page; onRemove?: () => void }) {
  return (
    <div className="relative">
      <a href={page.url} target="_blank" rel="noreferrer" title={`Open ${page.name}`} className="block overflow-hidden rounded-lg border bg-card outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
        {page.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local file preview, nothing to optimise
          <img src={page.url} alt={page.name} className="aspect-[3/4] w-full object-cover" />
        ) : (
          <span className="flex aspect-[3/4] flex-col items-center justify-center gap-1 p-2 text-center text-xs">
            <FileText className="size-6 text-primary" />
            <span className="line-clamp-2 break-all">{page.name}</span>
          </span>
        )}
      </a>
      {onRemove && (
        <button type="button" aria-label={`Remove ${page.name}`} onClick={onRemove} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white outline-none hover:bg-black/80 focus-visible:ring-3 focus-visible:ring-ring">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** Sends a code to the patient's number and reports whether the right one was typed in. */
function OtpCheck({ phone, verified, onVerified }: { phone: string; verified: boolean; onVerified: () => void }) {
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState("")
  const wrong = code.length === DEMO_OTP.length && !verified
  const send = () => {
    setSent(true)
    setCode("")
    toast.success("OTP sent", { description: phone })
  }
  return (
    <div className={cn("space-y-2 rounded-lg border bg-card p-3 text-[13px]", verified && "border-emerald-500/40 bg-emerald-500/10")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2">
          {verified ? <ShieldCheck className="size-4 text-emerald-600" /> : <KeyRound className="size-4 text-muted-foreground" />}
          <span>
            <b className="block font-semibold">{verified ? "OTP verified" : "Confirm with OTP"}</b>
            <span className="text-xs text-muted-foreground">{phone}</span>
          </span>
        </p>
        {!verified && (
          <Button size="sm" variant={sent ? "ghost" : "outline"} onClick={send}>
            {sent ? "Send again" : "Send OTP"}
          </Button>
        )}
      </div>
      {sent && !verified && (
        <>
          <InputOTP
            autoFocus
            maxLength={DEMO_OTP.length}
            value={code}
            onChange={(v) => {
              setCode(v)
              if (v === DEMO_OTP) onVerified()
            }}
            aria-label="OTP"
            aria-invalid={wrong}
          >
            <InputOTPGroup>
              {Array.from(DEMO_OTP, (_, i) => (
                <InputOTPSlot key={i} index={i} />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <p role="status" className={cn("text-xs text-muted-foreground", wrong && "text-destructive")}>
            {wrong ? "That OTP is not correct" : `Ask the patient for the code. Demo OTP: ${DEMO_OTP}`}
          </p>
        </>
      )}
    </div>
  )
}

interface Props {
  patient: Patient
  /** The patient's consents, to sign a waiting one instead of adding a second. */
  consents: Consent[]
  upcoming: Appointment[]
  /** Starts on this procedure and keeps it. Without one, staff choose it. */
  procedureId?: string
  method?: ConsentMethod
}

function ConsentBody({ patient, consents, upcoming, procedureId: fixedId, method: startMethod = "digital", onDone }: Props & { onDone: () => void }) {
  const signedFor = (id: string) => consents.some((c) => c.procedureId === id && c.status === "Signed")
  const [procedureId, setProcedureId] = useState(() => fixedId ?? upcoming.find((a) => a.type === "Procedure" && !signedFor(a.procedureId))?.procedureId ?? "")
  const [method, setMethod] = useState(startMethod)
  const [language, setLanguage] = useState<FormLanguage>(patient.language === "Hindi" ? "hi" : "en")

  const isMinor = patient.age > 0 && patient.age < 18
  const [signer, setSigner] = useState<"patient" | "other">(isMinor ? "other" : "patient")
  const [otherName, setOtherName] = useState("")
  const [relation, setRelation] = useState<string | null>(null)
  const [witness, setWitness] = useState<string | null>(null)
  const [photosRecord, setPhotosRecord] = useState(false)
  const [photosShare, setPhotosShare] = useState(false)

  const [agreed, setAgreed] = useState(false)
  const [otpOk, setOtpOk] = useState(false)
  const [pages, setPages] = useState<Page[]>([])
  const [signedOn, setSignedOn] = useState<string | null>(TODAY)

  // An OTP only counts for the person and the wording it was given for.
  const changeForm = (apply: () => void) => {
    apply()
    setAgreed(false)
    setOtpOk(false)
  }

  const { consentForms, consentUse, letterhead } = useClinicSettings()
  const procedure = getProcedure(procedureId)
  const visit = upcoming.find((a) => a.procedureId === procedureId)
  // Names are filled in now, so the saved copy reads exactly as it was signed.
  const form = fillWording(formFor(procedureId, consentForms, consentUse), formValues(patient, procedureId, visit?.doctorId))
  const t = FORM_TEXT[language]
  const digital = method === "digital"

  const takeFiles = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    const ok = files.filter((f) => (f.type.startsWith("image/") || f.type === "application/pdf") && f.size <= MAX_FILE_MB * 1_048_576)
    if (ok.length < files.length) toast.error("Some files were not added", { description: `Use photos or PDFs up to ${MAX_FILE_MB} MB each.` })
    setPages([...pages, ...ok.map((f) => ({ name: f.name, url: URL.createObjectURL(f), image: f.type.startsWith("image/") }))])
  }
  const fileInput = (camera: boolean) => (
    <input
      type="file"
      accept={camera ? "image/*" : "image/*,application/pdf"}
      capture={camera ? "environment" : undefined}
      multiple={!camera}
      className="sr-only"
      onChange={(e) => {
        takeFiles(e.target.files)
        e.target.value = ""
      }}
    />
  )

  const missing = !procedure
    ? "Choose a procedure"
    : !digital && !pages.length
      ? "Add a photo of the signed form"
      : !digital && !signedOn
        ? "Enter the date it was signed"
        : digital && !agreed
          ? "The patient has to agree to the form"
          : signer === "other" && !(otherName.trim() && relation)
            ? "Enter the other person's name and relation"
            : digital && !otpOk
              ? "The OTP is not verified yet"
              : !witness
                ? "Choose a witness"
                : ""

  const save = () => {
    const waiting = consents.find((c) => c.procedureId === procedureId && c.status === "Pending")
    const undo = saveConsent({
      id: waiting?.id ?? crypto.randomUUID(),
      patientId: patient.id,
      procedureId,
      date: digital ? TODAY : signedOn!,
      status: "Signed",
      signedVia: digital ? "Tablet" : "Paper Upload",
      witness: witness!,
      details: {
        language,
        form,
        time: digital ? NOW_TIME : undefined,
        doctorId: visit?.doctorId,
        signedBy: signer === "patient" ? { name: patient.name } : { name: otherName.trim(), relation: relation! },
        photosRecord,
        photosShare,
        otpPhone: digital ? patient.phone : undefined,
        pages: digital ? [] : pages,
      },
    })
    toast.success("Consent saved", { description: procedureName(procedureId), action: { label: "Undo", onClick: undo } })
    onDone()
  }

  const check = (label: string, value: boolean, set: (v: boolean) => void) => (
    <label lang={digital ? language : undefined} className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug">
      <Checkbox className="mt-0.5" checked={value} onCheckedChange={(v) => set(v === true)} />
      {label}
    </label>
  )

  return (
    <>
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
          <FileSignature className="size-4.5" />
        </span>
        <div className="min-w-40 flex-1 space-y-1">
          <DialogTitle className="font-semibold">{procedure ? `Consent for ${procedure.name}` : "New consent"}</DialogTitle>
          <DialogDescription className="text-xs">
            {patient.name}
            {visit && ` · ${formatDate(visit.date)}, ${formatTime(visit.start)} · ${staffName(visit.doctorId)}`}
          </DialogDescription>
        </div>
        <Segments
          label="How the patient signs"
          options={[
            { value: "digital", label: "Digital" },
            { value: "paper", label: "On paper" },
          ]}
          value={method}
          onChange={(m) => changeForm(() => setMethod(m))}
        />
      </header>

      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            {fixedId ? (
              <p className="text-sm font-semibold">{digital ? "Read this with the patient" : "Form language"}</p>
            ) : (
              <Select
                size="sm"
                className="min-w-52 flex-1"
                label="Procedure"
                placeholder="Choose a procedure"
                searchable
                allowDeselect={false}
                data={procedures.filter(needsConsent).map((p) => ({ value: p.id, label: p.name }))}
                value={procedureId || null}
                onChange={(v) => v && changeForm(() => setProcedureId(v))}
                comboboxProps={inDialog}
              />
            )}
            <Segments label="Form language" options={FORM_LANGUAGES} value={language} onChange={(l) => changeForm(() => setLanguage(l))} />
          </div>

          {digital ? (
            procedure ? (
              <div className="rounded-lg border bg-card p-4 text-[13px] leading-relaxed">
                <FormWording form={form} language={language} />
              </div>
            ) : (
              <p className="rounded-lg border border-dashed p-8 text-center text-[13px] text-muted-foreground">The form appears here once a procedure is chosen.</p>
            )
          ) : (
            <ol className="space-y-4">
              <li className="space-y-2">
                <h3 className="text-sm font-semibold">1. Print the form and get it signed</h3>
                <p className="text-[13px] text-muted-foreground">The patient&apos;s name and the procedure are already filled in. Skip this if you have a signed form.</p>
                <Button variant="outline" size="sm" disabled={!procedure} onClick={() => window.print()}>
                  <Printer /> Print blank form
                </Button>
              </li>
              <li className="space-y-2">
                <h3 className="text-sm font-semibold">2. Add a photo of the signed form</h3>
                <div className="flex gap-2">
                  {/* Only phones and tablets open the camera from a file input. */}
                  <label className="hidden flex-1 cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-primary/30 p-5 text-center text-sm font-medium hover:border-primary hover:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-coarse:flex">
                    <Camera className="size-5 text-primary" /> Take photo
                    {fileInput(true)}
                  </label>
                  <label
                    className="flex flex-1 cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-primary/30 p-5 text-center text-sm font-medium hover:border-primary hover:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      takeFiles(e.dataTransfer.files)
                    }}
                  >
                    <FileUp className="size-5 text-primary" />
                    <span>
                      Choose files<span className="pointer-coarse:hidden"> or drop them here</span>
                    </span>
                    <span className="text-xs font-normal text-muted-foreground">Photos or PDF, every signed page</span>
                    {fileInput(false)}
                  </label>
                </div>
                {pages.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {pages.map((p) => (
                      <PageTile key={p.url} page={p} onRemove={() => setPages(pages.filter((x) => x !== p))} />
                    ))}
                  </div>
                )}
              </li>
            </ol>
          )}
        </div>

        <div className="space-y-4 border-t bg-muted/40 p-5 md:border-t-0 md:border-l">
          {digital ? check(t.agree, agreed, setAgreed) : <p className="text-sm font-semibold">Copy these from the signed form</p>}
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-xs text-muted-foreground">{digital ? t.optional : "Photo permission, as marked on the form"}</legend>
            {check(digital ? t.photosRecord : FORM_TEXT.en.photosRecord, photosRecord, setPhotosRecord)}
            {check(digital ? t.photosShare : FORM_TEXT.en.photosShare, photosShare, setPhotosShare)}
          </fieldset>
          {!digital && <DateInput size="sm" label="Signed on" valueFormat="DD MMM YYYY" maxDate={TODAY} value={signedOn} onChange={setSignedOn} popoverProps={{ withinPortal: false }} />}
          <div className="space-y-2">
            <p className="text-sm font-medium">{digital ? "Who is giving consent" : "Who signed"}</p>
            {isMinor ? (
              <p className="text-xs text-muted-foreground">{patient.name} is under 18, so a parent or guardian has to consent.</p>
            ) : (
              <Segments
                label={digital ? "Who is giving consent" : "Who signed"}
                options={[
                  { value: "patient", label: "Patient" },
                  { value: "other", label: "Someone else" },
                ]}
                value={signer}
                onChange={(s) => changeForm(() => setSigner(s))}
              />
            )}
            {signer === "other" && (
              <div className="grid grid-cols-2 gap-2">
                <TextInput size="sm" label="Name" value={otherName} onChange={(e) => setOtherName(e.currentTarget.value)} />
                <Select size="sm" label="Relation" placeholder="Choose" allowDeselect={false} data={RELATIONS} value={relation} onChange={setRelation} comboboxProps={inDialog} />
              </div>
            )}
          </div>
          {digital && <OtpCheck key={`${procedureId}-${language}-${signer}`} phone={patient.phone} verified={otpOk} onVerified={() => setOtpOk(true)} />}
          <Select
            size="sm"
            label="Witness"
            placeholder="Choose a staff member"
            searchable
            data={[...new Set(staff.filter((s) => s.branchId === patient.branchId).map((s) => s.name))]}
            value={witness}
            onChange={setWitness}
            comboboxProps={inDialog}
          />
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
        <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
          {missing}
        </p>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={!!missing} onClick={save}>
          Save consent
        </Button>
      </footer>
      {!digital && procedure && <PrintSheet><ConsentPaper form={form} letterhead={letterhead} patient={patient} procedureId={procedureId} language={language} doctorId={visit?.doctorId} /></PrintSheet>}
    </>
  )
}

/** `children` is the button that opens the dialog. */
export function ConsentDialog({ children, ...props }: Props & { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-4xl">
        <ConsentBody {...props} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

const SIGNED_VIA: Record<Consent["signedVia"], string> = { Tablet: "On screen", "Online Link": "Online link", "Paper Upload": "On paper" }
export const howSigned = (c: Consent) => (c.details?.otpPhone ? "OTP" : SIGNED_VIA[c.signedVia])
export const witnessName = (c: Consent) => (c.witness === "—" ? "Not recorded" : c.witness)

export function ViewConsentDialog({ consent: c, patient }: { consent: Consent; patient: Patient }) {
  const { consentForms, consentUse, letterhead } = useClinicSettings()
  const d = c.details
  const form = d?.form ?? fillWording(formFor(c.procedureId, consentForms, consentUse), formValues(patient, c.procedureId, d?.doctorId))
  const isDigital = !!d && !d.pages.length
  const facts = [
    ["Signed", `${formatDate(c.date)}${d?.time ? `, ${formatTime(d.time)}` : ""}`],
    ["How", howSigned(c)],
    ...(d ? [["By", d.signedBy.relation ? `${d.signedBy.name} (${d.signedBy.relation})` : d.signedBy.name]] : []),
    ...(d?.otpPhone ? [["OTP sent to", d.otpPhone]] : []),
    ["Witness", witnessName(c)],
    ...(d
      ? [
          ["Photos for the record", d.photosRecord ? "Allowed" : "Not allowed"],
          ["Showing photos to others", d.photosShare ? "Allowed" : "Not allowed"],
        ]
      : []),
  ]
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="text-[13px]!" aria-label={`View consent for ${procedureName(c.procedureId)}`}>
          <FileText /> View
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-xl">
        <div className="space-y-1.5 pr-8">
          <DialogTitle>Consent for {procedureName(c.procedureId)}</DialogTitle>
          <DialogDescription>{patient.name}</DialogDescription>
        </div>
        <div className="min-h-0 space-y-4 overflow-y-auto">
          <dl className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {!!d?.pages.length && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {d.pages.map((p) => (
                <PageTile key={p.url} page={p} />
              ))}
            </div>
          )}
          {isDigital && (
            <div className="rounded-lg border bg-muted/30 p-3 text-[13px]">
              <FormWording form={form} language={d.language} />
            </div>
          )}
          {!d && <p className="rounded-lg border border-dashed p-4 text-center text-[13px] text-muted-foreground">This older record has no signed copy attached.</p>}
        </div>
        {isDigital && (
          <>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Print consent
            </Button>
            <PrintSheet><ConsentPaper form={form} letterhead={letterhead} patient={patient} procedureId={c.procedureId} language={d.language} doctorId={d.doctorId} consent={c} /></PrintSheet>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function ConsentButtons(props: Omit<Props, "method">) {
  return (
    <>
      <ConsentDialog {...props} method="paper">
        <Button size="sm" variant="outline">
          <Camera /> Upload paper form
        </Button>
      </ConsentDialog>
      <ConsentDialog {...props} method="digital">
        <Button size="sm">
          <KeyRound /> Consent by OTP
        </Button>
      </ConsentDialog>
    </>
  )
}
