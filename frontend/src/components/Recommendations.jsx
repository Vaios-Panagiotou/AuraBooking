import Reveal from './Reveal'
import { getImage, handleImageError } from '../lib/utils'

export default function Recommendations({items, onOpen}) {
  if (!items?.length) return null

  function reasonLabel(item) {
    if (item.reason_code === 'category_booked') return 'Παρόμοιο με κατηγορία που έχεις κλείσει'
    if (item.reason_code === 'category_visited') return 'Παρόμοιο με εκδηλώσεις που επισκέφθηκες'
    if (item.reason_code === 'cold_start_popularity') return 'Δημοφιλές τώρα'
    return 'Με βάση το ιστορικό περιήγησής σου'
  }

  return (
    <section className="section" id="recommended">
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Για εσένα</p>
          <h2 className="section-title">Προτεινόμενες</h2>
        </div>
        <p className="section-note">
          Προσωποποιημένες προτάσεις μέσω Biased Matrix Factorization από πραγματικά δεδομένα χρήσης.
        </p>
      </Reveal>

      <Reveal className="rail-wrap" delay={80}>
        <div className="rail no-scrollbar">
          {items.map((event, index) => (
            <button className="rail-tile" key={`rec-${event.id}`} type="button" onClick={() => onOpen(event)}>
              <img src={getImage(event)} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
              <span className="rail-overlay" />
              <span className="rail-rank">{String(index + 1).padStart(2, '0')}</span>
              <span className="rail-content">
                <span className="rail-title">{event.title}</span>
                <span className="rail-meta">
                  {event.city || '—'}, {reasonLabel(event)}
                </span>
                <span className="rail-submeta">
                  {event.min_ticket_price != null ? `Από €${Number(event.min_ticket_price).toFixed(2)}` : 'Χωρίς τιμή'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Reveal>
    </section>
  )
}
