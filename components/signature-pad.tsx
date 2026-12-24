"use client"

import { useEffect, useRef, useState } from "react"
import { Eraser } from "lucide-react"
import { Button } from "@/components/ui/button"

/** The drawing without the empty space around it, so that it stays readable when shown small. */
function inkOnly(canvas: HTMLCanvasElement) {
  const { width, height } = canvas
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, width, height)
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  const out = document.createElement("canvas")
  out.width = Math.max(1, right - left + 1)
  out.height = Math.max(1, bottom - top + 1)
  out.getContext("2d")!.drawImage(canvas, -left, -top)
  return out.toDataURL("image/png")
}

/** Signature drawn with a finger, stylus or mouse, handed over as a PNG after each stroke. */
export function SignaturePad({ onChange }: { onChange?: (image: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [signed, setSigned] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = canvas.offsetWidth * ratio
    canvas.height = canvas.offsetHeight * ratio
    const ctx = canvas.getContext("2d")!
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    // Fixed ink, because the signature is also shown on white paper.
    ctx.strokeStyle = "#0f172a"
  }, [])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const clear = () => {
    const canvas = canvasRef.current!
    canvas.getContext("2d")!.clearRect(0, 0, canvas.width, canvas.height)
    setSigned(false)
    onChange?.(null)
  }

  const lift = () => {
    if (drawing.current && signed) onChange?.(inkOnly(canvasRef.current!))
    drawing.current = false
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="h-40 w-full touch-none rounded-lg border-2 border-dashed bg-white"
          onPointerDown={(e) => {
            drawing.current = true
            const ctx = e.currentTarget.getContext("2d")!
            const { x, y } = point(e)
            ctx.beginPath()
            ctx.moveTo(x, y)
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return
            const ctx = e.currentTarget.getContext("2d")!
            const { x, y } = point(e)
            ctx.lineTo(x, y)
            ctx.stroke()
            if (!signed) setSigned(true)
          }}
          onPointerUp={lift}
          onPointerLeave={lift}
        />
        {!signed && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-500">
            Sign here with finger or stylus
          </span>
        )}
      </div>
      <Button variant="ghost" size="sm" onClick={clear}>
        <Eraser /> Clear
      </Button>
    </div>
  )
}
