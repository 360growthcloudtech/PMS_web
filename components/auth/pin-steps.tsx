"use client"

import { useState } from "react"
import { Digits } from "@/components/auth/digits"
import { EmailCode } from "@/components/auth/email-code"
import { Step, useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import { api, type ApiError } from "@/lib/api/client"
import type { CodeSent } from "@/lib/api/clinic"
import { isEasyPin, PIN_LENGTH } from "@/lib/login-rules"

/** What is wrong with a new PIN before it is sent. */
export const pinProblem = (pin: string) => (pin.length < PIN_LENGTH ? `Enter ${PIN_LENGTH} digits` : isEasyPin(pin) ? "This PIN is too easy to guess. Choose another one" : "")

function ChoosePin({ isNew, onSave, onFail }: { isNew: boolean; onSave: (pin: string) => Promise<void>; onFail: (error: ApiError) => boolean | void }) {
  const [pin, setPin] = useState("")
  const [again, setAgain] = useState("")
  const [wrong, setWrong] = useState<{ at: "pin" | "again"; text: string } | null>(null)
  const { busy, problem, send } = useSend()
  const fail = (at: "pin" | "again", text: string) => {
    ;(at === "pin" ? setPin : setAgain)("")
    setWrong({ at, text })
    document.getElementById(at === "pin" ? "new-pin" : "pin-again")?.focus()
  }
  const pinIsFine = (value: string) => {
    const text = pinProblem(value)
    if (text) fail("pin", text)
    return !text
  }
  const save = (second = again) => {
    if (!pinIsFine(pin)) return
    if (second !== pin) return fail("again", second ? "The two PINs are not the same" : "Type the PIN once more")
    void send(() => onSave(pin), onFail)
  }
  return (
    <Step title={isNew ? "Choose your PIN" : "Choose a new PIN"} hint="You type it after your password, and to open a locked screen. Do not tell it to anyone." busy={busy} submit="Save PIN" onSubmit={() => save()}>
      <Digits
        id="new-pin"
        label="New PIN"
        length={PIN_LENGTH}
        value={pin}
        hidden
        autoFocus
        problem={wrong?.at === "pin" ? wrong.text : undefined}
        onChange={(next) => {
          setPin(next)
          if (next) setWrong(null)
        }}
        onComplete={(value) => pinIsFine(value) && document.getElementById("pin-again")?.focus()}
      />
      <Digits
        id="pin-again"
        label="The same PIN again"
        length={PIN_LENGTH}
        value={again}
        hidden
        problem={wrong?.at === "again" ? wrong.text : problem}
        onChange={(next) => {
          setAgain(next)
          if (next) setWrong(null)
        }}
        onComplete={save}
      />
    </Step>
  )
}

type Now = { step: "pin" } | { step: "code"; sent: CodeSent; wrong?: string } | { step: "choose"; proof?: { codeId: string; code: string }; sent?: CodeSent }

/** Opens a locked login with the PIN. Whoever has none, or forgot it, chooses one. */
export function PinSteps({ hasPin, title, hint, onOpen, onEnded }: {
  hasPin: boolean
  title: string
  hint: string
  onOpen: () => Promise<void> | void
  /** The backend closed the login, for example after too many wrong PINs. */
  onEnded?: () => void
}) {
  const [now, setNow] = useState<Now>(hasPin ? { step: "pin" } : { step: "choose" })
  const [pin, setPin] = useState("")
  const { busy, problem, setProblem, send } = useSend()
  const ended = (error: ApiError) => {
    if (error.status === 401) onEnded?.()
  }

  if (now.step === "code") {
    return (
      <EmailCode
        key={now.sent.codeId}
        sent={now.sent}
        wrong={now.wrong}
        onSendAgain={async () => setNow({ step: "code", sent: await api.login.forgotPin() })}
        // The backend checks the code together with the new PIN.
        onCode={async (code) => setNow({ step: "choose", proof: { codeId: now.sent.codeId, code }, sent: now.sent })}
      />
    )
  }
  if (now.step === "choose") {
    const { proof, sent } = now
    return (
      <ChoosePin
        isNew={!proof}
        onSave={async (next) => {
          await (proof ? api.login.setForgottenPin({ forgottenPinRequest: { ...proof, pin: next } }) : api.login.chooseFirstPin({ pinRequest: { pin: next } }))
          await onOpen()
        }}
        onFail={(error) => {
          ended(error)
          if (sent && error.code === "wrong_code") setNow({ step: "code", sent, wrong: error.message })
          else if (error.code === "has_pin") setNow({ step: "pin" })
          else return false
          return true
        }}
      />
    )
  }

  const check = (value = pin) => {
    if (value.length < PIN_LENGTH) return setProblem(`Enter your ${PIN_LENGTH}-digit PIN`)
    void send(
      async () => {
        await api.login.unlock({ pinRequest: { pin: value } })
        await onOpen()
      },
      (error) => {
        setPin("")
        ended(error)
      }
    )
  }
  return (
    <Step
      title={title}
      hint={hint}
      busy={busy}
      submit="Continue"
      onSubmit={() => check()}
      more={
        <Button type="button" variant="link" className="h-auto p-0" disabled={busy} onClick={() => send(async () => setNow({ step: "code", sent: await api.login.forgotPin() }), ended)}>
          Forgot your PIN?
        </Button>
      }
    >
      <Digits
        id="pin"
        label={`${PIN_LENGTH}-digit PIN`}
        length={PIN_LENGTH}
        value={pin}
        hidden
        autoFocus
        problem={problem}
        onChange={(next) => {
          setPin(next)
          if (next) setProblem("")
        }}
        onComplete={check}
      />
    </Step>
  )
}
