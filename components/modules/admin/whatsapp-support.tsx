"use client"

import { Select, Textarea } from "@mantine/core"
import { CircleCheck, Clock, LifeBuoy, MessagesSquare, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { sendSupportQuery, useClinicSettings } from "@/components/use-clinic-settings"
import { newId } from "@/components/use-clinic-setup"
import { Pane } from "@/components/workbench"
import { NOW_TIME, TODAY } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { NEW_TEMPLATE, SUPPORT_TOPICS } from "@/lib/whatsapp"

export interface QueryDraft {
  topic: string
  message: string
}
export const EMPTY_QUERY: QueryDraft = { topic: NEW_TEMPLATE, message: "" }

/** Where the clinic writes to the software owner, for example when it needs another template. */
export function Support({ draft, onChange }: { draft: QueryDraft; onChange: (d: QueryDraft) => void }) {
  const { supportQueries } = useClinicSettings()
  const message = draft.message.trim()
  const send = () => {
    sendSupportQuery({ id: newId("SQ"), topic: draft.topic, message, sentAt: `${TODAY} ${NOW_TIME}` })
    onChange(EMPTY_QUERY)
    toast.success("Query sent to support", { description: "The answer will show on this page." })
  }

  return (
    <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">
      <Pane
        icon={LifeBuoy}
        tone="violet"
        title="Write to support"
        note="Need a new template or have a problem? Tell us."
        bodyClassName="flex flex-col gap-3"
        footer={
          <>
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">Please do not write patient details here.</p>
            <Button size="sm" className="text-[13px]!" disabled={!message} onClick={send}>
              <Send /> Send query
            </Button>
          </>
        }
      >
        <Select size="sm" label="What is it about?" allowDeselect={false} data={SUPPORT_TOPICS} value={draft.topic} onChange={(topic) => topic && onChange({ ...draft, topic })} />
        <Textarea
          size="sm"
          label="Your query"
          placeholder={draft.topic === NEW_TEMPLATE ? "Tell us what the message should say, when it should go out and in which language." : "Tell us what you need."}
          maxLength={1000}
          className="flex min-h-48 flex-1 flex-col"
          classNames={{ wrapper: "flex-1", input: "h-full!" }}
          value={draft.message}
          onChange={(e) => onChange({ ...draft, message: e.currentTarget.value })}
        />
      </Pane>

      <Pane icon={MessagesSquare} title="Your queries" note="Newest first" bodyClassName="space-y-3">
        {supportQueries.toReversed().map((q) => (
          <article key={q.id} className="rounded-xl border p-3 text-[13px]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-medium">{q.topic}</h3>
                <p className="text-xs text-muted-foreground">
                  {formatDate(q.sentAt.slice(0, 10))}, {q.sentAt.slice(11)}
                </p>
              </div>
              {q.reply ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <CircleCheck className="size-3.5" /> Answered
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-700">
                  <Clock className="size-3.5" /> Waiting
                </span>
              )}
            </div>
            <p className="mt-2 break-words whitespace-pre-wrap">{q.message}</p>
            {q.reply && (
              <div className="mt-2 rounded-lg bg-muted/60 px-3 py-2">
                <p className="text-xs font-medium text-muted-foreground">Support team</p>
                <p>{q.reply}</p>
              </div>
            )}
          </article>
        ))}
      </Pane>
    </div>
  )
}
