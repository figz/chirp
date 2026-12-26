import { useEffect, type ReactNode } from 'react'

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="scrim" onClick={onClose}>
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{title}</h2>
          <button className="ghost" onClick={onClose}>
            Done
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  )
}

export function Confirm(props: { title: string; body: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="scrim center" onClick={props.onNo}>
      <div className="confirm" role="alertdialog" aria-modal="true" aria-label={props.title} onClick={(e) => e.stopPropagation()}>
        <h2>{props.title}</h2>
        <p>{props.body}</p>
        <div className="row">
          <button className="secondary" onClick={props.onNo} autoFocus>
            Keep playing
          </button>
          <button className="danger" onClick={props.onYes}>
            {props.yes}
          </button>
        </div>
      </div>
    </div>
  )
}
