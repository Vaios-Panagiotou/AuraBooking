import { Link, Navigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import { getGuide } from '../lib/guides'
import { imageByType } from '../lib/utils'

export default function GuidePage() {
  const {slug} = useParams()
  const guide = getGuide(slug)

  if (!guide) return <Navigate to="/faq#guides" replace />

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Οδηγοί & ιστορίες', to: '/faq#guides'}, {label: guide.title}]} />
      <PageBackLink to="/faq#guides">Πίσω στους οδηγούς</PageBackLink>

      <Reveal className="guide-article-hero">
        <img src={imageByType[guide.hero]} alt="" />
        <span className="guide-article-scrim" />
        <div>
          <p className="eyebrow">{guide.tag}</p>
          <h1 className="section-title">{guide.title}</h1>
          <p className="section-note">{guide.text}</p>
          <span className="info-updated">{guide.readingTime}</span>
        </div>
      </Reveal>

      <section className="section info-section">
        <div className="info-grid">
          {guide.sections.map((section, index) => (
            <Reveal className="info-panel" key={section.title} delay={Math.min(index * 60, 180)}>
              <h2>{section.title}</h2>
              <p>{section.body}</p>
              <ul>
                {section.bullets.map(item => <li key={item}>{item}</li>)}
              </ul>
            </Reveal>
          ))}
          <Reveal className="info-panel info-checklist">
            <h2>Checklist ημέρας</h2>
            <ul>
              {guide.checklist.map(item => <li key={item}>{item}</li>)}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <Reveal className="info-cta">
          <div>
            <p className="eyebrow">Βρες κάτι σχετικό</p>
            <h2>Άνοιξε τον κατάλογο εκδηλώσεων</h2>
          </div>
          <Link className="btn primary" to="/events">Δες εκδηλώσεις</Link>
        </Reveal>
      </section>
    </div>
  )
}
