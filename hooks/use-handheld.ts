import { useSyncExternalStore } from "react"

const QUERY = "(pointer: coarse)"

function subscribe(notify: () => void) {
  const query = window.matchMedia(QUERY)
  query.addEventListener("change", notify)
  return () => query.removeEventListener("change", notify)
}

/** A phone or tablet, which has a camera one can carry around. */
export const useHandheld = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
