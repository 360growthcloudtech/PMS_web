"use client"

import { useEffect, useRef, useState } from "react"
import { Camera } from "lucide-react"
import { FormDialog } from "@/components/form-dialog"

/** The camera of a computer. A phone opens its own camera instead. */
export function CameraDialog({ title, description, onPhoto, onClose }: { title: string; description: string; onPhoto: (photo: Blob) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<"starting" | "ready" | "failed">("starting")

  useEffect(() => {
    let stream: MediaStream | undefined
    let closed = false
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } })
        if (closed) return stop()
        video.current!.srcObject = stream
        await video.current!.play()
        setState("ready")
      } catch {
        if (!closed) setState("failed")
      }
    }
    void start()
    return () => {
      closed = true
      stop()
    }
  }, [])

  function take() {
    const from = video.current!
    const canvas = Object.assign(document.createElement("canvas"), { width: from.videoWidth, height: from.videoHeight })
    canvas.getContext("2d")!.drawImage(from, 0, 0)
    canvas.toBlob((photo) => photo && onPhoto(photo), "image/jpeg", 0.9)
  }

  return (
    <FormDialog icon={Camera} title={title} description={description} submit="Take photo" canSubmit={state === "ready"} problem={state === "starting" ? "Starting the camera…" : undefined} onSubmit={take} onClose={onClose}>
      {state === "failed" ? (
        <p role="alert" className="rounded-xl border bg-muted/50 p-8 text-center text-sm">
          The camera did not start. Allow it in the browser, or upload a photo instead.
        </p>
      ) : (
        <video ref={video} muted playsInline className="aspect-video w-full rounded-xl bg-black object-contain" />
      )}
    </FormDialog>
  )
}
