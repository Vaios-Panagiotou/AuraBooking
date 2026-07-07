import { NavLink } from 'react-router-dom'

const tabs = [
  {to: '/admin/users', label: 'Χρήστες'},
  {to: '/admin/categories', label: 'Κατηγορίες'},
  {to: '/admin/events', label: 'Επισκόπηση εκδηλώσεων'},
]

export default function AdminTabs() {
  return (
    <nav className="admin-subnav" aria-label="Ενότητες διαχειριστή">
      {tabs.map(tab => (
        <NavLink
          key={tab.to}
          className={({isActive}) => `admin-tab ${isActive ? 'active' : ''}`}
          to={tab.to}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
