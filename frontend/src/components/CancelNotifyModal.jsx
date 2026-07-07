import { useEffect, useState } from 'react'

export default function CancelNotifyModal({event, onClose, onConfirm, loading = false}) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!event) return
    setMessage(`Η εκδήλωση "${event.title}" ακυρώθηκε. Η κράτησή σου παραμένει ορατή ως ανενεργή.`)
  }, [event])

  if (!event) return null

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="confirm-modal notify-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-title" onMouseDown={modalEvent => modalEvent.stopPropagation()} onSubmit={submitEvent => { submitEvent.preventDefault(); onConfirm(message.trim()) }}>
        <p className="eyebrow">Ενημέρωση συμμετεχόντων</p>
        <h3 id="cancel-title">Ακύρωση εκδήλωσης</h3>
        <p>
          Η εκδήλωση θα ακυρωθεί, οι υπάρχουσες κρατήσεις θα παραμείνουν
          ορατές ως ανενεργές και το παρακάτω μήνυμα θα σταλεί σε όλους τους συμμετέχοντες.
        </p>
        <div className="modal-form-section">
          <label className="modal-field">
            <span>Μήνυμα προς συμμετέχοντες <b aria-hidden="true">*</b></span>
            <textarea
              value={message}
              onChange={changeEvent => setMessage(changeEvent.target.value)}
              maxLength={3000}
              rows="7"
              required
              autoFocus
            />
          </label>
          <div className="modal-field-footer">
            <small>Το μήνυμα θα εμφανιστεί στα εισερχόμενα των συμμετεχόντων.</small>
            <span>{message.length}/3000</span>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose} disabled={loading}>Άκυρο</button>
          <button className="btn primary" type="submit" disabled={loading || !message.trim()}>{loading ? 'Αποστολή…' : 'Ακύρωση & αποστολή'}</button>
        </div>
      </form>
    </div>
  )
}
