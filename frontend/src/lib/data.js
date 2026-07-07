import { api, buildApiFilters, normalizeEvents, sortToApi } from './utils'

export const PAGE_SIZE = 12

let categoryIdCache = null
let categoryCache = null
let categoryRequest = null
const eventListCache = new Map()
const eventListRequests = new Map()
const RECOMMENDATIONS_STALE_MS = 5 * 60 * 1000
let recommendationsCache = null
let recommendationsRequest = null
let recommendationsGeneration = 0

function resetCategoryCache() {
  categoryIdCache = null
  categoryCache = null
  categoryRequest = null
}

function resetEventListCache() {
  eventListCache.clear()
  eventListRequests.clear()
}

export function resetRecommendationsCache() {
  recommendationsGeneration += 1
  recommendationsCache = null
  recommendationsRequest = null
}

async function fetchBackendCategories({name = null, limit = 100, offset = 0, field = 'name', order = 'asc'} = {}) {
  const hasSearch = Boolean(name)
  const isDefaultCatalogRequest = !hasSearch && limit === 100 && offset === 0 && field === 'name' && order === 'asc'
  if (isDefaultCatalogRequest && categoryCache) return categoryCache
  if (!isDefaultCatalogRequest) {
    const params = {limit, offset, field, order}
    if (name) params.name = name
    const response = await api.get('/categories', {params})
    return response.data
  }
  if (!categoryRequest) {
    const params = {limit, offset, field, order}
    categoryRequest = api.get('/categories', {params})
      .then(response => {
        categoryCache = response.data
        categoryIdCache = new Map(categoryCache.map(category => [category.name, category.id]))
        return response.data
      })
      .finally(() => {
        categoryRequest = null
      })
  }
  return categoryRequest
}

async function categoryNameToIds(names) {
  const wanted = names.filter(Boolean)
  if (!wanted.length) return []
  try {
    if (!categoryIdCache) await fetchBackendCategories()
    return wanted.filter(name => categoryIdCache.has(name)).map(name => categoryIdCache.get(name))
  } catch {
    return []
  }
}

export async function fetchEventList({filters, offset = 0, limit = PAGE_SIZE, sort = 'date', includeDefaultCostFilter = true} = {}) {
  const cacheKey = JSON.stringify({filters: filters || {}, offset, limit, sort, includeDefaultCostFilter})
  if (eventListCache.has(cacheKey)) return eventListCache.get(cacheKey)
  if (eventListRequests.has(cacheKey)) return eventListRequests.get(cacheKey)

  const request = (async () => {
    const selectedCategories = filters?.categories?.length
      ? filters.categories
      : [filters?.category !== 'all' ? filters?.category : null]
    const categoryIds = await categoryNameToIds(selectedCategories)
    const params = new URLSearchParams()
    Object.entries({
      ...buildApiFilters(filters, {includeDefaultCostFilter}),
      ...sortToApi(sort),
      offset,
      limit,
    }).forEach(([key, value]) => {
      if (value != null && value !== '') params.append(key, value)
    })
    categoryIds.forEach(id => params.append('categories', String(id)))

    try {
      const response = await api.get(`/events/published?${params}`)
      const payload = response.data?.items || response.data
      const normalizedEvents = normalizeEvents(payload)
      const result = {events: normalizedEvents, state: 'live', total: response.data?.total ?? normalizedEvents.length}
      eventListCache.set(cacheKey, result)
      return result
    } finally {
      eventListRequests.delete(cacheKey)
    }
  })()

  eventListRequests.set(cacheKey, request)
  return request
}

export async function fetchEventById(id) {
  const response = await api.get(`/events/${id}`)
  return {event: normalizeEvents([response.data])[0], state: 'live'}
}

export async function fetchEventCategories(eventId) {
  const response = await api.get(`/events/${eventId}/categories`)
  return {categories: response.data, state: 'live'}
}

export async function deleteEventFromBackend(id) {
  const response = await api.delete(`/events/${id}`)
  resetEventListCache()
  return response.data
}

async function uploadEventMediaToBackend(eventId, media, isTeaser) {
  const formData = new FormData()
  formData.append('file', media.file)
  if (media.name?.trim()) formData.append('name', media.name.trim())
  formData.append('is_teaser', String(Boolean(isTeaser)))
  const response = await api.post(`/events/${eventId}/medias/upload`, formData, {timeout: 30000})
  return response.data
}

export async function publishEventToBackend(id) {
  const response = await api.put(`/events/published/${id}`)
  resetEventListCache()
  return normalizeEvents([response.data])[0]
}

export async function cancelEventToBackend(id, message) {
  const response = await api.put(`/events/cancelled/${id}`, {
    theme: 'Ακύρωση εκδήλωσης',
    context: String(message || '').trim(),
  })
  resetEventListCache()
  return normalizeEvents([response.data])[0]
}

export async function fetchMyMessages({folder = 'inbox', read = null, eventId = null, offset = 0, limit = 100, field = 'time', order = 'desc', signal} = {}) {
  const params = {
    state: folder === 'sent' ? 'send' : 'recv',
    field,
    order,
    offset,
    limit,
  }
  if (read !== null) params.readed = read
  if (eventId) params.event_id = eventId
  const response = await api.get('/messages/my', {params, signal})
  return response.data
}

export async function fetchMessageHelp() {
  const response = await api.get('/messages/my/msg_help')
  return response.data
}

export async function fetchMessageById(messageId) {
  const response = await api.get(`/messages/my/${messageId}`)
  return response.data
}

export async function fetchUnreadMessageCount() {
  const response = await api.get('/messages/unreaded/count')
  return Number(response.data) || 0
}

export async function createBackendMessage({eventId, userId, theme, context}) {
  const response = await api.post(`/messages/events/${eventId}/recvs/${userId}`, {
    theme: String(theme || '').trim() || null,
    context: String(context || '').trim(),
  })
  return response.data
}

export async function markBackendMessageRead(infoId) {
  const response = await api.put(`/messages/readed/${infoId}`)
  return response.data
}

export async function deleteBackendMessage(infoId) {
  const response = await api.delete(`/message/${infoId}`)
  return response.data
}

export async function completeEventsToBackend() {
  const response = await api.put('/events/complete')
  resetEventListCache()
  return normalizeEvents(response.data)
}

export async function fetchRecommendations(token, limit = 6) {
  if (!token) return {items: [], state: 'connecting'}
  const cacheKey = `${token}:${limit}`
  const now = Date.now()
  if (
    recommendationsCache?.key === cacheKey
    && now - recommendationsCache.fetchedAt < RECOMMENDATIONS_STALE_MS
  ) {
    return {items: recommendationsCache.items, state: 'live'}
  }
  if (recommendationsRequest?.key === cacheKey) return recommendationsRequest.promise

  const generation = recommendationsGeneration
  const promise = api.get('/api/recommendations', {params: {limit}})
    .then(response => {
      const items = normalizeEvents(response.data)
      if (generation === recommendationsGeneration) {
        recommendationsCache = {key: cacheKey, items, fetchedAt: Date.now()}
      }
      return {items, state: 'live'}
    })
    .finally(() => {
      if (recommendationsRequest?.promise === promise) recommendationsRequest = null
    })
  recommendationsRequest = {key: cacheKey, promise}
  return promise
}

export async function recordEventVisit(id) {
  const response = await api.post(`/api/events/${id}/visit`)
  resetRecommendationsCache()
  window.dispatchEvent(new CustomEvent('aura-recommendations-stale'))
  return response.data
}

export async function fetchCategories({name = null, limit = 100, offset = 0, field = 'name', order = 'asc'} = {}) {
  const backend = await fetchBackendCategories({name, limit, offset, field, order})
  return {categories: backend, state: 'live'}
}

export async function fetchUsers({offset = 0, limit = 100, state = null, role = null, name = null, field = 'id', order = 'asc', signal} = {}) {
  const params = {offset, limit}
  params.field = field
  params.order = order
  if (state && state !== 'all') params.state = state
  if (role && role !== 'all') params.role = role
  if (name) params.name = name
  const response = await api.get('/users', {params, signal})
  return {users: response.data, state: 'live'}
}

export async function fetchUserById(id) {
  const response = await api.get(`/users/${id}`)
  return {user: response.data, state: 'live'}
}

export async function fetchOrganizerEventIds(organizerId) {
  const response = await api.get(`/events/owner/${organizerId}`)
  return {eventIds: response.data, state: 'live'}
}

export async function deleteRejectedUser(id) {
  const response = await api.delete(`/users/${id}`)
  return response.data
}

export async function updateBackendProfile(id, input) {
  const response = await api.put(`/users/${id}`, input)
  return response.data
}

export async function updateBackendUserState(id, state) {
  const response = await api.put(`/users/${id}/state`, null, {params: {new_state: state}})
  return response.data
}

export async function fetchManagedEvents({isAdmin = false, state = null, title = null, city = null, start_time = null, end_time = null, offset = 0, limit = 100, field = 'id', order = 'asc'} = {}) {
  const params = {offset, limit}
  if (state && state !== 'all') params.state = state
  params.field = field
  params.order = order
  if (title) params.title = title
  if (city) params.city = city
  if (start_time) params.start_time = start_time
  if (end_time) params.end_time = end_time
  const response = await api.get(isAdmin ? '/events/superuser' : '/events/my', {params})
  return {events: normalizeEvents(response.data).map(event => ({...event, bookings: event.bookings || []})), state: 'live'}
}

export async function fetchMyBookings({offset = 0, limit = 100, field = 'created_time', order = 'desc', bookingState = null, eventState = null} = {}) {
  const params = {offset, limit, field, order}
  if (bookingState) params.booking_state = bookingState
  if (eventState) params.event_state = eventState
  const response = await api.get('/bookings/my', {params})
  return {bookings: response.data, state: 'live'}
}

export async function fetchEventBookings(eventId, {offset = 0, limit = 100, field = 'created_time', order = 'desc', state = null} = {}) {
  const params = {offset, limit, field, order}
  if (state) params.state = state
  const response = await api.get(`/events/${eventId}/bookings`, {params})
  return {bookings: response.data, state: 'live'}
}

export async function fetchEventTickets(eventId) {
  const response = await api.get(`/events/${eventId}/tickets`)
  return {tickets: response.data, state: 'live'}
}

export async function fetchEventMedias(eventId) {
  const response = await api.get(`/events/${eventId}/medias`)
  return {medias: response.data, state: 'live'}
}

export async function createEventBooking(eventId, ticketId, count = 1) {
  const response = await api.post(`/events/${eventId}/tickets/${ticketId}`, null, {params: {count}})
  return response.data
}

export async function createCategory(input, existing = []) {
  const payload = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
  }
  const response = await api.post('/categories', payload)
  resetCategoryCache()
  resetEventListCache()
  return {category: response.data, state: 'live'}
}

export async function updateCategory(category, input, existing = []) {
  const payload = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
  }
  const response = await api.put(`/categories/${category.id}`, payload)
  resetCategoryCache()
  resetEventListCache()
  return {category: response.data, state: 'live'}
}

export async function saveEventToBackend(event, editingId = null, useDraftDefaults = false, {
  updateCore = true,
  syncCategories = true,
  syncMedia = true,
  syncTickets = true,
} = {}) {
  const draftStart = event.start_time || new Date(Date.now() + 60 * 60 * 1000).toISOString()
  const parsedStart = new Date(draftStart)
  const draftEnd = event.end_time || (
    Number.isNaN(parsedStart.getTime())
      ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
      : new Date(parsedStart.getTime() + 60 * 60 * 1000).toISOString()
  )
  const draftCapacity = Number(event.capacity) > 0 ? Number(event.capacity) : 100
  const latitude = Number(event.cord_latitude)
  const longitude = Number(event.cord_longitude)
  const payload = {
    title: event.title || (useDraftDefaults ? '-' : event.title),
    type: event.type || (useDraftDefaults ? 'Concert' : event.type),
    venue: event.venue || (useDraftDefaults ? '-' : event.venue),
    address: event.address || (useDraftDefaults ? '-' : event.address),
    city: event.city || (useDraftDefaults ? '-' : event.city),
    country: 'Greece',
    cord_longitude: useDraftDefaults && (!String(event.cord_longitude ?? '').trim() || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) ? 23.7275 : longitude,
    cord_latitude: useDraftDefaults && (!String(event.cord_latitude ?? '').trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) ? 37.9838 : latitude,
    start_time: event.start_time || (useDraftDefaults ? draftStart : event.start_time),
    end_time: event.end_time || (useDraftDefaults ? draftEnd : event.end_time),
    capacity: useDraftDefaults ? draftCapacity : Number(event.capacity),
    description: event.description || null,
  }

  const response = editingId
    ? (updateCore ? await api.put(`/events/${editingId}`, payload) : null)
    : await api.post('/events', payload)
  const savedEvent = response?.data || event
  let syncedMedia = Array.isArray(savedEvent.medias) ? [...savedEvent.medias] : []
  resetEventListCache()

  if (!editingId) {
    try {
      if (syncCategories) {
        const categoryIds = await categoryNameToIds((event.categories || []).map(category => (
          typeof category === 'string' ? category : category.name
        )))
        for (const id of categoryIds) {
          await api.post(`/events/${savedEvent.id}/categories/${id}`)
        }
      }
      if (syncTickets) {
        const tickets = (event.ticket_types || []).map(ticket => ({
          name: ticket.name || (useDraftDefaults ? '-' : ticket.name),
          price: Number.isFinite(Number(ticket.price)) && Number(ticket.price) >= 0 ? Number(ticket.price) : 0,
          quantity: Number(ticket.quantity) > 0 ? Number(ticket.quantity) : 1,
          available: Number(ticket.available ?? ticket.quantity) > 0 ? Number(ticket.available ?? ticket.quantity) : 1,
          description: ticket.description || null,
        }))
        for (const ticket of tickets) {
          await api.post(`/events/${savedEvent.id}/tickets`, ticket)
        }
      }
      if (syncMedia) {
        const localMedia = event.media_files || []
        const urlMedia = (event.media || []).map((url, index) => ({url, option: event.media_options?.[index] || {}})).filter(item => String(item.url || '').trim())
        const hasSelectedTeaser = localMedia.some(media => media.is_teaser) || urlMedia.some(media => media.option.is_teaser)
        let firstMedia = true
        for (const local of localMedia) {
          const isTeaser = hasSelectedTeaser ? Boolean(local.is_teaser) : firstMedia
          syncedMedia.push(await uploadEventMediaToBackend(savedEvent.id, local, isTeaser))
          firstMedia = false
        }
        for (let index = 0; index < urlMedia.length; index += 1) {
          const {url, option} = urlMedia[index]
          const extension = String(url).split('?')[0].split('.').pop()?.toLowerCase()
          const type = ['webp', 'jpg', 'jpeg', 'png', 'mp4', 'webm'].includes(extension) ? extension : 'jpg'
          const isTeaser = hasSelectedTeaser ? Boolean(option.is_teaser) : firstMedia
          const mediaResponse = await api.post(`/events/${savedEvent.id}/medias`, {
            type,
            name: option.name?.trim() || null,
            url: String(url).trim(),
            is_teaser: isTeaser,
          })
          syncedMedia.push(mediaResponse.data)
          firstMedia = false
        }
      }
    } catch (error) {
      // Compensate for a failed child request so a create never leaves a partial draft.
      await api.delete(`/events/${savedEvent.id}`).catch(() => {})
      throw error
    }
  } else {
    if (syncCategories) {
      const wantedCategoryIds = new Set(await categoryNameToIds((event.categories || []).map(category => (
        typeof category === 'string' ? category : category.name
      ))))
      const originalCategoryIds = (event.original_category_ids || []).map(Number).filter(Number.isInteger)
      await Promise.all(originalCategoryIds
        .filter(id => !wantedCategoryIds.has(id))
        .map(id => api.delete(`/events/${editingId}/categories/${id}`)))
      await Promise.all([...wantedCategoryIds]
        .filter(id => !originalCategoryIds.includes(id))
        .map(id => api.post(`/events/${editingId}/categories/${id}`)))
    }

    const ticketPayload = ticket => ({
      name: ticket.name || (useDraftDefaults ? '-' : ticket.name),
      price: Number.isFinite(Number(ticket.price)) && Number(ticket.price) >= 0 ? Number(ticket.price) : 0,
      quantity: Number(ticket.quantity) > 0 ? Number(ticket.quantity) : 1,
      available: Number(ticket.available ?? ticket.quantity) > 0 ? Number(ticket.available ?? ticket.quantity) : 1,
      description: ticket.description || null,
    })
    const normalizedTicketValue = (ticket, key) => {
      if (key === 'price') {
        const value = Number(ticket?.[key])
        return Number.isFinite(value) ? value : 0
      }
      if (key === 'quantity' || key === 'available') {
        const value = Number(ticket?.[key] ?? (key === 'available' ? ticket?.quantity : undefined))
        return Number.isFinite(value) ? value : 0
      }
      if (key === 'description') return String(ticket?.[key] || '').trim()
      return String(ticket?.[key] || '').trim()
    }
    if (syncTickets) {
      const originalTicketIds = (event.original_ticket_ids || []).map(Number).filter(Number.isInteger)
      const currentTicketIds = new Set((event.ticket_types || []).map(ticket => Number(ticket.id)).filter(Number.isInteger))
      await Promise.all(originalTicketIds
        .filter(id => !currentTicketIds.has(id))
        .map(id => api.delete(`/events/${editingId}/tickets/${id}`)))
      const originalTickets = event.original_tickets || []
      const syncedTicketTypes = [...(event.ticket_types || [])]
      for (let index = 0; index < syncedTicketTypes.length; index += 1) {
        const ticket = syncedTicketTypes[index]
        const id = Number(ticket.id)
        const payload = ticketPayload(ticket)
        const original = originalTickets.find(item => Number(item.id) === id)
        const changed = !original || ['name', 'price', 'quantity', 'available', 'description'].some(key => (
          normalizedTicketValue(payload, key) !== normalizedTicketValue(original, key)
        ))
        if (!changed) continue
        if (originalTicketIds.includes(id)) {
          const response = await api.put(`/events/${editingId}/tickets/${id}`, payload)
          syncedTicketTypes[index] = {...ticket, ...(response.data || {})}
          continue
        }
        const response = await api.post(`/events/${editingId}/tickets`, payload)
        const returnedTickets = Array.isArray(response.data) ? response.data : [response.data]
        const returned = [...returnedTickets].reverse().find(item => (
          item && String(item.name ?? '') === String(payload.name ?? '') &&
          Number(item.quantity) === Number(payload.quantity)
        ))
        if (returned?.id) syncedTicketTypes[index] = {...ticket, ...returned}
      }
      event.ticket_types = syncedTicketTypes
    }

    const originalMedia = Array.isArray(event.original_media)
      ? event.original_media
      : (event.original_media_ids || []).map(id => ({id}))
    const removedMedia = event.removed_media || []
    const currentMedia = (event.media || []).filter(url => String(url || '').trim())
    const mediaPayload = (url, option = {}) => {
      const extension = String(url).split('?')[0].split('.').pop()?.toLowerCase()
      const type = ['webp', 'jpg', 'jpeg', 'png', 'mp4', 'webm'].includes(extension) ? extension : 'jpg'
      return {
        type,
        name: option.name?.trim() || null,
        url: String(url).trim(),
        is_teaser: Boolean(option.is_teaser),
      }
    }
    if (!syncMedia) return normalizeEvents([{...savedEvent, categories: event.categories, ticket_types: event.ticket_types}])[0]
    const localMedia = event.media_files || []
    const hasSelectedTeaser = localMedia.some(media => media.is_teaser) || (event.media_options || []).some(option => option?.is_teaser)
    const fallbackUrlIndex = !hasSelectedTeaser && currentMedia.length ? 0 : -1
    for (const media of removedMedia) {
      if (media.id) await api.delete(`/events/${editingId}/medias/${media.id}`)
    }
    const mediaUpdates = []
    const mediaCreates = []
    const updatedMedia = []
    for (let index = 0; index < currentMedia.length; index += 1) {
      const media = originalMedia[index]
      const option = event.media_options?.[index] || {}
      const payload = mediaPayload(currentMedia[index], {...option, is_teaser: Boolean(option.is_teaser) || index === fallbackUrlIndex})
      if (media?.id) {
        const changed = String(media.url || '') !== payload.url || String(media.name || '') !== String(payload.name || '') || Boolean(media.is_teaser) !== payload.is_teaser
        if (changed) mediaUpdates.push({id: media.id, payload})
        updatedMedia.push({...media, ...payload})
      } else {
        mediaCreates.push({index: updatedMedia.length, payload})
        updatedMedia.push(payload)
      }
    }
    for (const update of mediaUpdates.sort((first, second) => Number(first.payload.is_teaser) - Number(second.payload.is_teaser))) {
      const response = await api.put(`/events/${editingId}/medias/${update.id}`, update.payload)
      const media = updatedMedia.find(item => Number(item.id) === Number(update.id))
      if (media) Object.assign(media, response.data || update.payload)
    }
    for (const creation of mediaCreates) {
      const response = await api.post(`/events/${editingId}/medias`, creation.payload)
      updatedMedia[creation.index] = response.data || creation.payload
    }
    for (let index = 0; index < localMedia.length; index += 1) {
      const local = localMedia[index]
      const isTeaser = hasSelectedTeaser ? Boolean(local.is_teaser) : (!currentMedia.length && index === 0)
      updatedMedia.push(await uploadEventMediaToBackend(editingId, local, isTeaser))
    }
    syncedMedia = updatedMedia
    event.original_media = updatedMedia
    event.original_media_ids = updatedMedia.map(media => media.id).filter(Boolean)
    event.removed_media = []
  }

  const normalized = normalizeEvents([{
    ...savedEvent,
    categories: event.categories,
    ticket_types: event.ticket_types,
    medias: syncedMedia,
  }])[0]
  normalized.original_media = syncedMedia.map(media => ({...media}))
  normalized.original_media_ids = syncedMedia.map(media => media.id).filter(Boolean)
  return normalized
}
