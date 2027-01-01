"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Digits } from "@/components/auth/digits"
import { Step, useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import type { CodeSent } from "@/lib/api/clinic"
import { CODE_LENGTH } from "@/lib/login-rules"

/** Sends the code again. The new one takes the place of the old one. */
export function SendAgain({ onSend }: { onSend: () => Promise<void> }) {
  const { busy, problem, send } = useSend()
  return (
    <div>
      <Button
        type="button"
        variant="link"
        className="h-auto p-0"
        disabled={busy}
        onClick={() =>
          send(async () => {
            await onSend()
            toast.success("A new code is on its way")
          })
        }
      >
        Send a new code
      </Button>
      {problem && <p role="alert" className="mt-1 text-[13px] text-destructive">{problem}</p>}
    </div>
  )
}

/** The code that was sent by email: when the PIN is forgotten, and at the sign-in of the super admin if the backend is set so. */
export function EmailCode({ sent, wrong = "", onSendAgain, onCode }: { sent: CodeSent; wrong?: string; onSendAgain: () => Promise<void>; onCode: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("")
  const { busy, problem, setProblem, send } = useSend()
  const [seen, setSeen] = useState(false)
  const check = (value = code) => {
    if (value.length < CODE_LENGTH) return setProblem(`Enter all ${CODE_LENGTH} digits`)
    setSeen(true)
    void send(
      () => onCode(value),
      () => setCode("")
    )
  }
  return (
    <Step title="Check your email" hint={`We sent a code to ${sent.sentTo}`} busy={busy} submit="Continue" onSubmit={() => check()} more={<SendAgain onSend={onSendAgain} />}>
      <Digits
        id="email-code"
        label="Code"
        length={CODE_LENGTH}
        value={code}
        autoFocus
        problem={problem || (seen ? "" : wrong)}
        onChange={(next) => {
          setCode(next)
          if (next) {
            setProblem("")
            setSeen(true)
          }
        }}
        onComplete={check}
      />
    </Step>
  )
}
