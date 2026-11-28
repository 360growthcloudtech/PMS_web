import type { Metadata } from "next"
import { BranchesModule } from "@/components/modules/super-admin/branches"

export const metadata: Metadata = { title: "Branch management" }

export default function Page() {
  return <BranchesModule />
}
