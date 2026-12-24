"use client"

import { useRef, useState } from "react"
import { Select, Textarea, TextInput } from "@mantine/core"
import { CalendarCheck, CheckCheck, HeartPulse, type LucideIcon, MessageCircle, MessageSquareText, MessagesSquare, Pill, Pin, Plus, Search, Smartphone, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { removeChatTemplate, saveChatTemplate, useClinicSettings } from "@/components/use-clinic-settings"
import { newId } from "@/components/use-clinic-setup"
import { BigButton, insertAt, OneScreen, Pane, PlaceholderChips, SaveBar, StatStrip, SwitchRow, TONES, useDrafts, type Stat } from "@/components/workbench"
import { CHAT_CATEGORIES, CHAT_PLACEHOLDERS, type ChatTemplate } from "@/lib/chat-templates"
import { ORGANISATION } from "@/lib/data"
import { fillText } from "@/lib/placeholders"
import { cn } from "@/lib/utils"

type Category = ChatTemplate["category"]
const LOOK: Record<Category, { icon: LucideIcon; tone: keyof typeof TONES }> = {
  Appointment: { icon: CalendarCheck, tone: "sky" },
  "After treatment": { icon: HeartPulse, tone: "rose" },
  Medicines: { icon: Pill, tone: "emerald" },
  General: { icon: MessageCircle, tone: "amber" },
}
const SAMPLE = { patient: "Ananya Sharma", doctor: "Dr. Meera Kapoor", treatment: "HydraFacial", date: "14 Oct 2026", time: "11:30 AM", clinic: `${ORGANISATION.name}, Bandra West`, phone: ORGANISATION.supportPhone }

export function ChatTemplatesModule() {
  const { chatTemplates } = useClinicSettings()
  const { list, isDirty, edit, drop } = useDrafts(chatTemplates)
  const [id, setId] = useState<string | undefined>(chatTemplates[0]?.id)
  const [category, setCategory] = useState<"All" | Category>("All")
  const [search, setSearch] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)

  const words = search.trim().toLowerCase()
  const shown = list.filter((t) => (category === "All" || t.category === category) && (!words || `${t.title} ${t.text}`.toLowerCase().includes(words)))
  const current = list.find((t) => t.id === id)
  const pinned = chatTemplates.filter((t) => t.pinned)
  const problem = !current?.title.trim() ? "Give the template a name" : !current.text.trim() ? "Write the message" : ""
  const unknown = current ? [...current.text.matchAll(/\{(\w+)\}/g)].map((m) => m[0]).filter((m) => !CHAT_PLACEHOLDERS.some((p) => `{${p.key}}` === m)) : []

  const add = () => {
    const created: ChatTemplate = { id: newId("CT"), title: "", category: category === "All" ? "General" : category, text: "", pinned: false }
    edit(created)
    setId(created.id)
    setSearch("")
  }
  const remove = (t: ChatTemplate) => {
    drop(t.id)
    setId(list.find((x) => x.id !== t.id)?.id)
    if (!chatTemplates.some((x) => x.id === t.id)) return
    const undo = removeChatTemplate(t.id)
    toast.success(`${t.title} deleted`, { action: { label: "Undo", onClick: undo } })
  }

  const stats: Stat<"All" | Category>[] = [
    { id: "All", label: "All templates", hint: "Every template for the patient chat", icon: MessagesSquare, tone: "blue", value: list.length },
    ...CHAT_CATEGORIES.map((c) => ({ ...LOOK[c], id: c, label: c, hint: `Show only ${c.toLowerCase()} templates`, value: list.filter((t) => t.category === c).length })),
  ]

  return (
    <OneScreen wide title="Chat templates">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Category" stats={stats} value={category} onChange={setCategory} />
        <BigButton main icon={Plus} onClick={add}>
          New template
        </BigButton>
      </div>
      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[17rem_1fr] xl:grid-cols-[19rem_1fr_19rem]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs max-md:max-h-96 md:max-xl:max-h-[34rem]">
          <div className="border-b p-2">
            <TextInput size="sm" aria-label="Search templates" placeholder="Search templates…" leftSection={<Search className="size-4" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {shown.map((t) => {
              const { icon: Icon, tone } = LOOK[t.category]
              return (
                <li key={t.id}>
                  <button type="button" aria-current={t.id === id || undefined} onClick={() => setId(t.id)} className={cn("flex w-full items-center gap-2.5 rounded-xl border border-transparent p-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", t.id === id && "border-primary/40 bg-primary/10 hover:bg-primary/10")}>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONES[tone])}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.title || "New template"}</span>
                      <span className="block truncate text-xs text-muted-foreground">{t.text || "Nothing written yet"}</span>
                    </span>
                    {isDirty(t.id) ? <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="size-2 shrink-0 rounded-full bg-amber-500" /> : t.pinned && <Pin aria-label="Quick reply" className="size-3.5 shrink-0 text-primary" />}
                  </button>
                </li>
              )
            })}
            {!shown.length && <li className="p-6 text-center text-[13px] text-muted-foreground">No templates here.</li>}
          </ul>
        </section>

        {current ? (
          <Pane
            icon={LOOK[current.category].icon}
            tone={LOOK[current.category].tone}
            title={current.title || "New template"}
            note={current.category}
            actions={
              <Button variant="ghost" size="icon-sm" aria-label="Delete this template" onClick={() => remove(current)}>
                <Trash2 />
              </Button>
            }
            bodyClassName="flex flex-col gap-3"
            footer={
              <SaveBar
                dirty={isDirty(current.id)}
                problem={problem}
                idle="Saved. Ready to use in every patient's chat."
                onDiscard={() => drop(current.id)}
                onSave={() => {
                  saveChatTemplate({ ...current, title: current.title.trim(), text: current.text.trim() })
                  drop(current.id)
                  toast.success(`${current.title.trim()} saved`)
                }}
              />
            }
          >
            <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
              <TextInput size="sm" label="Name" description="Only your team sees this" placeholder="e.g. Care at home" maxLength={60} value={current.title} onChange={(e) => edit({ ...current, title: e.currentTarget.value })} />
              <Select size="sm" label="Category" description="Where it is listed" allowDeselect={false} data={[...CHAT_CATEGORIES]} value={current.category} onChange={(v) => v && edit({ ...current, category: v as Category })} />
            </div>
            <Textarea ref={field} size="sm" label="Message" placeholder="Write the message…" autosize minRows={7} maxRows={14} maxLength={2000} value={current.text} onChange={(e) => edit({ ...current, text: e.currentTarget.value })} error={unknown.length ? `${unknown.join(", ")} will not be filled in. Use the buttons below.` : undefined} />
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Fills in by itself for each patient</p>
              <PlaceholderChips items={CHAT_PLACEHOLDERS} onInsert={(token) => edit({ ...current, text: insertAt(field.current, current.text, token) })} />
            </div>
            <div className="mt-auto rounded-xl border px-3 py-2">
              <SwitchRow label="Show as a quick reply" hint="One tap away, right above the message box in the chat" checked={current.pinned} onChange={(on) => edit({ ...current, pinned: on })} />
            </div>
          </Pane>
        ) : (
          <Pane title="No template chosen">
            <p className="p-6 text-center text-[13px] text-muted-foreground">Add a template to start.</p>
          </Pane>
        )}

        <Pane icon={Smartphone} tone="violet" title="On the patient's phone" note="With a sample patient" className="max-xl:md:col-span-2" bodyClassName="flex flex-col p-0">
          <div className="flex min-h-64 flex-1 flex-col justify-end gap-2 bg-linear-to-b from-primary/5 to-primary/15 p-3 text-[13px]">
            <p className="max-w-[85%] self-end rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-primary-foreground">Hello, I have a question.</p>
            <div className="max-w-[90%] self-start">
              <p className="mb-0.5 px-1 text-xs text-muted-foreground">{SAMPLE.doctor}</p>
              <p className="rounded-2xl rounded-bl-sm border bg-card px-3 py-2 break-words whitespace-pre-wrap shadow-xs">{current?.text.trim() ? fillText(current.text, SAMPLE) : "Your message shows here."}</p>
              <p className="mt-0.5 flex items-center gap-1 px-1 text-[11px] text-muted-foreground">
                12:30 PM <CheckCheck className="size-3.5 text-primary" />
              </p>
            </div>
          </div>
          <div className="space-y-1.5 border-t p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MessageSquareText className="size-3.5" /> Quick replies your team sees
            </p>
            <div className="flex flex-wrap gap-1.5">
              {pinned.map((t) => (
                <span key={t.id} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
                  {t.title}
                </span>
              ))}
              {!pinned.length && <span className="text-xs text-muted-foreground">None yet</span>}
            </div>
          </div>
        </Pane>
      </div>
    </OneScreen>
  )
}
