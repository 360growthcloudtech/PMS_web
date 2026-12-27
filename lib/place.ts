/** A point on the map. */
export interface Place {
  lat: number
  lng: number
}

/** Reads "28.56720, 77.21930", as Google Maps copies it. */
export function readPlace(text: string): Place | undefined {
  const [, lat, lng] = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text) ?? []
  return lat && Math.abs(+lat) <= 90 && Math.abs(+lng) <= 180 ? { lat: +lat, lng: +lng } : undefined
}
export const placeText = (p: Place) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`

/** Metres between two points. */
export function metresApart(a: Place, b: Place) {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return Math.round(12_742_000 * Math.asin(Math.sqrt(h)))
}
export const distanceText = (metres: number) => (metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`)
