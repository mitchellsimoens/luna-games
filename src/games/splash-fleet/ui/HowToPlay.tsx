import { useEffect } from 'react'
import { Dialog } from '../../../platform/ui/Dialog'

const RULES = [
  { icon: '🙈', text: 'Your friends hide on your board. Drag one to move it, tap it to turn it.' },
  { icon: '🎯', text: 'Take turns throwing. Tap a square on the big board. A star means somebody is there!' },
  { icon: '↔️', text: 'Found a star? Look next to it. Friends are 2 squares or more, and some have a corner.' },
  { icon: '🫧', text: 'Friends never touch each other, not even at the corners.' },
  { icon: '💥', text: 'When one of your friends is found, it leaves you a Big Splash. It covers 5 squares!' },
  { icon: '🏆', text: 'Find everybody first and you win.' },
] as const

export function HowToPlay({ onClose }: { onClose(): void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <Dialog title="How to play" className="sf-howto">
      <ul>
        {RULES.map((r) => (
          <li key={r.icon}>
            <span aria-hidden="true">{r.icon}</span>
            {r.text}
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>
        Got it!
      </button>
    </Dialog>
  )
}
