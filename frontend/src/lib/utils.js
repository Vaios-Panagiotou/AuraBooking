import axios from 'axios'

function trimTrailingWhitespace(value) {
  return value.replace(/\s+$/u, '')
}

function isPlainObject(value) {
  if (!value || Object.prototype.toString.call(value) !== '[object Object]') return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function trimTrailingWhitespaceDeep(value) {
  if (typeof value === 'string') return trimTrailingWhitespace(value)
  if (Array.isArray(value)) return value.map(trimTrailingWhitespaceDeep)
  if (!isPlainObject(value)) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, trimTrailingWhitespaceDeep(entry)])
  )
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : ''),
  timeout: 6000,
})

export function apiErrorMessage(error, fallback = 'Το αίτημα δεν ολοκληρώθηκε.', language = 'el') {
  const detail = error?.response?.data?.detail
  const friendlyValidationMessage = message => {
    if (/at most 200 characters|at most 200/i.test(message)) {
      return language === 'en'
        ? 'Description must be 200 characters or fewer.'
        : 'Η περιγραφή πρέπει να είναι έως 200 χαρακτήρες.'
    }
    return message
  }
  if (Array.isArray(detail)) {
    return detail.map(item => friendlyValidationMessage(item.msg || item.message || '')).filter(Boolean).join(', ') || fallback
  }
  if (typeof detail === 'string') {
    const friendlyMessage = friendlyValidationMessage(detail)
    if (friendlyMessage !== detail) return friendlyMessage
    if (/Could not validate credentials/i.test(detail)) {
      return 'Η σύνδεσή σου έληξε. Συνδέσου ξανά για να συνεχίσεις.'
    }
    if (/Event with ID .* has at least one Booking/i.test(detail)) {
      return 'Η εκδήλωση έχει ήδη κρατήσεις και δεν μπορεί να διαγραφεί.'
    }
    if (/canot delete a event with/i.test(detail)) {
      return 'Η εκδήλωση δεν μπορεί να διαγραφεί σε αυτή την κατάσταση.'
    }
    if (/total Tickets and Capacity are not the same/i.test(detail)) {
      return 'Το σύνολο των εισιτηρίων πρέπει να είναι ίσο με τη χωρητικότητα της εκδήλωσης.'
    }
    if (/must Add at least one Category/i.test(detail)) {
      return 'Πρόσθεσε τουλάχιστον μία κατηγορία πριν δημοσιεύσεις την εκδήλωση.'
    }
    return detail
  }
  if (detail && typeof detail === 'object') return detail.msg || detail.message || fallback
  return fallback
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem('aura_token')
  if (token && !config.skipAuth) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.data && typeof config.data === 'object' && !(typeof FormData !== 'undefined' && config.data instanceof FormData)) {
    config.data = trimTrailingWhitespaceDeep(config.data)
  }
  if (config.params && typeof config.params === 'object') {
    config.params = trimTrailingWhitespaceDeep(config.params)
  }
  return config
})

api.interceptors.response.use(
  response => response,
  error => {
    const url = String(error?.config?.url || '')
    const method = String(error?.config?.method || 'get').toLowerCase()
    const hasBackendToken = Boolean(localStorage.getItem('aura_token'))

    if (hasBackendToken && !error?.config?.skipAuth && !url.endsWith('/login') && error?.response?.status === 401) {
      window.dispatchEvent(new CustomEvent('aura-auth-expired', {
        detail: {message: 'Η σύνδεσή σου έληξε. Συνδέσου ξανά για να συνεχίσεις.'},
      }))
    } else if (method !== 'get') {
      window.dispatchEvent(new CustomEvent('aura-api-error', {
        detail: {message: apiErrorMessage(error)},
      }))
    }

    return Promise.reject(error)
  }
)

export const imageByType = {
  Festival: '/uploads/event-media/event-11.jpg',
  Conference: '/uploads/event-media/event-12.jpg',
  Sports: '/uploads/event-media/event-03.jpg',
  Gastronomy: '/uploads/event-media/event-08.jpg',
  Exhibition: '/uploads/event-media/event-14.jpg',
  Concert: '/uploads/event-media/event-16.jpg',
  Event: '/uploads/event-media/event-02.jpg',
  'Music & Concerts': '/uploads/event-media/event-16.jpg',
  'Technology & IT': '/uploads/event-media/event-12.jpg',
  'Sports & Fitness': '/uploads/event-media/event-03.jpg',
  'Arts & Culture': '/uploads/event-media/event-14.jpg',
  'Food & Drink': '/uploads/event-media/event-08.jpg',
}

const imageByCategory = {
  'music & concerts': imageByType['Music & Concerts'],
  'food & drink': imageByType['Food & Drink'],
  'technology & it': imageByType['Technology & IT'],
  'sports & fitness': imageByType['Sports & Fitness'],
  'arts & culture': imageByType['Arts & Culture'],
  festival: imageByType.Festival,
  gastronomy: imageByType.Gastronomy,
  conference: imageByType.Conference,
  sports: imageByType.Sports,
  exhibition: imageByType.Exhibition,
  concert: imageByType.Concert,
}

const seededEventImages = {
  1: '/uploads/event-media/event-11.jpg',
  2: '/uploads/event-media/event-12.jpg',
  3: '/uploads/event-media/event-03.jpg',
  4: '/uploads/event-media/event-08.jpg',
  5: '/uploads/event-media/event-14.jpg',
  6: '/uploads/event-media/event-16.jpg',
  7: '/uploads/event-media/event-16.jpg',
  8: '/uploads/event-media/event-02.jpg',
  9: '/uploads/event-media/event-16.jpg',
}

export function resolveMediaUrl(value) {
  const url = String(value || '')
  if (!url || !url.startsWith('/uploads/')) return url
  const baseUrl = String(api.defaults.baseURL || '')
  if (!baseUrl) return url
  if (baseUrl.startsWith('/')) return `${baseUrl.replace(/\/$/, '')}${url}`
  try {
    return `${new URL(baseUrl, window.location.origin).origin}${url}`
  } catch {
    return url
  }
}

export function getFallbackImage(event) {
  const byCategory = event.categories
    ?.map(category => typeof category === 'string' ? category : category?.name)
    .map(name => String(name || '').trim().toLowerCase())
    .map(name => imageByCategory[name])
    .find(Boolean)
  if (byCategory) return byCategory
  const byType = imageByType[event.type]
  if (byType) return byType
  if (seededEventImages[event.id]) return seededEventImages[event.id]
  return imageByType.Concert
}

export function handleImageError(imageEvent, event) {
  const fallback = resolveMediaUrl(getFallbackImage(event))
  imageEvent.currentTarget.onerror = null
  imageEvent.currentTarget.src = fallback
}

export function getImage(event) {
  const medias = Array.isArray(event.medias) ? event.medias : (event.media ? [event.media] : [])
  const selectedMedia = medias.find(media => media?.is_teaser) || medias[0]
  const mediaUrl = typeof selectedMedia === 'string' ? selectedMedia : selectedMedia?.url
  const mediaString = mediaUrl ? String(mediaUrl) : ''
  if (mediaString && !mediaString.includes('cdn.platform.com')) return resolveMediaUrl(mediaString)
  return getFallbackImage(event)
}

export function getStart(event) {
  return event.start_time || event.start_datetime
}

export function formatDate(value) {
  if (!value) return '—'
  const language = document.documentElement.lang || 'el'
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'el-GR', {dateStyle: 'medium', timeStyle: 'short'}).format(new Date(value))
}

export function formatDay(value, language = document.documentElement.lang || 'el') {
  return value ? new Date(value).toLocaleDateString(language === 'en' ? 'en-GB' : 'el-GR', {day: '2-digit'}) : '–'
}

export function formatMonth(value, language = document.documentElement.lang || 'el') {
  return value ? new Date(value).toLocaleDateString(language === 'en' ? 'en-GB' : 'el-GR', {month: 'short'}) : '–'
}

export function priceRange(event) {
  if (event.min_ticket_price != null) return `€${Number(event.min_ticket_price).toFixed(2)}`
  const prices = event.ticket_types?.map(ticket => ticket.price) || event.tickets_cost || []
  if (!prices.length) return '—'
  return prices.map(price => `€${Number(price).toFixed(2)}`).join(' / ')
}

export function decodeToken(token) {
  try {
    const payload = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/')
    if (!payload) return null
    const padded = payload.padEnd(payload.length + ((4 - payload.length % 4) % 4), '=')
    return JSON.parse(window.atob(padded))
  } catch {
    return null
  }
}

export function normalizeEvents(events) {
  return (Array.isArray(events) ? events : []).map(event => {
    const categories = (event.categories || []).map(category => (
      typeof category === 'string' ? {name: category} : category
    ))
    const medias = Array.isArray(event.medias) ? event.medias : (event.media ? [event.media] : [])
    return {
      ...event,
      type: event.type,
      categories,
      medias,
      ticket_types: event.ticket_types || event.tickets_cost?.map((price, index) => ({
        id: `cost-${event.id}-${index}`,
        name: 'Ticket',
        price,
      })) || [],
    }
  })
}

export function sortToApi(sort) {
  switch (sort) {
    case 'price-asc':
      return {field: 'cost', order: 'asc'}
    case 'price-desc':
      return {field: 'cost', order: 'desc'}
    case 'title':
      return {field: 'title', order: 'asc'}
    default:
      return {field: 'start', order: 'asc'}
  }
}

export function buildApiFilters(filters, {includeDefaultCostFilter = true} = {}) {
  const shouldSendMaxCost = filters.maxPrice != null && (includeDefaultCostFilter || Number(filters.maxPrice) !== 180)
  return {
    q: filters.q || undefined,
    title: filters.title || undefined,
    description: filters.description || undefined,
    city: filters.searchCity || (filters.city === 'all' ? undefined : filters.city),
    start_time: filters.startDate ? `${filters.startDate}T00:00:00` : undefined,
    end_time: filters.endDate ? `${filters.endDate}T23:59:59` : undefined,
    state: filters.state === 'all' ? undefined : filters.state,
    min_cost: filters.minPrice != null && Number(filters.minPrice) > 0 ? filters.minPrice : undefined,
    max_cost: shouldSendMaxCost ? filters.maxPrice : undefined,
  }
}
