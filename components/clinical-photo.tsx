import { ImageIcon } from "lucide-react"
import type { ClinicalPhoto } from "@/lib/types"
import { formatDate } from "@/lib/format"
import { procedureName } from "@/lib/data"
import { cn } from "@/lib/utils"

export function photoBackground({ label, hue }: ClinicalPhoto) {
  const after = label === "After"
  return `radial-gradient(circle at 50% 40%, oklch(${after ? 0.86 : 0.8} 0.06 ${hue + 30}) 0%, oklch(${after ? 0.74 : 0.66} 0.08 ${hue + 20}) 45%, oklch(0.42 0.05 ${hue}) 100%)`
}

/** Placeholder for a clinical photo — real images would come from object storage. */
export function ClinicalPhotoTile({ photo, className }: { photo: ClinicalPhoto; className?: string }) {
  const after = photo.label === "After"
  return (
    <figure className={cn("group overflow-hidden rounded-xl border bg-card", className)}>
      <div
        className="relative flex aspect-[4/3] items-center justify-center"
        style={{ background: photoBackground(photo) }}
      >
        <ImageIcon className="size-8 text-white/50" />
        <span
          className={cn(
            "absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            after ? "bg-emerald-600 text-white" : "bg-zinc-900/70 text-white"
          )}
        >
          {photo.label}
        </span>
        <span className="absolute right-2 bottom-2 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-white">
          {photo.area}
        </span>
      </div>
      <figcaption className="space-y-0.5 p-2.5">
        <p className="truncate text-xs font-medium">{procedureName(photo.procedureId)}</p>
        <p className="text-[11px] text-muted-foreground">{formatDate(photo.date)}</p>
      </figcaption>
    </figure>
  )
}
