import { Link, Navigate } from 'react-router-dom'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'

function ActionIcon({type}) {
  if (type === 'users') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16 19c0-2.2-1.8-4-4-4H7c-2.2 0-4 1.8-4 4" />
        <circle cx="9.5" cy="7.5" r="3.5" />
        <path d="M21 18c0-1.9-1.4-3.4-3.2-3.8M16.2 4.4a3.4 3.4 0 0 1 0 6.2" />
      </svg>
    )
  }
  if (type === 'categories') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 13.5 13.5 20a2.1 2.1 0 0 1-3 0L4 13.5V4h9.5l6.5 6.5a2.1 2.1 0 0 1 0 3Z" />
        <circle cx="8.5" cy="8.5" r="1.4" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  )
}

function displayName(profile) {
  return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || profile?.nick_name || 'Admin'
}

export default function AdminLandingPage() {
  const {isAdmin, profile} = useApp()

  if (!isAdmin) return <Navigate to="/login" replace />

  const actions = [
    {
      label: 'Χρήστες',
      to: '/admin/users',
      metric: 'Έλεγξε εγγραφές και άνοιξε προφίλ χρηστών',
      icon: 'users',
      hint: 'Ενέκρινε ή απόρριψε νέες εγγραφές και άνοιξε το προφίλ ενός χρήστη για λεπτομέρειες.',
    },
    {
      label: 'Κατηγορίες',
      to: '/admin/categories',
      metric: 'Δημιούργησε και συντήρησε την ταξινομία εκδηλώσεων',
      icon: 'categories',
      hint: 'Δημιούργησε κατηγορίες με όνομα και προαιρετική περιγραφή ή επεξεργάσου υπάρχουσες κατηγορίες.',
    },
    {
      label: 'Επισκόπηση εκδηλώσεων',
      to: '/admin/events',
      metric: 'Έλεγξε εκδηλώσεις με φίλτρα κατάστασης και ταξινόμησης',
      icon: 'events',
      hint: 'Προβολή μόνο για ανάγνωση όλων των εκδηλώσεων. Οι διαχειριστές μπορούν να ελέγχουν εκδηλώσεις, αλλά όχι να τις δημιουργούν.',
    },
  ]

  return (
    <div className="container page admin-home">
      <Reveal className="admin-home-head">
        <div className="admin-welcome-block">
          <p className="eyebrow">Διαχείριση</p>
          <h2>Καλώς ήρθες, {displayName(profile)}</h2>
          <span>Η σημερινή εικόνα της πλατφόρμας σου είναι έτοιμη.</span>
        </div>
        <h1>Κέντρο ελέγχου</h1>
        <p>Διαχειρίσου χρήστες, οργάνωσε τις κατηγορίες και παρακολούθησε τις εκδηλώσεις χωρίς να μπαίνεις στη ροή του διοργανωτή.</p>
      </Reveal>

      <section className="admin-action-grid" aria-label="Ενέργειες διαχειριστή">
        {actions.map((action, index) => (
          <Reveal className="admin-action-card" key={action.to} delay={index * 60}>
            <div className="admin-action-content">
              <span className="admin-action-icon">
                <ActionIcon type={action.icon} />
              </span>
              <span>
                <strong>{action.label}</strong>
                <small>{action.metric}</small>
              </span>
            </div>
            <Link className="admin-event-chevron admin-action-chevron" to={action.to} aria-label={`Αναλυτικές πληροφορίες: ${action.label}`}>
              ›
              <span className="admin-chevron-tooltip" role="tooltip">{action.hint}</span>
            </Link>
          </Reveal>
        ))}
      </section>
    </div>
  )
}
