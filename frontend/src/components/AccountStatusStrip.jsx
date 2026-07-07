import { Link } from 'react-router-dom'
import { useApp } from '../lib/context'

export default function AccountStatusStrip() {
  const {token, profile} = useApp()
  const state = String(profile?.state || '').toLowerCase()
  if (!token || !['pending', 'rejected'].includes(state)) return null

  const rejected = state === 'rejected'
  return (
    <div className={`account-status-strip ${state}`} role="status">
      <div className="container account-status-strip-inner">
        <span className="account-status-dot" aria-hidden="true" />
        <p>
          <strong>{rejected ? 'Ο λογαριασμός απορρίφθηκε.' : 'Ο λογαριασμός σου αναμένει έγκριση.'}</strong>
          <span>{rejected ? ' Η πρόσβαση έχει περιοριστεί.' : ' Οι κρατήσεις και οι λειτουργίες λογαριασμού παραμένουν κλειδωμένες.'}</span>
        </p>
        <Link to="/settings?section=account">Προβολή κατάστασης</Link>
      </div>
    </div>
  )
}
