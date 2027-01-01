"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ApiError } from "@/lib/api/client"

/** Saves something and says what went wrong, if anything. */
export function useSaving() {
  const [busy, setBusy] = useState(false)
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}
