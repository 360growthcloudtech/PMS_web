"use client"

import { useState } from "react"
import { TextInput } from "@mantine/core"
import { DoorOpen, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { BranchBoard } from "@/components/branch-board"
import { FormDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { Unready } from "@/components/unready"
import { OneScreen } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Room } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, change, roomList } from "@/lib/clinic-data"

function RoomDialog({ room, rooms, onClose }: { room?: Room; rooms: Room[]; onClose: () => void }) {
  const [name, setName] = useState(room?.name ?? "")
  const clean = name.trim()
  const taken = rooms.some((r) => r.id !== room?.id && r.name.toLowerCase() === clean.toLowerCase())
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={DoorOpen}
      title={room ? "Edit room" : "Add room"}
      description="Treatments choose the room they need from this list"
      problem={!clean ? "Enter the room name" : taken ? "This room is already in the list" : ""}
      submit={room ? "Save changes" : "Add room"}
      onClose={onClose}
      onSubmit={async () => {
        const roomDetails = { name: clean }
        await change(room ? api.rooms.save({ id: room.id, roomDetails }) : api.rooms.add({ roomDetails }), roomList)
        toast.success(room ? `${clean} saved` : `${clean} added`)
        onClose()
      }}
    >
      <TextInput label="Room name" required placeholder="e.g. Laser room" maxLength={40} value={name} onChange={(e) => setName(e.currentTarget.value)} />
    </FormDialog>
  )
}

function DeleteRoomDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const needed = room.treatments
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${room.name}?`}
      description="It leaves every branch too."
      problem={needed ? `${needed} ${needed === 1 ? "treatment needs" : "treatments need"} it` : ""}
      submit="Delete"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.rooms.remove({ id: room.id }), roomList)
        toast.success(`${room.name} deleted`)
        onClose()
      }}
    >
      <p className="text-[13px] text-muted-foreground">{needed ? "First choose another room for them on the Treatments page." : "No treatment needs this room."}</p>
    </FormDialog>
  )
}

export function RoomsModule() {
  const roomsNow = useShared(roomList)
  const branchesNow = useShared(branchList)
  const [dialog, setDialog] = useState<{ room?: Room; isDelete?: boolean } | null>(null)
  const close = () => setDialog(null)
  const rooms = roomsNow.data
  if (!rooms || !branchesNow.data) return <Unready title="Rooms" problem={roomsNow.problem ?? branchesNow.problem} retry={() => [roomList, branchList].forEach((list) => void list.reload())} />

  return (
    <OneScreen title="Rooms">
      <BranchBoard
        title="All rooms"
        icon={DoorOpen}
        add={
          <Button className="bg-white text-[13px]! text-primary hover:bg-white/90" onClick={() => setDialog({})}>
            <Plus /> Add room
          </Button>
        }
        words={["room", "rooms"]}
        branches={branchesNow.data}
        items={rooms.map((r) => ({ id: r.id, name: r.name, branchIds: r.branches.map((b) => b.branchId), counts: Object.fromEntries(r.branches.map((b) => [b.branchId, b.count])), sub: r.treatments ? `${r.treatments} ${r.treatments === 1 ? "treatment" : "treatments"}` : "" }))}
        onSet={(inBranchRequest) => change(api.rooms.setInBranch({ inBranchRequest }), roomList)}
        onCount={(id, branchId, count) => change(api.rooms.setCount({ id, roomCountRequest: { branchId, count } }), roomList)}
        actions={({ id, name }) => {
          const room = rooms.find((r) => r.id === id)
          return (
            <>
              <Button variant="ghost" size="icon-xs" title="Edit" aria-label={`Edit ${name}`} onClick={() => setDialog({ room })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-xs" className="hover:text-destructive" title="Delete" aria-label={`Delete ${name}`} onClick={() => setDialog({ room, isDelete: true })}>
                <Trash2 />
              </Button>
            </>
          )
        }}
      />
      {dialog?.room && dialog.isDelete ? <DeleteRoomDialog room={dialog.room} onClose={close} /> : dialog && <RoomDialog room={dialog.room} rooms={rooms} onClose={close} />}
    </OneScreen>
  )
}

