"use client"

import { useEffect, useState } from "react"
import { QRCodeSVG } from "qrcode.react"
import { RefreshCw, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { CheckBranch, CheckSpot, PhonePhoto } from "@/lib/clinic-check"

type Photos = Partial<Record<CheckSpot, PhonePhoto>>
const ASK_EVERY = 2000

/** Shows a code for a phone, waits until it has submitted, and hands over the photos. */
export function PhoneCodeDialog({ branch, spots, onPhotos, onClose }: { branch: CheckBranch; spots: CheckSpot[]; onPhotos: (photos: Photos) => void; onClose: () => void }) {
  const [round, setRound] = useState(0)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take the photos with your phone</DialogTitle>
          <DialogDescription>
            {branch.name} · {spots.length} {spots.length === 1 ? "photo" : "photos"}
          </DialogDescription>
        </DialogHeader>
        {/* Keyed: a new code starts from nothing. */}
        <Code key={round} branch={branch} spots={spots} onPhotos={onPhotos} onAgain={() => setRound((n) => n + 1)} />
      </DialogContent>
    </Dialog>
  )
}

function Code({ branch, spots, onPhotos, onAgain }: { branch: CheckBranch; spots: CheckSpot[]; onPhotos: (photos: Photos) => void; onAgain: () => void }) {
  const [link, setLink] = useState<string>()
  const [step, setStep] = useState<"starting" | "scan" | "opened" | "over">("starting")
  // What was asked when the dialog opened; the page behind it may render again meanwhile.
  const [asked] = useState({ branch, spots })
  const [done] = useState(() => onPhotos)

  useEffect(() => {
    const stop = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function run() {
      const answer = await fetch("/api/clinic-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(asked), signal: stop.signal })
      if (!answer.ok) return setStep("over")
      const { token, key, link } = (await answer.json()) as { token: string; key: string; link: string }
      setLink(link)
      setStep("scan")
      const ask = async () => {
        const state = await fetch(`/api/clinic-check/${token}`, { headers: { "x-key": key }, signal: stop.signal }).catch(() => undefined)
        if (stop.signal.aborted) return
        if (state?.status === 410) return setStep("over")
        if (state?.ok) {
          const { opened, sent, photos } = (await state.json()) as { opened: boolean; sent: boolean; photos?: Photos }
          if (stop.signal.aborted) return
          if (sent && photos) return done(photos)
          if (opened) setStep("opened")
        }
        timer = setTimeout(ask, ASK_EVERY)
      }
      timer = setTimeout(ask, ASK_EVERY)
    }
    run().catch(() => !stop.signal.aborted && setStep("over"))
    return () => {
      stop.abort()
      clearTimeout(timer)
    }
  }, [asked, done])

  if (step === "over")
    return (
      <div className="grid justify-items-center gap-3 py-8 text-center text-sm">
        <p>This code does not work any more.</p>
        <Button onClick={onAgain}>
          <RefreshCw /> New code
        </Button>
      </div>
    )
  if (step === "opened")
    return (
      <div role="status" className="grid justify-items-center gap-3 py-8 text-center">
        <Smartphone className="size-10 text-primary" aria-hidden />
        <p className="font-medium">The phone is connected</p>
        <p className="max-w-xs text-sm text-muted-foreground">Take the photos and press Submit on the phone. They appear here by themselves. Keep this window open.</p>
      </div>
    )
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <div className="grid size-60 place-items-center rounded-2xl border bg-white p-3">{link ? <QRCodeSVG value={link} level="M" marginSize={1} className="size-full" aria-label="Code for your phone" data-link={link} /> : <span className="text-sm text-muted-foreground">Making the code…</span>}</div>
      <ol className="space-y-1 text-left text-sm">
        <li>1. Scan the code with the camera of your phone.</li>
        <li>2. Take the photos. Allow the location; it is written on them.</li>
        <li>3. Press Submit. The photos appear here.</li>
      </ol>
      <p className="text-xs text-muted-foreground">The code works for one phone, for the next 10 minutes.</p>
    </div>
  )
}
