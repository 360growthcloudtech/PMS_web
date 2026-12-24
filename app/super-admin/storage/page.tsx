import type { Metadata } from "next"
import { StorageModule } from "@/components/modules/admin/storage"

export const metadata: Metadata = { title: "Storage" }

export default function Page() {
  return <StorageModule />
}
