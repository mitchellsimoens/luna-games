import { useEffect, useId, useRef, type ReactNode } from 'react'

interface PanelProps {
  title: string
  icon: string
  onClose(): void
  children: ReactNode
}

/** A sheet over the paused game. Escape or the close button returns to play. */
export function Panel({ title, icon, onClose, children }: PanelProps) {
  const id = useId()
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const before = document.activeElement
    close.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [])
  return (
    <div className="biz-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="biz-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.stopPropagation()
          onClose()
        }}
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
