"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Digits } from "@/components/auth/digits"
import { SendAgain } from "@/components/auth/email-code"
import { Step, TextField, useSend } from "@/components/auth/step"
import { api } from "@/lib/api/client"
import type { CodeSent } from "@/lib/api/clinic"
import { CODE_LENGTH, isEmail, MIN_PASSWORD } from "@/lib/login-rules"

/** A new password with a code by email. Also for the first password of a new person. */
export function ForgotPassword({ email: first, onDone }: { email: string; onDone: (email: string) => void }) {
  const [email, setEmail] = useState(first)
  const [sent, setSent] = useState<CodeSent>()
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [wrong, setWrong] = useState<{ at: "email" | "code" | "password"; text: string } | null>(null)
  const { busy, problem, setProblem, send } = useSend()
  const at = (field: string) => (wrong?.at === field ? wrong.text : undefined)
  const clear = () => {
    setWrong(null)
    setProblem("")
  }
  const ask = async () => setSent(await api.login.forgot({ forgotRequest: { email: email.trim() } }))

  if (!sent) {
    return (
      <Step
        title="Set a new password"
        hint="Also for your first password. We send a code to your email."
        busy={busy}
        submit="Send the code"
        onSubmit={() => (isEmail(email) ? void send(ask) : setWrong({ at: "email", text: "Enter your email" }))}
      >
        <TextField
          id="forgot-email"
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          value={email}
          problem={at("email") || problem}
          onChange={(e) => {
            setEmail(e.target.value)
            clear()
          }}
        />
      </Step>
    )
  }

  const save = () => {
    if (code.length < CODE_LENGTH) return setWrong({ at: "code", text: `Enter all ${CODE_LENGTH} digits` })
    if (password.trim().length < MIN_PASSWORD) return setWrong({ at: "password", text: `Use at least ${MIN_PASSWORD} characters` })
    void send(
      async () => {
        await api.login.setForgotten({ newPasswordRequest: { codeId: sent.codeId, code, newPassword: password } })
        toast.success("Your new password is saved. Sign in with it")
        onDone(email.trim())
      },
      (error) => {
        if (error.code !== "wrong_code") return false
        setCode("")
        setWrong({ at: "code", text: error.message })
        return true
      }
    )
  }
  return (
    <Step
      title="Check your email"
      // The backend does not say whether the email is known, so neither does this.
      hint={`If ${sent.sentTo} belongs to someone here, a code is on its way.`}
      busy={busy}
      submit="Save password"
      onSubmit={save}
      more={<SendAgain onSend={ask} />}
    >
      <Digits
        id="forgot-code"
        label="Code"
        length={CODE_LENGTH}
        value={code}
        autoFocus
        problem={at("code")}
        onChange={(next) => {
          setCode(next)
          if (next) clear()
        }}
        onComplete={() => document.getElementById("new-password")?.focus()}
      />
      <TextField
        id="new-password"
        label={`New password, at least ${MIN_PASSWORD} characters`}
        type="password"
        autoComplete="new-password"
        maxLength={128}
        value={password}
        problem={at("password") || problem}
        onChange={(e) => {
          setPassword(e.target.value)
          clear()
        }}
      />
    </Step>
  )
}
