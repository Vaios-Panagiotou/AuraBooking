import { Link } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Faq from '../components/Faq'
import Reveal from '../components/Reveal'
import { GUIDES } from '../lib/guides'

export default function FaqPage() {
  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Συχνές ερωτήσεις'}]} />
      <PageBackLink to="/">Πίσω στην αρχική</PageBackLink>

      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Help & support</p>
          <h1 className="section-title">Συχνές ερωτήσεις</h1>
        </div>
        <p className="section-note">Όλα όσα χρειάζεσαι για κρατήσεις, προτάσεις και δεδομένα — σε ένα μέρος.</p>
      </Reveal>

      <Reveal delay={60}>
        <Faq />
      </Reveal>

      <section className="section" id="guides">
        <Reveal className="section-head">
          <div>
            <p className="eyebrow">Editors' picks</p>
            <h2 className="section-title">Οδηγοί & ιστορίες</h2>
          </div>
          <p className="section-note">Editorial περιεχόμενο — οδηγοί φεστιβάλ, tips κράτησης και νέες αφίξεις στη σκηνή.</p>
        </Reveal>
        <div className="guide-grid">
          {GUIDES.map((guide, index) => (
            <Reveal key={guide.title} delay={Math.min(index * 70, 210)}>
              <Link className="guide-card" to={`/guides/${guide.slug}`}>
                <span className="guide-tag">{guide.tag}</span>
                <h3 className="guide-title">{guide.title}</h3>
                <p className="guide-text">{guide.text}</p>
                <small className="guide-time">{guide.readingTime}</small>
                <span className="guide-link">Διάβασε το →</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section">
        <Reveal className="catalog-cta">
          <div>
            <p className="eyebrow">Δεν βρήκες απάντηση;</p>
            <h2 className="section-title">Ρώτησέ μας</h2>
            <p className="section-note">Η εφαρμογή απαντά στα ερωτήματα κρατήσεων και προτάσεων με πραγματικά δεδομένα της πλατφόρμας.</p>
          </div>
          <div className="cta-actions">
            <Link className="btn primary" to="/events">Δες εκδηλώσεις</Link>
            <Link className="btn ghost" to="/how-it-works">Πώς λειτουργεί</Link>
          </div>
        </Reveal>
      </section>
    </div>
  )
}
