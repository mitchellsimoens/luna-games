import { useEffect } from 'react'
import { Dialog } from '../ui/Dialog'

export interface Rule {
  icon: string
  text: string
}

/** "How to play": one picture and one short sentence per rule. */
export function Rules({ rules, onClose }: { rules: readonly Rule[]; onClose(): void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <Dialog title="How to play" className="play-dialog">
      <ul className="play-rules">
        {rules.map((r) => (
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
