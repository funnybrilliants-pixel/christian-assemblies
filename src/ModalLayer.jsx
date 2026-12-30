import React, { useEffect, useRef } from 'react'

const tabStops = 'button:enabled, input:enabled:not([type=hidden]), select:enabled, textarea:enabled, a[href], iframe'

export function ModalLayer({ children, onClose, label, dismissOnBackdrop = false }) {
  const layer = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const container = layer.current
    const first = container.querySelector('input:enabled:not([type=hidden])') || container.querySelector(tabStops)
    first?.focus({ preventScroll: true })
    return () => previous?.focus({ preventScroll: true })
  }, [])

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
    if (event.key !== 'Tab') return
    const targets = Array.from(layer.current.querySelectorAll(tabStops)).filter(node => node.getClientRects().length)
    const first = targets[0]
    const last = targets.at(-1)
    if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
      event.preventDefault()
      const target = event.shiftKey ? last : first
      target?.focus()
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="modal-backdrop"
      onKeyDown={onKeyDown} ref={layer}
      onClick={event => { if (dismissOnBackdrop && event.target === layer.current) onClose() }}>
      {children}
    </div>
  )
}
