import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import PageBackLink from '../components/PageBackLink'
import LocationPicker from '../components/LocationPicker'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { api, apiErrorMessage, decodeToken } from '../lib/utils'

const EMPTY_LOGIN = {nick_name: '', password: ''}

const EMPTY_REGISTER = {
  first_name: '',
  last_name: '',
  nick_name: '',
  email: '',
  phone: '',
  afm: '',
  role: 'participant',
  password: '',
  password_confirmation: '',
  city: '',
  country: 'Greece',
  postal_code: '',
  address: '',
  cord_longitude: '23.7275',
  cord_latitude: '37.9838',
}

function Field({label, children, hint, error: fieldError, className = ''}) {
  return (
    <label className={`auth-field ${className} ${fieldError ? 'has-error' : ''}`}>
      <span className="auth-field-label">
        <span>{label}</span>
        {hint ? <small>{hint}</small> : null}
      </span>
      {children}
      {fieldError ? <small className="field-error">{fieldError}</small> : null}
    </label>
  )
}

function Spinner() {
  return <span className="auth-spinner" aria-hidden="true" />
}

function EyeIcon({hidden = false}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {hidden
        ? <><path d="m3 3 18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 4.3A10.7 10.7 0 0 1 12 4c5.2 0 8.7 4 9.8 6.1a3.2 3.2 0 0 1 0 3.8 15.7 15.7 0 0 1-3.4 3.8" /><path d="M6.2 6.2A15.5 15.5 0 0 0 2.2 10a3.2 3.2 0 0 0 0 3.8C3.3 15.9 6.8 20 12 20c1.2 0 2.3-.2 3.3-.6" /></>
        : <><path d="M2.2 12s3.5-6 9.8-6 9.8 6 9.8 6-3.5 6-9.8 6-9.8-6-9.8-6Z" /><circle cx="12" cy="12" r="2.5" /></>}
    </svg>
  )
}

function formatPhone(value) {
  let digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('69')) digits = digits.slice(2)
  digits = digits.slice(0, 8)
  const groups = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 8)].filter(Boolean)
  return `+69${groups.length ? `-${groups.join('-')}` : ''}`
}

function formatPostalCode(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 5)
  return [digits.slice(0, 3), digits.slice(3, 5)].filter(Boolean).join(' ')
}

function PasswordInput({value, onChange, autoComplete, placeholder = '••••••••••', minLength = 10}) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="auth-password-wrap">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        minLength={minLength}
      />
      <button
        className="auth-password-toggle"
        type="button"
        onClick={() => setVisible(current => !current)}
        aria-label={visible ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
      >
        <EyeIcon hidden={visible} />
      </button>
    </span>
  )
}

function PasswordRequirements({value}) {
  const rules = [
    {label: '6+ χαρακτήρες', valid: value.length >= 6},
    {label: '1 κεφαλαίο γράμμα', valid: /[A-Z]/.test(value)},
    {label: '1 ειδικός χαρακτήρας', valid: /[^A-Za-z0-9]/.test(value)},
  ]

  return (
    <ul className="password-requirements" aria-label="Απαιτήσεις κωδικού">
      {rules.map(rule => <li className={rule.valid ? 'valid' : ''} key={rule.label}><span aria-hidden="true">{rule.valid ? '✓' : ''}</span>{rule.label}</li>)}
    </ul>
  )
}

function readToken(data) {
  return data?.token?.token || data?.token || data?.access_token || data?.jwt || data?.auth_token || ''
}

function readLoginProfile(data, fallbackNickName) {
  const decoded = decodeToken(readToken(data)) || {}
  return {
    id: decoded.id,
    first_name: data?.first_name || '',
    last_name: data?.last_name || '',
    nick_name: data?.nick_name || fallbackNickName,
    role: data?.role || decoded.role,
    state: data?.state || decoded.state,
  }
}

export default function LoginPage() {
  const {authorize, showToast} = useApp()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login'
  const [mode, setMode] = useState(initialMode)
  const [login, setLogin] = useState(EMPTY_LOGIN)
  const [loginErrors, setLoginErrors] = useState({})
  const [register, setRegister] = useState(EMPTY_REGISTER)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [registerLocationLookup, setRegisterLocationLookup] = useState('idle')
  const [registerLocationError, setRegisterLocationError] = useState('')
  const [registerLocationLabel, setRegisterLocationLabel] = useState('')
  const [registerErrors, setRegisterErrors] = useState({})
  const registerLocationQuery = useRef('')
  const from = searchParams.get('from')

  useEffect(() => {
    if (searchParams.get('reason') === 'session-expired') {
      showToast('Η σύνδεσή σου έληξε. Συνδέσου ξανά για να συνεχίσεις.', 'error')
    }
  }, [])

  function setField(kind, key, value) {
    setError('')
    if (kind === 'register') setRegisterErrors(previous => ({...previous, [key]: ''}))
    if (kind === 'login') setLoginErrors(previous => ({...previous, [key]: ''}))
    if (kind === 'login') setLogin(previous => ({...previous, [key]: value}))
    else {
      setRegister(previous => ({
        ...previous,
        [key]: value,
        ...(key === 'address' || key === 'city' ? {cord_latitude: '', cord_longitude: ''} : {}),
      }))
      if (key === 'address' || key === 'city') {
        registerLocationQuery.current = ''
        setRegisterLocationLookup('idle')
        setRegisterLocationError('')
        setRegisterLocationLabel('')
      }
    }
  }

  function switchMode(next) {
    if (next === mode) return
    setMode(next)
    setError('')
  }

  async function geocodeRegisterLocation(force = false) {
    const address = String(register.address || '').trim()
    const city = String(register.city || '').trim()
    const query = `${address}|${city}`.toLocaleLowerCase('el-GR')
    if (!address || !city || (!force && query === registerLocationQuery.current)) return
    registerLocationQuery.current = query
    setRegisterLocationLookup('loading')
    setRegisterLocationError('')
    try {
      const {data} = await api.get('/locations/geocode', {
        params: {address, city},
        timeout: 20000,
        skipAuth: true,
      })
      setRegister(previous => ({
        ...previous,
        cord_latitude: String(data.latitude),
        cord_longitude: String(data.longitude),
      }))
      setRegisterLocationLabel(data.label || '')
      setRegisterLocationLookup(data.quality === 'exact' ? 'found' : 'closest')
    } catch (requestError) {
      registerLocationQuery.current = ''
      setRegisterLocationLookup(requestError?.response?.status === 404 ? 'not-found' : 'error')
      setRegisterLocationError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η αναζήτηση της διεύθυνσης.'))
    }
  }

  async function submitLogin(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const errors = {}
    if (String(login.nick_name || '').trim().length < 3) errors.nick_name = 'Συμπλήρωσε username (τουλάχιστον 3 χαρακτήρες).'
    if (String(login.password || '').length < 8) errors.password = 'Ο κωδικός πρέπει να έχει τουλάχιστον 8 χαρακτήρες.'
    if (Object.keys(errors).length) {
      setLoginErrors(errors)
      setError('Έλεγξε τα πεδία που επισημάνθηκαν.')
      setBusy(false)
      return
    }
    try {
      const response = await api.post('/login', login)
      const nextToken = readToken(response.data)
      if (!nextToken) throw new Error('Missing token')
      const loginProfile = readLoginProfile(response.data, login.nick_name)
      authorize(nextToken, loginProfile)
      const accountState = String(loginProfile.state || '').toLowerCase()
      if (accountState === 'pending') {
        showToast('Ο λογαριασμός σου αναμένει έγκριση. Οι λειτουργίες λογαριασμού παραμένουν κλειδωμένες.')
        navigate('/settings?section=account', {replace: true})
        return
      }
      if (accountState === 'rejected') {
        showToast('Η αίτηση λογαριασμού έχει απορριφθεί. Δες τις πληροφορίες κατάστασης.', 'error')
        navigate('/settings?section=account', {replace: true})
        return
      }
      showToast(`Καλώς ήρθες, ${loginProfile.first_name || loginProfile.nick_name}!`)
      const landingPath = loginProfile.role === 'superuser'
        ? '/admin'
        : loginProfile.role === 'organizer'
          ? '/organizer'
          : from || '/'
      navigate(landingPath, {replace: true})
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Το login δεν ολοκληρώθηκε. Έλεγξε τα στοιχεία σου και προσπάθησε ξανά.'))
    } finally {
      setBusy(false)
    }
  }

  async function submitRegister(event) {
    event.preventDefault()
    if (busy) return
    setError('')

    const errors = {}
    const text = value => String(value || '').trim()
    if (text(register.first_name).length < 3) errors.first_name = 'Συμπλήρωσε το όνομα (τουλάχιστον 3 χαρακτήρες).'
    if (text(register.last_name).length < 3) errors.last_name = 'Συμπλήρωσε το επίθετο (τουλάχιστον 3 χαρακτήρες).'
    if (text(register.nick_name).length < 3) errors.nick_name = 'Το username πρέπει να έχει τουλάχιστον 3 χαρακτήρες.'
    if (!/^\S+@\S+\.\S+$/.test(text(register.email))) errors.email = 'Πληκτρολόγησε έγκυρο email.'
    if (!/^\+69-\d{3}-\d{3}-\d{2}$/.test(text(register.phone))) errors.phone = 'Χρησιμοποίησε τη μορφή +69-123-456-78.'
    if (!/^\d{10}$/.test(text(register.afm))) errors.afm = 'Το ΑΦΜ πρέπει να έχει 10 ψηφία.'
    if (!/^\d{3} \d{2}$/.test(text(register.postal_code))) errors.postal_code = 'Χρησιμοποίησε τη μορφή 123 45.'
    if (text(register.city).length < 3) errors.city = 'Συμπλήρωσε την πόλη.'
    if (text(register.country).length < 3) errors.country = 'Συμπλήρωσε τη χώρα.'
    if (text(register.address).length < 3) errors.address = 'Συμπλήρωσε τη διεύθυνση.'
    if (!/\d/.test(text(register.address))) errors.address = 'Πρόσθεσε και τον αριθμό της διεύθυνσης.'
    if (text(register.password).length < 6) errors.password = 'Ο κωδικός πρέπει να έχει τουλάχιστον 6 χαρακτήρες.'
    if (!/[A-Z]/.test(text(register.password))) errors.password = 'Ο κωδικός χρειάζεται τουλάχιστον ένα κεφαλαίο γράμμα.'
    if (!/[^A-Za-z0-9]/.test(text(register.password))) errors.password = 'Ο κωδικός χρειάζεται τουλάχιστον έναν ειδικό χαρακτήρα.'
    if (text(register.password) !== text(register.password_confirmation)) errors.password_confirmation = 'Οι κωδικοί δεν ταιριάζουν.'
    const latitude = Number(register.cord_latitude)
    const longitude = Number(register.cord_longitude)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      errors.location = 'Κάνε αναζήτηση της διεύθυνσης στον χάρτη πριν συνεχίσεις.'
    }
    if (Object.keys(errors).length) {
      setRegisterErrors(errors)
      setError('Έλεγξε τα πεδία που επισημάνθηκαν.')
      return
    }
    setBusy(true)

    const {password_confirmation: _passwordConfirmation, ...payloadFields} = register
    const payload = {
      ...payloadFields,
      cord_longitude: Number(register.cord_longitude),
      cord_latitude: Number(register.cord_latitude),
    }

    try {
      const response = await api.post('/users', payload)
      const nextToken = readToken(response?.data)
      if (nextToken) {
        authorize(nextToken)
        showToast('Η εγγραφή ολοκληρώθηκε και συνδέθηκες.')
        navigate(from || '/', {replace: true})
        return
      }
      showToast('Η εγγραφή καταχωρήθηκε και περιμένει έγκριση.')
      navigate('/pending-approval', {replace: true, state: {nickName: register.nick_name}})
    } catch (requestError) {
      const serverErrors = {}
      const detail = requestError?.response?.data?.detail
      if (Array.isArray(detail)) {
        detail.forEach(item => {
          const field = item?.loc?.at(-1)
          if (field && field !== 'cord_latitude' && field !== 'cord_longitude') serverErrors[field] = item.msg
        })
      }
      setRegisterErrors(serverErrors)
      setError(apiErrorMessage(requestError, 'Η εγγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`container page auth-page ${mode === 'register' ? 'register-mode' : 'login-mode'}`}>
      <div className="auth-shell">
        <Reveal className="auth-panel">
          <div className="auth-brand">
            <span className="brand-mark">A</span>
            <span className="brand-text">
              <span className="brand-name">AuraBooking</span>
              <span className="brand-tag">Event OS</span>
            </span>
          </div>

          <h2 className="auth-panel-title">Η έξοδός σου ξεκινά εδώ.</h2>
          <p className="auth-panel-text">
            Ένας λογαριασμός για κρατήσεις εισιτηρίων, προσωποποιημένες προτάσεις
            και γρήγορη πρόσβαση στις εκδηλώσεις σου — παντού, από κάθε συσκευή.
          </p>

          <ul className="auth-benefits">
            <li><b>Κρατήσεις</b><span>Εισιτήρια με άμεση επιβεβαίωση</span></li>
            <li><b>Προτάσεις</b><span>Εκδηλώσεις που ταιριάζουν στα γούστα σου</span></li>
            <li><b>Ιστορικό</b><span>Οι κρατήσεις σου πάντα διαθέσιμες</span></li>
          </ul>

        </Reveal>

        <Reveal className="auth-card" delay={80}>
          <div className="auth-tabs" role="tablist">
            <button
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
            >
              Σύνδεση
            </button>
            <button
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
            >
              Εγγραφή
            </button>
          </div>

          <div className="auth-panels">
            {mode === 'login' ? (
              <form className="auth-panel-form" onSubmit={submitLogin} noValidate key="login">
                <Field label="Username" error={loginErrors.nick_name}>
                  <input
                    value={login.nick_name}
                    onChange={event => setField('login', 'nick_name', event.target.value)}
                    placeholder="π.χ. username"
                    autoComplete="username"
                    autoFocus
                    required
                    minLength={3}
                    maxLength={30}
                  />
                </Field>
                <Field label="Κωδικός" error={loginErrors.password}>
                  <PasswordInput value={login.password} onChange={event => setField('login', 'password', event.target.value)} autoComplete="current-password" />
                </Field>
                {error ? <p className="auth-error">{error}</p> : null}
                <button className="btn primary full auth-submit" type="submit" disabled={busy}>
                  {busy ? <Spinner /> : 'Σύνδεση'}
                </button>
                <p className="auth-alt">
                  Δεν έχεις λογαριασμό;{' '}
                  <button type="button" onClick={() => switchMode('register')}>Εγγράψου εδώ</button>
                </p>
              </form>
            ) : (
              <form className="auth-panel-form" onSubmit={submitRegister} noValidate key="register">
                <div className="auth-form-group">
                <p className="auth-section-label">Προσωπικά στοιχεία</p>
                <div className="auth-grid">
                  <Field label="Όνομα" error={registerErrors.first_name}>
                    <input
                      value={register.first_name}
                      onChange={event => setField('register', 'first_name', event.target.value)}
                      autoComplete="given-name"
                      required
                      minLength={3}
                      maxLength={32}
                    />
                  </Field>
                  <Field label="Επίθετο" error={registerErrors.last_name}>
                    <input
                      value={register.last_name}
                      onChange={event => setField('register', 'last_name', event.target.value)}
                      autoComplete="family-name"
                      required
                      minLength={3}
                      maxLength={32}
                    />
                  </Field>
                </div>

                </div>
                <div className="auth-form-group">
                <p className="auth-section-label">Στοιχεία λογαριασμού</p>
                <Field label="Username" error={registerErrors.nick_name}>
                  <input
                    value={register.nick_name}
                    onChange={event => setField('register', 'nick_name', event.target.value)}
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={32}
                  />
                </Field>
                </div>

                <div className="auth-form-group">
                <p className="auth-section-label">Επικοινωνία</p>
                <div className="auth-grid">
                  <Field label="Email" error={registerErrors.email}>
                    <input
                      type="email"
                      value={register.email}
                      onChange={event => setField('register', 'email', event.target.value)}
                      autoComplete="email"
                      required
                      maxLength={64}
                    />
                  </Field>
                  <Field label="Τηλέφωνο" hint="+69-123-456-78" error={registerErrors.phone}>
                    <input
                      value={register.phone}
                      onChange={event => setField('register', 'phone', formatPhone(event.target.value))}
                      autoComplete="tel"
                      placeholder="+69-000-000-00"
                      pattern="\+69-\d{3}-\d{3}-\d{2}"
                      required
                    />
                  </Field>
                </div>

                <div className="auth-grid">
                  <Field label="ΑΦΜ" hint="10 ψηφία" error={registerErrors.afm}>
                    <input
                      value={register.afm}
                      onChange={event => setField('register', 'afm', event.target.value.replace(/\D/g, '').slice(0, 10))}
                      inputMode="numeric"
                      placeholder="0000000000"
                      pattern="\d{10}"
                      required
                    />
                  </Field>
                  <Field label="Ταχυδρομικός κώδικας" hint="π.χ. 123 45" error={registerErrors.postal_code}>
                    <input
                      value={register.postal_code}
                      onChange={event => setField('register', 'postal_code', formatPostalCode(event.target.value))}
                      placeholder="000 00"
                      pattern="\d{3} \d{2}"
                      required
                    />
                  </Field>
                </div>
                </div>

                <div className="auth-form-group auth-location-group">
                <p className="auth-section-label">Διεύθυνση &amp; τοποθεσία</p>
                <div className="auth-grid">
                  <Field label="Πόλη" error={registerErrors.city}>
                    <input
                      value={register.city}
                      onChange={event => setField('register', 'city', event.target.value)}
                      autoComplete="address-level2"
                      required
                      minLength={3}
                      maxLength={32}
                    />
                  </Field>
                  <Field label="Χώρα" error={registerErrors.country}>
                    <input
                      value={register.country}
                      onChange={event => setField('register', 'country', event.target.value)}
                      autoComplete="country-name"
                      required
                      minLength={3}
                      maxLength={32}
                    />
                  </Field>
                </div>

                  <Field label="Διεύθυνση και αριθμός" error={registerErrors.address}>
                      <input
                        value={register.address}
                        onChange={event => setField('register', 'address', event.target.value)}
                        autoComplete="street-address"
                        placeholder="π.χ. Κηφισίας 37"
                        required
                        minLength={3}
                        maxLength={60}
                      />
                  </Field>

                  <LocationPicker
                    open
                    address={register.address}
                    city={register.city}
                    latitude={register.cord_latitude}
                    longitude={register.cord_longitude}
                    onSearch={() => geocodeRegisterLocation(true)}
                    loading={registerLocationLookup === 'loading'}
                    lookupState={registerLocationLookup}
                    locationError={registerLocationError}
                    locationLabel={registerLocationLabel}
                    onCoordinateChange={(key, value) => setField('register', key, value)}
                    className="register-location-picker"
                  />
                  {registerErrors.location ? <p className="auth-error">{registerErrors.location}</p> : null}
                </div>

                <div className="auth-form-group auth-access-group">
                  <p className="auth-section-label">Πρόσβαση</p>
                  <div className="auth-grid auth-access-grid">
                  <Field className="auth-role-field" label="Ρόλος">
                    <span className="auth-role-switch" role="radiogroup" aria-label="Επιλογή ρόλου">
                      <button className={register.role === 'participant' ? 'active' : ''} type="button" role="radio" aria-checked={register.role === 'participant'} onClick={() => setField('register', 'role', 'participant')}>Συμμετέχων</button>
                      <button className={register.role === 'organizer' ? 'active' : ''} type="button" role="radio" aria-checked={register.role === 'organizer'} onClick={() => setField('register', 'role', 'organizer')}>Διοργανωτής</button>
                    </span>
                  </Field>
                  <Field className="auth-password-field" label="Κωδικός" error={registerErrors.password}>
                    <PasswordInput value={register.password} onChange={event => setField('register', 'password', event.target.value)} autoComplete="new-password" minLength={6} />
                    <PasswordRequirements value={register.password} />
                  </Field>
                  <Field className="auth-confirm-password-field" label="Επιβεβαίωση κωδικού" error={registerErrors.password_confirmation}>
                    <PasswordInput value={register.password_confirmation} onChange={event => setField('register', 'password_confirmation', event.target.value)} autoComplete="new-password" />
                  </Field>
                </div>
                </div>

                {error ? <p className="auth-error">{error}</p> : null}
                <button className="btn primary full auth-submit" type="submit" disabled={busy}>
                  {busy ? <Spinner /> : 'Δημιουργία λογαριασμού'}
                </button>
                <p className="auth-alt">
                  Έχεις ήδη λογαριασμό;{' '}
                  <button type="button" onClick={() => switchMode('login')}>Συνδέσου εδώ</button>
                </p>
              </form>
            )}
          </div>

          <p className="auth-foot">
            <PageBackLink to="/">Πίσω στην αρχική</PageBackLink>
          </p>
        </Reveal>
      </div>
    </div>
  )
}
