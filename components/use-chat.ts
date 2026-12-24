"use client"

import { useSyncExternalStore } from "react"

export type ChatSide = "patient" | "clinic"

export interface ChatMessage {
  id: string
  patientId: string
  from: ChatSide
  /** Staff id, or the patient's own id. */
  byId: string
  text: string
  /** ISO timestamp. */
  at: string
}

interface ChatState {
  messages: ChatMessage[]
  /** `${patientId}:${side}` → time of the last message that side has seen. */
  read: Record<string, string>
}

// Kept in localStorage so the clinic and patient portals, open in two tabs of one
// browser, talk to each other live. A real build would replace this with a server.
const KEY = "pms-chat-demo"
const SEED: ChatState = {
  messages: [
    { id: "CH-1", patientId: "P-0001", from: "clinic", byId: "ST-001", text: "Hi Ananya, how is your skin feeling after the last session?", at: "2026-10-11T11:05:00+05:30" },
    { id: "CH-2", patientId: "P-0001", from: "patient", byId: "P-0001", text: "Much better, the redness is gone. Can I use sunscreen before tomorrow's visit?", at: "2026-10-11T11:20:00+05:30" },
  ].map((m) => ({ ...m, from: m.from as ChatSide, at: new Date(m.at).toISOString() })),
  read: { "P-0001:patient": new Date("2026-10-11T11:20:00+05:30").toISOString() },
}

let state: ChatState | null = null
const listeners = new Set<() => void>()

function load(): ChatState {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return JSON.parse(saved)
  } catch {
    // Storage blocked or unreadable: the chat still works in this tab.
  }
  return state ?? SEED
}

function update(change: (current: ChatState) => ChatState) {
  // Read again first, so a message just sent from the other tab is not overwritten.
  state = change(load())
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {}
  listeners.forEach((notify) => notify())
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return
  state = load()
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage)
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (!listeners.size) window.removeEventListener("storage", onStorage)
  }
}

/** Null on the server, which cannot know the browser's messages. */
export function useChat() {
  return useSyncExternalStore<ChatState | null>(subscribe, () => (state ??= load()), () => null)
}

export function sendMessage(message: Pick<ChatMessage, "patientId" | "from" | "byId" | "text">) {
  const at = new Date().toISOString()
  update((s) => ({ messages: [...s.messages, { ...message, id: crypto.randomUUID(), at }], read: { ...s.read, [`${message.patientId}:${message.from}`]: at } }))
}

export const isSeen = (chat: ChatState, m: ChatMessage) => m.at <= (chat.read[`${m.patientId}:${m.from === "clinic" ? "patient" : "clinic"}`] ?? "")

/** Messages waiting for this side, oldest first; for one patient or all of them. */
export const unreadFor = (chat: ChatState | null, side: ChatSide, patientId?: string) =>
  chat ? chat.messages.filter((m) => m.from !== side && (!patientId || m.patientId === patientId) && !isSeen(chat, m)) : []

export function markRead(patientId: string, side: ChatSide, at: string) {
  update((s) => ({ ...s, read: { ...s.read, [`${patientId}:${side}`]: at } }))
}
