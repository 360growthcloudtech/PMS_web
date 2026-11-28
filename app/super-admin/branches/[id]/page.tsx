import type { Metadata } from "next"
import { Suspense } from "react"
import { BranchDetail } from "@/components/modules/super-admin/branches"
import { Skeleton } from "@/components/ui/skeleton"
import { branches } from "@/lib/data"

export const metadata: Metadata = { title: "Branch" }

export function generateStaticParams() {
  return branches.map((b) => ({ id: b.id }))
}

async function Resolved({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // Branches added during the session only exist client-side, so the client
  // component resolves the id (and shows "not found" itself).
  return <BranchDetail id={id} />
}

export default function Page({ params }: PageProps<"/super-admin/branches/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <Resolved params={params} />
    </Suspense>
  )
}
