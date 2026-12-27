"use client"

import { useRef, useState } from "react"
import { DatePickerInput } from "@mantine/dates"
import { ArrowLeft, ArrowRight, Bed, Building2, Camera, CameraOff, Check, CheckCheck, ChevronRight, Clock3, ConciergeBell, DoorOpen, Droplets, Hourglass, IdCard, ImageUp, Pill, Send, Sofa, Stethoscope, ThumbsDown, ThumbsUp, TriangleAlert, Wrench, X, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { CameraDialog } from "@/components/camera-dialog"
import { useCurrentUser } from "@/components/current-user"
import { FormDialog } from "@/components/form-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tip } from "@/components/ui/tooltip"
import { addCheckPhoto, markPhoto, markRestGood, sendCheck, useClinicChecks } from "@/components/use-clinic-checks"
import { StatStrip, type Stat } from "@/components/workbench"
import { BAD_REASONS, CHECK_SPOTS, CHECK_STATUS, checkStatus, photosOf, SPOT_IDS, type CheckPhoto, type CheckSpot, type CheckStatus, type ClinicCheck } from "@/lib/clinic-check"
import { inFilter, isSeveral, staffName, TODAY } from "@/lib/data"
import { formatDate, formatTime } from "@/lib/format"
import { readPhoto } from "@/lib/photo"
import { localDay, takenAt } from "@/lib/photo-date"
import type { Branch } from "@/lib/types"
import { cn } from "@/lib/utils"

const MAX_PHOTO_MB = 20
const ICONS: Record<CheckSpot, LucideIcon> = { entrance: DoorOpen, desk: ConciergeBell, waiting: Sofa, deskTeam: IdCard, treatmentTeam: Stethoscope, consultation: Building2, treatment: Bed, tools: Wrench, pharmacy: Pill, washroom: Droplets }
const STATUS_CLASS: Record<CheckStatus, string> = {
  none: "border-rose-600/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  sent: "border-sky-600/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  fix: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  good: "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
}

function StatusBadge({ check }: { check?: ClinicCheck }) {
  const status = checkStatus(check)
  return (
    <Badge variant="outline" className={STATUS_CLASS[status]}>
      {CHECK_STATUS[status].label}
    </Badge>
  )
}

/** The photo, or a drawing for the sample days. */
function Picture({ spot, photo, className }: { spot: CheckSpot; photo: CheckPhoto; className?: string }) {
  const Icon = ICONS[spot]
  return photo.url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a photo just taken
    <img src={photo.url} alt={CHECK_SPOTS[spot].label} className={className} />
  ) : (
    <span role="img" aria-label={`${CHECK_SPOTS[spot].label}, sample photo`} className={cn("grid place-content-center justify-items-center gap-1 bg-linear-to-br from-primary/15 to-primary/5 text-primary", className)}>
      <Icon className="size-[28%] min-h-5 min-w-5" aria-hidden />
      <span className="text-[10px] text-muted-foreground max-sm:sr-only">Sample</span>
    </span>
  )
}

/** Take a photo here, or choose one that is already on the device. */
function AddPhoto({ spot, branchId, again }: { spot: CheckSpot; branchId: string; again: boolean }) {
  const camera = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const [webcam, setWebcam] = useState(false)
  const { label, look } = CHECK_SPOTS[spot]

  const add = async (photo: Blob | undefined, from: CheckPhoto["from"]) => {
    if (!photo) return
    if (photo.size > MAX_PHOTO_MB * 1_048_576) return void toast.error("This photo is too big", { description: `Use one up to ${MAX_PHOTO_MB} MB.` })
    // Only photos of today. A computer's camera gives a picture without a file, so that one is always new.
    const taken = await takenAt(photo)
    const day = taken?.slice(0, 10) ?? (from === "camera" ? localDay(photo instanceof File ? new Date(photo.lastModified) : undefined) : undefined)
    if (!day) return void toast.error("This photo does not say when it was taken", { description: "Photos from WhatsApp and screenshots lose their date. Take a new photo here." })
    if (day !== localDay()) return void toast.error("This photo is not from today", { description: `It was taken on ${formatDate(day)}. Take a new photo.` })
    try {
      addCheckPhoto(branchId, spot, await readPhoto(photo), from, taken?.slice(11))
    } catch {
      toast.error("This file is not a picture", { description: "Use a JPG, PNG or WebP file." })
    }
  }
  const input = (ref: React.RefObject<HTMLInputElement | null>, from: CheckPhoto["from"]) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      capture={from === "camera" ? "environment" : undefined}
      aria-label={from === "camera" ? `Take a photo of ${label}` : `Upload a photo of ${label}`}
      className="hidden"
      onChange={(e) => {
        void add(e.target.files?.[0], from)
        e.target.value = ""
      }}
    />
  )
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {input(camera, "camera")}
      {input(files, "upload")}
      {/* A phone has its own camera app; a computer shows its camera here. */}
      <Button size="sm" variant={again ? "outline" : "default"} className="px-1.5! text-xs!" aria-label={`Take a photo: ${label}`} onClick={() => (window.matchMedia("(pointer: coarse)").matches ? camera.current?.click() : setWebcam(true))}>
        <Camera /> {again ? "Retake" : "Take"}
      </Button>
      <Button size="sm" variant="outline" className="px-1.5! text-xs!" aria-label={`Upload a photo: ${label}`} onClick={() => files.current?.click()}>
        <ImageUp /> Upload
      </Button>
      {webcam && (
        <CameraDialog
          title={label}
          description={look}
          onClose={() => setWebcam(false)}
          onPhoto={(photo) => {
            setWebcam(false)
            void add(photo, "camera")
          }}
        />
      )}
    </div>
  )
}

function BadDialog({ spot, onSave, onClose }: { spot: CheckSpot; onSave: (note: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState("")
  const [more, setMore] = useState("")
  return (
    <FormDialog icon={ThumbsDown} title={`${CHECK_SPOTS[spot].label}: not good`} description="The branch sees this and sends a new photo" submit="Save" problem={reason || more.trim() ? undefined : "Say what is wrong"} onSubmit={() => onSave([reason, more.trim()].filter(Boolean).join(". "))} onClose={onClose} className="sm:max-w-md">
      <div role="group" aria-label="What is wrong" className="flex flex-wrap gap-1.5">
        {BAD_REASONS.map((r) => (
          <Button key={r} size="sm" variant={r === reason ? "default" : "outline"} aria-pressed={r === reason} onClick={() => setReason(r === reason ? "" : r)}>
            {r}
          </Button>
        ))}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="check-note">Note for the branch</Label>
        <Textarea id="check-note" rows={3} maxLength={200} value={more} onChange={(e) => setMore(e.target.value)} placeholder="What should they do?" />
      </div>
    </FormDialog>
  )
}

function MarkButtons({ photo, label, onGood, onBad }: { photo: CheckPhoto; label: string; onGood: () => void; onBad: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <Button size="sm" variant="outline" aria-pressed={photo.mark === "good"} aria-label={`Good: ${label}`} className={cn("px-1.5! text-xs!", photo.mark === "good" ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-600 hover:text-white" : "border-emerald-600/40 text-emerald-700 dark:text-emerald-400")} onClick={onGood}>
        <ThumbsUp /> Good
      </Button>
      <Button size="sm" variant="outline" aria-pressed={photo.mark === "bad"} aria-label={`Not good: ${label}`} className={cn("px-1.5! text-xs!", photo.mark === "bad" ? "border-rose-600 bg-rose-600 text-white hover:bg-rose-600 hover:text-white" : "border-rose-600/40 text-rose-700 dark:text-rose-400")} onClick={onBad}>
        <ThumbsDown /> Not good
      </Button>
    </div>
  )
}

/** One photo large, with the ones before and after it. */
function Viewer({ check, spot, canMark, onSpot, onBad, onClose }: { check: ClinicCheck; spot: CheckSpot; canMark: boolean; onSpot: (spot: CheckSpot) => void; onBad: () => void; onClose: () => void }) {
  const list = SPOT_IDS.filter((id) => check.photos[id])
  const at = list.indexOf(spot)
  const photo = check.photos[spot]!
  const go = (step: number) => onSpot(list[(at + step + list.length) % list.length])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 sm:max-w-3xl"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1)
          if (e.key === "ArrowLeft") go(-1)
        }}
      >
        <div className="pr-8">
          <DialogTitle>
            {CHECK_SPOTS[spot].label} <span className="font-normal text-muted-foreground tabular-nums">{at + 1} of {list.length}</span>
          </DialogTitle>
          <DialogDescription>{CHECK_SPOTS[spot].look}</DialogDescription>
        </div>
        <Picture spot={spot} photo={photo} className="aspect-4/3 min-h-0 w-full rounded-xl bg-muted object-contain" />
        <p className="text-xs text-muted-foreground">
          {photo.from === "camera" ? "Taken here" : "Uploaded, taken"} at {formatTime(photo.time)} by {staffName(photo.byId)}
          {photo.note && <span className="mt-1 block font-medium text-foreground">{photo.mark ? "Note" : "Before"}: {photo.note}</span>}
        </p>
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="icon" aria-label="Photo before" onClick={() => go(-1)}>
            <ArrowLeft />
          </Button>
          {canMark && <MarkButtons photo={photo} label={CHECK_SPOTS[spot].label} onGood={() => { markPhoto(check, spot, "good"); go(1) }} onBad={onBad} />}
          <Button variant="outline" size="icon" aria-label="Next photo" onClick={() => go(1)}>
            <ArrowRight />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function SpotCard({ spot, at, check, branchId, canAdd, canMark, onOpen, onBad }: { spot: CheckSpot; at: number; check?: ClinicCheck; branchId: string; canAdd: boolean; canMark: boolean; onOpen: () => void; onBad: () => void }) {
  const { label, look } = CHECK_SPOTS[spot]
  const photo = check?.photos[spot]
  // Once sent, only a photo that is not good is taken again.
  const add = canAdd && (!check?.sent || photo?.mark === "bad")
  return (
    <li className={cn("flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs", photo?.mark === "bad" && "border-rose-500/60")}>
      <div className="relative aspect-4/3 bg-muted">
        {photo ? (
          <button type="button" aria-label={`Open the photo of ${label}`} onClick={onOpen} className="size-full outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset">
            <Picture spot={spot} photo={photo} className="size-full object-cover" />
          </button>
        ) : (
          <span className="grid size-full place-content-center justify-items-center gap-1 text-muted-foreground">
            <CameraOff className="size-6" aria-hidden />
            <span className="text-xs">No photo</span>
          </span>
        )}
        {photo && (
          <Tip label={photo.from === "camera" ? "Taken with the camera on this page" : "Uploaded, taken today at this time"}>
            <span className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
              {photo.from === "camera" ? <Camera className="size-3" aria-label="Taken" /> : <ImageUp className="size-3" aria-label="Uploaded" />}
              {formatTime(photo.time)}
            </span>
          </Tip>
        )}
        {photo?.mark && (
          <span className={cn("absolute bottom-2 left-2 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white", photo.mark === "good" ? "bg-emerald-600" : "bg-rose-600")}>
            {photo.mark === "good" ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
            {photo.mark === "good" ? "Good" : "Not good"}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-2.5">
        <div className="flex-1">
          <h3 className="text-[13px] font-semibold">
            <span className="text-muted-foreground tabular-nums">{at}.</span> {label}
          </h3>
          <p className="text-xs text-muted-foreground">{look}</p>
          {photo?.note && <p className={cn("mt-1 text-xs font-medium", photo.mark === "bad" ? "text-rose-700 dark:text-rose-400" : "text-muted-foreground")}>{photo.mark === "bad" ? photo.note : `Before: ${photo.note}`}</p>}
        </div>
        {add && <AddPhoto spot={spot} branchId={branchId} again={!!photo} />}
        {canMark && photo && <MarkButtons photo={photo} label={label} onGood={() => check && markPhoto(check, spot, "good")} onBad={onBad} />}
      </div>
    </li>
  )
}

/** All ten photos of one branch on one day. */
function BranchCheck({ branch, date, check, canSend, canCheck, onBack }: { branch: Branch; date: string; check?: ClinicCheck; canSend: boolean; canCheck: boolean; onBack?: () => void }) {
  const [open, setOpen] = useState<CheckSpot | null>(null)
  const [bad, setBad] = useState<CheckSpot | null>(null)
  const status = checkStatus(check)
  const have = photosOf(check)
  const left = SPOT_IDS.length - have
  const canAdd = canSend && date === TODAY
  const canMark = canCheck && !!check?.sent
  const toMark = SPOT_IDS.filter((id) => check?.photos[id] && !check.photos[id]!.mark).length

  return (
    <section aria-label={branch.name} className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card p-3 shadow-xs">
        {onBack && (
          <Button variant="outline" size="icon-sm" aria-label="Back to all branches" onClick={onBack}>
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            {branch.name} <StatusBadge check={check} />
          </h2>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {check?.sent ? `Sent at ${formatTime(check.sent.time)} by ${staffName(check.sent.byId)}` : date === TODAY ? (left ? `${have} of ${SPOT_IDS.length} photos. All ${SPOT_IDS.length} are needed before you can send.` : "All photos are there. Send them now.") : "No photos were sent on this day"}
            {check?.checkedById && ` · Checked by ${staffName(check.checkedById)}`}
          </p>
        </div>
        {canAdd && !check?.sent && (
          <Button
            disabled={left > 0}
            onClick={() => {
              sendCheck(branch.id)
              toast.success("Photos sent", { description: "The people in charge can check them now." })
            }}
          >
            <Send /> {left ? `${left} ${left === 1 ? "photo" : "photos"} left` : "Send photos"}
          </Button>
        )}
        {canMark && toMark > 0 && (
          <Button variant="outline" className="border-emerald-600/40 text-emerald-700 dark:text-emerald-400" onClick={() => markRestGood(check!)}>
            <CheckCheck /> {toMark === SPOT_IDS.length ? "All good" : `Other ${toMark} good`}
          </Button>
        )}
      </div>
      {canAdd && !check?.sent && (
        <>
          <div role="progressbar" aria-label="Photos" aria-valuemin={0} aria-valuemax={SPOT_IDS.length} aria-valuenow={have} className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${(have / SPOT_IDS.length) * 100}%` }} />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <TriangleAlert className="size-3.5 shrink-0 text-amber-600" aria-hidden /> Only photos taken today. No patient and no patient file may be in a photo.
          </p>
        </>
      )}
      {status === "fix" && canAdd && (
        <p role="status" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[13px]">
          Put right what is marked &quot;Not good&quot; and take that photo again.
        </p>
      )}
      <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {SPOT_IDS.map((id, i) => (
          <SpotCard key={id} spot={id} at={i + 1} check={check} branchId={branch.id} canAdd={canAdd} canMark={canMark} onOpen={() => setOpen(id)} onBad={() => setBad(id)} />
        ))}
      </ol>
      {check && open && !bad && check.photos[open] && <Viewer check={check} spot={open} canMark={canMark} onSpot={setOpen} onBad={() => setBad(open)} onClose={() => setOpen(null)} />}
      {check && bad && (
        <BadDialog
          spot={bad}
          onClose={() => setBad(null)}
          onSave={(note) => {
            markPhoto(check, bad, "bad", note)
            setBad(null)
          }}
        />
      )}
    </section>
  )
}

type View = "all" | CheckStatus

function BranchList({ rows, onOpen }: { rows: { branch: Branch; check?: ClinicCheck }[]; onOpen: (id: string) => void }) {
  if (!rows.length) return <p className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">No branch here on this day.</p>
  return (
    <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
      {rows.map(({ branch, check }) => {
        const notGood = SPOT_IDS.filter((id) => check?.photos[id]?.mark === "bad")
        return (
          <li key={branch.id}>
            <button type="button" onClick={() => onOpen(branch.id)} className="group w-full space-y-3 rounded-2xl border bg-card p-3 text-left shadow-xs transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{branch.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {branch.city} · {branch.inCharge}
                  </span>
                </span>
                <StatusBadge check={check} />
                <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary" aria-hidden />
              </span>
              <span className="grid grid-cols-5 gap-1.5">
                {SPOT_IDS.map((id) => {
                  const photo = check?.photos[id]
                  return (
                    <span key={id} className={cn("grid aspect-4/3 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground/60", photo?.mark === "bad" && "ring-2 ring-rose-500")}>
                      {photo ? <Picture spot={id} photo={photo} className="size-full object-cover [&>span]:sr-only" /> : <CameraOff className="size-4" aria-hidden />}
                    </span>
                  )
                })}
              </span>
              <span className="block text-xs text-muted-foreground">
                {!check?.sent ? `${photosOf(check)} of ${SPOT_IDS.length} photos` : notGood.length ? `Not good: ${notGood.map((id) => CHECK_SPOTS[id].label).join(", ")}` : `Sent at ${formatTime(check.sent.time)} by ${staffName(check.sent.byId)}`}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function ClinicCheckModule() {
  const { branch: filter, branchList } = useBranch()
  const user = useCurrentUser()
  const checks = useClinicChecks()
  const [date, setDate] = useState(TODAY)
  const [view, setView] = useState<View>("all")
  const [picked, setPicked] = useState<string | null>(null)

  // Whoever looks after branches checks the photos; everyone who works there may send them.
  const canCheck = user.levels ? user.levels.checks === "edit" : user.role === "super_admin" || user.role === "admin"
  const canSend = !user.levels || user.levels.checks === "edit"

  const rows = branchList.filter((b) => b.status === "Active" && inFilter(b.id, filter)).map((branch) => ({ branch, check: checks.find((c) => c.branchId === branch.id && c.date === date) }))
  const several = isSeveral(filter)
  const chosen = several ? rows.find((r) => r.branch.id === picked) : rows[0]
  const count = (status: CheckStatus) => rows.filter((r) => checkStatus(r.check) === status).length
  const stats: Stat<View>[] = [
    { id: "all", label: "Branches", hint: "Every branch you look after", icon: Building2, tone: "blue", value: rows.length },
    { id: "none", label: CHECK_STATUS.none.label, hint: CHECK_STATUS.none.hint, icon: Clock3, tone: "rose", value: count("none") },
    { id: "sent", label: CHECK_STATUS.sent.label, hint: CHECK_STATUS.sent.hint, icon: Hourglass, tone: "sky", value: count("sent") },
    { id: "fix", label: CHECK_STATUS.fix.label, hint: CHECK_STATUS.fix.hint, icon: TriangleAlert, tone: "amber", value: count("fix") },
    { id: "good", label: CHECK_STATUS.good.label, hint: CHECK_STATUS.good.hint, icon: CheckCheck, tone: "emerald", value: count("good") },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-3 md:-my-2">
      <h1 className="sr-only">Clinic check</h1>
      <div className="flex flex-wrap items-center gap-3">
        {several && !chosen ? <StatStrip label="Show" stats={stats} value={view} onChange={setView} /> : <p className="min-w-0 flex-1 text-[13px] text-muted-foreground">{SPOT_IDS.length} photos a day: uniform, cleaning and front desk</p>}
        <DatePickerInput size="sm" className="w-40" aria-label="Day" valueFormat="DD MMM YYYY" maxDate={TODAY} defaultDate={TODAY} value={date} onChange={(d) => d && setDate(d)} />
      </div>
      {!rows.length ? (
        <p className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">The check starts when the branch is active.</p>
      ) : chosen ? (
        <BranchCheck key={`${chosen.branch.id} ${date}`} branch={chosen.branch} date={date} check={chosen.check} canSend={canSend} canCheck={canCheck} onBack={several ? () => setPicked(null) : undefined} />
      ) : (
        <>
          <h2 className="text-sm font-semibold">{date === TODAY ? "Today" : formatDate(date)}</h2>
          <BranchList rows={rows.filter((r) => view === "all" || checkStatus(r.check) === view)} onOpen={setPicked} />
        </>
      )}
    </div>
  )
}
