"use client"

import type { LucideIcon } from "lucide-react"
import { useSend } from "@/components/auth/step"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

/** For Mantine lists and pickers inside a dialog. */
export const inDialog = { withinPortal: false, shadow: "md" as const }

/** A form in a dialog. Render only while open, so every form starts fresh. */
export function FormDialog({ icon: Icon, title, description, problem, submit, canSubmit = !problem, onSubmit, secondary, onClose, className, bodyClassName, children }: { icon: LucideIcon; title: string; description: string; /** Why the form cannot be saved yet. */ problem?: string; submit: string; /** Set when the note beside the buttons is not a problem. */ canSubmit?: boolean; /** The dialog shows the message when it fails. */ onSubmit: () => void | Promise<void>; /** Another way to save, shown before the main button. */ secondary?: { label: string; onClick: () => void }; onClose: () => void; className?: string; bodyClassName?: string; children: React.ReactNode }) {
  const { busy, problem: failed, send } = useSend()
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-2xl", className)}
        onOpenAutoFocus={(e) => {
          // Focusing the first field can drop its list over the form.
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">{title}</DialogTitle>
            <DialogDescription className="text-xs">{description}</DialogDescription>
          </div>
        </header>
        <div className={cn("min-h-0 flex-1 space-y-4 overflow-y-auto p-5", bodyClassName)}>{children}</div>
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <p className={cn("mr-auto max-w-sm text-xs", failed ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
            {failed || problem}
          </p>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          {secondary && (
            <Button variant="outline" disabled={!!problem} onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          )}
          <Button disabled={!canSubmit || busy} onClick={() => send(async () => onSubmit())}>
            {submit}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

/** A part of a long form, with a name. */
export function FormSection({ icon: Icon, title, hint, children }: { icon: LucideIcon; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <header className="flex items-center gap-2.5">
        <Icon className="size-4 shrink-0 text-primary" aria-hidden />
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="min-w-0 truncate text-xs text-muted-foreground">{hint}</p>}
      </header>
      {children}
    </section>
  )
}
