/** True when running from the Home Screen (installed) rather than a Safari tab. */
export function isStandalone(): boolean {
  const viaMedia =
    typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  const viaIos = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return viaMedia || viaIos
}
