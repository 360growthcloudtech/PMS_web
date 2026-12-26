"use client"

import type { LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

/** For Mantine lists and pickers inside a dialog. */
export const inDialog = { withinPortal: false, shadow: "md" as const }

/** A form in a dialog. Render only while open, so every form starts fresh. */
export function FormDialog({ icon: Icon, title, description, problem, submit, canSubmit = !problem, onSubmit, secondary, onClose, className, bodyClassName, children }: { icon: LucideIcon; title: string; description: string; /** Why the form cannot be saved yet. */ problem?: string; submit: string; /** Set when the note beside the buttons is not a problem. */ canSubmit?: boolean; onSubmit: () => void; /** Another way to save, shown before the main button. */ secondary?: { label: string; onClick: () => void }; onClose: () => void; className?: string; bodyClassName?: string; children: React.ReactNode }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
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
          <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
            {problem}
          </p>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {secondary && (
            <Button variant="outline" disabled={!!problem} onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          )}
          <Button disabled={!canSubmit} onClick={onSubmit}>
            {submit}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
