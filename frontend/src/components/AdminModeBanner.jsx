import PageBackLink from './PageBackLink'

export default function AdminModeBanner({title = 'Προβολή διαχειριστή', description, to, toLabel, eyebrow = 'Λειτουργία διαχειριστή'}) {
  return (
    <div className="admin-public-preview admin-mode-banner">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{description || 'Βλέπεις δεδομένα και λειτουργίες με δικαιώματα διαχειριστή.'}</p>
      </div>
      {to && <PageBackLink className="btn ghost sm admin-mode-back-link" to={to}>{toLabel || 'Πίσω'}</PageBackLink>}
    </div>
  )
}
