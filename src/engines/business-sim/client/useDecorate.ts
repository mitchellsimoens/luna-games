import { useEffect, useRef, useState } from 'react'
import type { Pack } from '../content/schema'
import type { GameController } from './controller'
import { nearestSpot, tappedSpot } from './decorChoices'

/** Which spot is being decorated, the camera looking at it, and taps in the game that open the sheet. */
export function useDecorate(controller: GameController, pack: Pack, open: boolean, show: () => void) {
  const [spotId, setSpotId] = useState<string | null>(null)
  const showing = useRef(show)

  useEffect(() => {
    showing.current = show
  })
  useEffect(() => {
    if (!pack.decorating) return
    controller.setOnTap((tile) => {
      const spot = tappedSpot(controller.current(), pack, tile)
      if (!spot) return
      setSpotId(spot.id)
      showing.current()
    })
  }, [controller, pack])
  useEffect(() => {
    if (!open) return
    const look = () => controller.focus(spotId, coverOfSheet())
    look()
    window.addEventListener('resize', look)
    return () => {
      window.removeEventListener('resize', look)
      controller.focus(null, { bottom: 0, right: 0 })
    }
  }, [controller, open, spotId])

  return {
    spotId,
    setSpotId,
    /** From the button: the spot nearest the player. */
    openNearest() {
      setSpotId(nearestSpot(controller.current(), pack)?.id ?? null)
      show()
    },
  }
}

/** How much of the screen the sheet hides: a strip at the side, or else one along the bottom. */
function coverOfSheet(): { bottom: number; right: number } {
  const sheet = document.querySelector<HTMLElement>('.biz-decor .biz-panel')
  if (!sheet) return { bottom: 0, right: 0 }
  // Measured by size, not place: the sheet may still be sliding in.
  const width = sheet.offsetWidth / (window.innerWidth || 1)
  const height = sheet.offsetHeight / (window.innerHeight || 1)
  return height > 0.85 ? { bottom: 0, right: width } : { bottom: height, right: 0 }
}
