import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import CancelNotifyModal from '../components/CancelNotifyModal'
import PageBackLink from '../components/PageBackLink'
import PageSizeControl from '../components/PageSizeControl'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { cancelEventToBackend, fetchEventBookings, fetchEventById, fetchEventTickets } from '../lib/data'
import { apiErrorMessage, formatDate } from '../lib/utils'

const BOOKING_SORT_FIELDS = [
  {value: 'created_time', label: 'Ημερομηνία'},
  {value: 'count', label: 'Ποσότητα'},
  {value: 'total_cost', label: 'Κόστος'},
]

function BookingPagination({page, hasNext, onPrevious, onNext, onPage}) {
  return (
    <nav className="admin-pagination" aria-label="Σελίδες κρατήσεων">
      <button className="page-control" type="button" onClick={onPrevious} disabled={page === 1}>‹</button>
      {page > 1 && <button className="page-number" type="button" onClick={() => onPage(page - 1)}>{page - 1}</button>}
      <button className="page-number active" type="button" aria-current="page">{page}</button>
      {hasNext && <button className="page-number" type="button" onClick={() => onPage(page + 1)}>{page + 1}</button>}
      <button className="page-control" type="button" onClick={onNext} disabled={!hasNext}>›</button>
    </nav>
  )
}

function ChevronDownIcon() {
  return <svg className="toolbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
}

function SortDirectionIcon({order}) {
  return (
    <svg className="toolbar-icon direction-icon" viewBox="0 0 24 24" aria-hidden="true">
      {order === 'asc' ? <><path d="M12 19V5" /><path d="m7 10 5-5 5 5" /></> : <><path d="M12 5v14" /><path d="m7 14 5 5 5-5" /></>}
    </svg>
  )
}

function ToolbarSelect({className = '', value, options, onChange}) {
  const [open, setOpen] = useState(false)
  const selected = options.find(option => option.value === value) || options[0]
  return (
    <div className={`admin-toolbar-select custom-select ${className} ${open ? 'open' : ''}`}>
      <button className="admin-toolbar-trigger" type="button" onClick={() => setOpen(current => !current)} aria-haspopup="listbox" aria-expanded={open}>
        <span>{selected.label}</span>
        <ChevronDownIcon />
      </button>
      {open && <div className="select-menu" role="listbox">
        {options.map(option => <button key={option.value} className={`select-option ${option.value === value ? 'active' : ''}`} type="button" role="option" aria-selected={option.value === value} onClick={() => { onChange(option.value); setOpen(false) }}>
          <span>{option.label}</span>{option.value === value && <small>✓</small>}
        </button>)}
      </div>}
    </div>
  )
}

export default function OrganizerEventBookingsPage() {
  const {id} = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const {isAdmin, isOrganizer, organizerEvents, cancelOrganizerEvent, showToast} = useApp()
  const navigationEvent = location.state?.event
  const contextEvent = organizerEvents.find(item => String(item.id) === String(id))
  const [loadedEvent, setLoadedEvent] = useState(null)
  const [eventLoading, setEventLoading] = useState(!contextEvent && !navigationEvent)
  const [eventError, setEventError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelLoading, setCancelLoading] = useState(false)
  const [apiBookings, setApiBookings] = useState([])
  const [eventTickets, setEventTickets] = useState([])
  const [bookingsRefreshKey, setBookingsRefreshKey] = useState(0)
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [bookingsError, setBookingsError] = useState('')
  const event = loadedEvent || contextEvent || navigationEvent
  const eventId = event?.id
  const requestedBookingSort = searchParams.get('field') || 'created_time'
  const bookingSort = BOOKING_SORT_FIELDS.some(option => option.value === requestedBookingSort) ? requestedBookingSort : 'created_time'
  const bookingOrder = searchParams.get('order') === 'asc' ? 'asc' : 'desc'
  const bookingPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const bookingPageSize = Number(searchParams.get('limit')) === 10 ? 10 : 5

  useEffect(() => {
    if (!id || isAdmin || !isOrganizer) return undefined
    let ignore = false
    const hasPreviewEvent = Boolean(contextEvent || navigationEvent)
    if (!hasPreviewEvent) setEventLoading(true)
    setEventError('')
    fetchEventById(id).then(result => {
      if (!ignore) setLoadedEvent(result.event)
    }).catch(requestError => {
      if (!ignore && !hasPreviewEvent) setEventError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση της εκδήλωσης.'))
    }).finally(() => {
      if (!ignore) setEventLoading(false)
    })
    return () => {
      ignore = true
    }
  }, [contextEvent, id, isAdmin, isOrganizer, navigationEvent])

  useEffect(() => {
    if (isAdmin || !eventId) return undefined
    let ignore = false
    setBookingsLoading(true)
    setBookingsError('')
    fetchEventBookings(eventId, {
      offset: (bookingPage - 1) * bookingPageSize,
      limit: bookingPageSize,
      field: bookingSort,
      order: bookingOrder,
    }).then(result => {
      if (!result.bookings.length && bookingPage > 1) {
        updateBookingParams({page: Math.max(1, bookingPage - 1)})
        return
      }
      if (!ignore) setApiBookings(result.bookings || [])
    }).catch(requestError => {
      if (!ignore) setBookingsError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση των κρατήσεων.'))
    }).finally(() => {
      if (!ignore) setBookingsLoading(false)
    })
    return () => {
      ignore = true
    }
  }, [eventId, isAdmin, bookingPage, bookingPageSize, bookingSort, bookingOrder, bookingsRefreshKey])

  useEffect(() => {
    if (isAdmin || !eventId) return undefined
    let ignore = false
    fetchEventTickets(eventId).then(result => {
      if (!ignore) setEventTickets(result.tickets || [])
    }).catch(() => {
      if (!ignore) setEventTickets(event?.ticket_types || [])
    })
    return () => {
      ignore = true
    }
  }, [eventId, isAdmin])

  if (!isOrganizer && !isAdmin) return <Navigate to="/login" replace />
  if (eventLoading) return <div className="container page"><div className="skeleton skeleton-block organizer-view-loading" /></div>
  if (!event) {
    return <div className="container page"><div className="empty"><span className="empty-mark">!</span><h3>Δεν βρέθηκε η εκδήλωση</h3><p>{eventError || 'Η εκδήλωση δεν είναι διαθέσιμη.'}</p><PageBackLink className="btn primary sm" to={location.state?.from || (isAdmin ? '/admin/events' : '/organizer/events')}>Πίσω στα events</PageBackLink></div></div>
  }
  const bookings = isAdmin ? (event.bookings || []) : apiBookings
  const ticketsById = new Map([...(event?.ticket_types || []), ...eventTickets].map(ticket => [String(ticket.id), ticket]))
  const returnPath = location.state?.from || (isAdmin ? '/admin/events' : '/organizer/events')
  const listPath = location.state?.listFrom || (isAdmin ? '/admin/events' : '/organizer/events')

  function updateBookingParams(changes) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === 'all' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    navigate(`${location.pathname}?${next.toString()}`, {replace: true})
  }

  function changeBookingPageSize(size) {
    const currentIndex = (bookingPage - 1) * bookingPageSize
    updateBookingParams({limit: size, page: Math.floor(currentIndex / size) + 1})
  }

  async function cancelWithMessage(message) {
    if (cancelLoading) return
    setCancelLoading(true)
    try {
      const cancelledEvent = await cancelEventToBackend(event.id, message)
      cancelOrganizerEvent(event.id)
      setLoadedEvent(current => ({...(current || event), ...cancelledEvent, state: 'cancelled'}))
      setBookingsRefreshKey(current => current + 1)
      setConfirmCancel(false)
      showToast('Η εκδήλωση ακυρώθηκε και στάλθηκε ενημέρωση στους συμμετέχοντες.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η ακύρωση της εκδήλωσης.'))
    } finally {
      setCancelLoading(false)
    }
  }

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: isAdmin ? 'Admin events' : 'Τα events μου', to: listPath}, {label: event.title, to: returnPath}, {label: 'Κρατήσεις'}]} />
      <PageBackLink to={returnPath}>{isAdmin ? 'Πίσω στο event' : 'Πίσω στην εκδήλωση'}</PageBackLink>
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Bookings</p>
          <h1 className="section-title">{event.title}</h1>
        </div>
        <div className="organizer-booking-actions">
          {!isAdmin && <button className="btn ghost danger" type="button" disabled={event.state !== 'published'} onClick={() => setConfirmCancel(true)}>
            Ακύρωση &amp; ενημέρωση
          </button>}
        </div>
      </Reveal>
      {!isAdmin && <Reveal className="admin-list-tools organizer-list-tools">
        <div className="admin-event-toolbar">
          <div className="admin-toolbar-sort" aria-label="Ταξινόμηση κρατήσεων">
            <ToolbarSelect className="admin-sort-menu" value={bookingSort} options={BOOKING_SORT_FIELDS} onChange={value => updateBookingParams({field: value, page: 1})} />
            <button className={`admin-dir-toggle ${bookingOrder}`} type="button" onClick={() => updateBookingParams({order: bookingOrder === 'asc' ? 'desc' : 'asc', page: 1})} aria-label={bookingOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}><SortDirectionIcon order={bookingOrder} /></button>
          </div>
          <PageSizeControl value={bookingPageSize} onChange={changeBookingPageSize} />
        </div>
      </Reveal>}
      <div className="admin-table">
        {bookingsLoading && <div className="empty"><h3>Φορτώνονται οι κρατήσεις…</h3></div>}
        {!bookingsLoading && bookings.map(booking => {
          const customerName = booking.user_name || [booking.user?.first_name, booking.user?.last_name].filter(Boolean).join(' ') || `Χρήστης #${booking.user?.id || booking.user_id || '—'}`
          const customerInitial = customerName.charAt(0).toUpperCase()
          const cancelled = booking.active === false || booking.state === 'cancelled'
          return (
            <Reveal className="organizer-booking-directory-row" key={booking.id}>
              <div className="organizer-booking-customer">
                <span className="organizer-booking-avatar" aria-hidden="true">{customerInitial}</span>
                <div>
                  <strong>{customerName}</strong>
                  <small>{booking.user?.email || 'Email μη διαθέσιμο'}</small>
                </div>
              </div>
              <div className="organizer-booking-details">
                <span className="booking-detail-item booking-detail-ticket"><b>Εισιτήριο</b><strong>{ticketsById.get(String(booking.ticket_type_id))?.name || booking.ticket_name || `Εισιτήριο #${booking.ticket_type_id}`} <em>× {booking.count}</em></strong></span>
                <span className="booking-detail-item booking-detail-date"><b>Ημερομηνία</b><strong>{formatDate(booking.created_time)}</strong></span>
              </div>
              <div className="organizer-booking-total">
                <span className={`state-pill ${cancelled ? 'cancelled' : 'accepted'}`}>{cancelled ? 'Ακυρωμένη' : 'Επιβεβαιωμένη'}</span>
                <strong>€{Number(booking.total ?? booking.total_cost ?? 0).toFixed(2)}</strong>
              </div>
            </Reveal>
          )
        })}
        {!bookingsLoading && bookingsError && <div className="empty"><h3>{bookingsError}</h3></div>}
        {!bookingsLoading && !bookingsError && !bookings.length && (
          <div className="empty">
            <span className="empty-mark">0</span>
            <h3>Δεν υπάρχουν κρατήσεις</h3>
            <p>{isAdmin ? 'Το event είναι ορατό στον διαχειριστή, αλλά δεν έχει κρατήσεις.' : 'Μπορείς ακόμη να διαγράψεις την εκδήλωση από τη λίστα σου.'}</p>
            <PageBackLink className="btn primary sm" to={returnPath}>Πίσω</PageBackLink>
          </div>
        )}
      </div>
      {!isAdmin && !bookingsLoading && !bookingsError && Boolean(bookings.length || bookingPage > 1) && <BookingPagination
        page={bookingPage}
        hasNext={bookings.length === bookingPageSize}
        onPrevious={() => updateBookingParams({page: Math.max(1, bookingPage - 1)})}
        onNext={() => updateBookingParams({page: bookingPage + 1})}
        onPage={nextPage => updateBookingParams({page: nextPage})}
      />}
      {!isAdmin && <CancelNotifyModal event={confirmCancel ? event : null} onClose={() => !cancelLoading && setConfirmCancel(false)} onConfirm={cancelWithMessage} loading={cancelLoading} />}
    </div>
  )
}
