import { useEffect, useRef, useState } from 'react'
import Breadcrumbs from '../components/Breadcrumbs'
import LocationPicker from '../components/LocationPicker'
import PageBackLink from '../components/PageBackLink'
import DashboardTabs from '../components/DashboardTabs'
import Reveal from '../components/Reveal'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchUserById } from '../lib/data'
import { ACCENTS } from '../lib/accents'
import { useApp } from '../lib/context'
import { api, apiErrorMessage } from '../lib/utils'

const SETTINGS_SECTIONS = [
  {id: 'appearance', label: 'Εμφάνιση', note: 'Θέμα και χρώματα'},
  {id: 'account', label: 'Λογαριασμός', note: 'Στοιχεία προφίλ'},
  {id: 'security', label: 'Ασφάλεια', note: 'Σύνδεση και συσκευή'},
]

function roleLabel(role) {
  if (role === 'superuser') return 'Διαχειριστής'
  if (role === 'organizer') return 'Διοργανωτής'
  if (role === 'participant') return 'Συμμετέχων'
  return 'Χρήστης'
}

function statusLabel(state) {
  if (state === 'accepted') return 'Εγκεκριμένος'
  if (state === 'rejected') return 'Απορρίφθηκε'
  if (state === 'pending') return 'Εκκρεμεί'
  return state || '—'
}

function AccountField({children, error}) {
  return (
    <label className={error ? 'has-error' : ''}>
      {children}
      {error ? <small className="field-error">{error}</small> : null}
    </label>
  )
}

function LockIcon() {
  return (
    <svg className="readonly-lock-icon" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function LockedLabel({children}) {
  return (
    <span className="readonly-field-label">
      <span>{children}</span>
      <LockIcon />
    </span>
  )
}

function accentLabel(id, fallback) {
  const labels = {
    mint: 'Τιρκουάζ',
    amber: 'Κεχριμπάρι',
    violet: 'Μωβ',
    rose: 'Μπορντό',
  }
  return labels[id] || fallback
}

export default function SettingsPage() {
  const {
    theme,
    setTheme,
    accent,
    setAccent,
    token,
    profile,
    logout,
    updateProfile,
    syncProfile,
    resetSettings,
    showToast,
  } = useApp()
  const [activeSection, setActiveSection] = useState('appearance')
  const [searchParams] = useSearchParams()
  const [saving, setSaving] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [formError, setFormError] = useState('')
  const [accountErrors, setAccountErrors] = useState({})
  const [locationLookup, setLocationLookup] = useState('idle')
  const [locationError, setLocationError] = useState('')
  const [locationLabel, setLocationLabel] = useState('')
  const locationQuery = useRef('')
  const [account, setAccount] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    city: '',
    country: '',
    address: '',
    postal_code: '',
    afm: '',
    role: '',
    state: '',
    cord_longitude: 23.7275,
    cord_latitude: 37.9838,
  })
  const accountState = String(account.state || profile?.state || '').toLowerCase()
  const isPending = accountState === 'pending'
  const isRejected = accountState === 'rejected'
  const isRestricted = isPending || isRejected

  useEffect(() => {
    if (isRestricted || searchParams.get('section') === 'account') setActiveSection('account')
  }, [isRestricted, searchParams])

  useEffect(() => {
    if (!profile) return
    setAccount({
      first_name: profile.first_name || '',
      last_name: profile.last_name || '',
      email: profile.email || '',
      phone: profile.phone || '',
      city: profile.city || '',
      country: profile.country || 'Greece',
      address: profile.address || '',
      postal_code: profile.postal_code || '',
      afm: profile.afm || '',
      role: profile.role || '',
      state: profile.state || '',
      cord_longitude: profile.cord_longitude ?? 23.7275,
      cord_latitude: profile.cord_latitude ?? 37.9838,
    })
  }, [profile])

  useEffect(() => {
    if (!token || !profile?.id || isRestricted) return undefined
    let ignore = false
    setLoadingProfile(true)
    fetchUserById(profile.id).then(result => {
      if (ignore) return
      const user = result.user || {}
      syncProfile({
        first_name: user.first_name || profile.first_name,
        last_name: user.last_name || profile.last_name,
        nick_name: user.nick_name || profile.nick_name,
        email: user.email || profile.email,
        phone: user.phone || profile.phone,
        city: user.city || profile.city,
        country: user.country || profile.country,
        postal_code: user.postal_code || profile.postal_code,
        address: user.address || profile.address,
        afm: user.afm || profile.afm,
        cord_longitude: user.cord_longitude ?? profile.cord_longitude,
        cord_latitude: user.cord_latitude ?? profile.cord_latitude,
        role: user.role || profile.role,
        state: user.state || profile.state,
      })
      setAccount({
        first_name: user.first_name || profile.first_name || '',
        last_name: user.last_name || profile.last_name || '',
        email: user.email || profile.email || '',
        phone: user.phone || profile.phone || '',
        city: user.city || profile.city || '',
        country: user.country || profile.country || 'Greece',
        address: user.address || profile.address || '',
        postal_code: user.postal_code || profile.postal_code || '',
        afm: user.afm || profile.afm || '',
        role: user.role || profile.role || '',
        state: user.state || profile.state || '',
        cord_longitude: user.cord_longitude ?? profile.cord_longitude ?? 23.7275,
        cord_latitude: user.cord_latitude ?? profile.cord_latitude ?? 37.9838,
      })
    }).catch(() => {
      if (!ignore) showToast('Δεν φορτώθηκαν όλα τα στοιχεία προφίλ.', 'error')
    }).finally(() => {
      if (!ignore) setLoadingProfile(false)
    })
    return () => {
      ignore = true
    }
  }, [isRestricted, profile?.id, token])

  function updateAccount(key, value) {
    setFormError('')
    setAccountErrors(previous => ({...previous, [key]: ''}))
    setAccount(previous => ({
      ...previous,
      [key]: value,
      ...(key === 'address' || key === 'city' ? {cord_latitude: '', cord_longitude: ''} : {}),
    }))
    if (key === 'address' || key === 'city') {
      locationQuery.current = ''
      setLocationLookup('idle')
      setLocationError('')
      setLocationLabel('')
    }
  }

  async function geocodeAccountLocation(force = false) {
    const address = String(account.address || '').trim()
    const city = String(account.city || '').trim()
    const query = `${address}|${city}`.toLocaleLowerCase('el-GR')
    if (!address || !city || (!force && query === locationQuery.current)) return
    locationQuery.current = query
    setLocationLookup('loading')
    setLocationError('')
    try {
      const {data} = await api.get('/locations/geocode', {
        params: {address, city},
        timeout: 20000,
        skipAuth: true,
      })
      setAccount(previous => ({
        ...previous,
        cord_latitude: String(data.latitude),
        cord_longitude: String(data.longitude),
      }))
      setLocationLabel(data.label || '')
      setLocationLookup(data.quality === 'exact' ? 'found' : 'closest')
    } catch (requestError) {
      locationQuery.current = ''
      setLocationLookup(requestError?.response?.status === 404 ? 'not-found' : 'error')
      setLocationError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η αναζήτηση της διεύθυνσης.'))
    }
  }

  async function submitAccount(event) {
    event.preventDefault()
    setFormError('')
    const text = value => String(value || '').trim()
    const errors = {}
    if (text(account.first_name).length < 3) errors.first_name = 'Συμπλήρωσε το όνομα (τουλάχιστον 3 χαρακτήρες).'
    if (text(account.last_name).length < 3) errors.last_name = 'Συμπλήρωσε το επίθετο (τουλάχιστον 3 χαρακτήρες).'
    if (!/^\S+@\S+\.\S+$/.test(text(account.email))) errors.email = 'Πληκτρολόγησε έγκυρο email.'
    if (!/^\+69-\d{3}-\d{3}-\d{2}$/.test(text(account.phone))) errors.phone = 'Χρησιμοποίησε τη μορφή +69-123-456-78.'
    if (text(account.city).length < 3) errors.city = 'Συμπλήρωσε την πόλη.'
    if (text(account.postal_code).length < 5) errors.postal_code = 'Συμπλήρωσε έγκυρο ταχυδρομικό κώδικα.'
    if (text(account.address).length < 3) errors.address = 'Συμπλήρωσε τη διεύθυνση.'
    if (!/\d/.test(text(account.address))) errors.address = 'Πρόσθεσε και τον αριθμό της διεύθυνσης.'
    const latitude = Number(account.cord_latitude)
    const longitude = Number(account.cord_longitude)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      errors.location = 'Κάνε αναζήτηση της διεύθυνσης στον χάρτη πριν αποθηκεύσεις.'
    }
    if (Object.keys(errors).length) {
      setAccountErrors(errors)
      setFormError('Έλεγξε τα πεδία που επισημάνθηκαν.')
      return
    }
    setSaving(true)
    try {
      await updateProfile(account)
    } catch (requestError) {
      const serverErrors = {}
      const detail = requestError?.response?.data?.detail
      if (Array.isArray(detail)) {
        detail.forEach(item => {
          const field = item?.loc?.at(-1)
          if (field) serverErrors[field] = item.msg
        })
      }
      setAccountErrors(serverErrors)
      setFormError(apiErrorMessage(requestError, 'Το προφίλ δεν αποθηκεύτηκε.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="container page settings-page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Ρυθμίσεις'}]} />
      <PageBackLink to={profile?.role === 'organizer' ? '/organizer' : profile?.role === 'superuser' ? '/admin' : '/account'}>Πίσω στον λογαριασμό</PageBackLink>
      <DashboardTabs role={profile?.role === 'superuser' ? 'admin' : profile?.role === 'organizer' ? 'organizer' : 'participant'} />

      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Προσωπικές ρυθμίσεις</p>
          <h1 className="section-title">Ρυθμίσεις</h1>
        </div>
        <p className="section-note">
          Διαχειρίσου την εμφάνιση, τα στοιχεία του λογαριασμού σου και την ενεργή σύνδεση από ένα καθαρό σημείο.
        </p>
      </Reveal>

      <Reveal className="settings-shell">
        <aside className="settings-nav" aria-label="Ενότητες ρυθμίσεων">
          {SETTINGS_SECTIONS.filter(section => !isRestricted || section.id === 'account').map(section => (
            <button
              key={section.id}
              className={activeSection === section.id ? 'active' : ''}
              type="button"
              onClick={() => setActiveSection(section.id)}
            >
              <b>{section.label}</b>
              <small>{section.note}</small>
            </button>
          ))}
        </aside>

        <section className="settings-panel">
          {activeSection === 'appearance' && (
            <div className="settings-content">
              <div className="settings-panel-head">
                <p className="eyebrow">Εμφάνιση</p>
                <h2>Πώς φαίνεται το AuraBooking σε εσένα</h2>
                <p>Οι επιλογές εμφάνισης είναι προσωπικές για αυτή τη συσκευή.</p>
              </div>

              <div className="settings-group">
                <h3>Θέμα</h3>
                <div className="theme-options">
                  <button className={`theme-option ${theme === 'dark' ? 'active' : ''}`} type="button" onClick={() => setTheme('dark')}>
                    <span className="theme-swatch dark"><span className="theme-dot" /></span>
                    <span><b>Σκούρο</b><small>Ζεστό box-office περιβάλλον</small></span>
                  </button>
                  <button className={`theme-option ${theme === 'light' ? 'active' : ''}`} type="button" onClick={() => setTheme('light')}>
                    <span className="theme-swatch light"><span className="theme-dot" /></span>
                    <span><b>Φωτεινό</b><small>Καθαρό φόντο για ημερήσια χρήση</small></span>
                  </button>
                </div>
              </div>

              <div className="settings-group">
                <div className="settings-inline-head">
                  <h3>Χρώμα έμφασης</h3>
                  <span className="settings-private">Προσωπικό</span>
                </div>
                <div className="accent-grid">
                  {ACCENTS.map(option => (
                    <button key={option.id} className={`accent-pick ${accent === option.id ? 'active' : ''}`} type="button" onClick={() => setAccent(option.id)}>
                      <span className="accent-pick-dot" style={{'--dot': option.hex}} />
                      <span>{accentLabel(option.id, option.name)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-row quiet">
                <span>
                  <b>Επαναφορά εμφάνισης</b>
                  <small>Επιστροφή στο σκούρο θέμα με amber accent.</small>
                </span>
                <button className="btn ghost sm" type="button" onClick={() => { resetSettings(); showToast('Οι ρυθμίσεις εμφάνισης επαναφέρθηκαν.') }}>Επαναφορά</button>
              </div>
            </div>
          )}

          {activeSection === 'account' && (
            <div className="settings-content">
              <div className="settings-panel-head">
                <p className="eyebrow">Λογαριασμός</p>
                <h2>{token ? 'Στοιχεία προφίλ' : 'Δεν έχεις συνδεθεί'}</h2>
                <p>{token ? 'Τα στοιχεία φορτώνονται και αποθηκεύονται με ασφάλεια.' : 'Συνδέσου για να επεξεργαστείς τα στοιχεία του λογαριασμού σου.'}</p>
              </div>

              {token ? (
                <>
                  <div className="settings-account-summary">
                    <span>
                      <b>{profile?.nick_name || 'Χρήστης'}</b>
                      <small>{roleLabel(profile?.role)}, {loadingProfile ? 'Φόρτωση στοιχείων…' : (isRejected ? 'Απορριφθείς λογαριασμός' : isPending ? 'Αναμονή έγκρισης' : 'Ενεργός λογαριασμός')}</small>
                    </span>
                  </div>
                  {isRestricted ? (
                    <div className={`pending-account-notice ${isRejected ? 'rejected' : 'pending'}`} role="status">
                      <p className="eyebrow">Κατάσταση λογαριασμού</p>
                      <h3>{isRejected ? 'Η αίτηση λογαριασμού απορρίφθηκε.' : 'Η αίτησή σου βρίσκεται υπό έλεγχο.'}</h3>
                      {isRejected ? (
                        <>
                          <p>Ο έλεγχος των στοιχείων ολοκληρώθηκε και η αίτηση δεν εγκρίθηκε. Για λόγους ασφάλειας δεν είναι διαθέσιμη η περιήγηση, οι κρατήσεις, τα μηνύματα ή η επεξεργασία προφίλ.</p>
                          <p>Για διευκρινίσεις ή νέο έλεγχο, επικοινώνησε με την ομάδα υποστήριξης αναφέροντας το username του λογαριασμού σου.</p>
                          <strong>Κατάσταση: Απορρίφθηκε</strong>
                        </>
                      ) : (
                        <>
                          <p>Τα στοιχεία εγγραφής σου έχουν καταχωρηθεί και ελέγχονται από την ομάδα διαχείρισης. Μπορείς να περιηγείσαι στην αρχική και στις εκδηλώσεις, αλλά οι κρατήσεις, τα μηνύματα και οι υπόλοιπες λειτουργίες λογαριασμού παραμένουν κλειδωμένες.</p>
                          <p>Όταν εγκριθεί ο λογαριασμός σου, θα αποκτήσεις πλήρη πρόσβαση αυτόματα στην επόμενη σύνδεσή σου.</p>
                          <strong>Κατάσταση: Εκκρεμεί έγκριση</strong>
                        </>
                      )}
                      <button className="btn ghost sm" type="button" onClick={logout}>Αποσύνδεση</button>
                    </div>
                  ) : <form className="account-form" onSubmit={submitAccount} noValidate>
                    <div className="settings-form-group">
                      <p className="settings-form-group-title">Προσωπικά στοιχεία και επικοινωνία</p>
                      <div className="form-grid">
                        <AccountField error={accountErrors.first_name}><span>Όνομα</span><input value={account.first_name} onChange={event => updateAccount('first_name', event.target.value)} required minLength={3} /></AccountField>
                        <AccountField error={accountErrors.last_name}><span>Επώνυμο</span><input value={account.last_name} onChange={event => updateAccount('last_name', event.target.value)} required minLength={3} /></AccountField>
                      </div>
                      <div className="form-grid">
                        <AccountField error={accountErrors.email}><span>Email</span><input type="email" value={account.email} onChange={event => updateAccount('email', event.target.value)} required /></AccountField>
                        <AccountField error={accountErrors.phone}><span>Τηλέφωνο</span><input value={account.phone} onChange={event => updateAccount('phone', event.target.value)} required placeholder="+69-123-456-78" /></AccountField>
                      </div>
                    </div>
                    <div className="settings-form-group">
                      <p className="settings-form-group-title">Στοιχεία λογαριασμού</p>
                      <div className="form-grid">
                        <label><LockedLabel>Ρόλος</LockedLabel><input value={roleLabel(account.role || profile?.role)} disabled /></label>
                        <label><LockedLabel>Κατάσταση</LockedLabel><input value={statusLabel(account.state || profile?.state)} disabled /></label>
                      </div>
                      <label><LockedLabel>ΑΦΜ</LockedLabel><input value={account.afm || ''} disabled /></label>
                    </div>
                    <div className="settings-form-group settings-location-group">
                      <p className="settings-form-group-title">Διεύθυνση και τοποθεσία</p>
                      <div className="form-grid">
                        <AccountField error={accountErrors.city}><span>Πόλη</span><input value={account.city} onChange={event => updateAccount('city', event.target.value)} required minLength={3} /></AccountField>
                        <AccountField error={accountErrors.postal_code}><span>Ταχυδρομικός κώδικας</span><input value={account.postal_code} onChange={event => updateAccount('postal_code', event.target.value)} required placeholder="123 45" /></AccountField>
                      </div>
                      <AccountField error={accountErrors.address}><span>Διεύθυνση και αριθμός</span><input value={account.address} onChange={event => updateAccount('address', event.target.value)} placeholder="π.χ. Κηφισίας 37" autoComplete="street-address" required minLength={3} /></AccountField>
                      <LocationPicker
                        open
                        address={account.address}
                        city={account.city}
                        latitude={account.cord_latitude}
                        longitude={account.cord_longitude}
                        onSearch={() => geocodeAccountLocation(true)}
                        loading={locationLookup === 'loading'}
                        lookupState={locationLookup}
                        locationError={locationError}
                        locationLabel={locationLabel}
                        onCoordinateChange={updateAccount}
                        className="settings-location-picker"
                      />
                      {accountErrors.location ? <p className="form-error">{accountErrors.location}</p> : null}
                    </div>
                    {formError ? <p className="form-error">{formError}</p> : null}
                    <button className="btn primary" type="submit" disabled={saving}>{saving ? 'Αποθήκευση…' : 'Αποθήκευση προφίλ'}</button>
                  </form>}
                </>
              ) : (
                <div className="settings-row quiet">
                  <span><b>Χωρίς σύνδεση</b><small>Οι ρυθμίσεις λογαριασμού εμφανίζονται μετά το login.</small></span>
                  <Link className="btn primary sm" to="/login">Σύνδεση</Link>
                </div>
              )}
            </div>
          )}

          {activeSection === 'security' && (
            <div className="settings-content">
              <div className="settings-panel-head">
                <p className="eyebrow">Ασφάλεια</p>
                <h2>Σύνδεση και πρόσβαση</h2>
                <p>Ο έλεγχος πρόσβασης γίνεται με ασφαλή token. Από εδώ μπορείς να κλείσεις την ενεργή συνεδρία στη συσκευή.</p>
              </div>

              {token ? (
                <div className="settings-row quiet">
                  <span>
                    <b>Ενεργή συνεδρία</b>
                    <small>{profile?.nick_name || 'Χρήστης'}, {roleLabel(profile?.role)}</small>
                  </span>
                  <button className="btn ghost sm" type="button" onClick={logout}>Αποσύνδεση</button>
                </div>
              ) : (
                <div className="settings-row quiet">
                  <span><b>Δεν υπάρχει ενεργή συνεδρία</b><small>Συνδέσου για πρόσβαση σε λειτουργίες λογαριασμού.</small></span>
                  <Link className="btn primary sm" to="/login">Σύνδεση</Link>
                </div>
              )}
            </div>
          )}
        </section>
      </Reveal>
    </div>
  )
}
