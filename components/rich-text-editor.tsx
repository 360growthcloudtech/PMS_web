"use client"

import { useEffect } from "react"
import { EditorContent, useEditor, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { RICH_TEXT } from "@/components/rich-text-view"
import { cn } from "@/lib/utils"

export type { Editor }

// No buttons: a line that starts with "- " or "1. " becomes a list by itself.
const EXTENSIONS = [StarterKit.configure({ heading: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false })]

/** `html` is only the starting text; give a new `key` to load another. `onActive` tells the page which editor was used last. */
export function RichTextEditor({ label, html, lang, onChange, onActive }: { label: string; html: string; lang?: string; onChange: (html: string) => void; onActive: (editor: Editor | null) => void }) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: html,
    // The page is drawn on the server first.
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": label, "aria-multiline": "true", role: "textbox", class: cn(RICH_TEXT, "min-h-20 px-3 py-2 outline-none"), ...(lang && { lang }) } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    onFocus: ({ editor }) => onActive(editor),
  })
  useEffect(() => () => onActive(null), [onActive])
  return <EditorContent editor={editor} className="min-h-20 rounded-lg border bg-background text-[13px] leading-relaxed focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50" />
}
