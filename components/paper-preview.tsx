"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

const PAGE_PX = (210 / 25.4) * 96

/** An A4 page on screen, shrunk to the width it is given. */
export function PaperPreview({ className, children }: { className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.5)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const watch = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE_PX))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={box} className={cn("w-full overflow-hidden", className)}>
      <div className="min-h-[297mm] w-[210mm] rounded-[2mm] bg-white p-[14mm] text-black shadow-md ring-1 ring-black/10" style={{ zoom: scale }}>
        {children}
      </div>
    </div>
  )
}
