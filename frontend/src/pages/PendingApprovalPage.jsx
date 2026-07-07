import { Link, useLocation } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import Reveal from '../components/Reveal'
import PageBackLink from '../components/PageBackLink'

export default function PendingApprovalPage() {
  const location = useLocation()
  const nickName = location.state?.nickName

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Έγκριση εγγραφής'}]} />
      <Reveal className="workflow-hero">
        <p className="eyebrow">Registration pending</p>
        <h1 className="section-title">Η εγγραφή σου περιμένει έγκριση</h1>
        <p className="section-note">
          {nickName ? `Ο λογαριασμός ${nickName} ` : 'Ο λογαριασμός σου '}
          δημιουργήθηκε σε κατάσταση pending. Διαχειριστής πρέπει να τον εγκρίνει πριν συνδεθείς.
        </p>
        <div className="workflow-steps">
          <span>1. Υποβολή στοιχείων</span>
          <span>2. Έλεγχος από admin</span>
          <span>3. Ενεργοποίηση πρόσβασης</span>
        </div>
        <div className="hero-actions">
          <PageBackLink className="btn primary" to="/login">Πίσω στη σύνδεση</PageBackLink>
          <Link className="btn ghost" to="/info/contact">Επικοινωνία</Link>
        </div>
      </Reveal>
    </div>
  )
}
