import { NavLink } from 'react-router-dom'
import { useApp } from '../lib/context'

export default function MobileDock() {
  const {token, isAdmin, isOrganizer} = useApp()

  return (
    <nav className="dock" aria-label="Γρήγορη πλοήγηση">
      <NavLink className="dock-link" to="/" end>Αρχική</NavLink>
      <NavLink className="dock-link" to="/events">Εκδηλώσεις</NavLink>
      {isAdmin && <NavLink className="dock-link" to="/admin">Διαχείριση</NavLink>}
      {isOrganizer && <NavLink className="dock-link" to="/organizer/events">Εκδηλώσεις</NavLink>}
      {token && <NavLink className="dock-link" to="/settings">Ρυθμίσεις</NavLink>}
    </nav>
  )
}
