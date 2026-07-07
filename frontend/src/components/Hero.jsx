import { useEffect, useMemo, useState } from 'react'
import Reveal from './Reveal'
import DateBadge from './DateBadge'
import { getImage, getStart, handleImageError, priceRange } from '../lib/utils'
import { useI18n } from '../lib/i18n'

const AUTOPLAY_MS = 5500

export default function Hero({items, onOpen}) {
  const {language} = useI18n()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const slides = useMemo(() => {
    return [...(items || [])].slice(0, 5)
  }, [items])
  const event = slides[Math.min(index, Math.max(slides.length - 1, 0))]

  useEffect(() => {
    if (slides.length < 2 || paused) return
    const timer = setInterval(() => setIndex(current => (current + 1) % slides.length), AUTOPLAY_MS)
    return () => clearInterval(timer)
  }, [slides.length, paused])

  function goTo(next) {
    setIndex((next + slides.length) % slides.length)
  }

  return (
    <section className="hero" id="home">
      <div className="aurora" aria-hidden="true">
        <span className="aurora-blob blob-a" />
        <span className="aurora-blob blob-b" />
      </div>

      <div className="hero-grid">
        <Reveal className="hero-copy">
          <p className="eyebrow">Event discovery & booking</p>
          <h1 className="hero-title">
            {language === 'en' ? <>Find your next <em>experience</em>.</> : <>Βρες την επόμενη <em>έξοδο</em> σου.</>}
          </h1>
          <p className="hero-sub">
            {language === 'en'
              ? 'Discover events, book tickets, and explore recommendations tailored to you, along with venues, categories, and available tickets.'
              : 'Ανακάλυψε εκδηλώσεις, κράτησε εισιτήρια και δες προτάσεις που ταιριάζουν σε εσένα, μαζί με τα μέρη, τις κατηγορίες και τα εισιτήρια που έχεις διαθέσιμα.'}
          </p>
          <div className="hero-actions">
            <a className="btn primary" href="/events#discover">Βρες εκδήλωση</a>
            {event && (
              <button className="btn ghost" type="button" onClick={() => onOpen(event)}>Δες το featured event</button>
            )}
          </div>
        </Reveal>

        {event && (
          <Reveal delay={130} className="featured-wrap">
            <div className="depth-carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
              <div className="depth-carousel-stage" aria-live="polite">
                {slides.map((slide, slideIndex) => {
                  const rawOffset = (slideIndex - index + slides.length) % slides.length
                  const offset = rawOffset > slides.length / 2 ? rawOffset - slides.length : rawOffset
                  const distance = Math.abs(offset)
                  const categoryLabel = (slide.categories || [])
                    .map(category => typeof category === 'string' ? category : category?.name)
                    .filter(Boolean)
                    .join(', ') || slide.category || slide.type
                  return (
                    <button
                      className={`depth-card ${offset === 0 ? 'active' : ''}`}
                      key={slide.id}
                      type="button"
                      style={{
                        '--depth-offset': offset,
                        '--depth-distance': distance,
                        zIndex: 10 - distance,
                      }}
                      onClick={() => offset === 0 ? onOpen(slide) : goTo(slideIndex)}
                      aria-label={`${offset === 0 ? 'Άνοιγμα' : 'Επιλογή'} ${slide.title}`}
                      aria-current={offset === 0 ? 'true' : undefined}
                    >
                      <img src={getImage(slide)} onError={imageEvent => handleImageError(imageEvent, slide)} alt="" />
                      <span className="depth-card-scrim" />
                      <span className="depth-card-date"><DateBadge value={getStart(slide)} /></span>
                      <span className="depth-card-content">
                        {categoryLabel && <span className="type-chip">{categoryLabel}</span>}
                        <strong>{slide.title}</strong>
                        <small>{slide.venue ? `${slide.venue}, ` : ''}{slide.city || '—'}</small>
                        <em>{priceRange(slide)}</em>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {slides.length > 1 && (
              <div className="hero-carousel-foot">
                <div className="hero-dots" role="tablist" aria-label="Επιλογή slide">
                  {slides.map((slide, dotIndex) => (
                    <button
                      className={`hero-dot ${dotIndex === index ? 'active' : ''}`}
                      key={slide.id}
                      type="button"
                      aria-label={`Περίληψη ${dotIndex + 1}`}
                      onClick={() => goTo(dotIndex)}
                    />
                  ))}
                </div>
              </div>
            )}
          </Reveal>
        )}
      </div>

    </section>
  )
}
