"use client"

import { useState } from "react"
import { TextInput } from "@mantine/core"
import { KeyRound, Plus } from "lucide-react"
import { toast } from "sonner"
import { AccessMatrix } from "@/components/modules/user-management/access-matrix"
import { newId, useClinicSetup } from "@/components/use-clinic-setup"
import { saveRole, setupOf, useClinicUsers } from "@/components/use-clinic-users"
import { BigButton, OneScreen, Pane, SaveBar, useDrafts } from "@/components/workbench"
import { everyArea, type UserRole } from "@/lib/user-access"
import { cn } from "@/lib/utils"

/** Ready-made access for users. A change here reaches every user with the role. */
export function UserRolesModule() {
  const store = useClinicUsers()
  const { staff } = useClinicSetup()
  const drafts = useDrafts<UserRole>(store.roles)
  const [picked, setPicked] = useState(store.roles[0].id)
  const role = drafts.list.find((r) => r.id === picked) ?? drafts.list[0]
  const isNew = !store.roles.some((r) => r.id === role.id)
  const usedBy = (id: string) => staff.filter((s) => s.role === "user" && setupOf(s, store).roleId === id)
  const users = usedBy(role.id)
  const name = role.name.trim()
  const problem = !name ? "Enter a name for the role" : store.roles.some((r) => r.id !== role.id && r.name.toLowerCase() === name.toLowerCase()) ? "This name is already used" : ""

  return (
    <OneScreen title="User roles">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-60 text-[13px] text-muted-foreground">Give a role to each user under Users. A change here reaches everyone with the role.</p>
        <BigButton
          main
          icon={Plus}
          onClick={() => {
            const id = newId("MR")
            drafts.edit({ id, name: "", hint: "", levels: everyArea("none") })
            setPicked(id)
          }}
        >
          Add role
        </BigButton>
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[18rem_1fr]">
        <ul aria-label="Roles" className="min-h-0 space-y-1 overflow-y-auto rounded-2xl border bg-card p-2 shadow-xs">
          {drafts.list.map((r) => {
            const n = usedBy(r.id).length
            return (
              <li key={r.id}>
                <button type="button" aria-current={r.id === role.id || undefined} onClick={() => setPicked(r.id)} className={cn("w-full rounded-xl border border-transparent px-3 py-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", r.id === role.id && "border-primary/40 bg-primary/10 hover:bg-primary/10")}>
                  <span className="block truncate font-medium">
                    {r.name || "New role"}
                    {drafts.isDirty(r.id) && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="ml-1.5 inline-block size-2 rounded-full bg-amber-500" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{n === 1 ? "1 user" : `${n} users`}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <Pane
          icon={KeyRound}
          title={role.name || "New role"}
          note={users.length ? `Used by ${users.map((u) => u.name).join(", ")}` : "Nobody has this role yet"}
          bodyClassName="space-y-4"
          footer={
            <SaveBar
              dirty={drafts.isDirty(role.id)}
              problem={problem}
              idle="Saved"
              onDiscard={() => {
                drafts.drop(role.id)
                if (isNew) setPicked(store.roles[0].id)
              }}
              onSave={() => {
                saveRole({ ...role, name, hint: role.hint.trim() })
                drafts.drop(role.id)
                toast.success(`${name} saved`, { description: users.length ? `Changed for ${users.length === 1 ? users[0].name : `${users.length} users`}` : undefined })
              }}
            />
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput label="Name" required placeholder="e.g. Zone accounts" value={role.name} onChange={(e) => drafts.edit({ ...role, name: e.currentTarget.value })} />
            <TextInput label="Note" placeholder="Who this role is for" value={role.hint} onChange={(e) => drafts.edit({ ...role, hint: e.currentTarget.value })} />
          </div>
          <AccessMatrix value={role.levels} onChange={(levels) => drafts.edit({ ...role, levels })} />
        </Pane>
      </div>
    </OneScreen>
  )
}
