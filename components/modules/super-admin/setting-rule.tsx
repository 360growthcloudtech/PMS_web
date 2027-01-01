/** One setting: what it is, what it does now, and how to change it. */
export function Rule({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 first:pt-1">
      <div className="min-w-56 flex-1">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-[13px] text-muted-foreground" aria-live="polite">
          {text}
        </p>
      </div>
      {children}
    </div>
  )
}
