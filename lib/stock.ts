import type { InventoryItem, StockBatch } from "@/lib/types"

export const EXPIRY_DAYS = 90

/** The three groups staff filter by, and the categories in each. */
export const ITEM_TYPES = {
  Drugs: ["Medicine", "Injectable", "Topical", "Retail"],
  Supplies: ["Disposable", "Laser Consumable", "Hair Care"],
  Equipment: ["Equipment"],
} satisfies Record<string, InventoryItem["category"][]>
export type ItemType = keyof typeof ITEM_TYPES

export const typeOf = (category: InventoryItem["category"]) => (Object.keys(ITEM_TYPES) as ItemType[]).find((t) => (ITEM_TYPES[t] as string[]).includes(category))!

/** The same item is stocked separately in each branch. */
export const stockKey = (i: Pick<InventoryItem, "id" | "branchId">) => `${i.id}:${i.branchId}`

export const isExpired = (b: StockBatch, today: string) => !!b.expiry && b.expiry < today

export const expiredStock = (i: InventoryItem, today: string) => i.batches.reduce((s, b) => s + (isExpired(b, today) ? b.qty : 0), 0)
/** What can still be sold or used. */
export const availableStock = (i: InventoryItem, today: string) => i.stock - expiredStock(i, today)

export function stockState(i: InventoryItem, today: string) {
  const left = availableStock(i, today)
  return left === 0 ? "Out of stock" : left <= i.reorderLevel ? "Low stock" : "In stock"
}

/** Puts batches on an item and keeps its total and nearest expiry in step. */
export function withBatches(item: InventoryItem, batches: StockBatch[]): InventoryItem {
  // Batches without an expiry go last.
  const order = (b: StockBatch) => b.expiry || "9999"
  const left = batches.filter((b) => b.qty > 0).sort((a, b) => order(a).localeCompare(order(b)))
  return { ...item, batches: left, stock: left.reduce((s, b) => s + b.qty, 0), expiry: left[0]?.expiry ?? "" }
}

export function addBatch(item: InventoryItem, batch: StockBatch) {
  const same = (b: StockBatch) => b.no === batch.no && b.expiry === batch.expiry
  const old = item.batches.find(same)
  return withBatches({ ...item, unitCost: batch.cost }, old ? item.batches.map((b) => (same(b) ? { ...batch, qty: b.qty + batch.qty } : b)) : [...item.batches, batch])
}

/** Takes `qty` out of the given batches, earliest expiry first. */
export function takeStock(item: InventoryItem, from: StockBatch[], qty: number) {
  let left = qty
  const used: string[] = []
  const batches = item.batches.map((b) => {
    if (!left || !from.includes(b)) return b
    const n = Math.min(left, b.qty)
    left -= n
    if (b.no) used.push(b.no)
    return { ...b, qty: b.qty - n }
  })
  return { item: withBatches(item, batches), batch: used.join(", ") }
}
