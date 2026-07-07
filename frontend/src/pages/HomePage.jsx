import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Hero from '../components/Hero'
import Reveal from '../components/Reveal'
import SearchBar from '../components/SearchBar'
import { useApp } from '../lib/context'
import { fetchCategories, fetchEventList, fetchRecommendations } from '../lib/data'
import { getImage, formatDate, getStart, handleImageError, priceRange } from '../lib/utils'
import { useI18n } from '../lib/i18n'

function displayName(profile) {
  return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || profile?.nick_name || ''
}

export default function HomePage() {
  const {token, profile, setApiState} = useApp()
  const {language} = useI18n()
  const navigate = useNavigate()
  const [events, setEvents] = useState([])
  const [recommendations, setRecommendations] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const categoryRailRef = useRef(null)
  const [hoveredCategory, setHoveredCategory] = useState(null)

  useEffect(() => {
    let ignore = false
    async function load() {
      try {
        const result = await fetchEventList({filters: {q: '', category: 'all', city: 'all', maxPrice: 180}, limit: 20})
        if (ignore) return
        setEvents(result.events)
        setApiState(result.state)
      } catch {
        if (!ignore) {
          setEvents([])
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
  }, [setApiState])

  useEffect(() => {
    if (!token || profile?.role !== 'participant') {
      setRecommendations([])
      return undefined
    }
    let ignore = false
    fetchRecommendations(token, 5).then(result => {
      if (!ignore) setRecommendations(result.items)
    }).catch(() => {
      if (!ignore) setRecommendations([])
    })
    return () => {
      ignore = true
    }
  }, [profile?.role, token])

  useEffect(() => {
    let ignore = false
    async function load() {
      try {
        const result = await fetchCategories()
        if (!ignore) setCategories(result.categories)
      } catch {
        if (!ignore) setCategories([])
      }
    }
    load()
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    if (!categories.length) return undefined
    let animationFrame
    let previousTime = performance.now()
    let position = categoryRailRef.current?.scrollLeft || 0
    const animate = currentTime => {
      const rail = categoryRailRef.current
      const elapsed = Math.min(currentTime - previousTime, 50)
      previousTime = currentTime
      if (rail) {
        const loopWidth = rail.scrollWidth / 2
        if (loopWidth > rail.clientWidth) {
          position += elapsed * 0.038
          if (position >= loopWidth) position -= loopWidth
          rail.scrollLeft = position
        }
      }
      animationFrame = window.requestAnimationFrame(animate)
    }
    animationFrame = window.requestAnimationFrame(animate)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [categories.length])

  const featured = events[0] || null
  const isPersonalized = token && profile?.role === 'participant' && recommendations.length > 0
  const showcaseEvents = isPersonalized ? recommendations : events
  const categoryItems = [
    {key: 'all', name: language === 'en' ? 'All events' : 'Όλες οι εκδηλώσεις', description: language === 'en' ? 'Start exploring' : 'Ξεκίνα την εξερεύνηση'},
    ...categories.map((category, index) => ({
      key: category.id || category.name,
      name: category.name,
      description: category.description || (language === 'en' ? 'Browse related events' : 'Δες σχετικές εκδηλώσεις'),
      index: index + 1,
      category,
    })),
  ]
  const openEvent = event => navigate(`/event/${event.id}`)

  if (!featured && loading) {
    return (
      <div className="container page">
        <div className="skeleton skeleton-hero" />
        <div className="section">
          <div className="skeleton skeleton-block" />
        </div>
      </div>
    )
  }

  if (!featured) {
    return (
      <div className="container page">
        <div className="empty">
          <span className="empty-mark">∅</span>
          <h3>Δεν υπάρχουν διαθέσιμες εκδηλώσεις</h3>
          <p>Δεν ήταν δυνατή η φόρτωση των εκδηλώσεων. Δοκιμάστε ξανά σε λίγο.</p>
          <Link className="btn primary sm" to="/events">Μετάβαση στον κατάλογο</Link>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="home-hero-band">
        <div className="container">
          {token && (
            <Reveal className="landing-welcome-row">
              <span className="landing-welcome">Καλώς ήρθες, {displayName(profile)}</span>
            </Reveal>
          )}
          <section className="section search-section">
            <SearchBar />
          </section>
        </div>

        <Hero items={recommendations.length ? recommendations : events} onOpen={openEvent} />
      </div>

      <div className="container home-minimal">
        <section className="section home-discovery-panel">
          <Reveal className="home-discovery-head">
            <div>
              <p className="eyebrow">{language === 'en' ? 'Explore' : 'Ανακάλυψη'}</p>
              <h2>{language === 'en' ? 'Find something for your evening.' : 'Βρες κάτι που ταιριάζει στη βραδιά σου.'}</h2>
            </div>
            <Link className="btn ghost sm" to="/events">{language === 'en' ? 'Open catalogue' : 'Άνοιγμα καταλόγου'}</Link>
          </Reveal>

          {!!categories.length && (
            <Reveal className="home-category-section">
              <div className="home-section-heading">
                <p className="eyebrow">{language === 'en' ? 'Browse by mood' : 'Διάλεξε διάθεση'}</p>
                <h3>{language === 'en' ? 'What are you into?' : 'Τι σε ενδιαφέρει;'}</h3>
              </div>
              <div
                className="home-category-rail no-scrollbar"
                ref={categoryRailRef}
                aria-label={language === 'en' ? 'Browse event categories' : 'Περιήγηση στις κατηγορίες εκδηλώσεων'}
              >
                {[...categoryItems, ...categoryItems].map((category, index) => (
                  <Link
                    key={`${category.key}-${index}`}
                    className={`home-category-card ${category.key === 'all' ? 'home-category-card-all' : ''}`}
                    to={category.key === 'all' ? '/events' : `/events?category=${encodeURIComponent(category.name)}`}
                    title={category.description}
                    onMouseEnter={() => setHoveredCategory(category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onFocus={() => setHoveredCategory(category)}
                    onBlur={() => setHoveredCategory(null)}
                  >
                    <small>{category.key === 'all' ? 'ALL' : String(category.index).padStart(2, '0')}</small>
                    <span>{category.name}</span>
                  </Link>
                ))}
              </div>
              <p className={`home-category-hover-note ${hoveredCategory ? 'visible' : ''}`} aria-live="polite">
                {hoveredCategory?.description || ''}
              </p>
            </Reveal>
          )}

          {!token && (
            <Reveal className="home-signup-banner" delay={50}>
              <div>
                <p className="eyebrow">{language === 'en' ? 'Make it yours' : 'Κάν’ το δικό σου'}</p>
                <h2>{language === 'en' ? 'Ready to secure your spot?' : 'Έτοιμος να κλείσεις τη θέση σου;'}</h2>
                <p>{language === 'en' ? 'Create an account to book tickets and get recommendations made for you.' : 'Δημιούργησε λογαριασμό για να κλείσεις εισιτήρια και να παίρνεις προτάσεις στα μέτρα σου.'}</p>
              </div>
              <Link className="btn primary" to="/login?mode=register">{language === 'en' ? 'Register' : 'Εγγραφή'}</Link>
            </Reveal>
          )}

          <Reveal className="home-upcoming-section" delay={80}>
            <div className="home-section-heading home-upcoming-heading">
              <div>
                <p className="eyebrow">{isPersonalized ? (language === 'en' ? 'Picked for you' : 'Για εσένα') : (language === 'en' ? 'Coming up' : 'Προσεχώς')}</p>
                <h2>{isPersonalized ? (language === 'en' ? 'Events that fit your taste.' : 'Εκδηλώσεις στα μέτρα σου.') : (language === 'en' ? 'Plans worth making.' : 'Σχέδια που αξίζει να κάνεις.')}</h2>
              </div>
              <span>{showcaseEvents.length} {language === 'en' ? 'events' : 'εκδηλώσεις'}</span>
            </div>
            <div className="home-event-grid">
              {showcaseEvents.map((event, index) => (
                <button className="home-event-card" key={event.id} type="button" onClick={() => openEvent(event)}>
                  <span className="home-event-card-media">
                    <img src={getImage(event)} onError={imageEvent => handleImageError(imageEvent, event)} alt="" loading="lazy" />
                    <span className="home-event-card-index">{String(index + 1).padStart(2, '0')}</span>
                  </span>
                  <span className="home-event-card-body">
                    <strong>{event.title}</strong>
                    <small>{event.city || '—'}, {formatDate(getStart(event))}</small>
                    <em>{priceRange(event)}</em>
                  </span>
                </button>
              ))}
            </div>
          </Reveal>
        </section>
      </div>
    </>
  )
}
