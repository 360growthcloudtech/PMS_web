"use client"

import { useEffect, useRef } from "react"
import { BillPaper } from "@/components/bill-paper"
import { PrintSheet } from "@/components/print-sheet"
import { useClinicSettings } from "@/components/use-clinic-settings"
import type { Invoice } from "@/lib/types"

/** Opens the print window for a bill as soon as it is mounted. */
export function PrintBill({ invoice, onDone }: { invoice: Invoice; onDone: () => void }) {
  const { bill } = useClinicSettings()
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  useEffect(() => {
    let live = true
    const finish = () => done.current()
    const logos = [...document.querySelectorAll<HTMLImageElement>("[data-print-sheet] img")].map((i) => i.decode())
    // Without the wait the first print can come out without the logo.
    void Promise.race([Promise.allSettled(logos), new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (!live) return
      window.addEventListener("afterprint", finish, { once: true })
      window.print()
    })
    return () => {
      live = false
      window.removeEventListener("afterprint", finish)
    }
  }, [])
  return (
    <PrintSheet>
      <BillPaper invoice={invoice} template={bill} />
    </PrintSheet>
  )
}
