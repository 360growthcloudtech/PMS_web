// Loads Google Maps once, when a screen first needs it.
import type { Place } from "@/lib/place"

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

let loading: Promise<void> | undefined
export function loadMaps() {
  loading ??= new Promise<void>((done, fail) => {
    if (!KEY) return fail(new Error("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not set"))
    const script = document.createElement("script")
    Object.assign(window, { onMapsReady: done })
    script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key: KEY, v: "weekly", loading: "async", callback: "onMapsReady", region: "IN", language: "en" })}`
    script.async = true
    script.onerror = () => fail(new Error("Google Maps did not load"))
    document.head.append(script)
  }).catch((error) => {
    // The next try starts again, for example when the internet is back.
    loading = undefined
    throw error
  })
  return loading
}

export interface Address {
  address: string
  city: string
}

/** The parts as Google names them. `name` is the building or shop, when one was chosen. */
function addressOf(full: string, parts: { types: string[]; text: string | null }[], name = ""): Address {
  const part = (...types: string[]) => types.map((type) => parts.find((p) => p.types.includes(type))?.text).find(Boolean) ?? ""
  const text = full.replace(/,?\s*India$/, "")
  return { address: (name && !text.includes(name) ? `${name}, ${text}` : text).slice(0, 150), city: part("locality", "postal_town", "administrative_area_level_3", "administrative_area_level_2").slice(0, 40) }
}

/** The address of a point on the map. */
export async function addressAt(place: Place): Promise<Address | undefined> {
  const { Geocoder } = (await google.maps.importLibrary("geocoding")) as google.maps.GeocodingLibrary
  const { results } = await new Geocoder().geocode({ location: place })
  // The first is the most exact one, but sometimes only a code such as "CCJ5+2X".
  const best = results.find((r) => !r.types.includes("plus_code"))
  return best && addressOf(best.formatted_address, best.address_components.map((c) => ({ types: c.types, text: c.long_name })))
}

export interface Suggestion {
  label: string
  open: () => Promise<{ place: Place; found: Address } | undefined>
}

/** Places that match what is typed. Google counts the typing and the choice as one search by the token. */
export async function suggestPlaces(input: string, token: google.maps.places.AutocompleteSessionToken): Promise<Suggestion[]> {
  const { AutocompleteSuggestion } = (await google.maps.importLibrary("places")) as google.maps.PlacesLibrary
  const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input, sessionToken: token, includedRegionCodes: ["in"] })
  return suggestions.flatMap(({ placePrediction: found }) =>
    found
      ? {
          label: found.text.text,
          open: async () => {
            const { place } = await found.toPlace().fetchFields({ fields: ["location", "formattedAddress", "addressComponents", "displayName"] })
            if (!place.location) return
            return { place: place.location.toJSON(), found: addressOf(place.formattedAddress ?? found.text.text, (place.addressComponents ?? []).map((c) => ({ types: c.types, text: c.longText })), place.displayName ?? "") }
          },
        }
      : []
  )
}
export async function newSearch() {
  const { AutocompleteSessionToken } = (await google.maps.importLibrary("places")) as google.maps.PlacesLibrary
  return new AutocompleteSessionToken()
}
