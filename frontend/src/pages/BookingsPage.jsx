import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import ParticipantAccountTabs from '../components/ParticipantAccountTabs'
import PageSizeControl from '../components/PageSizeControl'
import { useApp } from '../lib/context'
import { fetchMyBookings } from '../lib/data'
import { apiErrorMessage, formatDate } from '../lib/utils'

const BOOKING_SORT_FIELDS = [
  {value: 'created_time', label: 'Ημερομηνία'},
  {value: 'id', label: 'Κωδικός'},
  {value: 'count', label: 'Ποσότητα'},
  {value: 'total_cost', label: 'Κόστος'},
  {value: 'state', label: 'Κατάσταση'},
  {value: 'event_id', label: 'Εκδήλωση'},
]

const BOOKING_STATE_FILTERS = [
  {value: 'all', label: 'Όλες οι κρατήσεις'},
  {value: 'confirmed', label: 'Επιβεβαιωμένες'},
  {value: 'cancelled', label: 'Ακυρωμένες'},
]

const EVENT_STATE_FILTERS = [
  {value: 'all', label: 'Όλες οι εκδηλώσεις'},
  {value: 'published', label: 'Δημοσιευμένες'},
  {value: 'completed', label: 'Ολοκληρωμένες'},
  {value: 'cancelled', label: 'Ακυρωμένες'},
]

function ChevronDownIcon() {
  return <svg className="toolbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
}

function SortDirectionIcon({order}) {
  return <svg className="toolbar-icon direction-icon" viewBox="0 0 24 24" aria-hidden="true">{order === 'asc' ? <><path d="M12 19V5" /><path d="m7 10 5-5 5 5" /></> : <><path d="M12 5v14" /><path d="m7 14 5 5 5-5" /></>}</svg>
}

function BookingToolbarSelect({value, options, onChange, className = '', open = false, onToggle}) {
  const selected = options.find(option => option.value === value) || options[0]
  return (
    <div className={`admin-toolbar-select custom-select ${className} ${open ? 'open' : ''}`}>
      <button className="admin-toolbar-trigger" type="button" onClick={onToggle} aria-haspopup="listbox" aria-expanded={open}>
        <span>{selected.label}</span><ChevronDownIcon />
      </button>
      {open && <div className="select-menu" role="listbox">
        {options.map(option => <button key={option.value} className={`select-option ${option.value === value ? 'active' : ''}`} type="button" role="option" aria-selected={option.value === value} onClick={() => onChange(option.value)}>
          <span>{option.label}</span>{option.value === value && <small>✓</small>}
        </button>)}
      </div>}
    </div>
  )
}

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

export default function BookingsPage() {
  const {token, profile, savedEvents, reminders, waitlist, unreadCount} = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [apiBookings, setApiBookings] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openFilter, setOpenFilter] = useState(null)
  const requestedSort = searchParams.get('field') || 'created_time'
  const bookingSort = BOOKING_SORT_FIELDS.some(option => option.value === requestedSort) ? requestedSort : 'created_time'
  const bookingOrder = searchParams.get('order') === 'asc' ? 'asc' : 'desc'
  const requestedBookingState = searchParams.get('booking_state') || 'all'
  const bookingState = BOOKING_STATE_FILTERS.some(option => option.value === requestedBookingState) ? requestedBookingState : 'all'
  const requestedEventState = searchParams.get('event_state') || 'all'
  const eventState = EVENT_STATE_FILTERS.some(option => option.value === requestedEventState) ? requestedEventState : 'all'
  const bookingPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const bookingPageSize = Number(searchParams.get('limit')) === 10 ? 10 : 5

  function updateBookingParams(changes) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => {
      if (value == null || value === '' || value === 'all') next.delete(key)
      else next.set(key, String(value))
    })
    setSearchParams(next)
  }

  useEffect(() => {
    if (!token || profile?.role !== 'participant') return undefined
    let ignore = false
    setLoading(true)
    setError('')
    async function loadBookings() {
      try {
        const result = await fetchMyBookings({
          offset: (bookingPage - 1) * bookingPageSize,
          limit: bookingPageSize,
          field: bookingSort,
          order: bookingOrder,
          bookingState: bookingState === 'all' ? null : bookingState,
          eventState: eventState === 'all' ? null : eventState,
        })
        const loadedBookings = result.bookings || []
        if (ignore) return
        if (!loadedBookings.length && bookingPage > 1) {
          updateBookingParams({page: bookingPage - 1})
          return
        }
        setApiBookings(loadedBookings)
      } catch (requestError) {
        if (!ignore) setError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση των κρατήσεων.'))
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    loadBookings()
    return () => {
      ignore = true
    }
  }, [profile?.role, token, bookingPage, bookingPageSize, bookingSort, bookingOrder, bookingState, eventState])

  if (!token) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Κρατήσεις'}]} />
        <PageBackLink to="/account">Πίσω στον λογαριασμό</PageBackLink>
        <div className="gate">
          <span className="gate-icon">🎟</span>
          <h2>Οι κρατήσεις σου</h2>
          <p>Συνδέσου για να δεις και να διαχειριστείς τις κρατήσεις σου σε εισιτήρια εκδηλώσεων.</p>
          <div className="hero-actions">
            <Link className="btn primary" to="/login">Σύνδεση</Link>
          </div>
        </div>
      </div>
    )
  }

  const bookings = apiBookings.map(booking => {
    return {
      ...booking,
      eventId: booking.event_id,
      title: booking.event_title || `Εκδήλωση #${booking.event_id}`,
      venue: booking.venue || '',
      city: booking.city || '',
      type: booking.event_type || '',
      ticketName: booking.ticket_name || `Εισιτήριο #${booking.ticket_type_id}`,
      ticketPrice: booking.ticket_price,
      total: booking.total_cost,
      startTime: booking.start_time || booking.created_time,
      active: String(booking.state).toLowerCase() !== 'cancelled',
    }
  })

  const mine = item => Number(item.userId) === Number(profile?.id)
  const mySaved = savedEvents.filter(mine)
  const myReminders = reminders.filter(mine)
  const myWaitlist = waitlist.filter(mine)

  return (
    <div className="container page bookings-page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Κρατήσεις'}]} />
      <PageBackLink to="/account">Πίσω στον λογαριασμό</PageBackLink>
      <ParticipantAccountTabs unreadCount={unreadCount} />

      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Οι κρατήσεις σου</p>
          <h1 className="section-title">Κρατήσεις</h1>
        </div>
        <p className="section-note">
          Όλες οι κρατήσεις του λογαριασμού σου, με στοιχεία εκδήλωσης, εισιτηρίου και πληρωμής.
        </p>
      </Reveal>

      <Reveal className="admin-list-tools organizer-list-tools booking-page-tools">
        <div className="admin-event-toolbar">
          <div className="admin-toolbar-sort" aria-label="Ταξινόμηση κρατήσεων">
            <BookingToolbarSelect className="booking-sort-filter" value={bookingSort} options={BOOKING_SORT_FIELDS} open={openFilter === 'sort'} onToggle={() => setOpenFilter(current => current === 'sort' ? null : 'sort')} onChange={value => { updateBookingParams({field: value, page: 1}); setOpenFilter(null) }} />
            <button className={`admin-dir-toggle ${bookingOrder}`} type="button" onClick={() => updateBookingParams({order: bookingOrder === 'asc' ? 'desc' : 'asc', page: 1})} aria-label={bookingOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}>
              <SortDirectionIcon order={bookingOrder} />
            </button>
          </div>
          <BookingToolbarSelect className="booking-state-filter" value={bookingState} options={BOOKING_STATE_FILTERS} open={openFilter === 'booking'} onToggle={() => setOpenFilter(current => current === 'booking' ? null : 'booking')} onChange={value => { updateBookingParams({booking_state: value, page: 1}); setOpenFilter(null) }} />
          <BookingToolbarSelect className="event-state-filter" value={eventState} options={EVENT_STATE_FILTERS} open={openFilter === 'event'} onToggle={() => setOpenFilter(current => current === 'event' ? null : 'event')} onChange={value => { updateBookingParams({event_state: value, page: 1}); setOpenFilter(null) }} />
          <PageSizeControl value={bookingPageSize} onChange={limit => updateBookingParams({limit, page: 1})} />
        </div>
      </Reveal>

      {loading ? <div className="empty"><h3>Φορτώνονται οι κρατήσεις…</h3></div> : bookings.length ? (
        <>
          <div className="booking-list">
            {bookings.map((booking, index) => (
              <Reveal key={booking.id} delay={Math.min(index * 40, 200)}>
                <article className="organizer-booking-directory-row participant-booking-row">
                  <div className="organizer-booking-customer">
                    <div>
                      <strong>{booking.title}</strong>
                      {[booking.venue, booking.city].filter(Boolean).join(', ') && <small>{[booking.venue, booking.city].filter(Boolean).join(', ')}</small>}
                    </div>
                  </div>
                  <div className="organizer-booking-details">
                    <span className="booking-detail-item booking-detail-ticket"><b>Εισιτήριο</b><strong>{booking.ticketName} <em>× {booking.count}</em></strong></span>
                    <span className="booking-detail-item booking-detail-date"><b>Ημερομηνία</b><strong>{formatDate(booking.startTime)}</strong></span>
                  </div>
                  <div className="organizer-booking-total">
                    <span className={`state-pill ${booking.active ? 'accepted' : 'cancelled'}`}>{booking.active ? 'Επιβεβαιωμένη' : 'Ακυρωμένη'}</span>
                    <strong>€{Number(booking.total || 0).toFixed(2)}</strong>
                    <div className="booking-actions">
                      <Link className="btn ghost sm" to={`/ticket/${booking.id}`} state={{booking, from: '/bookings'}}>Εισιτήριο</Link>
                      <Link className="btn ghost sm" to={`/event/${booking.eventId}`} state={{from: '/bookings'}}>Εκδήλωση</Link>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
          <BookingPagination
            page={bookingPage}
            hasNext={bookings.length === bookingPageSize}
            onPrevious={() => updateBookingParams({page: Math.max(1, bookingPage - 1)})}
            onNext={() => updateBookingParams({page: bookingPage + 1})}
            onPage={page => updateBookingParams({page})}
          />
        </>
      ) : (
        <div className="empty">
          <span className="empty-mark">🎟</span>
          <h3>Δεν έχεις κρατήσεις ακόμα</h3>
          <p>{error || 'Βρες την επόμενη εκδήλωσή σου και κάνε την πρώτη κράτηση.'}</p>
          <Link className="btn primary sm" to="/events">Αναζήτηση εκδηλώσεων</Link>
        </div>
      )}

      {!!(mySaved.length || myReminders.length || myWaitlist.length) && (
        <section className="section personal-ticket-hub">
          <Reveal className="section-head">
            <div>
              <p className="eyebrow">Personal hub</p>
              <h2 className="section-title">Αποθηκευμένα & υπενθυμίσεις</h2>
            </div>
          </Reveal>
          <div className="hub-grid">
            <div className="manager-panel">
              <h3>Saved</h3>
              {mySaved.map(item => <Link className="hub-link" key={`${item.userId}-${item.eventId}`} to={`/event/${item.eventId}`}>{item.title}<small>{item.city || '—'}</small></Link>)}
              {!mySaved.length && <p className="mega-empty">Δεν έχεις saved events.</p>}
            </div>
            <div className="manager-panel">
              <h3>Reminders</h3>
              {myReminders.map(item => <Link className="hub-link" key={`${item.userId}-${item.eventId}`} to={`/event/${item.eventId}`}>{item.title}<small>{formatDate(item.startTime)}</small></Link>)}
              {!myReminders.length && <p className="mega-empty">Δεν έχεις υπενθυμίσεις.</p>}
            </div>
            <div className="manager-panel">
              <h3>Waitlist</h3>
              {myWaitlist.map(item => <Link className="hub-link" key={`${item.userId}-${item.eventId}`} to={`/event/${item.eventId}`}>{item.title}<small>Σε λίστα αναμονής</small></Link>)}
              {!myWaitlist.length && <p className="mega-empty">Δεν είσαι σε λίστα αναμονής.</p>}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
