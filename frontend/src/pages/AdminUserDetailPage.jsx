import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import Reveal from '../components/Reveal'
import AdminTabs from '../components/AdminTabs'
import AdminModeBanner from '../components/AdminModeBanner'
import PageBackLink from '../components/PageBackLink'
import MapOpenLink from '../components/MapOpenLink'
import { useApp } from '../lib/context'
import { deleteRejectedUser, fetchUserById } from '../lib/data'
import { apiErrorMessage } from '../lib/utils'

function roleLabel(role) {
  if (role === 'superuser') return 'Διαχειριστής'
  if (role === 'organizer') return 'Διοργανωτής'
  if (role === 'participant') return 'Συμμετέχων'
  return role || 'Χρήστης'
}

function statusLabel(state) {
  if (state === 'accepted') return 'Εγκεκριμένος'
  if (state === 'rejected') return 'Απορρίφθηκε'
  return 'Εκκρεμεί'
}

function userLocation(user) {
  return [user.city, user.country].filter(Boolean).join(', ')
}

function readonlyValue(value) {
  return value == null || value === '' ? '—' : String(value)
}

function formatPhone(value) {
  if (!value) return '—'
  const digits = String(value).replace(/\D/g, '')
  if (digits.length === 10) return `+69 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`
  return String(value)
}

function LockIcon() {
  return (
    <svg className="readonly-lock-icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function ReadonlyLabel({children}) {
  return <span className="readonly-field-label"><span>{children}</span><LockIcon /></span>
}

function UserCoordinateMap({user}) {
  const lat = Number(user.cord_latitude)
  const lon = Number(user.cord_longitude)
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon)

  if (!hasCoords) {
    return (
      <div className="profile-map-box">
        <div className="map-empty">Δεν υπάρχουν συντεταγμένες προφίλ.</div>
      </div>
    )
  }

  const delta = 0.02
  const bbox = [lon - delta, lat - delta, lon + delta, lat + delta].join(',')
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`
  const openMapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`

  return (
    <div className="profile-map-box">
      <iframe
        src={mapUrl}
        title={`Χάρτης χρήστη ${user.nick_name}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <MapOpenLink href={openMapUrl} />
      <div className="profile-map-coordinates">
        <span>Συντεταγμένες</span>
        <b>{lat.toFixed(5)}, {lon.toFixed(5)}</b>
      </div>
    </div>
  )
}

export default function AdminUserDetailPage() {
  const {id} = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const {isAdmin, updateUserState, showToast} = useApp()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const returnTo = location.state?.from || '/admin/users'

  useEffect(() => {
    if (!isAdmin) return undefined
    let ignore = false
    setLoading(true)
    setError('')
    fetchUserById(id)
      .then(result => {
        if (!ignore) setUser(result.user)
      })
      .catch(requestError => {
        if (!ignore) {
          setUser(null)
          setError(apiErrorMessage(requestError, 'Δεν φορτώθηκε ο χρήστης.'))
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [id, isAdmin])

  async function changeState(state) {
    if (!user || actionLoading) return
    setActionLoading(true)
    try {
      await updateUserState(user.id, state)
      setUser(current => current ? {...current, state} : current)
    } catch {
      // The shared API layer already shows the backend error.
    } finally {
      setActionLoading(false)
    }
  }

  async function deleteUser() {
    if (!user || user.state !== 'rejected' || actionLoading) return
    setActionLoading(true)
    try {
      await deleteRejectedUser(user.id)
      showToast(`Ο χρήστης ${user.first_name} ${user.last_name} διαγράφηκε.`)
      navigate(returnTo, {replace: true})
    } catch {
      // The shared API layer already shows the backend error.
    } finally {
      setActionLoading(false)
      setDeleteOpen(false)
    }
  }

  if (!isAdmin) return <Navigate to="/login" replace />

  if (loading) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Admin', to: '/admin'}, {label: 'Users', to: '/admin/users'}, {label: 'Φόρτωση'}]} />
        <div className="skeleton skeleton-block" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container page">
        <Breadcrumbs items={[{label: 'Admin', to: '/admin'}, {label: 'Users', to: '/admin/users'}, {label: 'Σφάλμα'}]} />
        <div className="empty">
          <span className="empty-mark">∅</span>
          <h3>Δεν βρέθηκε ο χρήστης</h3>
          <p>{error}</p>
          <PageBackLink className="btn ghost sm" to={returnTo}>Πίσω στους χρήστες</PageBackLink>
        </div>
      </div>
    )
  }

  return (
      <div className="container page admin-page admin-user-detail-page settings-page">
      <Breadcrumbs items={[{label: 'Admin', to: '/admin'}, {label: 'Users', to: '/admin/users'}, {label: user.nick_name}]} />
      <AdminModeBanner title="Προβολή λογαριασμού ως διαχειριστής" description="Βλέπεις τα στοιχεία του χρήστη για έλεγχο. Η συγκεκριμένη σελίδα είναι αυστηρά μόνο για ανάγνωση." to={returnTo} toLabel="Πίσω στους χρήστες" />
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Διαχείριση</p>
          <h1 className="section-title">{user.first_name} {user.last_name}</h1>
          <p className="admin-page-intro">
            Πλήρης εικόνα λογαριασμού για ασφαλή επιθεώρηση. Τα στοιχεία είναι διαθέσιμα μόνο για ανάγνωση.
          </p>
        </div>
      </Reveal>
      <Reveal className="admin-list-tools">
        <AdminTabs />
      </Reveal>

      <Reveal className="settings-panel admin-readonly-profile">
        <div className="settings-content">
          <div className="settings-panel-head">
            <p className="eyebrow">Προφίλ χρήστη</p>
            <h2>@{user.nick_name}</h2>
            <p>{userLocation(user) || 'Δεν υπάρχει τοποθεσία'}, {roleLabel(user.role)}, {statusLabel(user.state)}</p>
          </div>

          <div className="settings-account-summary">
            <span>
              <b>{user.first_name} {user.last_name}</b>
              <small>@{user.nick_name}, {readonlyValue(user.email)}</small>
            </span>
            <span className="profile-state-pair">
              <span className={`role-chip ${user.role}`}>{roleLabel(user.role)}</span>
              <span className={`detail-status inline ${user.state}`}>{statusLabel(user.state)}</span>
            </span>
          </div>

          <div className="account-form readonly-form">
            <div className="settings-form-group">
              <p className="settings-form-group-title">Προσωπικά στοιχεία και επικοινωνία</p>
              <div className="form-grid">
                <label><ReadonlyLabel>Όνομα</ReadonlyLabel><input value={readonlyValue(user.first_name)} disabled /></label>
                <label><ReadonlyLabel>Επώνυμο</ReadonlyLabel><input value={readonlyValue(user.last_name)} disabled /></label>
              </div>
              <div className="form-grid">
                <label><ReadonlyLabel>Email</ReadonlyLabel><input value={readonlyValue(user.email)} disabled /></label>
                <label><ReadonlyLabel>Τηλέφωνο</ReadonlyLabel><input value={formatPhone(user.phone)} disabled /></label>
              </div>
            </div>

            <div className="settings-form-group">
              <p className="settings-form-group-title">Στοιχεία λογαριασμού</p>
              <div className="form-grid">
                <label><ReadonlyLabel>Username</ReadonlyLabel><input value={readonlyValue(user.nick_name)} disabled /></label>
                <label><ReadonlyLabel>ΑΦΜ</ReadonlyLabel><input value={readonlyValue(user.afm)} disabled /></label>
              </div>
              <div className="form-grid">
                <label><ReadonlyLabel>Ρόλος</ReadonlyLabel><input value={roleLabel(user.role)} disabled /></label>
                <label><ReadonlyLabel>Κατάσταση</ReadonlyLabel><input value={statusLabel(user.state)} disabled /></label>
              </div>
            </div>

            <div className="settings-form-group settings-location-group">
              <p className="settings-form-group-title">Διεύθυνση και τοποθεσία</p>
              <div className="form-grid">
                <label><ReadonlyLabel>Πόλη</ReadonlyLabel><input value={readonlyValue(user.city)} disabled /></label>
                <label><ReadonlyLabel>Χώρα</ReadonlyLabel><input value={readonlyValue(user.country)} disabled /></label>
              </div>
              <div className="form-grid">
                <label><ReadonlyLabel>Ταχυδρομικός κώδικας</ReadonlyLabel><input value={readonlyValue(user.postal_code)} disabled /></label>
                <label><ReadonlyLabel>Διεύθυνση</ReadonlyLabel><input value={readonlyValue(user.address)} disabled /></label>
              </div>
              <div className="form-grid">
                <label><ReadonlyLabel>Latitude</ReadonlyLabel><input value={readonlyValue(user.cord_latitude)} disabled /></label>
                <label><ReadonlyLabel>Longitude</ReadonlyLabel><input value={readonlyValue(user.cord_longitude)} disabled /></label>
              </div>
            </div>
          </div>

          <div className="settings-group">
            <h3>Χάρτης συντεταγμένων</h3>
            <UserCoordinateMap user={user} />
          </div>

          {(user.state === 'pending' || user.state === 'rejected') && (
            <div className="admin-detail-actions" aria-label="Ενέργειες διαχειριστή">
              {user.state === 'pending' && (
                <>
                  <button className="admin-action-icon-btn approve" type="button" onClick={() => changeState('accepted')} disabled={actionLoading} aria-label="Έγκριση χρήστη">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                    <span role="tooltip">Έγκριση χρήστη</span>
                  </button>
                  <button className="admin-action-icon-btn reject" type="button" onClick={() => changeState('rejected')} disabled={actionLoading} aria-label="Απόρριψη χρήστη">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                    <span role="tooltip">Απόρριψη χρήστη</span>
                  </button>
                </>
              )}
              {user.state === 'rejected' && (
                <button className="admin-action-icon-btn delete-user-action" type="button" onClick={() => setDeleteOpen(true)} disabled={actionLoading} aria-label="Διαγραφή χρήστη">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M9 7V4h6v3m-9 0 1 13h10l1-13" /></svg>
                  <span role="tooltip">Διαγραφή χρήστη</span>
                </button>
              )}
            </div>
          )}
        </div>
      </Reveal>
      {deleteOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget && !actionLoading) setDeleteOpen(false)
        }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-detail-user-title">
            <p className="eyebrow">Ασφαλής διαγραφή</p>
            <h2 id="delete-detail-user-title">Διαγραφή χρήστη;</h2>
            <p>Είστε σίγουροι ότι θέλετε να διαγράψετε τον χρήστη <strong>{user.first_name} {user.last_name}</strong>; Η ενέργεια αυτή δεν μπορεί να αναιρεθεί.</p>
            <div className="modal-actions">
              <button className="btn ghost sm" type="button" onClick={() => setDeleteOpen(false)} disabled={actionLoading}>Ακύρωση</button>
              <button className="btn danger sm" type="button" onClick={deleteUser} disabled={actionLoading}>{actionLoading ? 'Διαγράφεται…' : 'Διαγραφή'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
