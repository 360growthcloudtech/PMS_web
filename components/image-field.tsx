"use client"

import { useRef, useState } from "react"
import { ImagePlus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { readPhoto } from "@/lib/photo"
import { cn } from "@/lib/utils"

const MAX_PHOTO_MB = 15

/** A chosen file as a small picture to show and upload. Says why when it cannot be used, and gives null. */
export async function pickPhoto(file: File) {
  if (file.size > MAX_PHOTO_MB * 1_048_576) {
    toast.error(`${file.name} is too big`, { description: `Use one up to ${MAX_PHOTO_MB} MB.` })
    return null
  }
  return readPhoto(file).catch(() => {
    toast.error(`${file.name} is not a picture`, { description: "Use a PNG, JPG or WebP file." })
    return null
  })
}

/** One image, or none. `value` is an address to show it from. */
export function ImageField({ label, hint, value, whole, onChange }: { label: string; hint: string; value?: string; /** Shows all of it, such as a logo, instead of filling the square. */ whole?: boolean; onChange: (src?: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (file?: File) => {
    if (!file) return
    setBusy(true)
    const src = await pickPhoto(file)
    if (src) onChange(src)
    setBusy(false)
  }
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div
        className="flex items-center gap-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void pick(e.dataTransfer.files[0])
        }}
      >
        <button type="button" disabled={busy} aria-label={value ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`} onClick={() => input.current?.click()} className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-primary/40 bg-primary/5 text-primary outline-none hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50">
          {/* eslint-disable-next-line @next/next/no-img-element -- may be a photo just chosen */}
          {value ? <img src={value} alt="" className={cn("size-full", whole ? "bg-white object-contain p-1.5" : "object-cover")} /> : <ImagePlus className="size-6" aria-hidden />}
        </button>
        <div className="min-w-0 space-y-2">
          <p className="text-xs text-muted-foreground">{hint}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="text-[13px]!" disabled={busy} onClick={() => input.current?.click()}>
              <Upload /> {busy ? "Reading…" : value ? "Change" : "Upload"}
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" className="text-[13px]! hover:text-destructive" onClick={() => onChange(undefined)}>
                <Trash2 /> Remove
              </Button>
            )}
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label={`${label} file`}
          onChange={(e) => {
            void pick(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </div>
    </div>
  )
}
