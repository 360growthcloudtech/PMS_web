"use client"

import { TextInput } from "@mantine/core"
import { isAbroad, typedPhone } from "@/lib/phone"

/** Takes ten digits and no more, with +91 in front. */
export function PhoneInput({ label, value, error, size, className, onChange, onBlur }: { label: string; value: string; error?: string; size?: "sm"; className?: string; onChange: (value: string) => void; onBlur?: () => void }) {
  return (
    <TextInput
      className={className}
      size={size}
      label={label}
      type="tel"
      inputMode="numeric"
      placeholder="9876543210"
      leftSection={isAbroad(value) ? undefined : <span className="text-xs text-foreground">+91</span>}
      leftSectionWidth={40}
      value={value}
      error={error}
      onChange={(e) => onChange(typedPhone(e.currentTarget.value))}
      onBlur={onBlur}
    />
  )
}
