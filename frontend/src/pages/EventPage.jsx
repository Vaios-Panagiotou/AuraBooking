import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import DateBadge from '../components/DateBadge'
import Reveal from '../components/Reveal'
import AdminModeBanner from '../components/AdminModeBanner'
import PageBackLink from '../components/PageBackLink'
import CategoryHover from '../components/CategoryHover'
import MapOpenLink from '../components/MapOpenLink'
import { useApp } from '../lib/context'
import { useI18n } from '../lib/i18n'
import { createEventBooking, fetchEventById, recordEventVisit } from '../lib/data'
import { apiErrorMessage, formatDate, getImage, getStart, handleImageError, priceRange, resolveMediaUrl } from '../lib/utils'

function Detail({label, value}) {
  return (
    <div className="detail-box">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

function roleLabel(role) {
  if (role === 'superuser') return 'Διαχειριστής'
  if (role === 'organizer') return 'Διοργανωτής'
  if (role === 'participant') return 'Συμμετέχων'
  return role || 'Λογαριασμός'
}

function bookingErrorMessage(error, {requested, available, ticketName, language}) {
  if (error?.response?.status === 409) {
    if (language === 'en') {
      return `You requested ${requested} ${requested === 1 ? 'ticket' : 'tickets'}, but only ${available} ${available === 1 ? 'is' : 'are'} available for ${ticketName}.`
    }
    return `Ζήτησες ${requested} ${requested === 1 ? 'εισιτήριο' : 'εισιτήρια'}, αλλά απομένουν μόνο ${available} ${available === 1 ? 'διαθέσιμο' : 'διαθέσιμα'} για το ${ticketName}.`
  }
  return language === 'en'
    ? 'We could not complete the booking. Please try again.'
    : 'Δεν μπορέσαμε να ολοκληρώσουμε την κράτηση. Δοκίμασε ξανά.'
}

function BeforeIcon({type}) {
  const paths = {
    doors: <><path d="M5 20V4h14v16" /><path d="M9 20v-4h6v4M8 8h.01M12 8h.01M16 8h.01" /></>,
    entry: <><path d="M4 5h16v14H4z" /><path d="M8 9h8M8 13h5" /><path d="m16 16 2 2 3-3" /></>,
    policy: <><path d="m12 3 7 3v5c0 4.4-2.9 8-7 10-4.1-2-7-5.6-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
    access: <><circle cx="12" cy="5" r="2" /><path d="M8 21v-5l2-4m6 9v-5l-2-4m-6 0h8M5 14h4" /></>,
  }
  return <svg className="before-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[type]}</svg>
}

function EventMap({event}) {
  const lat = Number(event.cord_latitude)
  const lon = Number(event.cord_longitude)
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon)
  const label = [event.venue, event.address, event.city].filter(Boolean).join(', ')

  if (!hasCoords) {
    return (
      <div className="map-box">
        <div className="map-empty">{label || 'Τοποθεσία εκδήλωσης'}</div>
      </div>
    )
  }

  const delta = 0.012
  const bbox = [lon - delta, lat - delta, lon + delta, lat + delta].join(',')
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`
  const openUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`

  return (
    <div className="map-box">
      <iframe
        src={mapUrl}
        title={`Χάρτης για ${event.title}`}
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />
      <div className="map-pin-card">
        <span className="map-pin-dot" />
        <div>
          <strong>{event.venue || event.city}</strong>
          <small>{label}</small>
        </div>
      </div>
      <MapOpenLink href={openUrl} />
    </div>
  )
}

export default function EventPage() {
  const {id} = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const {
    token,
    profile,
    isAdmin,
    isOrganizer,
    isParticipant,
    setApiState,
    showToast,
  } = useApp()
  const {language} = useI18n()
  const [event, setEvent] = useState(null)
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [bookingSubmitting, setBookingSubmitting] = useState(false)
  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [bookingFinalConfirmOpen, setBookingFinalConfirmOpen] = useState(false)
  const [ticketQuantity, setTicketQuantity] = useState(1)
  const [bookingError, setBookingError] = useState('')
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const navigationEvent = location.state?.event
  const searchParams = new URLSearchParams(location.search)
  const adminMode = isAdmin && searchParams.get('admin') === '1'
  const catalogMode = location.state?.from === '/events' || searchParams.get('from') === 'events'
  const recommendationMode = searchParams.get('recommended') === '1' && profile?.role === 'participant'
  const bookingMode = location.state?.from === '/bookings'
  const organizerMode = isOrganizer && !isAdmin && !catalogMode
  const accountState = String(profile?.state || '').toLowerCase()
  const accountRestricted = accountState === 'pending' || accountState === 'rejected'

  useEffect(() => {
    let ignore = false
    const hasNavigationEvent = navigationEvent && String(navigationEvent.id) === String(id)

    if (hasNavigationEvent) {
      setEvent(navigationEvent)
      setSelectedTicketId(navigationEvent.ticket_types?.[0]?.id ?? null)
      setActiveImageIndex(0)
      setApiState('live')
      setLoading(false)
    } else {
      setLoading(true)
    }

    async function load() {
      try {
        const result = await fetchEventById(id)
        if (ignore) return
        setEvent(hasNavigationEvent ? {...navigationEvent, ...result.event} : result.event)
        setSelectedTicketId(result.event.ticket_types?.[0]?.id ?? null)
        setActiveImageIndex(0)
        setApiState(result.state)
      } catch {
        if (!ignore) {
          if (!hasNavigationEvent) setEvent(null)
          setApiState('error')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [id, navigationEvent, setApiState])

  useEffect(() => {
    if (!token || profile?.role !== 'participant' || !event?.id) return undefined
    recordEventVisit(event.id).catch(error => {
      showToast(apiErrorMessage(error, 'Η επίσκεψη δεν καταγράφηκε στις προτάσεις σου.'), 'error')
    })
    return undefined
  }, [event?.id, profile?.role, token])

  if (loading) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Εκδηλώσεις', to: '/events'}, {label: '…'}]} />
        <div className="skeleton skeleton-hero" />
        <div className="event-layout">
          <div className="skeleton skeleton-block" />
          <div className="skeleton skeleton-block" />
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Εκδηλώσεις', to: '/events'}, {label: 'Η εκδήλωση δεν βρέθηκε'}]} />
        <div className="empty">
          <span className="empty-mark">∅</span>
          <h3>Η εκδήλωση δεν βρέθηκε</h3>
          <p>Μπορεί να διαγράφηκε ή το link να είναι λάθος.</p>
          <PageBackLink className="btn primary sm" to={location.state?.from || "/events"}>Πίσω στις εκδηλώσεις</PageBackLink>
        </div>
      </div>
    )
  }

  const capacityLabel = event.capacity != null ? Number(event.capacity).toLocaleString('el-GR') : '—'
  const mediaImages = (event.medias || []).map(media => resolveMediaUrl(media?.url)).filter(Boolean)
  const hasSeededMedia = mediaImages.some(image => image.includes('/event-media/'))
  const galleryImages = hasSeededMedia ? [getImage(event)] : mediaImages
  const activeImage = galleryImages[activeImageIndex] || getImage(event)
  const hasTickets = Boolean(event.ticket_types?.length)
  const availableTotal = hasTickets
    ? event.ticket_types.reduce((total, ticket) => total + (Number(ticket.available) || 0), 0)
    : null
  const ticketTotal = hasTickets
    ? event.ticket_types.reduce((total, ticket) => total + (Number(ticket.quantity) || 0), 0)
    : 0
  const availabilityPercentage = ticketTotal > 0
    ? Math.min(100, Math.max(0, Math.round((availableTotal / ticketTotal) * 100)))
    : 0
  const reservedTicketTotal = Math.max(0, ticketTotal - availableTotal)
  const selectedTicket = event.ticket_types?.find(ticket => Number(ticket.id) === Number(selectedTicketId))

  async function submitBooking(submitEvent) {
    submitEvent.preventDefault()
    if (!event) return
    if (!token) {
      navigate(`/login?from=/event/${event.id}`)
      return
    }
    if (accountRestricted) {
      showToast(accountState === 'rejected' ? 'Ο λογαριασμός σου έχει απορριφθεί.' : 'Η κράτηση θα ενεργοποιηθεί μετά την έγκριση του λογαριασμού σου.', 'error')
      return
    }
    if (!isParticipant) {
      showToast('Μόνο συμμετέχοντες μπορούν να κάνουν κράτηση.', 'error')
      return
    }
    if (event.state === 'cancelled') {
      showToast('Η εκδήλωση έχει ακυρωθεί και δεν δέχεται νέες κρατήσεις.', 'error')
      return
    }
    if (!selectedTicket || Number(selectedTicket.available) <= 0) {
      showToast('Το επιλεγμένο εισιτήριο δεν είναι πλέον διαθέσιμο.', 'error')
      return
    }
    if (bookingSubmitting) return
    setBookingSubmitting(true)
    setBookingError('')
    setBookingFinalConfirmOpen(false)
    try {
      const booking = await createEventBooking(event.id, selectedTicket.id, ticketQuantity)
      setBookingModalOpen(false)
      showToast('Η κράτησή σου ολοκληρώθηκε.')
      navigate(`/ticket/${booking.id}`, {
        replace: true,
        state: {
          booking: {
            ...booking,
            eventId: event.id,
            title: event.title,
            venue: event.venue,
            city: event.city,
            startTime: event.start_time,
            ticketName: selectedTicket.name,
            ticketPrice: selectedTicket.price,
            total: booking.total_cost,
          },
        },
      })
    } catch (requestError) {
      setBookingError({
        error: requestError,
        requested: ticketQuantity,
        available: Number(selectedTicket.available),
        ticketName: selectedTicket.name,
      })
    } finally {
      setBookingSubmitting(false)
    }
  }

  return (
    <div className="container page">
      <Breadcrumbs items={adminMode ? [{label: 'Admin', to: '/admin'}, {label: 'Events overview', to: '/admin/events'}, {label: event.title}] : organizerMode ? [{label: 'Αρχική', to: '/'}, {label: 'Τα events μου', to: '/organizer/events'}, {label: event.title}] : recommendationMode ? [{label: 'Αρχική', to: '/'}, {label: 'Προτάσεις', to: '/account/recommendations'}, {label: event.title}] : [{label: 'Αρχική', to: '/'}, {label: 'Εκδηλώσεις', to: '/events'}, {label: event.title}]} />

      {!adminMode && !organizerMode && <PageBackLink to={recommendationMode ? '/account/recommendations' : bookingMode ? '/bookings' : '/events'}>{recommendationMode ? 'Πίσω στις προτάσεις' : bookingMode ? 'Πίσω στις κρατήσεις' : 'Πίσω στις εκδηλώσεις'}</PageBackLink>}

      {adminMode && (
        <AdminModeBanner
          title="Προβολή εκδήλωσης ως διαχειριστής"
          description="Βλέπεις την ίδια δημόσια εικόνα της εκδήλωσης. Οι κρατήσεις παραμένουν κλειδωμένες για τον admin λογαριασμό."
          to={location.state?.from || '/admin/events'}
          toLabel="Πίσω στο overview"
        />
      )}

      {organizerMode && (
        <AdminModeBanner
          eyebrow="Λειτουργία διοργανωτή"
          title="Προβολή εκδήλωσης ως διοργανωτής"
          description="Βλέπεις την ίδια δημόσια εικόνα της εκδήλωσης, μαζί με τις πληροφορίες που χρειάζεσαι για τη διαχείρισή της."
          to={location.state?.from || '/organizer/events'}
          toLabel="Πίσω στα events μου"
        />
      )}

      {recommendationMode && (
        <section className="recommendation-context" aria-label="Προσωποποιημένη πρόταση">
          <span className="recommendation-context-mark" aria-hidden="true">✦</span>
          <div>
            <p className="eyebrow">Πρόταση για εσένα</p>
            <strong>{event.reason_code === 'cold_start_popularity' ? 'Δημοφιλές αυτή τη στιγμή' : 'Επιλεγμένο με βάση τα ενδιαφέροντά σου'}</strong>
            <p>{event.matched_categories?.length ? `Η κατηγορία ${event.matched_categories.join(', ')} ταιριάζει με τις προηγούμενες επιλογές σου.` : 'Το ιστορικό περιήγησης και κρατήσεών σου δείχνει ότι αυτή η εκδήλωση μπορεί να σου ταιριάζει.'}</p>
          </div>
        </section>
      )}

      <Reveal className="event-hero">
        <img src={activeImage} onError={imageEvent => handleImageError(imageEvent, event)} alt={`${event.title} - εικόνα ${activeImageIndex + 1}`} />
        <div className="event-hero-scrim" />
        <DateBadge value={getStart(event)} />
        <div className="event-hero-content">
          <h1 className="event-hero-title">{event.title}</h1>
          <p className="event-hero-meta">{event.venue}, {event.address}, {event.city}, {event.country}</p>
        </div>
        {galleryImages.length > 1 && (
          <div className="event-gallery-controls" aria-label="Φωτογραφίες εκδήλωσης">
            <button className="event-gallery-arrow" type="button" onClick={() => setActiveImageIndex(current => (current - 1 + galleryImages.length) % galleryImages.length)} aria-label="Προηγούμενη φωτογραφία">‹</button>
            <span aria-live="polite">{activeImageIndex + 1} / {galleryImages.length}</span>
            <button className="event-gallery-arrow" type="button" onClick={() => setActiveImageIndex(current => (current + 1) % galleryImages.length)} aria-label="Επόμενη φωτογραφία">›</button>
          </div>
        )}
      </Reveal>
      {galleryImages.length > 1 && (
        <div className="event-gallery-thumbs" aria-label="Επιλογή φωτογραφίας">
          {galleryImages.map((image, index) => (
            <button className={index === activeImageIndex ? 'active' : ''} key={image} type="button" onClick={() => setActiveImageIndex(index)} aria-label={`Προβολή φωτογραφίας ${index + 1}`} aria-pressed={index === activeImageIndex}>
              <img src={image} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      <div className="event-layout">
        <div className="event-main">
          <div className="detail-grid event-stat-bar">
            <Detail label="Έναρξη" value={formatDate(getStart(event))} />
            <Detail label="Λήξη" value={formatDate(event.end_time || event.end_datetime)} />
            <Detail label="Χωρητικότητα" value={<>{capacityLabel}<small>{availableTotal != null ? `${availableTotal.toLocaleString('el-GR')} διαθέσιμα` : '— διαθέσιμα'}</small></>} />
          </div>

          {!!event.categories?.length && (
            <div className="tag-row">
              {event.categories.map(category => (
                <Link className="tag tag-link" to={`/events?category=${encodeURIComponent(category.name)}`} key={category.id || category.name}>
                  <CategoryHover category={category}>{category.name}</CategoryHover>
                </Link>
              ))}
            </div>
          )}

          <section className="event-description">
            <p className="eyebrow">Σχετικά με την εκδήλωση</p>
            <p className="drawer-desc">{event.description}</p>
          </section>

          <section className="before-card">
            <div>
              <p className="eyebrow">Πριν την είσοδο</p>
              <h2>Πριν πας</h2>
            </div>
            <div className="before-grid">
              <div><BeforeIcon type="doors" /><b>Πόρτες</b><small>45 λεπτά πριν την έναρξη</small></div>
              <div><BeforeIcon type="entry" /><b>Είσοδος</b><small>QR ticket + ταυτότητα αν ζητηθεί</small></div>
              <div><BeforeIcon type="policy" /><b>Πολιτική</b><small>Οι κρατήσεις δεν ακυρώνονται από τον χρήστη</small></div>
              <div><BeforeIcon type="access" /><b>Πρόσβαση</b><small>Επικοινώνησε με τον χώρο για ΑμεΑ θέσεις</small></div>
            </div>
          </section>

          <EventMap event={event} />
        </div>

        <aside className="event-side">
          {adminMode ? (
            <div className="booking ticket sticky">
              <div className="ticket-top">
                <div>
                  <p className="eyebrow">Διαχείριση</p>
                  <h3 className="ticket-title">Admin preview</h3>
                  <p className="ticket-event">Η κράτηση είναι κλειδωμένη εδώ. Χρησιμοποίησε το overview για φίλτρα και έλεγχο κατάστασης.</p>
                </div>
              </div>
              <div className="ticket-body">
              <PageBackLink className="btn ghost full" to={location.state?.from || '/admin/events'}>Επιστροφή στο overview</PageBackLink>
              </div>
            </div>
          ) : !token ? (
            <div className="booking ticket sticky">
              <div className="ticket-top">
                <div>
                  <p className="eyebrow">Επισκέπτης</p>
                  <h3 className="ticket-title">Σύνδεση για κράτηση</h3>
                  <p className="ticket-event">Μπορείς να δεις την εκδήλωση ελεύθερα. Για κράτηση χρειάζεται λογαριασμός.</p>
                </div>
              </div>
              <div className="ticket-body">
                <button className="btn primary full" type="button" onClick={() => navigate(`/login?from=/event/${event.id}`)}>Σύνδεση</button>
              </div>
            </div>
          ) : accountRestricted ? (
            <div className={`booking ticket sticky account-restriction-ticket ${accountState}`} role="status">
              <div className="ticket-top">
                <div>
                  <p className="eyebrow">Κατάσταση λογαριασμού</p>
                  <h3 className="ticket-title">{accountState === 'rejected' ? 'Η πρόσβαση έχει κλειδωθεί' : 'Η κράτηση δεν είναι ακόμη διαθέσιμη'}</h3>
                  <p className="ticket-event">
                    {accountState === 'rejected'
                      ? 'Η αίτηση λογαριασμού απορρίφθηκε και δεν μπορείς να πραγματοποιήσεις κρατήσεις.'
                      : 'Ο λογαριασμός σου βρίσκεται υπό έλεγχο. Θα μπορείς να κλείσεις εισιτήρια μόλις εγκριθεί.'}
                  </p>
                </div>
              </div>
              <div className="ticket-body">
                <Link className="btn ghost full" to="/settings?section=account">Προβολή κατάστασης λογαριασμού</Link>
              </div>
            </div>
          ) : !isParticipant ? (
            <div className="booking ticket sticky">
              <div className="ticket-top">
                <div>
                  <p className="eyebrow">{roleLabel(profile?.role)}</p>
                  <h3 className="ticket-title">Μόνο για συμμετέχοντες</h3>
                  <p className="ticket-event">Οι admin και organizer λογαριασμοί δεν μπορούν να κάνουν κρατήσεις.</p>
                </div>
              </div>
            </div>
          ) : (
          <form className="booking ticket sticky" onSubmit={submitBooking}>
            <div className="ticket-top">
              <div>
                <p className="eyebrow">Εισιτήριο</p>
                <h3 className="ticket-title">Κράτηση θέσης</h3>
                <p className="ticket-event">
                  {event.title}, {formatDate(getStart(event))}
                </p>
              </div>
              <span className="ticket-barcode" aria-hidden="true">▮▮▮▮▮▮▮▮</span>
            </div>

            <div className="ticket-notch" aria-hidden="true" />

            <div className="ticket-body">
              {hasTickets ? (
                <>
                  <div className={`ticket-seats ${availabilityPercentage <= 15 ? 'low' : ''}`}>
                    <div className="ticket-seats-head">
                      <span>Διαθεσιμότητα</span>
                      <strong className={availabilityPercentage === 0 ? 'sold-out' : ''}>{availabilityPercentage}%</strong>
                    </div>
                    <div
                      className="ticket-avail"
                      role="progressbar"
                      aria-label="Ποσοστό διαθέσιμων εισιτηρίων"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow={availabilityPercentage}
                    >
                      <span style={{width: `${availabilityPercentage}%`}} />
                    </div>
                    <div className="ticket-seats-meta">
                      <span>{availableTotal.toLocaleString('el-GR')} απομένουν</span>
                      <span>{ticketTotal.toLocaleString('el-GR')} συνολικά</span>
                    </div>
                    <div className="ticket-availability-counts">
                      <div><span>Κρατημένα</span><strong>{reservedTicketTotal.toLocaleString('el-GR')}</strong></div>
                      <div><span>Διαθέσιμα</span><strong>{availableTotal.toLocaleString('el-GR')}</strong></div>
                    </div>
                  </div>
                  <div className="field-label">Τύποι εισιτηρίων</div>
                  <div className="ticket-types">
                    {event.ticket_types.map(ticket => (
                        <button className={`ticket-type ${selectedTicketId === ticket.id ? 'active' : ''}`} key={ticket.id} type="button" onClick={() => setSelectedTicketId(ticket.id)} disabled={Number(ticket.available) === 0}>
                          <span className="ticket-radio" aria-hidden="true">{selectedTicketId === ticket.id ? '•' : ''}</span>
                          <span className="ticket-type-info">
                            <b>{ticket.name}</b>
                            <small className="ticket-type-description">{ticket.description || (ticket.name?.toLowerCase().includes('vip') ? 'Καλύτερη θέα και προνομιακή πρόσβαση' : 'Γενική πρόσβαση στην εκδήλωση')}</small>
                            <small>{ticket.available ?? '—'} / {ticket.quantity ?? '—'} διαθέσιμα</small>
                          </span>
                          <span className="ticket-type-price">€{Number(ticket.price).toFixed(2)}</span>
                        </button>
                    ))}
                  </div>

                  <button
                    className="btn primary full ticket-submit"
                    type="button"
                    onClick={() => {
                      setTicketQuantity(1)
                      setBookingError('')
                      setBookingFinalConfirmOpen(false)
                      setBookingModalOpen(true)
                    }}
                    disabled={bookingSubmitting || event.state !== 'published' || !selectedTicketId || Number(selectedTicket?.available) <= 0}
                  >
                    {bookingSubmitting ? 'Ολοκλήρωση κράτησης…' : event.state !== 'published' ? 'Η κράτηση δεν είναι διαθέσιμη' : 'Κάνε κράτηση'}
                  </button>
                  <p className="booking-hint">
                    Η κράτηση ολοκληρώνεται άμεσα και το εισιτήριό σου δημιουργείται αυτόματα.
                  </p>
                  <p className="booking-fee-note">Τελική τιμή, χωρίς κρυφές χρεώσεις.</p>
                </>
              ) : (
                <p className="booking-none">Δεν υπάρχουν διαθέσιμα εισιτήρια για αυτή την εκδήλωση.</p>
              )}
            </div>

            <div className="ticket-foot">
              <span>✓ Τιμές σε πραγματικό χρόνο</span>
              <span>✓ Ενημερωμένη διαθεσιμότητα</span>
            </div>
          </form>
          )}
        </aside>
      </div>

      {bookingModalOpen && selectedTicket && (
        <div className="modal-backdrop" role="presentation">
          <form className="confirm-modal booking-confirm-modal" onSubmit={eventSubmit => { eventSubmit.preventDefault(); setBookingFinalConfirmOpen(true) }} role="dialog" aria-modal="true" aria-labelledby="booking-modal-title">
            <div className="booking-modal-heading">
              <div>
                <p className="eyebrow">Επιβεβαίωση κράτησης</p>
                <small>Έλεγξε τα στοιχεία πριν ολοκληρώσεις</small>
              </div>
              <button className="modal-close" type="button" onClick={() => setBookingModalOpen(false)} aria-label="Κλείσιμο">×</button>
            </div>
            <h2 id="booking-modal-title">Πόσα εισιτήρια θέλεις;</h2>
            <div className="booking-modal-ticket">
              <span className="booking-modal-ticket-mark">01</span>
              <div><strong>{selectedTicket.name}</strong><small>{event.title}</small></div>
              <b>€{Number(selectedTicket.price).toFixed(2)}</b>
            </div>
            <label className="booking-quantity-field">
              <span>Ποσότητα εισιτηρίων</span>
              <input
                type="number"
                min="1"
                value={ticketQuantity}
                onChange={inputEvent => setTicketQuantity(Math.max(1, Number(inputEvent.target.value) || 1))}
              />
              <small>Διαθέσιμα τώρα: {Number(selectedTicket.available).toLocaleString('el-GR')}</small>
            </label>
            <div className="booking-modal-summary">
              <span>Σύνολο</span>
              <strong>€{(Number(selectedTicket.price) * ticketQuantity).toFixed(2)}</strong>
            </div>
            <p className="booking-modal-confirmation">Είσαι σίγουρος ότι θέλεις να ολοκληρώσεις αυτή την κράτηση;</p>
            {bookingError && <p className="booking-modal-error" role="alert">{bookingErrorMessage(bookingError.error, {...bookingError, language})}</p>}
            <div className="modal-actions">
              <button className="btn ghost" type="button" onClick={() => setBookingModalOpen(false)} disabled={bookingSubmitting}>Ακύρωση</button>
              <button className="btn primary" type="button" onClick={() => setBookingFinalConfirmOpen(true)} disabled={bookingSubmitting}>{bookingSubmitting ? 'Γίνεται κράτηση…' : 'Ναι, κάνε κράτηση'}</button>
            </div>
          </form>
        </div>
      )}

      {bookingFinalConfirmOpen && selectedTicket && (
        <div className="modal-backdrop booking-final-backdrop" role="presentation">
          <form className="confirm-modal booking-final-modal" onSubmit={submitBooking} role="alertdialog" aria-modal="true" aria-labelledby="booking-final-title">
            <div className="booking-final-warning" aria-hidden="true">!</div>
            <p className="eyebrow">Τελική επιβεβαίωση</p>
            <h2 id="booking-final-title">Οριστικοποίηση κράτησης;</h2>
            <p>Πρόκειται να κρατήσεις <strong>{ticketQuantity} {ticketQuantity === 1 ? 'εισιτήριο' : 'εισιτήρια'}</strong> για το «{event.title}».</p>
            <p className="booking-final-notice">Με την οριστικοποίηση η κράτηση καταχωρείται άμεσα και η διαθεσιμότητα ενημερώνεται. Έλεγξε ότι τα στοιχεία είναι σωστά.</p>
            <div className="booking-modal-summary">
              <span>Τελικό σύνολο</span>
              <strong>€{(Number(selectedTicket.price) * ticketQuantity).toFixed(2)}</strong>
            </div>
            <div className="modal-actions">
              <button className="btn ghost" type="button" onClick={() => setBookingFinalConfirmOpen(false)} disabled={bookingSubmitting}>Ακύρωση</button>
              <button className="btn primary" type="submit" disabled={bookingSubmitting}>{bookingSubmitting ? 'Οριστικοποίηση…' : 'Οριστικοποίηση κράτησης'}</button>
            </div>
          </form>
        </div>
      )}

    </div>
  )
}
