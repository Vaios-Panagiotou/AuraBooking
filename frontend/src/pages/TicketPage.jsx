import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { fetchEventById } from '../lib/data'
import { apiErrorMessage, formatDate, getImage, handleImageError } from '../lib/utils'

function createMockQr() {
  const size = 21
  const cells = []
  const finder = (row, column) => {
    const inTopLeft = row < 7 && column < 7
    const inTopRight = row < 7 && column >= size - 7
    const inBottomLeft = row >= size - 7 && column < 7
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null
    const localRow = inBottomLeft ? row - (size - 7) : row
    const localColumn = inTopRight ? column - (size - 7) : column
    return localRow === 0 || localRow === 6 || localColumn === 0 || localColumn === 6 || (localRow >= 2 && localRow <= 4 && localColumn >= 2 && localColumn <= 4)
  }
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      const finderCell = finder(row, column)
      const filled = finderCell === null ? ((row * 13 + column * 7 + row * column) % 11 < 5) : finderCell
      cells.push(filled)
    }
  }
  return cells
}

const MOCK_QR_CELLS = createMockQr()

function ticketCountLabel(value) {
  const count = Number(value) || 1
  return `${count} ${count === 1 ? 'εισιτήριο' : 'εισιτήρια'}`
}

export default function TicketPage() {
  const {id} = useParams()
  const location = useLocation()
  const {token, bookings} = useApp()
  const initialBooking = location.state?.booking || bookings.find(item => String(item.id) === String(id))
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token || !initialBooking) {
      setLoading(false)
      return undefined
    }
    let ignore = false
    async function loadTicket() {
      try {
        const eventResult = await fetchEventById(initialBooking.event_id || initialBooking.eventId)
        if (!ignore) setEvent(eventResult?.event || {})
      } catch (requestError) {
        if (!ignore) setError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση του εισιτηρίου.'))
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    loadTicket()
    return () => { ignore = true }
  }, [id, token, initialBooking])

  if (!token) return <Navigate to="/login" replace />
  const bookingEventId = initialBooking?.event_id || initialBooking?.eventId
  const ticket = event?.ticket_types?.find(item => Number(item.id) === Number(initialBooking?.ticket_type_id))
  const booking = initialBooking && {
    ...event,
    ...initialBooking,
    eventId: bookingEventId,
    title: initialBooking.title || event?.title || `Εκδήλωση #${bookingEventId}`,
    venue: initialBooking.venue || event?.venue || '',
    city: initialBooking.city || event?.city || '',
    startTime: initialBooking.startTime || event?.start_time || initialBooking.created_time,
    endTime: initialBooking.endTime || event?.end_time || '',
    ticketName: initialBooking.ticketName || initialBooking.ticket_name || ticket?.name || `Εισιτήριο #${initialBooking.ticket_type_id}`,
    unitPrice: Number(initialBooking.ticketPrice ?? initialBooking.ticket_price ?? ticket?.price ?? initialBooking.total_cost / Math.max(1, Number(initialBooking.count || 1))),
    total: initialBooking.total ?? initialBooking.total_cost,
    active: initialBooking.active ?? String(initialBooking.state).toLowerCase() !== 'cancelled',
  }
  if (loading) return <div className="container page"><div className="empty"><h3>Φορτώνεται το εισιτήριο…</h3></div></div>
  if (!booking) return <div className="container page"><div className="empty"><h3>{error || 'Το εισιτήριο δεν βρέθηκε.'}</h3><PageBackLink className="btn primary sm" to={location.state?.from || "/bookings"}>Πίσω στις κρατήσεις</PageBackLink></div></div>

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Κρατήσεις', to: '/bookings'}, {label: booking.orderId || booking.id}]} />
      <PageBackLink to="/bookings">Πίσω στις κρατήσεις</PageBackLink>
      <Reveal className="ticket-page-shell">
        <section className="digital-ticket">
          <img className="digital-ticket-image" src={getImage(booking)} onError={imageEvent => handleImageError(imageEvent, booking)} alt="" />
          <div className="digital-ticket-head">
            <div>
              <p className="eyebrow">Το εισιτήριό σου</p>
              <span className={`state-pill ${booking.active === false ? 'cancelled' : 'accepted'}`}>{booking.active === false ? 'Ακυρωμένη κράτηση' : 'Επιβεβαιωμένο εισιτήριο'}</span>
            </div>
            <strong className="ticket-reference">{booking.orderId || `AB-${booking.id}`}</strong>
          </div>
          <div className="digital-ticket-title">
            <h1>{booking.title}</h1>
            <p>{[booking.venue, booking.city].filter(Boolean).join(', ') || 'Τοποθεσία εκδήλωσης'}</p>
          </div>
          <div className="ticket-event-summary">
            <span><small>Ημερομηνία & ώρα</small><b>{formatDate(booking.startTime)}</b></span>
            <span><small>Κράτηση</small><b>#{booking.id}</b></span>
          </div>
          <div className="qr-box" aria-label="Mock QR ticket">
            <span className="mock-qr" aria-hidden="true">{MOCK_QR_CELLS.map((filled, index) => <i className={filled ? 'filled' : ''} key={index} />)}</span>
            <small>Σκάναρε στην είσοδο</small>
          </div>
          <div className="ticket-data-grid">
            <span><small>Τύπος εισιτηρίου</small><b>{booking.ticketName}</b></span>
            <span><small>Ποσότητα</small><b>{ticketCountLabel(booking.count)}</b></span>
            <span><small>Τιμή ανά εισιτήριο</small><b>€{Number(booking.unitPrice || 0).toFixed(2)}</b></span>
            <span><small>Σύνολο πληρωμής</small><b>€{Number(booking.total || 0).toFixed(2)}</b></span>
            <span><small>Κατάσταση</small><b>{booking.active === false ? 'Ακυρωμένο' : 'Ενεργό'}</b></span>
            <span><small>Ημερομηνία αγοράς</small><b>{formatDate(booking.created_time)}</b></span>
          </div>
          <div className="digital-ticket-actions">
            <Link className="btn primary" to={`/event/${booking.eventId}`} state={{from: `/ticket/${booking.id}`}}>Στοιχεία εκδήλωσης</Link>
            <button className="btn ghost" type="button" onClick={() => window.print()}>Λήψη / Εκτύπωση</button>
          </div>
        </section>
      </Reveal>
    </div>
  )
}
