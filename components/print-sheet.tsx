"use client"

import { createPortal } from "react-dom"

const PRINT_CSS = `@media print {
  @page { size: A4 portrait; margin: 14mm; }
  html, body { height: auto !important; min-height: 0 !important; background: #fff !important; }
  body > :not([data-print-sheet]) { display: none !important; }
}`

/**
 * What goes on paper in place of the page while this is mounted. Never shown on screen.
 * Keep one-page sheets under about 220mm tall: Safari keeps extra room for its own header and footer.
 */
export function PrintSheet({ children }: { children: React.ReactNode }) {
  return createPortal(
    <div data-print-sheet aria-hidden className="hidden text-black print:block">
      <style>{PRINT_CSS}</style>
      {children}
    </div>,
    document.body
  )
}
