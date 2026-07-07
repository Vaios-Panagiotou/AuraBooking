export default function Toast({toast, onClose}) {
  if (!toast) return null

  return (
    <button className={`toast ${toast.kind || ''}`} type="button" onClick={onClose} role="status">
      <span className="toast-dot" />
      <span className="toast-msg">{toast.message}</span>
      <span className="toast-progress" />
    </button>
  )
}
