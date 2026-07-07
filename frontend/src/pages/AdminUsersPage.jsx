import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import AdminTabs from '../components/AdminTabs'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import PageSizeControl from '../components/PageSizeControl'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { deleteRejectedUser, fetchEventBookings, fetchEventById, fetchOrganizerEventIds, fetchManagedEvents, fetchUsers } from '../lib/data'
import { apiErrorMessage } from '../lib/utils'
import { buildEventsJson, buildEventsXml, downloadJson, downloadXml } from '../lib/eventXml'

function statusLabel(state) {
  if (state === 'accepted') return 'Εγκεκριμένος'
  if (state === 'rejected') return 'Απορρίφθηκε'
  return 'Εκκρεμεί'
}

function roleLabel(role) {
  if (role === 'superuser') return 'Διαχειριστής'
  if (role === 'organizer') return 'Διοργανωτής'
  if (role === 'participant') return 'Συμμετέχων'
  return role || 'Χρήστης'
}

function userLocation(user) {
  return [user.city, user.country].filter(Boolean).join(', ')
}

function userInitials(user) {
  return `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || '?'
}

const ROLE_OPTIONS = [
  {value: 'all', label: 'Όλοι οι ρόλοι'},
  {value: 'superuser', label: 'Διαχειριστές'},
  {value: 'organizer', label: 'Διοργανωτές'},
  {value: 'participant', label: 'Συμμετέχοντες'},
]

const STATUS_OPTIONS = [
  {value: 'all', label: 'Όλες οι καταστάσεις'},
  {value: 'pending', label: 'Εκκρεμείς'},
  {value: 'accepted', label: 'Εγκεκριμένοι'},
  {value: 'rejected', label: 'Απορριφθέντες'},
]

const USER_SORT_OPTIONS = [
  {value: 'first_name', label: 'Όνομα'},
  {value: 'last_name', label: 'Επώνυμο'},
  {value: 'state', label: 'Κατάσταση'},
  {value: 'role', label: 'Ρόλος'},
  {value: 'city', label: 'Πόλη'},
]

function ChevronDownIcon() {
  return (
    <svg className="toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m7 10 5 5 5-5" />
    </svg>
  )
}

function AdminToolbarSelect({className = '', value, options, onChange}) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const selected = options.find(option => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const close = event => {
      if (!ref.current?.contains(event.target)) setOpen(false)
    }
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`admin-toolbar-select custom-select ${className} ${open ? 'open' : ''}`} ref={ref}>
      <button className="admin-toolbar-trigger" type="button" onClick={() => setOpen(current => !current)} aria-haspopup="listbox" aria-expanded={open}>
        <span>{selected.label}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <div className="select-menu" role="listbox">
          {options.map(option => (
            <button
              className={`select-option ${option.value === value ? 'active' : ''}`}
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
            >
              <span>{option.label}</span>
              {option.value === value && <small>✓</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function AdminUsersPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const {isAdmin, updateUserState, showToast} = useApp()
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('state') || 'all')
  const [roleFilter, setRoleFilter] = useState(() => searchParams.get('role') || 'all')
  const [sortField, setSortField] = useState(() => searchParams.get('field') || 'first_name')
  const [sortOrder, setSortOrder] = useState(() => searchParams.get('order') === 'desc' ? 'desc' : 'asc')
  const [nameDraft, setNameDraft] = useState(() => searchParams.get('name') || '')
  const [nameSearch, setNameSearch] = useState(() => searchParams.get('name') || '')
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get('page')) || 1))
  const [pageSize, setPageSize] = useState(() => Number(searchParams.get('limit')) === 10 ? 10 : 5)
  const [pageUsers, setPageUsers] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [userToDelete, setUserToDelete] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [exportingUserId, setExportingUserId] = useState(null)

  const hasNextPage = pageUsers.length === pageSize
  const initialLoading = loadState === 'loading' && !pageUsers.length
  const isUpdating = loadState === 'loading' && pageUsers.length > 0

  useEffect(() => {
    if (!isAdmin) return
    let ignore = false
    const controller = new AbortController()
    const startedAt = performance.now()
    const transitionMs = pageUsers.length ? 260 : 0
    const settle = callback => {
      const elapsed = performance.now() - startedAt
      window.setTimeout(callback, Math.max(0, transitionMs - elapsed))
    }

    setLoadState('loading')
    setLoadError('')
    fetchUsers({
      offset: (page - 1) * pageSize,
      limit: pageSize,
      state: statusFilter,
      role: roleFilter,
      name: nameSearch,
      field: sortField,
      order: sortOrder,
      signal: controller.signal,
    })
      .then(result => {
        if (ignore) return
        if (!result.users.length && page > 1) {
          setPage(current => Math.max(1, current - 1))
          return
        }
        settle(() => {
          if (ignore) return
          setPageUsers(result.users || [])
          setLoadState(result.state)
        })
      })
      .catch(error => {
        if (ignore || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') return
        settle(() => {
          if (ignore) return
          setPageUsers([])
          setLoadState('error')
          setLoadError(apiErrorMessage(error, 'Δεν φορτώθηκαν οι χρήστες.'))
        })
      })

    return () => {
      ignore = true
      controller.abort()
    }
  }, [isAdmin, nameSearch, page, pageSize, roleFilter, sortField, sortOrder, statusFilter])

  if (!isAdmin) return <Navigate to="/login" replace />

  async function changeUserState(id, state) {
    try {
      await updateUserState(id, state)
      setPageUsers(previous => previous.map(user => Number(user.id) === Number(id) ? {...user, state} : user))
    } catch {
      // The shared API interceptor already surfaces the request error.
    }
  }

  async function confirmDeleteUser() {
    if (!userToDelete || deleteLoading) return
    setDeleteLoading(true)
    try {
      await deleteRejectedUser(userToDelete.id)
      setPageUsers(previous => previous.filter(user => Number(user.id) !== Number(userToDelete.id)))
      showToast(`Ο χρήστης ${userToDelete.first_name} ${userToDelete.last_name} διαγράφηκε.`)
      setUserToDelete(null)
    } catch {
      // The shared API interceptor displays the precise request error.
    } finally {
      setDeleteLoading(false)
    }
  }

  async function fetchAllAdminEvents() {
    const pageLimit = 100
    const allEvents = []
    let offset = 0
    while (true) {
      const result = await fetchManagedEvents({isAdmin: true, offset, limit: pageLimit, field: 'id', order: 'asc'})
      allEvents.push(...result.events)
      if (result.events.length < pageLimit) return allEvents
      offset += pageLimit
    }
  }

  async function exportUserEvents(user, format = 'xml') {
    if (exportingUserId || user.role !== 'organizer') return
    setExportingUserId(user.id)
    try {
      const {eventIds} = await fetchOrganizerEventIds(user.id)
      if (!eventIds.length) {
        showToast('Δεν βρέθηκαν εκδηλώσεις για εξαγωγή.', 'error')
        return
      }
      const records = []
      for (const eventId of eventIds) {
        const eventResult = await fetchEventById(eventId)
        const bookingResult = await fetchEventBookings(eventId, {limit: 100, field: 'created_time', order: 'asc'})
        records.push({
          event: eventResult.event,
          bookings: bookingResult.bookings,
          owner: user,
        })
      }
      const filenameBase = `${user.nick_name || `user-${user.id}`}-events`.replace(/[^a-z0-9._-]+/gi, '-')
      if (format === 'json') {
        downloadJson(buildEventsJson(records), `${filenameBase}.json`)
        showToast(`Το JSON για ${user.first_name} ${user.last_name} κατέβηκε.`)
      } else {
        downloadXml(buildEventsXml(records), `${filenameBase}.xml`)
        showToast(`Το XML για ${user.first_name} ${user.last_name} κατέβηκε.`)
      }
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η εξαγωγή XML.'), 'error')
    } finally {
      setExportingUserId(null)
    }
  }

  async function exportAllEvents(format = 'xml') {
    if (exportingUserId) return
    setExportingUserId('all')
    try {
      const {users: organizers} = await fetchUsers({role: 'organizer', limit: 100, field: 'id', order: 'asc'})
      const ownerEventResults = await Promise.all(organizers.map(async organizer => ({
        organizer,
        ...(await fetchOrganizerEventIds(organizer.id)),
      })))
      const ownerByEventId = new Map()
      ownerEventResults.forEach(({organizer, eventIds}) => {
        eventIds.forEach(eventId => ownerByEventId.set(Number(eventId), organizer.id))
      })
      const eventIds = [...ownerByEventId.keys()]
      if (!eventIds.length) {
        showToast('Δεν βρέθηκαν εκδηλώσεις για εξαγωγή.', 'error')
        return
      }
      const ownerById = new Map(organizers.map(organizer => [Number(organizer.id), organizer]))
      const records = []
      for (const eventId of eventIds) {
        const eventResult = await fetchEventById(eventId)
        const bookingResult = await fetchEventBookings(eventId, {limit: 100, field: 'created_time', order: 'asc'})
        records.push({
          event: eventResult.event,
          bookings: bookingResult.bookings,
          owner: ownerById.get(ownerByEventId.get(Number(eventId))),
        })
      }
      if (format === 'json') {
        downloadJson(buildEventsJson(records), 'aurabooking-events.json')
        showToast(`${records.length} εκδηλώσεις εξήχθησαν σε JSON.`)
      } else {
        downloadXml(buildEventsXml(records), 'aurabooking-events.xml')
        showToast(`${records.length} εκδηλώσεις εξήχθησαν σε XML.`)
      }
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η εξαγωγή όλων των εκδηλώσεων.'), 'error')
    } finally {
      setExportingUserId(null)
    }
  }

  function changePageSize(nextSize) {
    setPage(current => Math.floor(((current - 1) * pageSize) / nextSize) + 1)
    setPageSize(nextSize)
  }

  function submitNameSearch(event) {
    event.preventDefault()
    setPage(1)
    setNameSearch(nameDraft.trim())
  }

  function changeStatusFilter(value) {
    setPage(1)
    setStatusFilter(value)
  }

  function changeRoleFilter(value) {
    setPage(1)
    setRoleFilter(value)
  }

  function listReturnPath() {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      field: sortField,
      order: sortOrder,
    })
    if (statusFilter !== 'all') params.set('state', statusFilter)
    if (roleFilter !== 'all') params.set('role', roleFilter)
    if (nameSearch) params.set('name', nameSearch)
    return `/admin/users?${params.toString()}`
  }

  function toggleSortOrder() {
    setPage(1)
    setSortOrder(current => current === 'asc' ? 'desc' : 'asc')
  }

  function changeSortField(field) {
    setPage(1)
    setSortField(field)
  }

  return (
    <div className="container page admin-page admin-users-page">
      <Breadcrumbs items={[{label: 'Admin', to: '/admin'}, {label: 'Users'}]} />
      <PageBackLink to="/admin">Πίσω στον πίνακα διαχείρισης</PageBackLink>
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Διαχείριση</p>
          <h1 className="section-title">Διαχείριση χρηστών</h1>
          <p className="admin-page-intro">
            Βρες χρήστες με αναζήτηση ονόματος, φιλτράρισε ρόλο και κατάσταση, και άνοιξε κάθε γραμμή για έλεγχο προφίλ.
          </p>
        </div>
      </Reveal>

      <Reveal className="admin-list-tools">
        <AdminTabs />
        <div className="admin-event-toolbar admin-user-toolbar">
          <AdminToolbarSelect className="admin-state-menu" value={statusFilter} options={STATUS_OPTIONS} onChange={changeStatusFilter} />
          <AdminToolbarSelect className="admin-role-menu" value={roleFilter} options={ROLE_OPTIONS} onChange={changeRoleFilter} />
          <div className="admin-toolbar-sort" aria-label="Ταξινόμηση χρηστών">
            <AdminToolbarSelect className="admin-sort-menu admin-user-sort-menu" value={sortField} options={USER_SORT_OPTIONS} onChange={changeSortField} />
            <button className={`admin-dir-toggle ${sortOrder}`} type="button" onClick={toggleSortOrder} aria-label={sortOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}>
              <span aria-hidden="true">{sortOrder === 'asc' ? '↑' : '↓'}</span>
            </button>
          </div>
          <PageSizeControl value={pageSize} onChange={changePageSize} />
        </div>
        <form className="admin-event-search" onSubmit={submitNameSearch}>
          <label>
            <span>Αναζήτηση ονόματος</span>
            <input
              value={nameDraft}
              onChange={event => setNameDraft(event.target.value)}
              placeholder="π.χ. Maria"
            />
          </label>
          <button className="admin-event-search-button search-submit-button" type="submit">Αναζήτηση</button>
          <button className="admin-event-search-clear" type="button" disabled={!nameDraft && !nameSearch} onClick={() => {
            setNameDraft('')
            setNameSearch('')
          }}>Καθαρισμός</button>
        </form>
      </Reveal>

      <div className={`admin-table ${isUpdating ? 'updating' : ''}`} aria-busy={loadState === 'loading'}>
        {initialLoading && (
          <Reveal className="empty compact-empty">
            <span className="empty-mark">...</span>
            <h3>Φορτώνονται οι χρήστες</h3>
            <p>Ζητάμε μόνο τη σελίδα που βλέπεις τώρα.</p>
          </Reveal>
        )}
        {loadState === 'error' && (
          <Reveal className="empty compact-empty">
            <span className="empty-mark">!</span>
            <h3>Δεν φορτώθηκαν οι χρήστες</h3>
            <p>{loadError}</p>
          </Reveal>
        )}
        {!initialLoading && loadState !== 'error' && pageUsers.map(user => (
          <div className={`admin-row user-row paged-user-row ${user.state}`} key={user.id}>
            <div className="admin-user-row-main">
              <div className="admin-user-identity">
                <span className={`admin-user-avatar ${user.role}`} aria-hidden="true">{userInitials(user)}</span>
                <span className="admin-user-copy">
                  <span className="admin-user-title"><strong>{user.first_name} {user.last_name}</strong></span>
                  <span className="admin-user-handle">{user.email || `@${user.nick_name}`}</span>
                </span>
              </div>
              <div className="admin-user-meta-center">
                <span><small>Ρόλος</small><b className={`role-chip ${user.role}`}>{roleLabel(user.role)}</b></span>
                <span><small>Τοποθεσία</small>{userLocation(user) || '—'}</span>
              </div>
            </div>
            <div className="admin-row-side">
              <span className={`admin-user-state state-pill ${user.state}`}><i aria-hidden="true" />{statusLabel(user.state)}</span>
              <div className="admin-user-actions">
                {user.role === 'organizer' && (
                  <span className="admin-export-actions" aria-label={`Εξαγωγή εκδηλώσεων για ${user.first_name} ${user.last_name}`}>
                    <button className="admin-export-button xml" type="button" onClick={() => exportUserEvents(user, 'xml')} disabled={exportingUserId === user.id} aria-label={`Εξαγωγή XML για ${user.first_name} ${user.last_name}`}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14" /></svg>
                      <span>XML</span>
                    </button>
                    <button className="admin-export-button json" type="button" onClick={() => exportUserEvents(user, 'json')} disabled={exportingUserId === user.id} aria-label={`Εξαγωγή JSON για ${user.first_name} ${user.last_name}`}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2M9 8h6M9 12h6M9 16h4" /></svg>
                      <span>JSON</span>
                    </button>
                  </span>
                )}
                <button className="admin-event-chevron admin-action-chevron" type="button" onClick={() => navigate(`/admin/users/${user.id}`, {state: {from: listReturnPath()}})} aria-label="Αναλυτικές πληροφορίες">
                  ›
                  <span className="admin-chevron-tooltip" role="tooltip">Αναλυτικές πληροφορίες</span>
                </button>
              {user.state === 'rejected' && (
                <button
                  className="admin-action-icon-btn delete-user-action"
                  type="button"
                  onClick={() => setUserToDelete(user)}
                  aria-label={`Διαγραφή χρήστη ${user.first_name} ${user.last_name}`}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M9 7V4h6v3m-9 0 1 13h10l1-13" /></svg>
                  <span role="tooltip">Διαγραφή χρήστη</span>
                </button>
              )}
              {user.state === 'pending' && (
                <div className="admin-actions compact icon-actions">
                  <button className="admin-action-icon-btn approve" type="button" onClick={() => changeUserState(user.id, 'accepted')} aria-label="Έγκριση χρήστη">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
                    <span role="tooltip">Έγκριση χρήστη</span>
                  </button>
                  <button className="admin-action-icon-btn reject" type="button" onClick={() => changeUserState(user.id, 'rejected')} aria-label="Απόρριψη χρήστη">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                    <span role="tooltip">Απόρριψη χρήστη</span>
                  </button>
                </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {loadState !== 'loading' && loadState !== 'error' && !pageUsers.length && (
          <Reveal className="empty compact-empty">
            <span className="empty-mark">0</span>
            <h3>Δεν βρέθηκαν χρήστες</h3>
            <p>Άλλαξε φίλτρο ή αναζήτηση.</p>
          </Reveal>
        )}
      </div>
      {(page > 1 || hasNextPage) && (
        <nav className="admin-pagination" aria-label="Σελίδες χρηστών">
          <button className="page-control" type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}>‹</button>
          {page > 1 && (
            <button
              className="page-number"
              type="button"
              onClick={() => setPage(page - 1)}
            >
              {page - 1}
            </button>
          )}
          <button className="page-number active" type="button" aria-current="page">{page}</button>
          {hasNextPage && (
            <button
              className="page-number"
              type="button"
              onClick={() => setPage(page + 1)}
            >
              {page + 1}
            </button>
          )}
          <button className="page-control" type="button" onClick={() => setPage(current => current + 1)} disabled={!hasNextPage}>›</button>
        </nav>
      )}
      {userToDelete && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget && !deleteLoading) setUserToDelete(null)
        }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-user-title">
            <p className="eyebrow">Ασφαλής διαγραφή</p>
            <h2 id="delete-user-title">Διαγραφή χρήστη;</h2>
            <p>
              Είστε σίγουροι ότι θέλετε να διαγράψετε τον χρήστη <strong>{userToDelete.first_name} {userToDelete.last_name}</strong>;
              Η ενέργεια αυτή δεν μπορεί να αναιρεθεί.
            </p>
            <div className="modal-actions">
              <button className="btn ghost sm" type="button" onClick={() => setUserToDelete(null)} disabled={deleteLoading}>Ακύρωση</button>
              <button className="btn danger sm" type="button" onClick={confirmDeleteUser} disabled={deleteLoading}>
                {deleteLoading ? 'Διαγράφεται…' : 'Διαγραφή'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
