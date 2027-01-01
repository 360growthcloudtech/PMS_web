"use client"

import { useEffect, useRef, useState } from "react"
import { Autocomplete } from "@mantine/core"
import { useDebouncedCallback } from "@mantine/hooks"
import { LocateFixed, MapPin, Search, X } from "lucide-react"
import { toast } from "sonner"
import { inDialog } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { findPlace } from "@/lib/check-photo"
import { addressAt, loadMaps, newSearch, suggestPlaces, type Address, type Suggestion } from "@/lib/google-maps"
import { type Place, placeText, readPlace } from "@/lib/place"

const INDIA = { lat: 22.5, lng: 79 }

/** A point on Google Maps: by searching, from where the device is, or by a click or moving the pin. `onAddress` gets the address of every new point. */
export function PlacePicker({ label, hint, exactWithin, value, onChange, onAddress }: { label: string; hint: string; /** Metres. A current location that is less exact asks to check the pin. */ exactWithin: number; value?: Place; onChange: (place?: Place) => void; onAddress: (found: Address) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map>(undefined)
  const pin = useRef<google.maps.Marker>(undefined)
  const token = useRef<google.maps.places.AutocompleteSessionToken>(undefined)
  const asked = useRef(0)
  /** Counts the chosen points, so that a slow address of an earlier one is not used. */
  const moves = useRef(0)
  const tell = useRef({ onChange, onAddress })
  const first = useRef(value)
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading")
  const [text, setText] = useState("")
  const [found, setFound] = useState<Suggestion[]>([])
  const [finding, setFinding] = useState(false)

  useEffect(() => {
    tell.current = { onChange, onAddress }
  })

  useEffect(() => {
    let gone = false
    // Google calls this when it does not accept the key.
    Object.assign(window, { gm_authFailure: () => !gone && setState("failed") })
    void (async () => {
      try {
        await loadMaps()
        const { Map } = (await google.maps.importLibrary("maps")) as google.maps.MapsLibrary
        const { Marker } = (await google.maps.importLibrary("marker")) as google.maps.MarkerLibrary
        if (gone || !box.current) return
        const at = first.current
        map.current = new Map(box.current, { center: at ?? INDIA, zoom: at ? 17 : 4, disableDefaultUI: true, zoomControl: true, clickableIcons: false, gestureHandling: "greedy" })
        pin.current = new Marker({ map: map.current, position: at, visible: !!at, draggable: true, title: "Drag to the exact place" })
        const put = async ({ latLng }: google.maps.MapMouseEvent) => {
          if (!latLng) return
          const move = ++moves.current
          const place = latLng.toJSON()
          tell.current.onChange(place)
          const address = await addressAt(place).catch(() => undefined)
          if (gone || move !== moves.current) return
          if (address) tell.current.onAddress(address)
          else toast.warning("No address was found for this point", { description: "Check the address below and type it yourself." })
        }
        map.current.addListener("click", put)
        pin.current.addListener("dragend", put)
        setState((now) => (now === "failed" ? now : "ready"))
      } catch {
        if (!gone) setState("failed")
      }
    })()
    return () => {
      gone = true
    }
  }, [])

  const { lat, lng } = value ?? {}
  useEffect(() => {
    const at = lat != null && lng != null ? { lat, lng } : null
    pin.current?.setPosition(at)
    pin.current?.setVisible(!!at)
  }, [lat, lng, state])

  const show = (place: Place) => {
    moves.current++
    map.current?.setCenter(place)
    map.current?.setZoom(17)
    onChange(place)
  }

  const look = useDebouncedCallback(async (input: string) => {
    const turn = ++asked.current
    try {
      token.current ??= await newSearch()
      const next = await suggestPlaces(input, token.current)
      // Two places may have the same words, and the list needs each only once.
      if (turn === asked.current) setFound(next.filter((s, i) => next.findIndex((other) => other.label === s.label) === i))
    } catch {
      if (turn === asked.current) setFound([])
    }
  }, 300)

  const type = (next: string) => {
    setText(next)
    asked.current++
    const point = readPlace(next)
    if (point) show(point)
    if (point || next.trim().length < 3) {
      look.cancel()
      setFound([])
    } else if (state === "ready" && !found.some((s) => s.label === next)) look(next)
  }

  const choose = async (chosen: string) => {
    look.cancel()
    asked.current++
    const suggestion = found.find((s) => s.label === chosen)
    try {
      const result = await suggestion?.open()
      if (!result) throw new Error("No location")
      show(result.place)
      onAddress(result.found)
    } catch {
      toast.error("This place could not be opened", { description: "Choose another one, or click on the map." })
    }
    token.current = undefined
    setFound([])
  }

  const setToHere = async () => {
    setFinding(true)
    const here = await findPlace()
    if (here) {
      show({ lat: here.lat, lng: here.lng })
      // The point is set also when its address cannot be found.
      const move = moves.current
      const address = state === "ready" ? await addressAt(here).catch(() => undefined) : undefined
      if (address && move === moves.current) onAddress(address)
      if (here.within > exactWithin) toast.warning(`This device knows its location only within ${here.within} m`, { description: "Drag the pin to the exact place." })
    } else toast.error("The location is not known", { description: "Allow the location in your browser, or search for the address." })
    setFinding(false)
  }

  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 text-sm font-medium">{label}</p>
      <div className="overflow-hidden rounded-xl border">
        <div className="flex gap-2 border-b bg-muted/40 p-2 max-sm:flex-col">
          <Autocomplete
            className="flex-1"
            aria-label="Search address or place"
            placeholder="Search address, area or clinic name"
            leftSection={<Search className="size-4" />}
            data={found.map((s) => s.label)}
            // Google has chosen already what matches.
            filter={({ options }) => options}
            value={text}
            onChange={type}
            onOptionSubmit={(chosen) => void choose(chosen)}
            comboboxProps={inDialog}
          />
          <Button type="button" variant="outline" className="h-9" disabled={finding} onClick={() => void setToHere()}>
            <LocateFixed /> {finding ? "Finding…" : "Current location"}
          </Button>
        </div>
        <div className="relative h-56 bg-muted">
          <div ref={box} className="size-full" />
          {state !== "ready" && (
            <p role="status" className="absolute inset-0 grid place-items-center bg-muted p-4 text-center text-[13px] text-muted-foreground">
              {state === "loading" ? "Opening the map…" : "Google Maps did not open. You can still use the current location, or paste a point such as 28.56720, 77.21930 above."}
            </p>
          )}
        </div>
        <div className="flex min-h-10 items-center gap-2 border-t px-3 py-1.5 text-xs">
          <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1" aria-live="polite">
            {value ? `${placeText(value)}. Drag the pin to correct it, the address follows.` : "No location yet. Search, or click on the map."}
          </span>
          {value && (
            <Button type="button" variant="ghost" size="xs" onClick={() => {
                moves.current++
                onChange(undefined)
              }}
            >
              <X /> Remove
            </Button>
          )}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}
