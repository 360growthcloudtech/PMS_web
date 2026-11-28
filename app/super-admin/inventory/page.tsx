import type { Metadata } from "next"
import { InventoryModule } from "@/components/modules/admin/inventory"

export const metadata: Metadata = { title: "Inventory" }

export default function Page() {
  return <InventoryModule />
}
