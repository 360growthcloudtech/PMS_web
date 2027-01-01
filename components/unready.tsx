"use client"

import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { OneScreen } from "@/components/workbench"

/** What a page shows until everything it needs has come from the backend. */
export function Unready({ title, problem, retry }: { title: string; problem?: string; retry: () => void }) {
  return (
    <OneScreen title={title}>
      {problem ? (
        <div role="alert" className="grid flex-1 place-content-center justify-items-center gap-3 rounded-2xl border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">{problem}</p>
          <Button variant="outline" size="sm" onClick={retry}>
            <RefreshCw /> Try again
          </Button>
        </div>
      ) : (
        <div role="status" aria-label="Loading" className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-13 rounded-2xl" />
          <Skeleton className="min-h-60 flex-1 rounded-2xl" />
        </div>
      )}
    </OneScreen>
  )
}
