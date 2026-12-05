"use client"

import { useBranch } from "@/components/branch-context"
import { LiveBoard } from "@/components/live-board"
import { PageHeader } from "@/components/page-header"
import { branchName, NOW_TIME } from "@/lib/data"
import { formatTime } from "@/lib/format"

export function LiveStatusModule({ base }: { base: string }) {
  const { branch } = useBranch()

  return (
    <>
      <PageHeader
        title="Live status"
        description={`Who has arrived, who is waiting, who is in session and who has finished — ${branch === "all" ? "all branches" : branchName(branch)}, as of ${formatTime(NOW_TIME)}.`}
      />
      <LiveBoard branchId={branch === "all" ? undefined : branch} patientHref={(id) => `${base}/patients/${id}`} />
      <p className="text-xs text-muted-foreground">Tip: click a patient card to move them to the next stage.</p>
    </>
  )
}
