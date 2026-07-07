import Reveal from './Reveal'
import DateBadge from './DateBadge'
import { useI18n } from '../lib/i18n'
import { formatDate, getImage, getStart, handleImageError, priceRange } from '../lib/utils'

function LocationIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>
}

function TicketIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V6Z" /><path d="M9 6v12" /></svg>
}

function Card({event, list, onOpen, language}) {
  const categoryNames = event.categories?.map(category => category.name).filter(Boolean) || []
  const tickets = event.ticket_types || []
  const capacity = tickets.reduce((total, ticket) => total + Number(ticket.quantity || 0), 0)
  const available = tickets.reduce((total, ticket) => total + Number(ticket.available ?? ticket.quantity ?? 0), 0)
  const availability = capacity > 0 ? Math.max(0, Math.round((available / capacity) * 100)) : 100
  const isLimited = capacity > 0 && availability < 20
  const location = [event.venue, event.city].filter(Boolean).join(', ') || (language === 'en' ? 'Location to be announced' : 'Ο χώρος θα ανακοινωθεί')
  const description = event.description || (language === 'en' ? 'Open the event to see ticket types and complete details.' : 'Άνοιξε την εκδήλωση για τύπους εισιτηρίων και όλες τις λεπτομέρειες.')

  function handleKeyDown(keyEvent) {
    if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
      keyEvent.preventDefault()
      onOpen()
    }
  }

  return (
    <article className={`card event-catalog-card ${list ? 'list-card' : ''}`} role="link" tabIndex="0" onClick={onOpen} onKeyDown={handleKeyDown} aria-label={`${language === 'en' ? 'View details for' : 'Λεπτομέρειες για'} ${event.title}`}>
      <div className="card-media">
        <img src={getImage(event)} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
        <span className="card-scrim" />
        <DateBadge value={getStart(event)} />
        <span className="event-card-image-cue" aria-hidden="true">↗</span>
      </div>

      <div className="card-body">
        <div className="event-card-kicker">
          <span>{formatDate(getStart(event))}</span>
          {isLimited && <b>{language === 'en' ? 'Selling fast' : 'Λίγες θέσεις'}</b>}
        </div>
        {categoryNames.length > 0 && <div className="event-card-category-list" aria-label={language === 'en' ? 'Event categories' : 'Κατηγορίες εκδήλωσης'}>{categoryNames.map(category => <span key={category}>{category}</span>)}</div>}
        <h3 className="card-title">{event.title}</h3>
        <p className="card-desc">{description}</p>

        <div className="event-card-facts">
          <span><LocationIcon /><b>{location}</b></span>
          <span><TicketIcon /><b>{tickets.length ? `${tickets.length} ${language === 'en' ? (tickets.length === 1 ? 'ticket type' : 'ticket types') : (tickets.length === 1 ? 'τύπος εισιτηρίου' : 'τύποι εισιτηρίων')}` : (language === 'en' ? 'Details inside' : 'Λεπτομέρειες εντός')}</b></span>
        </div>

        <div className="event-card-footer">
          <span><small>{language === 'en' ? 'Tickets from' : 'Εισιτήρια από'}</small><strong>{priceRange(event)}</strong></span>
          <span className="event-card-open">{language === 'en' ? 'View event' : 'Προβολή'} <b aria-hidden="true">→</b></span>
        </div>
      </div>

      {capacity > 0 && <span className="event-card-availability" style={{'--availability': `${availability}%`}} aria-label={`${availability}% ${language === 'en' ? 'available' : 'διαθέσιμα'}`} />}
    </article>
  )
}

export default function EventGrid({events, view, isLoading, onOpen, onReset}) {
  const {language} = useI18n()

  if (isLoading) {
    return (
      <div className="grid events-catalog-grid" aria-label={language === 'en' ? 'Loading events' : 'Φορτώνονται οι εκδηλώσεις'}>
        {[1, 2, 3, 4, 5, 6].map(item => <div className="card skeleton-card event-catalog-card" key={item}><div className="skeleton skeleton-media" /><div className="card-body"><span className="skeleton-line short" /><span className="skeleton-line wide" /><span className="skeleton-line wide" /><span className="skeleton-line button" /></div></div>)}
      </div>
    )
  }

  if (!events.length) {
    return (
      <div className="events-catalog-empty">
        <span className="events-empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m20 20-4.8-4.8M8 10.5h5" /></svg></span>
        <p className="eyebrow">{language === 'en' ? 'No match yet' : 'Κανένα αποτέλεσμα ακόμη'}</p>
        <h3>{language === 'en' ? 'No events match these criteria.' : 'Δε βρέθηκαν εκδηλώσεις με αυτά τα κριτήρια.'}</h3>
        <p>{language === 'en' ? 'Try a broader search, a different date, or reset your filters.' : 'Δοκίμασε πιο γενική αναζήτηση, άλλη ημερομηνία ή καθάρισε τα φίλτρα.'}</p>
        <button type="button" onClick={onReset}>{language === 'en' ? 'Reset filters' : 'Επαναφορά φίλτρων'}</button>
      </div>
    )
  }

  return (
    <div className={`grid events-catalog-grid ${view}`}>
      {events.map((event, index) => <Reveal key={event.id} delay={Math.min(index * 55, 275)}><Card event={event} list={view === 'list'} onOpen={() => onOpen(event)} language={language} /></Reveal>)}
    </div>
  )
}
