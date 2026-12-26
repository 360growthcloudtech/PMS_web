"use client"

import { useState } from "react"
import { KeyRound, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { closeSession } from "@/components/use-clinic-records"
import { getPatient } from "@/lib/data"
import { DEMO_OTP } from "@/lib/otp"
import type { PatientPackage } from "@/lib/types"
import { cn } from "@/lib/utils"

/** One block per session: used ones are filled, and `next` marks the one about to be used. */
export function SessionBlocks({ used, total, next, className }: { used: number; total: number; next?: boolean; className?: string }) {
  return (
    <div className={cn("flex gap-0.5", className)} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-2 min-w-0 flex-1 rounded-[3px] transition-colors duration-500", i < used ? "bg-primary" : "bg-primary/15", next && i === used && "animate-pulse bg-chart-3")} />
      ))}
    </div>
  )
}

/** Use one session of a package. The patient confirms with a code. */
export function SessionDialog({ pkg, onClose }: { pkg: PatientPackage; onClose: () => void }) {
  const patient = getPatient(pkg.patientId)
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState("")
  const left = pkg.totalSessions - pkg.usedSessions
  const wrong = code.length === 4 && code !== DEMO_OTP
  const problem = !sent ? "Send the code first" : code.length < 4 ? "Enter the 4-digit code" : wrong ? "This code is not right" : ""

  const save = () => {
    closeSession(pkg.id)
    toast.success(`Session ${pkg.usedSessions + 1} of ${pkg.totalSessions} closed`, { description: `${patient?.name} · ${left === 1 ? "package completed" : `${left - 1} left`}` })
    onClose()
  }

  return (
    <FormDialog icon={KeyRound} title="Close a session" description="The patient confirms with a code sent to their mobile" problem={problem} submit="Close session" onSubmit={save} onClose={onClose} className="sm:max-w-md">
      <div className="space-y-3 rounded-xl border bg-muted/40 p-3">
        <div className="flex items-center gap-3">
          {patient && <PatientAvatar patient={patient} />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{patient?.name}</p>
            <p className="text-xs text-muted-foreground">{pkg.name}</p>
          </div>
          <p className="text-right text-xs text-muted-foreground">
            <b className="block text-xl leading-none font-semibold text-foreground tabular-nums">{left}</b> left
          </p>
        </div>
        <SessionBlocks used={pkg.usedSessions} total={pkg.totalSessions} next />
        <p className="text-xs text-muted-foreground">
          This is session {pkg.usedSessions + 1} of {pkg.totalSessions}
        </p>
      </div>
      {!sent ? (
        <Button
          className="w-full"
          variant="outline"
          onClick={() => {
            setSent(true)
            toast.info(`Code sent to ${patient?.phone}`, { description: `Demo code: ${DEMO_OTP}` })
          }}
        >
          <MessageCircle /> Send code to {patient?.phone}
        </Button>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <InputOTP maxLength={4} value={code} onChange={setCode} autoFocus aria-label="4-digit code" aria-invalid={wrong}>
            <InputOTPGroup>
              {[0, 1, 2, 3].map((i) => (
                <InputOTPSlot key={i} index={i} className="size-11 text-lg" />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <p className="text-xs text-muted-foreground">
            Sent to {patient?.phone} · demo code <b className="font-mono font-semibold text-foreground">{DEMO_OTP}</b>
          </p>
        </div>
      )}
    </FormDialog>
  )
}
