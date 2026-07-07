import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import ParticipantAccountTabs from '../components/ParticipantAccountTabs'
import CategoryHover from '../components/CategoryHover'
import DateBadge from '../components/DateBadge'
import { apiErrorMessage, formatDate, getImage, getStart, handleImageError, priceRange } from '../lib/utils'
import { useApp } from '../lib/context'
import { fetchEventById, fetchRecommendations } from '../lib/data'

function displayName(profile) {
  return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || profile?.nick_name || 'Συμμετέχοντα'
}

function recommendationReason(event) {
  const categories = (event.matched_categories || []).join(', ')
  if (event.reason_code === 'category_booked') {
    return {
      title: 'Ταιριάζει στις κρατήσεις σου',
      detail: categories
        ? `Μοιράζεται την κατηγορία ${categories} με εκδήλωση για την οποία έχεις ήδη κλείσει εισιτήριο.`
        : 'Ανήκει σε κατηγορία για την οποία έχεις ήδη κλείσει εισιτήριο.',
    }
  }
  if (event.reason_code === 'category_visited') {
    return {
      title: 'Παρόμοιο με όσα εξερεύνησες',
      detail: categories
        ? `Η κατηγορία ${categories} εμφανίζεται και σε εκδηλώσεις που έχεις επισκεφθεί.`
        : 'Έχει κοινά χαρακτηριστικά με εκδηλώσεις που έχεις επισκεφθεί.',
    }
  }
  if (event.reason_code === 'cold_start_popularity') {
    return {
      title: 'Δημοφιλές αυτή τη στιγμή',
      detail: 'Βρίσκεται ψηλά από τις επιβεβαιωμένες κρατήσεις και τις επισκέψεις της κοινότητας.',
    }
  }
  return {
    title: 'Προσωπική επιλογή για εσένα',
    detail: 'Το ιστορικό περιήγησης και κρατήσεών σου δείχνει ότι αυτή η εκδήλωση μπορεί να σου ταιριάζει.',
  }
}

function ReasonTag({event}) {
  const reason = recommendationReason(event)
  return (
    <span className="participant-recommendation-reason">
      <b>{reason.title}</b>
      <small>{reason.detail}</small>
    </span>
  )
}

function RecommendationDebug({event}) {
  const base = Number(event.model_score)
  const bonus = Number(event.category_bonus || 0)
  const final = Number(event.score)
  if (!Number.isFinite(final)) return null
  if (!Number.isFinite(base)) {
    return <small className="participant-recommendation-debug">popularity score {final.toFixed(2)}</small>
  }
  return (
    <small className="participant-recommendation-debug">
      base {base.toFixed(2)} + bonus {bonus.toFixed(2)} = {final.toFixed(2)}
    </small>
  )
}

function RecommendationRow({event, debugMode}) {
  return (
    <Link className="participant-recommendation-row" to={`/event/${event.id}?recommended=1`} state={{event, from: '/account/recommendations'}}>
      <span className="participant-recommendation-image">
        <img src={getImage(event)} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
      </span>
      <span>
        <span className="participant-recommendation-kicker">Πρόταση για εσένα</span>
        <strong>{event.title}</strong>
        <small>{[event.city, formatDate(event.start_time)].filter(Boolean).join(', ')}</small>
        <ReasonTag event={event} />
        {debugMode && <RecommendationDebug event={event} />}
      </span>
      <span><b>{priceRange(event)}</b><i>›</i></span>
    </Link>
  )
}

function RecommendationCard({event, debugMode}) {
  const reason = recommendationReason(event)
  const categories = (event.categories?.length ? event.categories : event.matched_categories || [])
    .filter(Boolean)
  return (
    <article className="recommendation-event-card">
      <Link className="recommendation-event-media" to={`/event/${event.id}?recommended=1`} state={{event, from: '/account/recommendations'}}>
        <img src={getImage(event)} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
        <span className="recommendation-event-scrim" />
        <span className="recommendation-event-label">✦ Για εσένα</span>
        <DateBadge value={getStart(event)} />
      </Link>
      <div className="recommendation-event-body">
        <div className="recommendation-event-heading">
          <h3>{event.title}</h3>
          <strong>{priceRange(event)}</strong>
        </div>
        <p className="recommendation-event-meta">{[event.city, event.venue].filter(Boolean).join(', ') || '—'}</p>
        {categories.length > 0 && <div className="recommendation-event-tags">{categories.map(category => <CategoryHover category={category} key={typeof category === 'string' ? category : category.name} />)}</div>}
        <div className="recommendation-event-reason">
          <b>{reason.title}</b>
          <small>{reason.detail}</small>
        </div>
        {debugMode && <RecommendationDebug event={event} />}
        <Link className="btn primary full" to={`/event/${event.id}?recommended=1`} state={{event, from: '/account/recommendations'}}>Λεπτομέρειες & κράτηση</Link>
      </div>
    </article>
  )
}

function ActionIcon({type}) {
  if (type === 'recommendations') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4L12 3Z" /><path d="m19 4 .7 1.8L21.5 6l-1.8.7L19 8l-.7-1.3L16.5 6l1.8-.2L19 4Z" /></svg>
  }
  if (type === 'bookings') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>
  }
  if (type === 'messages') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v12H8l-4 3V5Z" /><path d="M8 9h8M8 12h5" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" /><path d="m19 15 1.2 1.2-2 2-1.2-1.2M9 5.5 8.5 4h7L15 5.5M5.5 9 4 8.5v7l1.5-.5M18.5 9 20 8.5v7l-1.5-.5" /></svg>
}

export default function ParticipantDashboardPage() {
  const {pathname, search} = useLocation()
  const {token, profile, bookings, unreadCount} = useApp()
  const isRecommendationsPage = pathname === '/account/recommendations'
  const debugMode = new URLSearchParams(search).get('debug') === '1'
  const [recommendations, setRecommendations] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    const refresh = () => setRefreshVersion(version => version + 1)
    window.addEventListener('aura-recommendations-stale', refresh)
    return () => window.removeEventListener('aura-recommendations-stale', refresh)
  }, [])

  useEffect(() => {
    if (!isRecommendationsPage || !token) {
      setLoading(false)
      return undefined
    }
    let ignore = false
    setLoading(true)
    setLoadError('')
    fetchRecommendations(token, 3).then(async result => {
      const hydrated = await Promise.all((result.items || []).map(async item => {
        try {
          const detail = await fetchEventById(item.id)
          return {...item, ...detail.event, score: item.score, reason: item.reason, reason_code: item.reason_code, model_score: item.model_score, category_bonus: item.category_bonus, matched_categories: item.matched_categories}
        } catch {
          return item
        }
      }))
      if (!ignore) setRecommendations(hydrated)
    }).catch(error => {
      if (!ignore) {
        setRecommendations([])
        setLoadError(apiErrorMessage(error, 'Δεν ήταν δυνατή η φόρτωση των προτάσεων.'))
      }
    }).finally(() => {
      if (!ignore) setLoading(false)
    })
    return () => {
      ignore = true
    }
  }, [isRecommendationsPage, refreshVersion, token])

  const visibleRecommendations = recommendations

  if (!token || profile?.role !== 'participant') return <Navigate to={token ? '/' : '/login'} replace />

  return (
    <div className="container page admin-home participant-dashboard">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Ο χώρος μου'}]} />
      <PageBackLink to={isRecommendationsPage ? '/account' : '/'}>{isRecommendationsPage ? 'Πίσω στον λογαριασμό' : 'Πίσω στην αρχική'}</PageBackLink>

      <Reveal className="admin-home-head participant-dashboard-head">
        <div className="admin-welcome-block">
          <p className="eyebrow">Ο ΧΩΡΟΣ ΜΟΥ</p>
          <h1>Καλώς ήρθες, {displayName(profile)}</h1>
          <p>Οι κρατήσεις, τα μηνύματα και οι προτάσεις σου σε ένα ήσυχο σημείο.</p>
        </div>
      </Reveal>

      {isRecommendationsPage && <>
        <ParticipantAccountTabs unreadCount={unreadCount} />

        <section className="participant-dashboard-section">
          <div className="recommendation-catalog-intro">
            <div>
              <p className="eyebrow">ΠΡΟΣΩΠΙΚΟΣ ΚΑΤΑΛΟΓΟΣ</p>
              <h2>Εκδηλώσεις για εσένα</h2>
              <p>Επιλεγμένες από τον τρόπο που εξερευνάς και κρατάς εισιτήρια.</p>
            </div>
            <Link className="btn ghost sm" to="/events">Όλες οι εκδηλώσεις</Link>
          </div>
          {loading && <div className="participant-recommendations-loading"><span /><span /><span /></div>}
          {!loading && !loadError && recommendations.length > 0 && (
            <>
              <p className="recommendation-results-count">{visibleRecommendations.length} προτάσεις</p>
              <div className="recommendation-event-grid">
              {visibleRecommendations.map(event => (
                <RecommendationCard event={event} debugMode={debugMode} key={event.id} />
              ))}
              </div>
              {!visibleRecommendations.length && <div className="participant-dashboard-empty"><h3>Δεν βρέθηκε πρόταση</h3><p>Δοκίμασε άλλη αναζήτηση ή επίλεξε όλες τις κατηγορίες.</p></div>}
            </>
          )}
          {!loading && loadError && (
            <div className="participant-dashboard-empty">
              <h3>Οι προτάσεις δεν φορτώθηκαν</h3>
              <p>{loadError}</p>
              <button className="btn primary sm" type="button" onClick={() => setRefreshVersion(version => version + 1)}>Δοκιμή ξανά</button>
            </div>
          )}
          {!loading && !loadError && !recommendations.length && (
            <div className="participant-dashboard-empty"><h3>Δεν υπάρχουν προτάσεις ακόμα</h3><p>Ανακάλυψε εκδηλώσεις και οι επόμενες προτάσεις θα προσαρμοστούν σε εσένα.</p><Link className="btn primary sm" to="/events">Βρες εκδήλωση</Link></div>
          )}
        </section>
      </>}

      {!isRecommendationsPage && <section className="admin-action-grid participant-action-grid" aria-label="Επιλογές λογαριασμού">
        {[
          {label: 'Προτάσεις', description: 'Εκδηλώσεις που ταιριάζουν σε εσένα.', to: '/account/recommendations', icon: 'recommendations'},
          {label: 'Οι κρατήσεις σου', description: bookings.length ? 'Δες τα εισιτήρια και τις λεπτομέρειες.' : 'Δεν έχεις κρατήσεις ακόμα.', to: '/account/bookings', icon: 'bookings'},
          {label: 'Μηνύματα', description: unreadCount > 0 ? `${unreadCount} νέα μηνύματα από διοργανωτές.` : 'Επικοινώνησε με διοργανωτές.', to: '/account/messages', icon: 'messages', badge: unreadCount},
          {label: 'Ρυθμίσεις προφίλ', description: 'Ενημέρωσε τα στοιχεία του λογαριασμού σου.', to: '/account/settings', icon: 'settings'},
        ].map((action, index) => (
          <Reveal className="admin-action-card" key={action.to} delay={index * 60}>
            <div className="admin-action-content">
              <span className="admin-action-icon"><ActionIcon type={action.icon} /></span>
              <span><strong>{action.label}</strong><small>{action.description}</small></span>
            </div>
            {action.badge > 0 && <span className="organizer-message-badge">{action.badge}</span>}
            <Link className="admin-event-chevron admin-action-chevron" to={action.to} aria-label={`Άνοιγμα: ${action.label}`}>
              ›
              <span className="admin-chevron-tooltip" role="tooltip">Αναλυτικές πληροφορίες</span>
            </Link>
          </Reveal>
        ))}
      </section>}
    </div>
  )
}
