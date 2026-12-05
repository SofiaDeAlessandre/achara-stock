import { useEffect, useRef } from 'react'

export default function Toast({ toast, onClose }) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => close.current(), 6000)
    return () => clearTimeout(t)
  }, [toast])
  if (!toast) return null
  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.action && <button onClick={() => { toast.action.run(); onClose() }}>{toast.action.label}</button>}
    </div>
  )
}
