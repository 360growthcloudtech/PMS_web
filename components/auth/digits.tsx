"use client"

import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/** Boxes for a PIN or a code. A PIN shows dots. */
export function Digits({ id, label, length, value, onChange, onComplete, problem, hidden, autoFocus }: {
  id: string
  label: string
  length: number
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  problem?: string
  hidden?: boolean
  autoFocus?: boolean
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <InputOTP
        id={id}
        autoFocus={autoFocus}
        // The browser may fill in a code, but must never offer to keep a PIN.
        autoComplete={hidden ? "off" : "one-time-code"}
        maxLength={length}
        value={value}
        aria-invalid={!!problem}
        aria-describedby={problem ? `${id}-problem` : undefined}
        onChange={onChange}
        onComplete={onComplete}
      >
        <InputOTPGroup className={cn("w-full", hidden ? "gap-3" : "gap-2")}>
          {Array.from({ length }, (_, i) => (
            <InputOTPSlot key={i} index={i} aria-invalid={!!problem} className={cn("h-14 flex-1 rounded-xl border text-2xl first:rounded-l-xl last:rounded-r-xl", hidden && "[-webkit-text-security:disc]")} />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="text-[13px] text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
