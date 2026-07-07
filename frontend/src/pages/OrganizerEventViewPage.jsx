import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CancelNotifyModal from '../components/CancelNotifyModal'
import PageBackLink from '../components/PageBackLink'
import CategoryHover from '../components/CategoryHover'
import Reveal from '../components/Reveal'
import { cancelEventToBackend, deleteEventFromBackend, fetchEventById, fetchEventBookings } from '../lib/data'
import { apiErrorMessage, formatDate } from '../lib/utils'
import { useApp } from '../lib/context'

function ActionIcon({type}) {
  const paths = {
    bookings: <><path d="M4 7h16v12H4z" /><path d="M8 7V5h8v2M8 11h8M8 15h5" /></>,
    public: <><path d="M14 5h5v5" /><path d="m19 5-8 8" /><path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>,
    edit: <><path d="m4 16-.8 4.8L8 20l10.8-10.8a2.1 2.1 0 0 0-3-3Z" /><path d="m14.5 7.5 2 2" /></>,
    cancel: <><circle cx="12" cy="12" r="8" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  }
  return <svg className="organizer-view-action-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[type]}</svg>
}

function DeleteIcon() {
  return <svg className="organizer-view-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></svg>
}

function StatusMarker({state}) {
  const labels = {
    draft: 'Πρόχειρη',
    published: 'Δημοσιευμένη',
    cancelled: 'Ακυρωμένη',
    completed: 'Ολοκληρωμένη',
  }
  return <span className={`organizer-view-status ${state || 'draft'}`}><span />{labels[state] || state || 'Άγνωστη κατάσταση'}</span>
}

function EventStat({label, value}) {
  const displayValue = value == null || value === '' ? '—' : value
  return <div className="organizer-view-stat"><span>{label}</span><strong>{displayValue}</strong></div>
}

function formatMeta(event) {
  return [formatDate(event.start_time), event.venue, event.city].filter(Boolean).join(', ') || 'Λεπτομέρειες μη διαθέσιμες'
}

export default function OrganizerEventViewPage() {
  const {id} = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const {isOrganizer, isAdmin, organizerEvents, cancelOrganizerEvent, deleteOrganizerEvent, showToast} = useApp()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [recentBookings, setRecentBookings] = useState([])
  const [bookingsRefreshKey, setBookingsRefreshKey] = useState(0)
  const [recentBookingsLoading, setRecentBookingsLoading] = useState(true)
  const [recentBookingsError, setRecentBookingsError] = useState('')

  useEffect(() => {
    let ignore = false
    setLoading(true)
    setError('')
    fetchEventById(id).then(result => {
      if (!ignore) setEvent(result.event)
    }).catch(() => {
      const localEvent = organizerEvents.find(item => String(item.id) === String(id))
      if (!ignore) {
        if (localEvent) setEvent(localEvent)
        else setError('Δεν ήταν δυνατή η φόρτωση της εκδήλωσης.')
      }
    }).finally(() => {
      if (!ignore) setLoading(false)
    })
    return () => { ignore = true }
  }, [id])

  useEffect(() => {
    if (!event?.id || isAdmin || !isOrganizer) return undefined
    let ignore = false
    setRecentBookingsLoading(true)
    setRecentBookingsError('')
    fetchEventBookings(event.id, {limit: 3, field: 'created_time', order: 'desc'}).then(result => {
      if (!ignore) setRecentBookings((result.bookings || []).slice(0, 3))
    }).catch(requestError => {
      if (!ignore) setRecentBookingsError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση των πρόσφατων κρατήσεων.'))
    }).finally(() => {
      if (!ignore) setRecentBookingsLoading(false)
    })
    return () => {
      ignore = true
    }
  }, [event?.id, isAdmin, isOrganizer, bookingsRefreshKey])

  if (!isOrganizer || isAdmin) return <Navigate to="/login" replace />

  if (loading) {
    return <div className="container page"><div className="skeleton skeleton-block organizer-view-loading" /></div>
  }

  if (!event || error) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Τα events μου', to: '/organizer/events'}, {label: 'Εκδήλωση'}]} />
        <div className="empty"><span className="empty-mark">!</span><h3>Δεν βρέθηκε η εκδήλωση</h3><p>{error || 'Η εκδήλωση δεν είναι διαθέσιμη.'}</p><PageBackLink className="btn primary sm" to={location.state?.from || "/organizer/events"}>Πίσω στα events</PageBackLink></div>
      </div>
    )
  }

  async function cancelWithMessage(message) {
    try {
      const cancelled = await cancelEventToBackend(event.id, message)
      cancelOrganizerEvent(event.id)
      setEvent(current => ({...current, ...cancelled, state: 'cancelled'}))
      setBookingsRefreshKey(current => current + 1)
      setConfirmCancel(false)
      showToast('Η εκδήλωση ακυρώθηκε και στάλθηκε ενημέρωση στους συμμετέχοντες.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Η εκδήλωση δεν μπορεί να ακυρωθεί.'), 'error')
    }
  }

  const canCancel = event.state === 'published'
  const returnPath = location.state?.from || '/organizer/events'
  const canEdit = event.state === 'draft'
  const eventViewPath = `${location.pathname}${location.search}`
  const bookingsNavigationState = {from: eventViewPath, listFrom: returnPath}
  const tickets = event.ticket_types || []
  const ticketCapacity = tickets.reduce((total, ticket) => total + Number(ticket.quantity || 0), 0)
  const ticketsLeft = tickets.reduce((total, ticket) => total + Number(ticket.available ?? ticket.quantity ?? 0), 0)
  const ticketAvailability = ticketCapacity > 0 ? Math.min(100, Math.max(0, Math.round((ticketsLeft / ticketCapacity) * 100))) : 0
  async function deleteEvent() {
    if (deleteLoading) return
    setDeleteLoading(true)
    try {
      await deleteEventFromBackend(event.id)
      deleteOrganizerEvent(event.id)
      showToast('Η εκδήλωση διαγράφηκε.')
      navigate(returnPath, {replace: true})
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Η εκδήλωση δεν μπορεί να διαγραφεί.'), 'error')
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="container page organizer-event-view">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Τα events μου', to: returnPath}, {label: event.title}]} />
      <PageBackLink to={returnPath}>Πίσω στα events μου</PageBackLink>
      <Reveal className="organizer-view-header">
        <div>
          <StatusMarker state={event.state} />
          <h1>{event.title}</h1>
          <p>{formatMeta(event)}</p>
        </div>
      </Reveal>

      <Reveal className="organizer-view-actions" delay={60}>
        <div className="organizer-view-action-group">
          <Link className="organizer-view-action" to={`/event/${event.id}`} state={{from: returnPath, event}}><ActionIcon type="public" />Δημόσια σελίδα</Link>
          <Link className="organizer-view-action" to={`/organizer/events/${event.id}/bookings`} state={{...bookingsNavigationState, event}}><ActionIcon type="bookings" />Κρατήσεις</Link>
          <span className="organizer-action-disabled-wrap">
            <button
              className="organizer-view-action"
              type="button"
              disabled={!canEdit}
              aria-label="Επεξεργασία εκδήλωσης"
              onClick={() => canEdit && navigate(`/organizer/events/${event.id}/edit`, {state: {event, from: eventViewPath}})}
            >
              <ActionIcon type="edit" />Επεξεργασία
            </button>
            {!canEdit && <span className="organizer-action-tooltip" role="tooltip">Οι δημοσιευμένες εκδηλώσεις δεν μπορούν να επεξεργαστούν</span>}
          </span>
        </div>
        <div className="organizer-view-danger-group">
          <button className="organizer-view-action organizer-view-action-danger" type="button" disabled={!canCancel} onClick={() => setConfirmCancel(true)}><ActionIcon type="cancel" />Ακύρωση</button>
          <button className="organizer-view-action organizer-view-action-danger" type="button" onClick={() => setConfirmDelete(true)}><DeleteIcon />Διαγραφή</button>
        </div>
      </Reveal>

      <div className="organizer-view-grid">
        <Reveal className="organizer-view-panel">
          <div className="organizer-view-panel-heading"><p className="eyebrow">ΠΕΡΙΛΗΨΗ</p><h2>Στοιχεία εκδήλωσης</h2></div>
          <div className="organizer-view-summary-grid">
            <EventStat label="Έναρξη" value={formatDate(event.start_time)} />
            <EventStat label="Λήξη" value={formatDate(event.end_time)} />
            <EventStat label="Χώρος" value={event.venue} />
            <EventStat label="Πόλη" value={event.city} />
            <EventStat label="Χωρητικότητα" value={event.capacity} />
          </div>
          {event.address && <p className="organizer-view-address">{event.address}{event.country ? `, ${event.country}` : ''}</p>}
          {event.description && <div className="organizer-view-description"><h3>Περιγραφή</h3><p>{event.description}</p></div>}
          {!!event.categories?.length && <div className="organizer-view-categories"><h3>Κατηγορίες</h3><div>{event.categories.map(category => <CategoryHover category={category} key={category.id || category.name}>{category.name || category}</CategoryHover>)}</div></div>}
        </Reveal>

        <Reveal className="organizer-view-panel" delay={80}>
          <div className="organizer-view-panel-heading"><p className="eyebrow">ΕΙΣΙΤΗΡΙΑ</p><h2>Τύποι εισιτηρίων</h2></div>
          <div className="organizer-ticket-summary">
            {tickets.map(ticket => (
              <div className="organizer-ticket-summary-row" key={ticket.id || ticket.name}>
                <div><strong>{ticket.name}</strong><small>{ticket.description || 'Διαθέσιμος τύπος εισιτηρίου'}</small></div>
                <strong>€{Number(ticket.price || 0).toFixed(2)}</strong>
                <span>{ticket.available ?? ticket.quantity ?? '—'} διαθέσιμα</span>
              </div>
            ))}
            {!tickets.length && <p className="organizer-view-muted">Δεν υπάρχουν διαθέσιμοι τύποι εισιτηρίων.</p>}
          </div>
          {tickets.length > 0 && ticketCapacity > 0 && <div className="organizer-ticket-availability">
            <div className="organizer-ticket-availability-head"><span>Διαθέσιμα εισιτήρια</span><strong>{ticketAvailability}%</strong></div>
            <div className="organizer-ticket-availability-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={ticketAvailability} aria-label="Διαθέσιμα εισιτήρια"><span style={{width: `${ticketAvailability}%`}} /></div>
            <small>{ticketsLeft.toLocaleString('el-GR')} από {ticketCapacity.toLocaleString('el-GR')} θέσεις διαθέσιμες</small>
          </div>}
        </Reveal>
      </div>

      <Reveal className="organizer-view-panel organizer-view-bookings" delay={100}>
        <div className="organizer-view-panel-heading organizer-view-panel-heading-inline"><div><p className="eyebrow">ΠΡΟΣΦΑΤΗ ΚΙΝΗΣΗ</p><h2>Πρόσφατες κρατήσεις</h2></div>{recentBookings.length > 0 && <Link className="organizer-view-text-link" to={`/organizer/events/${event.id}/bookings`} state={{...bookingsNavigationState, event}}>Δες όλες <span>→</span></Link>}</div>
        {recentBookingsLoading && <p className="organizer-view-muted">Φορτώνονται οι πρόσφατες κρατήσεις…</p>}
        {!recentBookingsLoading && recentBookingsError && <p className="organizer-view-muted">{recentBookingsError}</p>}
        {!recentBookingsLoading && !recentBookingsError && recentBookings.map(booking => {
          const ticket = tickets.find(item => Number(item.id) === Number(booking.ticket_type_id))
          const customer = [booking.user?.first_name, booking.user?.last_name].filter(Boolean).join(' ') || `Χρήστης #${booking.user?.id || '—'}`
          const cancelled = String(booking.state || '').toLowerCase() === 'cancelled'
          return <div className="organizer-booking-row" key={booking.id}>
            <div className="recent-booking-customer"><strong>{customer}</strong><small>{booking.user?.email || 'Email μη διαθέσιμο'}</small></div>
            <div className="recent-booking-field recent-booking-ticket"><span>ΕΙΣΙΤΗΡΙΟ</span><strong>{ticket?.name || `Εισιτήριο #${booking.ticket_type_id}`} <em>× {booking.count}</em></strong></div>
            <div className="recent-booking-field recent-booking-date"><span>ΗΜΕΡΟΜΗΝΙΑ</span><strong>{formatDate(booking.created_time)}</strong></div>
            <div className="recent-booking-total"><span className={`state-pill ${cancelled ? 'cancelled' : 'accepted'}`}>{cancelled ? 'Ακυρωμένη' : 'Επιβεβαιωμένη'}</span><strong>€{Number(booking.total_cost || 0).toFixed(2)}</strong></div>
          </div>
        })}
        {!recentBookingsLoading && !recentBookingsError && !recentBookings.length && <p className="organizer-view-muted">Δεν υπάρχουν κρατήσεις για αυτή την εκδήλωση.</p>}
      </Reveal>

      <CancelNotifyModal event={confirmCancel ? event : null} onClose={() => setConfirmCancel(false)} onConfirm={cancelWithMessage} />
      {confirmDelete && (
        <div className="modal-backdrop" role="presentation" onMouseDown={currentEvent => { if (currentEvent.target === currentEvent.currentTarget && !deleteLoading) setConfirmDelete(false) }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-event-detail-title">
            <p className="eyebrow">Διαγραφή εκδήλωσης</p>
            <h2 id="delete-event-detail-title">Διαγραφή εκδήλωσης;</h2>
            <p>Είσαι σίγουρος ότι θέλεις να διαγράψεις την εκδήλωση «{event.title}»; Δημοσιευμένη εκδήλωση διαγράφεται μόνο όταν δεν έχει κρατήσεις και η ενέργεια δεν μπορεί να αναιρεθεί.</p>
            <div className="modal-actions">
              <button className="btn ghost sm" type="button" onClick={() => setConfirmDelete(false)} disabled={deleteLoading}>Ακύρωση</button>
              <button className="btn danger sm" type="button" onClick={deleteEvent} disabled={deleteLoading}>{deleteLoading ? 'Διαγράφεται…' : 'Διαγραφή'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
