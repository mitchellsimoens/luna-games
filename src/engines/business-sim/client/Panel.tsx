import { useEffect, useId, useRef, type ReactNode } from 'react'

interface PanelProps {
  title: string
  icon: string
  onClose(): void
  children: ReactNode
  /** An extra class on the backdrop, for a sheet that sits differently. */
  className?: string
}

/** A sheet over the paused game. Escape or the close button returns to play. */
export function Panel({ title, icon, onClose, children, className }: PanelProps) {
  const id = useId()
  const close = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLElement>(null)
  useEffect(() => {
    const before = document.activeElement
    close.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [])
  useEffect(() => {
    // On the window, so it still works when the focused button has just gone away.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => {
    // Buying or answering can remove or disable the focused button. Keep keyboard users in the panel.
    const watcher = new MutationObserver(() => {
      const focused = document.activeElement
      if (!sheet.current?.contains(focused) || focused?.matches(':disabled')) close.current?.focus()
    })
    watcher.observe(sheet.current!, { childList: true, subtree: true, attributeFilter: ['disabled'] })
    return () => watcher.disconnect()
  }, [])
  // Closes on the finished tap: closing any earlier lets the rest of the tap press what is underneath.
  return (
    <div className={className ? `biz-backdrop ${className}` : 'biz-backdrop'} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        ref={sheet}
        className="biz-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
      >
        <header className="biz-panel-head">
          <h2 id={id}>
            <span aria-hidden="true">{icon} </span>
            {title}
          </h2>
          <button ref={close} type="button" className="biz-round" aria-label="Close" onClick={onClose}>
            <span aria-hidden="true">✕</span>
          </button>
        </header>
        <div className="biz-panel-body">{children}</div>
      </section>
    </div>
  )
}
