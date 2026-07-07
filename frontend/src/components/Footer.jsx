import { Link } from 'react-router-dom'
import { useApp } from '../lib/context'

const COLUMNS = [
  {
    title: 'Εταιρεία',
    links: [
      {label: 'Σχετικά με εμάς', to: '/info/about'},
      {label: 'Καριέρα', to: '/info/careers'},
      {label: 'Συνεργασία διοργανωτών', to: '/info/organizers'},
      {label: 'Φυσικά σημεία πώλησης', to: '/info/outlets'},
    ],
  },
  {
    title: 'Υποστήριξη',
    links: [
      {label: 'Επικοινωνία', to: '/info/contact'},
      {label: 'Συχνές ερωτήσεις', to: '/faq'},
      {label: 'Οδηγοί & ιστορίες', to: '/faq#guides'},
      {label: 'Πώς λειτουργεί', to: '/how-it-works'},
    ],
  },
  {
    title: 'Νομικά',
    links: [
      {label: 'Όροι χρήσης', to: '/info/terms'},
      {label: 'Πολιτική ιδιωτικότητας', to: '/info/privacy'},
      {label: 'Πολιτική cookies', to: '/info/cookies'},
      {label: 'DSA compliance', to: '/info/dsa'},
    ],
  },
]

function SocialIcon({type}) {
  if (type === 'instagram') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (type === 'facebook') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.9 2H22l-6.8 7.8L23.3 22h-6.3l-4.9-6.4L6.5 22H3.3l7.3-8.3L1 2h6.4l4.4 5.9L18.9 2Zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20Z" />
    </svg>
  )
}

function Column({title, links}) {
  return (
    <div className="footer-col">
      <h4 className="footer-col-title">{title}</h4>
      <ul className="footer-links">
        {links.map(link => (
          <li key={link.label}>
            <Link className="footer-link" to={link.to}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Footer() {
  const {token} = useApp()

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div className="footer-col footer-col-brand">
            <div className="footer-brand">
              <img className="brand-logo" src="/logo-dark.png" alt="AuraBooking" />
            </div>
            <p className="footer-note">Ανακαλύπτεις, Κρατάς, Ζεις την εμπειρία.</p>
            <div className="footer-social">
              <a className="icon-btn" href="/" aria-label="Instagram"><SocialIcon type="instagram" /></a>
              <a className="icon-btn" href="/" aria-label="Facebook"><SocialIcon type="facebook" /></a>
              <a className="icon-btn" href="/" aria-label="X"><SocialIcon type="x" /></a>
            </div>
            <div className="store-badges">
              <span className="store-badge">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v14m0 0 4-4m-4 4-4-4" />
                  <path d="M4 21h16" />
                </svg>
                App Store
              </span>
              <span className="store-badge">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v14m0 0 4-4m-4 4-4-4" />
                  <path d="M4 21h16" />
                </svg>
                Google Play
              </span>
            </div>
          </div>

          {COLUMNS.map(column => <Column key={column.title} title={column.title} links={column.links} />)}

          <div className="footer-col">
            <h4 className="footer-col-title">Πληρωμές</h4>
            <div className="pay-badges">
              <span className="pay-badge">VISA</span>
              <span className="pay-badge">Mastercard</span>
              <span className="pay-badge">AMEX</span>
            </div>
            <p className="footer-note small">
              Εξασφαλισμένες πληρωμές. Αγορά εισιτηρίων και στα φυσικά σημεία πώλησης.
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 AuraBooking. Με επιφύλαξη παντός δικαιώματος.</span>
          <span className="footer-bottom-links">
            <Link className="footer-link" to="/">Εκδηλώσεις</Link>
            <Link className="footer-link" to="/categories">Κατηγορίες</Link>
            {token && <Link className="footer-link" to="/settings">Ρυθμίσεις</Link>}
          </span>
        </div>
      </div>
    </footer>
  )
}
