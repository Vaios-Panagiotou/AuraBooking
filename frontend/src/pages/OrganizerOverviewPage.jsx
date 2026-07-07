import { Link, Navigate } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'

function displayName(profile) {
  return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || profile?.nick_name || 'Διοργανωτή'
}

function ActionIcon({type}) {
  if (type === 'events') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>
  }
  if (type === 'create') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z" /><path d="m4 7 8 6 8-6" /></svg>
}

export default function OrganizerOverviewPage() {
  const {profile, isOrganizer, isAdmin, unreadCount} = useApp()
  if (!isOrganizer && !isAdmin) return <Navigate to="/login" replace />

  const actions = [
    {
      label: 'Οι εκδηλώσεις μου',
      description: 'Δες, επεξεργάσου και διαχειρίσου τις εκδηλώσεις σου.',
      to: isAdmin ? '/admin/events' : '/organizer/events',
      icon: 'events',
    },
    ...(!isAdmin ? [{
      label: 'Νέα εκδήλωση',
      description: 'Δημιούργησε μια νέα εκδήλωση και πρόσθεσε εισιτήρια.',
      to: '/organizer/events/new',
      icon: 'create',
    }] : []),
    {
      label: 'Μηνύματα',
      description: 'Επικοινώνησε με συμμετέχοντες και δες τις συνομιλίες σου.',
      to: '/organizer/messages',
      icon: 'messages',
      badge: unreadCount,
    },
  ]

  return (
    <div className="container page admin-home organizer-overview">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Επισκόπηση διοργανωτή'}]} />
      <Reveal className="admin-home-head">
        <div className="admin-welcome-block">
          <p className="eyebrow">Διοργανωτής</p>
          <h1>Καλώς ήρθες, {displayName(profile)}</h1>
          <p>Όλα όσα χρειάζεσαι για να οργανώσεις και να παρακολουθήσεις τις εκδηλώσεις σου.</p>
        </div>
      </Reveal>

      <section className="admin-action-grid organizer-action-grid" aria-label="Επιλογές διοργανωτή">
        {actions.map((action, index) => (
          <Reveal className="admin-action-card" key={action.to} delay={index * 60}>
            <div className="organizer-action-link">
              <span className="admin-action-content">
                <span className="admin-action-icon"><ActionIcon type={action.icon} /></span>
                <span><strong>{action.label}</strong><small>{action.description}</small></span>
              </span>
              {action.badge > 0 && <span className="organizer-message-badge">{action.badge}</span>}
              <Link className="admin-event-chevron admin-action-chevron" to={action.to} aria-label={`Άνοιγμα: ${action.label}`}>
                ›
                <span className="admin-chevron-tooltip" role="tooltip">Αναλυτικές πληροφορίες</span>
              </Link>
            </div>
          </Reveal>
        ))}
      </section>
    </div>
  )
}
