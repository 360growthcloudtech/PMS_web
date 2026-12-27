"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, CircleCheck, Loader2, MapPin, MapPinOff, Send } from "lucide-react"
import { toast } from "sonner"
import { BrandLogo } from "@/components/brand-logo"
import { Button } from "@/components/ui/button"
import { findPlace, makeCheckPhoto, PhotoProblem } from "@/lib/check-photo"
import { CHECK_SPOTS, SPOT_IDS, type CheckBranch, type CheckSpot, type PhonePhoto } from "@/lib/clinic-check"
import { cn } from "@/lib/utils"

type Photos = Partial<Record<CheckSpot, PhonePhoto>>
interface Job {
  token: string
  /** Made up by this phone, so that only it can go on with the code. */
  phone: string
  branch: CheckBranch
  spots: CheckSpot[]
}

// The camera app may push this page out of memory, so the photos wait in the browser until they are sent.
const KEY = "pms-phone-check"
interface Kept {
  token: string
  phone: string
  photos: Photos
}
function keep(kept: Kept) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(kept))
  } catch {
    // Full or blocked: they are still in this page.
  }
}
function kept(token: string): Kept {
  try {
    const last = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Kept | null
    if (last?.token === token) return last
  } catch {}
  // randomUUID needs https, which a computer in the same Wi-Fi does not have.
  const phone = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")
  // Kept at once: the code belongs to the first phone that opens it, and a reload is still the same phone.
  const fresh = { token, phone, photos: {} }
  keep(fresh)
  return fresh
}

const post = (token: string, body: object) => fetch(`/api/clinic-check/${encodeURIComponent(token)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center gap-2 p-8 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <div className="max-w-xs text-sm text-muted-foreground">{children}</div>
    </div>
  )
}

function Spot({ id, at, photo, branch, onPhoto }: { id: CheckSpot; at: number; photo?: PhonePhoto; branch: CheckBranch; onPhoto: (photo: PhonePhoto) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const { label, look } = CHECK_SPOTS[id]
  async function add(file?: File) {
    if (!file) return
    setBusy(true)
    try {
      onPhoto(await makeCheckPhoto(file, "camera", branch))
    } catch (e) {
      if (!(e instanceof PhotoProblem)) throw e
      toast.error(e.message, { description: e.hint })
    } finally {
      setBusy(false)
    }
  }
  return (
    <li className={cn("overflow-hidden rounded-2xl border bg-card shadow-xs", photo && "border-emerald-600/50")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo just taken */}
      {photo && <img src={photo.url} alt={label} className="max-h-96 w-full bg-muted object-contain" />}
      <div className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">
            <span className="text-muted-foreground tabular-nums">{at}.</span> {label}
          </h2>
          <p className="text-xs text-muted-foreground">{look}</p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label={`Photo of ${label}`}
          className="hidden"
          onChange={(e) => {
            void add(e.target.files?.[0])
            e.target.value = ""
          }}
        />
        <Button size="lg" variant={photo ? "outline" : "default"} disabled={busy} aria-label={photo ? `Retake: ${label}` : `Take: ${label}`} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <Camera />} {photo ? "Retake" : "Take"}
        </Button>
      </div>
    </li>
  )
}

/** The page behind the code of the clinic check: take the photos, then submit them all together. */
export function PhoneCheck() {
  const [job, setJob] = useState<Job | "loading" | "closed">("loading")
  const [photos, setPhotos] = useState<Photos>({})
  const [place, setPlace] = useState<"asking" | "on" | "off">("asking")
  const [sending, setSending] = useState<number>()
  const [done, setDone] = useState(false)

  useEffect(() => {
    let gone = false
    async function open() {
      const token = location.hash.slice(1)
      if (!token) return setJob("closed")
      const { phone, photos: before } = kept(token)
      const answer = await post(token, { step: "open", phone })
      if (gone) return
      if (!answer.ok) return setJob("closed")
      setJob({ token, phone, ...((await answer.json()) as Pick<Job, "branch" | "spots">) })
      setPhotos(before)
      const found = await findPlace()
      if (!gone) setPlace(found ? "on" : "off")
    }
    open().catch(() => !gone && setJob("closed"))
    return () => {
      gone = true
    }
  }, [])

  if (done)
    return (
      <Shell>
        <div role="status" className="grid flex-1 place-content-center justify-items-center gap-3 p-8 text-center">
          <CircleCheck className="size-14 text-emerald-600" aria-hidden />
          <h1 className="text-lg font-semibold">Photos submitted</h1>
          <p className="text-sm text-muted-foreground">They are on the computer now. You can close this page.</p>
        </div>
      </Shell>
    )
  if (job === "loading")
    return (
      <Shell>
        <Message title="Opening…" />
      </Shell>
    )
  if (job === "closed")
    return (
      <Shell>
        <Message title="This code does not work any more">Press &quot;Take with phone&quot; on the computer again and scan the new code.</Message>
      </Shell>
    )

  const have = job.spots.filter((id) => photos[id]).length
  const left = job.spots.length - have

  async function submit({ token, phone, spots }: Job) {
    try {
      for (const [i, spot] of spots.entries()) {
        setSending(i)
        const answer = await post(token, { phone, spot, ...photos[spot] })
        if (answer.status === 410) return setJob("closed")
        if (!answer.ok) throw new Error("not sent")
      }
      if (!(await post(token, { step: "submit", phone })).ok) return setJob("closed")
      sessionStorage.removeItem(KEY)
      setDone(true)
    } catch {
      toast.error("The photos were not sent", { description: "Check the internet and press Submit again. Your photos are still here." })
    } finally {
      setSending(undefined)
    }
  }

  return (
    <Shell>
      <main className="flex-1 space-y-3 p-4 pb-28">
        <div>
          <h1 className="text-lg font-semibold">{job.branch.name}</h1>
          <p className="text-sm text-muted-foreground">
            Take {job.spots.length === 1 ? "this photo" : `these ${job.spots.length} photos`}. No patient and no patient file may be in them.
          </p>
        </div>
        <p role="status" className={cn("flex items-start gap-2 rounded-xl border px-3 py-2 text-[13px]", place === "off" ? "border-amber-600/40 bg-amber-500/10" : "bg-card")}>
          {place === "off" ? <MapPinOff className="mt-0.5 size-4 shrink-0" aria-hidden /> : <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />}
          {place === "asking" ? "Please allow the location." : place === "on" ? "Date, time and location are written on every photo." : job.branch.place ? "The location is off. This branch takes only photos made at the clinic, so allow the location in the settings of your browser." : "The location is off. Allow it in the settings of your browser, or the photos will say \"Location not shared\"."}
        </p>
        <ol className="space-y-3">
          {job.spots.map((id) => (
            <Spot
              key={id}
              id={id}
              at={SPOT_IDS.indexOf(id) + 1}
              photo={photos[id]}
              branch={job.branch}
              onPhoto={(photo) =>
                setPhotos((now) => {
                  const next = { ...now, [id]: photo }
                  keep({ token: job.token, phone: job.phone, photos: next })
                  return next
                })
              }
            />
          ))}
        </ol>
      </main>
      <footer className="fixed inset-x-0 bottom-0 border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button size="lg" className="h-12 w-full text-base!" disabled={left > 0 || sending !== undefined} onClick={() => void submit(job)}>
          {sending !== undefined ? <Loader2 className="animate-spin" /> : <Send />}
          {sending !== undefined ? `Sending ${sending + 1} of ${job.spots.length}…` : left ? `${left} ${left === 1 ? "photo" : "photos"} left` : "Submit"}
        </Button>
      </footer>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="flex justify-center border-b bg-card py-3">
        <BrandLogo className="h-8" priority />
      </header>
      {children}
    </div>
  )
}
