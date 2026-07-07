import { NavLink } from 'react-router-dom'

const TAB_GROUPS = {
  participant: [
    {to: '/account/recommendations', label: 'Προτάσεις'},
    {to: '/bookings', label: 'Κρατήσεις'},
    {to: '/messages', label: 'Μηνύματα', badge: true},
    {to: '/settings', label: 'Ρυθμίσεις'},
  ],
  organizer: [
    {to: '/organizer', label: 'Επισκόπηση'},
    {to: '/organizer/events', label: 'Οι εκδηλώσεις μου'},
    {to: '/organizer/messages', label: 'Μηνύματα', badge: true},
    {to: '/settings', label: 'Ρυθμίσεις'},
  ],
  admin: [
    {to: '/admin', label: 'Επισκόπηση'},
    {to: '/admin/users', label: 'Χρήστες'},
    {to: '/admin/categories', label: 'Κατηγορίες'},
    {to: '/admin/events', label: 'Εκδηλώσεις'},
  ],
}

export default function DashboardTabs({role = 'participant', unreadCount = 0}) {
  const tabs = TAB_GROUPS[role] || TAB_GROUPS.participant
  return (
    <nav className="participant-dashboard-tabs" aria-label="Πλοήγηση dashboard">
      {tabs.map(tab => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/organizer' || tab.to === '/admin'}>
          {tab.label}{tab.badge && unreadCount > 0 && <span>{unreadCount}</span>}
        </NavLink>
      ))}
    </nav>
  )
}
