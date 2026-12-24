import { cn } from "@/lib/utils"

/** Tailwind resets lists and paragraph gaps; text from the editor needs them back. */
export const RICH_TEXT = "break-words [&_li>p]:my-0 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-0 [&_p:empty]:h-[1lh] [&_p+p]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5"

/**
 * Text written in `RichTextEditor`. The editor only lets its own formatting through, so
 * its HTML is safe to show; anything from a server must be cleaned before it gets here.
 */
export function RichTextView({ html, className }: { html: string; className?: string }) {
  return <div className={cn(RICH_TEXT, className)} dangerouslySetInnerHTML={{ __html: html }} />
}
