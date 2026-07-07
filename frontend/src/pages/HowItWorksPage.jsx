import { Link } from 'react-router-dom'
import PageBackLink from '../components/PageBackLink'
import Breadcrumbs from '../components/Breadcrumbs'
import Reveal from '../components/Reveal'

const STEPS = [
  {
    index: '01',
    title: 'Ανακάλυψε',
    text: 'Φιλτράρισε με λέξη-κλειδί, κατηγορία, πόλη και τιμή — και βρες την επόμενη εκδήλωσή σου. Οι προτάσεις βγαίνουν από πραγματικά δεδομένα χρήσης.',
  },
  {
    index: '02',
    title: 'Κράτησε',
    text: 'Επίλεξε τύπο εισιτηρίου και πλήθος. Η κράτηση καταγράφεται αμέσως στον λογαριασμό σου, με άμεση επιβεβαίωση και ξεκάθαρες τιμές.',
  },
  {
    index: '03',
    title: 'Ζήσε το',
    text: 'Δες τον χάρτη, βρες την τοποθεσία και πήγαινε — με όλα τα δεδομένα μαζί σου, από το κινητό ή τον υπολογιστή σου.',
  },
]

const PRINCIPLES = [
  {
    title: 'Κανένα κρυφό κόστος',
    text: 'Η τιμή του εισιτηρίου φαίνεται από το πρώτο κλικ — καμία έκπληξη στο checkout.',
  },
  {
    title: 'Σύνδεση όταν τη χρειάζεσαι',
    text: 'Περιηγήσου και δες τιμές χωρίς λογαριασμό. Συνδέεσαι μόνο για να κρατήσεις.',
  },
  {
    title: 'Πραγματική διαθεσιμότητα',
    text: 'Τα εισιτήρια αφαιρούνται από το απόθεμα τη στιγμή της κράτησης — ό,τι βλέπεις ισχύει.',
  },
]

export default function HowItWorksPage() {
  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Πώς λειτουργεί'}]} />

      <Reveal className="section-head">
        <div>
          <p className="eyebrow">How it works</p>
          <h1 className="section-title">Πώς λειτουργεί</h1>
        </div>
        <p className="section-note">Τρία βήματα από την ανακάλυψη μέχρι την εμπειρία — γρήγορα και χωρίς περιττά βήματα.</p>
      </Reveal>

      <div className="steps">
        {STEPS.map((step, index) => (
          <Reveal key={step.index} delay={index * 70}>
            <div className="step">
              <span className="step-index">{step.index}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <section className="section">
        <Reveal className="section-head">
          <div>
            <p className="eyebrow">Πίσω από τη σκηνή</p>
            <h2 className="section-title">Αρχές της πλατφόρμας</h2>
          </div>
        </Reveal>
        <div className="guide-grid">
          {PRINCIPLES.map((principle, index) => (
            <Reveal key={principle.title} delay={Math.min(index * 70, 140)}>
              <div className="guide-card">
                <h3 className="guide-title">{principle.title}</h3>
                <p className="guide-text">{principle.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section">
        <Reveal className="catalog-cta">
          <div>
            <p className="eyebrow">Έτοιμος;</p>
            <h2 className="section-title">Ξεκίνα την αναζήτηση</h2>
            <p className="section-note">Ο κατάλογος έχει όλες τις εκδηλώσεις με φίλτρα κατηγορίας, πόλης και τιμής.</p>
          </div>
          <div className="cta-actions">
            <Link className="btn primary" to="/events">Δες τον κατάλογο</Link>
            <PageBackLink className="btn ghost" to="/">Επιστροφή στην αρχική</PageBackLink>
          </div>
        </Reveal>
      </section>
    </div>
  )
}