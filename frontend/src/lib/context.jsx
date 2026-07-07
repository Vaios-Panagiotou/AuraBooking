import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { decodeToken } from './utils'
import { fetchUnreadMessageCount, updateBackendProfile, updateBackendUserState } from './data'

const AppContext = createContext(null)

function isSuperuser(profile) {
  const role = String(profile?.role || profile?.user_role || '').trim().toLowerCase()
  return role === 'superuser' || role === 'super_user' || role === 'admin'
}

function hasRole(profile, expected) {
  return String(profile?.role || profile?.user_role || '').trim().toLowerCase() === String(expected).trim().toLowerCase()
}

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') || fallback
  } catch {
    return fallback
  }
}

function readStoredProfile(token) {
  if (!token) return null
  const decoded = decodeToken(token)
  const stored = readStored('aura_profile', null)
  if (decoded && stored) return {...stored, ...decoded, first_name: stored.first_name, last_name: stored.last_name, nick_name: stored.nick_name}
  if (decoded) return decoded
  return stored
}

function readStoredToken() {
  const stored = localStorage.getItem('aura_token') || ''
  if (stored.startsWith('local.')) {
    localStorage.removeItem('aura_token')
    localStorage.removeItem('aura_profile')
    return ''
  }
  return stored
}

function clearLegacyFrontendData() {
  [
    'aura_users',
    'aura_organizer_events',
    'aura_messages',
    'aura_admin_categories',
  ].forEach(key => localStorage.removeItem(key))
}

function normalizeOrganizerEvent(event) {
  return {
    ...event,
    categories: (event.categories || []).map((category, index) => (
      typeof category === 'string' ? {id: category || index, name: category} : category
    )),
  }
}

function defaultAccent() {
  const stored = localStorage.getItem('aura_accent')
  const migrated = localStorage.getItem('aura_palette_migrated') === '1'
  if (!stored) return 'amber'
  if (stored === 'rose' && !migrated) {
    localStorage.setItem('aura_palette_migrated', '1')
    return 'amber'
  }
  return stored
}

export function AppProvider({children}) {
  clearLegacyFrontendData()
  const [theme, setTheme] = useState(() => localStorage.getItem('aura_theme') || 'dark')
  const [accent, setAccent] = useState(defaultAccent)
  const [token, setToken] = useState(readStoredToken)
  const [profile, setProfile] = useState(() => readStoredProfile(readStoredToken()))
  const [apiState, setApiState] = useState('connecting')
  const [users, setUsers] = useState([])
  const [organizerEvents, setOrganizerEvents] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [savedEvents, setSavedEvents] = useState(() => readStored('aura_saved_events', []))
  const [waitlist, setWaitlist] = useState(() => readStored('aura_waitlist', []))
  const [reminders, setReminders] = useState(() => readStored('aura_reminders', []))
  const [toast, setToast] = useState(null)
  const authRedirectScheduled = useRef(false)
  const [bookings, setBookings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('aura_bookings') || '[]')
    } catch {
      return []
    }
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('aura_theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accent)
    localStorage.setItem('aura_accent', accent)
    localStorage.setItem('aura_palette_migrated', '1')
  }, [accent])

  useEffect(() => {
    localStorage.setItem('aura_bookings', JSON.stringify(bookings))
  }, [bookings])

  useEffect(() => {
    localStorage.setItem('aura_saved_events', JSON.stringify(savedEvents))
  }, [savedEvents])

  useEffect(() => {
    localStorage.setItem('aura_waitlist', JSON.stringify(waitlist))
  }, [waitlist])

  useEffect(() => {
    localStorage.setItem('aura_reminders', JSON.stringify(reminders))
  }, [reminders])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3800)
    return () => clearTimeout(timer)
  }, [toast])

  const refreshUnreadCount = useCallback(async () => {
    const role = String(profile?.role || profile?.user_role || '').toLowerCase()
    const state = String(profile?.state || '').toLowerCase()
    if (!token || !['organizer', 'participant'].includes(role) || state !== 'accepted') {
      setUnreadCount(0)
      return 0
    }
    try {
      const count = await fetchUnreadMessageCount()
      setUnreadCount(count)
      return count
    } catch {
      return 0
    }
  }, [profile, token])

  useEffect(() => {
    refreshUnreadCount()
  }, [refreshUnreadCount])

  useEffect(() => {
    const onAuthExpired = event => {
      if (authRedirectScheduled.current) return
      authRedirectScheduled.current = true
      localStorage.removeItem('aura_token')
      localStorage.removeItem('aura_profile')
      setToken('')
      setProfile(null)
      showToast(event.detail?.message || 'Η σύνδεσή σου έληξε. Συνδέσου ξανά για να συνεχίσεις.', 'error')
      window.history.replaceState({}, '', '/login?reason=session-expired')
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
    const onApiError = event => {
      showToast(event.detail?.message || 'Η πλατφόρμα απέρριψε το αίτημα.', 'error')
    }
    window.addEventListener('aura-auth-expired', onAuthExpired)
    window.addEventListener('aura-api-error', onApiError)
    return () => {
      window.removeEventListener('aura-auth-expired', onAuthExpired)
      window.removeEventListener('aura-api-error', onApiError)
    }
  }, [])

  function showToast(message, kind = 'success') {
    setToast({message, kind})
  }

  function authorize(nextToken, loginProfile = null) {
    const decodedProfile = decodeToken(nextToken) || {}
    const nextProfile = loginProfile ? {...decodedProfile, ...loginProfile} : decodedProfile
    localStorage.setItem('aura_token', nextToken)
    if (nextProfile) localStorage.setItem('aura_profile', JSON.stringify(nextProfile))
    setToken(nextToken)
    setProfile(nextProfile)
    showToast('Συνδέθηκες επιτυχώς.')
  }

  function logout() {
    localStorage.removeItem('aura_token')
    localStorage.removeItem('aura_profile')
    setToken('')
    setProfile(null)
    showToast('Αποσυνδέθηκες.')
  }

  async function updateProfile(updates) {
    if (!profile) return
    const payload = {
      first_name: updates.first_name,
      last_name: updates.last_name,
      email: updates.email,
      phone: updates.phone,
      city: updates.city,
      country: updates.country || 'Greece',
      postal_code: updates.postal_code,
      address: updates.address,
      cord_longitude: Number(updates.cord_longitude ?? profile.cord_longitude ?? 23.7275),
      cord_latitude: Number(updates.cord_latitude ?? profile.cord_latitude ?? 37.9838),
    }
    const backendProfile = await updateBackendProfile(profile.id, payload)
    const nextProfile = {...profile, ...backendProfile}
    localStorage.setItem('aura_profile', JSON.stringify(nextProfile))
    setProfile(nextProfile)
    setUsers(previous => previous.map(user => Number(user.id) === Number(profile.id) ? {...user, ...backendProfile} : user))
    showToast('Το προφίλ ενημερώθηκε.')
    return nextProfile
  }

  function syncProfile(updates) {
    setProfile(current => {
      if (!current) return current
      const nextProfile = {...current, ...updates}
      localStorage.setItem('aura_profile', JSON.stringify(nextProfile))
      return nextProfile
    })
  }

  function toggleSavedEvent(event) {
    if (!profile) {
      showToast('Συνδέσου για να αποθηκεύσεις εκδηλώσεις.', 'error')
      return
    }
    setSavedEvents(previous => {
      const exists = previous.some(item => Number(item.eventId) === Number(event.id) && Number(item.userId) === Number(profile.id))
      if (exists) {
        showToast('Αφαιρέθηκε από τα αποθηκευμένα.')
        return previous.filter(item => !(Number(item.eventId) === Number(event.id) && Number(item.userId) === Number(profile.id)))
      }
      showToast('Η εκδήλωση αποθηκεύτηκε.')
      return [{eventId: event.id, userId: profile.id, title: event.title, city: event.city, startTime: event.start_time || event.start_datetime, createdAt: new Date().toISOString()}, ...previous]
    })
  }

  function joinWaitlist(event) {
    if (!profile) {
      showToast('Συνδέσου για λίστα αναμονής.', 'error')
      return
    }
    setWaitlist(previous => {
      const exists = previous.some(item => Number(item.eventId) === Number(event.id) && Number(item.userId) === Number(profile.id))
      if (exists) return previous
      showToast('Μπήκες στη λίστα αναμονής.')
      return [{eventId: event.id, userId: profile.id, title: event.title, createdAt: new Date().toISOString()}, ...previous]
    })
  }

  function toggleReminder(event) {
    if (!profile) {
      showToast('Συνδέσου για υπενθύμιση.', 'error')
      return
    }
    setReminders(previous => {
      const exists = previous.some(item => Number(item.eventId) === Number(event.id) && Number(item.userId) === Number(profile.id))
      if (exists) {
        showToast('Η υπενθύμιση αφαιρέθηκε.')
        return previous.filter(item => !(Number(item.eventId) === Number(event.id) && Number(item.userId) === Number(profile.id)))
      }
      showToast('Θα σου θυμίσουμε την εκδήλωση.')
      return [{eventId: event.id, userId: profile.id, title: event.title, startTime: event.start_time || event.start_datetime, createdAt: new Date().toISOString()}, ...previous]
    })
  }

  function cancelBooking(id) {
    setBookings(previous => previous.filter(booking => booking.id !== id))
    showToast('Η κράτηση ακυρώθηκε.')
  }

  function resetSettings() {
    setTheme('dark')
    setAccent('amber')
  }

  async function updateUserState(id, state) {
    const updated = await updateBackendUserState(id, state)
    setUsers(previous => previous.map(user => Number(user.id) === Number(id) ? {...user, ...updated, state} : user))
    showToast('Η κατάσταση χρήστη ενημερώθηκε.')
  }

  function saveOrganizerEvent(event) {
    const normalizedEvent = normalizeOrganizerEvent(event)
    setOrganizerEvents(previous => {
      const exists = previous.some(item => Number(item.id) === Number(normalizedEvent.id))
      return exists ? previous.map(item => Number(item.id) === Number(normalizedEvent.id) ? normalizedEvent : item) : [normalizedEvent, ...previous]
    })
  }

  function deleteOrganizerEvent(id) {
    setOrganizerEvents(previous => previous.filter(event => Number(event.id) !== Number(id)))
  }

  function cancelOrganizerEvent(id) {
    const cancelledAt = new Date().toISOString()
    setOrganizerEvents(previous => previous.map(event => {
      if (Number(event.id) !== Number(id)) return event
      return {
        ...event,
        state: 'cancelled',
        cancelled_at: cancelledAt,
        bookings: (event.bookings || []).map(booking => ({...booking, active: false, cancelled: true})),
      }
    }))
  }

  const value = {
    theme,
    setTheme,
    accent,
    setAccent,
    token,
    profile,
    isAdmin: isSuperuser(profile),
    isOrganizer: hasRole(profile, 'organizer'),
    isParticipant: hasRole(profile, 'participant'),
    apiState,
    setApiState,
    toast,
    showToast,
    dismissToast: () => setToast(null),
    authorize,
    logout,
    updateProfile,
    syncProfile,
    users,
    updateUserState,
    organizerEvents,
    saveOrganizerEvent,
    deleteOrganizerEvent,
    cancelOrganizerEvent,
    unreadCount,
    refreshUnreadCount,
    savedEvents,
    waitlist,
    reminders,
    toggleSavedEvent,
    joinWaitlist,
    toggleReminder,
    bookings,
    cancelBooking,
    resetSettings,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  return useContext(AppContext)
}
