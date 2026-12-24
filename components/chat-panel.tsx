"use client"

import { useEffect, useRef, useState } from "react"
import { Check, CheckCheck, MessageSquareText, MessagesSquare, SendHorizontal } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { isSeen, markRead, sendMessage, unreadFor, useChat, type ChatMessage, type ChatSide } from "@/components/use-chat"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { CHAT_CATEGORIES, CHAT_PLACEHOLDERS, chatValues, type ChatTemplate } from "@/lib/chat-templates"
import { getPatient, staffName } from "@/lib/data"
import { fillText } from "@/lib/placeholders"
import { cn } from "@/lib/utils"

const PATIENT_REPLIES = ["I want to change my appointment.", "I have a question about my medicines.", "I have some redness after the session."]

/** Every template from Utility › Chat templates, to search and pick from. */
function TemplatePicker({ templates, onPick }: { templates: ChatTemplate[]; onPick: (t: ChatTemplate) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon" className="size-9" aria-label="Use a chat template">
          <MessageSquareText />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Search templates…" />
          <CommandList>
            <CommandEmpty>No template found.</CommandEmpty>
            {CHAT_CATEGORIES.map((c) => {
              const list = templates.filter((t) => t.category === c)
              return (
                list.length > 0 && (
                  <CommandGroup key={c} heading={c}>
                    {list.map((t) => (
                      <CommandItem
                        key={t.id}
                        value={`${t.title} ${t.id}`}
                        keywords={[t.text]}
                        onSelect={() => {
                          onPick(t)
                          setOpen(false)
                        }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{t.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{t.text}</span>
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" })
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" })

function dayLabel(at: string) {
  const day = new Date(at).toDateString()
  const now = new Date()
  if (day === now.toDateString()) return "Today"
  now.setDate(now.getDate() - 1)
  return day === now.toDateString() ? "Yesterday" : dayFormat.format(new Date(at))
}

function Bubble({ message, side, seen, showName }: { message: ChatMessage; side: ChatSide; seen: boolean; showName: boolean }) {
  const mine = message.from === side
  return (
    <li className={cn("flex max-w-[80%] flex-col gap-0.5 text-[13px]", mine ? "items-end self-end" : "items-start self-start")}>
      {showName && <span className="px-1 text-xs text-muted-foreground">{staffName(message.byId)}</span>}
      <p className={cn("rounded-2xl px-3 py-2 break-words whitespace-pre-wrap [overflow-wrap:anywhere]", mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-card")}>{message.text}</p>
      <span className="flex items-center gap-1 px-1 text-[11px] text-muted-foreground tabular-nums">
        {timeFormat.format(new Date(message.at))}
        {mine && (seen ? <><CheckCheck className="size-3.5 text-primary" aria-hidden /> Seen</> : <><Check className="size-3.5" aria-hidden /> Sent</>)}
      </span>
    </li>
  )
}

/** One patient's conversation with the clinic. Both portals show it, each from its own `side`. */
export function ChatPanel({ patientId, side, authorId, title, note, className }: { patientId: string; side: ChatSide; authorId: string; title: string; note: string; className?: string }) {
  const chat = useChat()
  const { chatTemplates } = useClinicSettings()
  const { appointments } = useAppointments()
  const [text, setText] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const messages = chat?.messages.filter((m) => m.patientId === patientId) ?? []
  const lastUnread = unreadFor(chat, side, patientId).at(-1)?.at

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages.length])

  // Opening the conversation, or coming back to its tab, counts as reading it.
  useEffect(() => {
    if (!lastUnread) return
    const mark = () => document.visibilityState === "visible" && markRead(patientId, side, lastUnread)
    mark()
    document.addEventListener("visibilitychange", mark)
    return () => document.removeEventListener("visibilitychange", mark)
  }, [patientId, side, lastUnread])

  if (!chat) return <Skeleton className={cn("h-[34rem] rounded-xl", className)} />

  const apply = (t: ChatTemplate) => {
    setText(fillText(t.text, chatValues(getPatient(patientId), appointments)))
    // After the list has closed and given its focus back.
    setTimeout(() => field.current?.focus(), 50)
  }
  const quick = side === "patient" ? PATIENT_REPLIES.map((q) => ({ key: q, label: q, pick: () => setText(q) })) : chatTemplates.filter((t) => t.pinned).map((t) => ({ key: t.id, label: t.title, pick: () => apply(t) }))
  // For example a visit date, for a patient with nothing booked.
  const blanks = side === "clinic" ? CHAT_PLACEHOLDERS.filter((p) => text.includes(`{${p.key}}`)) : []

  const send = () => {
    if (!text.trim() || blanks.length) return
    sendMessage({ patientId, from: side, byId: authorId, text: text.trim() })
    setText("")
  }

  return (
    <section aria-label={title} className={cn("flex h-[34rem] max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-xl border bg-card", className)}>
      <header className="flex items-center gap-3 border-b px-3 py-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <MessagesSquare className="size-4.5" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
      </header>

      <ol ref={list} tabIndex={0} aria-label="Messages" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/40 p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        {messages.map((m, i) => {
          const day = dayLabel(m.at)
          const prev = messages[i - 1]
          const newDay = !prev || dayLabel(prev.at) !== day
          return [
            newDay && (
              <li key={day} className="self-center rounded-full border bg-card px-2.5 py-0.5 text-[11px] text-muted-foreground">
                {day}
              </li>
            ),
            <Bubble key={m.id} message={m} side={side} seen={isSeen(chat, m)} showName={m.from === "clinic" && (newDay || prev.byId !== m.byId)} />,
          ]
        })}
        {!messages.length && <li className="m-auto text-center text-[13px] text-muted-foreground">No messages yet. Write the first one below.</li>}
      </ol>

      <form
        className="space-y-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        {!text && (
          <div className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button key={q.key} type="button" onClick={q.pick} className="rounded-full border px-2.5 py-1 text-left text-xs! text-muted-foreground outline-none hover:border-primary/50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50">
                {q.label}
              </button>
            ))}
          </div>
        )}
        {blanks.length > 0 && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
            Fill in {blanks.map((b) => `{${b.key}}`).join(", ")} before sending. This patient has no upcoming visit to take {blanks.length > 1 ? "them" : "it"} from.
          </p>
        )}
        <div className="flex items-end gap-2">
          {side === "clinic" && <TemplatePicker templates={chatTemplates} onPick={apply} />}
          <textarea
            ref={field}
            aria-label="Message"
            placeholder="Type a message…"
            rows={1}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter also confirms a word in Hindi and other input methods.
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              send()
            }}
            className="field-sizing-content max-h-32 min-h-9 flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-[13px] leading-snug outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <Button type="submit" className="h-9" disabled={!text.trim() || blanks.length > 0}>
            <SendHorizontal /> Send
          </Button>
        </div>
      </form>
    </section>
  )
}
