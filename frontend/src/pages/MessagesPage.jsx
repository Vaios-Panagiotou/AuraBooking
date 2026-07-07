import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import DashboardTabs from '../components/DashboardTabs'
import Reveal from '../components/Reveal'
import {
  createBackendMessage,
  deleteBackendMessage,
  fetchMessageHelp,
  fetchMessageById,
  fetchMyMessages,
  markBackendMessageRead,
} from '../lib/data'
import { useApp } from '../lib/context'
import { apiErrorMessage, formatDate } from '../lib/utils'

function normalizeMessage(payload, folder) {
  const main = payload?.main || payload || {}
  const infos = payload?.infos || {}
  return {
    id: main.message_id,
    infoId: infos.message_info_id,
    eventId: main.event_id,
    eventTitle: main.event_title,
    subject: main.theme || 'Χωρίς θέμα',
    body: main.context || '',
    createdAt: main.created_time,
    counterpartId: folder === 'sent' ? infos.user_id_recv : infos.user_id_send,
    counterpartEmail: infos.email || '',
    read: Boolean(infos.is_readed_recver),
  }
}

function destinationKey(eventId, userId) {
  return `${eventId}:${userId}`
}

function messageInitials(message) {
  const value = String(message.counterpartEmail || '').split('@')[0].replace(/[._-]+/g, ' ').trim()
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'M'
}

function MessageIcon({type}) {
  const paths = {
    inbox: <><path d="M4 5h16v14H4z" /><path d="M4 14h4l1.5 2h5L16 14h4" /></>,
    sent: <><path d="M4 5h16v14H4z" /><path d="m5 7 7 6 7-6" /></>,
    refresh: <><path d="M20 11a8 8 0 0 0-14.9-3L4 10" /><path d="M4 5v5h5" /><path d="M4 13a8 8 0 0 0 14.9 3L20 14" /><path d="M20 19v-5h-5" /></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" /><path d="M10 11v5M14 11v5" /></>,
  }
  return <svg className="message-action-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[type]}</svg>
}

function MessageFilterSelect({label, value, options, onChange, disabled = false, className = ''}) {
  const [open, setOpen] = useState(false)
  const selectRef = useRef(null)
  const selected = options.find(option => String(option.value) === String(value)) || options[0]

  useEffect(() => {
    const close = event => {
      if (!selectRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <div className={`message-filter ${className} ${open ? 'open' : ''} ${disabled ? 'disabled' : ''}`} ref={selectRef}>
      <span>{label}</span>
      <button className="message-filter-trigger" type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)}>
        <span>{selected.label}</span><span className="message-filter-chevron" aria-hidden="true">⌄</span>
      </button>
      {open && <div className="message-filter-menu" role="listbox" aria-label={label}>
        {options.map(option => <button className={String(option.value) === String(value) ? 'selected' : ''} type="button" role="option" aria-selected={String(option.value) === String(value)} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}>{option.label}<span aria-hidden="true">{String(option.value) === String(value) ? '✓' : ''}</span></button>)}
      </div>}
    </div>
  )
}

export default function MessagesPage() {
  const {token, profile, unreadCount, refreshUnreadCount, isOrganizer, isAdmin, showToast} = useApp()
  const {pathname} = useLocation()
  const [folder, setFolder] = useState('inbox')
  const [messagesByFolder, setMessagesByFolder] = useState({inbox: [], sent: []})
  const [selectedInfoId, setSelectedInfoId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [view, setView] = useState('detail')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [readFilter, setReadFilter] = useState('all')
  const [sortField, setSortField] = useState('time')
  const [sortOrder, setSortOrder] = useState('desc')
  const [selectedInfoIds, setSelectedInfoIds] = useState([])
  const pageSize = 5
  const [destinations, setDestinations] = useState([])
  const [draft, setDraft] = useState({eventId: '', userId: '', subject: '', body: ''})

  const canUseMessages = Boolean(token && profile && String(profile.state || '').toLowerCase() === 'accepted')
  const roleAllowed = isOrganizer || String(profile?.role || '').toLowerCase() === 'participant'

  const loadFolder = useCallback(async (nextFolder, signal, nextPage = 1) => {
    setLoading(true)
    setError('')
    try {
      const payload = await fetchMyMessages({
        folder: nextFolder,
        offset: (nextPage - 1) * pageSize,
        limit: pageSize,
        read: readFilter === 'all' ? null : readFilter === 'read',
        field: sortField,
        order: sortOrder,
        signal,
      })
      const normalized = payload.map(item => normalizeMessage(item, nextFolder))
      setMessagesByFolder(previous => ({...previous, [nextFolder]: normalized}))
      setPage(nextPage)
      setSelectedInfoIds([])
      return normalized
    } catch (requestError) {
      if (requestError?.code !== 'ERR_CANCELED') setError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση των μηνυμάτων.'))
      return []
    } finally {
      setLoading(false)
    }
  }, [pageSize, readFilter, sortField, sortOrder])

  useEffect(() => {
    if (!canUseMessages || !roleAllowed) return undefined
    const controller = new AbortController()
    loadFolder(folder, controller.signal, page)
    return () => controller.abort()
  }, [canUseMessages, folder, loadFolder, page, roleAllowed])

  useEffect(() => {
    if (!canUseMessages || !roleAllowed) return undefined
    let ignore = false
    async function loadDestinations() {
      try {
        const help = await fetchMessageHelp()
        const unique = new Map()
        if (isOrganizer) {
          help.forEach(event => (event.attendants || []).forEach(attendant => {
            const key = destinationKey(event.event_id, attendant.attendant_id)
            unique.set(key, {
              key,
              eventId: event.event_id,
              eventTitle: event.event_title,
              userId: attendant.attendant_id,
              label: attendant.attendant_email,
              email: attendant.attendant_email,
            })
          }))
        } else {
          help.forEach(event => {
            const key = destinationKey(event.event_id, event.organizer_id)
            unique.set(key, {
              key,
              eventId: event.event_id,
              eventTitle: event.event_title,
              userId: event.organizer_id,
              label: event.organizer_email,
              email: event.organizer_email,
            })
          })
        }
        if (!ignore) setDestinations([...unique.values()])
      } catch {
        if (!ignore) setDestinations([])
      }
    }
    loadDestinations()
    return () => { ignore = true }
  }, [canUseMessages, isOrganizer, roleAllowed])

  const visible = messagesByFolder[folder]
  const hasNextPage = visible.length === pageSize
  const selectedMessage = visible.find(message => Number(message.infoId) === Number(selectedInfoId)) || null
  const eventOptions = useMemo(() => {
    const unique = new Map()
    destinations.forEach(destination => unique.set(String(destination.eventId), {eventId: destination.eventId, eventTitle: destination.eventTitle}))
    return [...unique.values()]
  }, [destinations])
  const recipientOptions = useMemo(() => destinations.filter(destination => String(destination.eventId) === String(draft.eventId)), [destinations, draft.eventId])
  const selectedDestination = useMemo(() => destinations.find(destination => String(destination.eventId) === String(draft.eventId) && String(destination.userId) === String(draft.userId)) || null, [destinations, draft.eventId, draft.userId])

  async function openMessage(message) {
    setSelectedInfoId(message.infoId)
    setView('detail')
    setDetail({...message})
    setDetailLoading(true)
    try {
      const full = await fetchMessageById(message.id)
      setDetail(previous => ({...previous, ...normalizeMessage(full, folder), infoId: message.infoId, counterpartId: message.counterpartId, counterpartEmail: message.counterpartEmail}))
      if (folder === 'inbox' && !message.read) {
        await markBackendMessageRead(message.infoId)
        setMessagesByFolder(previous => ({...previous, inbox: previous.inbox.map(item => item.infoId === message.infoId ? {...item, read: true} : item)}))
        refreshUnreadCount()
      }
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Το μήνυμα δεν φορτώθηκε.'), 'error')
    } finally {
      setDetailLoading(false)
    }
  }

  function startCompose(destination = null, subject = '') {
    setDraft({eventId: destination?.eventId ? String(destination.eventId) : '', userId: destination?.userId ? String(destination.userId) : '', subject, body: ''})
    setView('compose')
  }

  function replyToMessage() {
    if (!selectedMessage) return
    const destination = {key: destinationKey(selectedMessage.eventId, selectedMessage.counterpartId), eventId: selectedMessage.eventId, eventTitle: selectedMessage.eventTitle, userId: selectedMessage.counterpartId, label: selectedMessage.counterpartEmail, email: selectedMessage.counterpartEmail}
    if (!destinations.some(item => item.key === destination.key)) setDestinations(previous => [destination, ...previous])
    startCompose(destination, selectedMessage.subject.startsWith('Απ:') ? selectedMessage.subject : `Απ: ${selectedMessage.subject}`)
  }

  async function submit(event) {
    event.preventDefault()
    if (!selectedDestination || !draft.body.trim() || actionLoading) return
    setActionLoading(true)
    try {
      const created = await createBackendMessage({eventId: selectedDestination.eventId, userId: selectedDestination.userId, theme: draft.subject, context: draft.body})
      const message = normalizeMessage(created, 'sent')
      setMessagesByFolder(previous => ({...previous, sent: [message, ...previous.sent]}))
      setFolder('sent')
      setSelectedInfoId(message.infoId)
      setDetail(message)
      setView('detail')
      setDraft({eventId: '', userId: '', subject: '', body: ''})
      showToast('Το μήνυμα στάλθηκε.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Το μήνυμα δεν στάλθηκε.'), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  async function removeSelected() {
    if (!selectedMessage || actionLoading) return
    await removeMessages([selectedMessage.infoId])
  }

  async function removeMessages(infoIds) {
    if (!infoIds.length || actionLoading) return
    setActionLoading(true)
    try {
      await Promise.all(infoIds.map(infoId => deleteBackendMessage(infoId)))
      setMessagesByFolder(previous => ({...previous, [folder]: previous[folder].filter(message => !infoIds.includes(message.infoId))}))
      setSelectedInfoIds([])
      if (infoIds.includes(selectedInfoId)) {
        setSelectedInfoId(null)
        setDetail(null)
      }
      refreshUnreadCount()
      showToast(infoIds.length > 1 ? 'Τα μηνύματα αφαιρέθηκαν από τον φάκελο.' : 'Το μήνυμα αφαιρέθηκε από τον φάκελο.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Το μήνυμα δεν διαγράφηκε.'), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  function changeFolder(nextFolder) {
    setFolder(nextFolder)
    setPage(1)
    setSelectedInfoId(null)
    setSelectedInfoIds([])
    setDetail(null)
    setView('detail')
  }

  function changeFilter(setter, value) {
    setter(value)
    setPage(1)
    setSelectedInfoId(null)
    setSelectedInfoIds([])
    setDetail(null)
  }

  function changeEvent(eventId) {
    const nextRecipients = destinations.filter(destination => String(destination.eventId) === String(eventId))
    setDraft(previous => ({
      ...previous,
      eventId,
      userId: isOrganizer ? '' : String(nextRecipients[0]?.userId || ''),
    }))
  }

  function changeSortField(value) {
    setSortField(value)
    setPage(1)
    setSelectedInfoId(null)
    setSelectedInfoIds([])
    setDetail(null)
  }

  function toggleSortOrder() {
    setSortOrder(current => current === 'asc' ? 'desc' : 'asc')
    setPage(1)
    setSelectedInfoId(null)
    setSelectedInfoIds([])
    setDetail(null)
  }

  function toggleSelection(infoId) {
    setSelectedInfoIds(previous => previous.includes(infoId) ? previous.filter(id => id !== infoId) : [...previous, infoId])
  }

  if (!token || !roleAllowed || (pathname.startsWith('/organizer/') && !isOrganizer && !isAdmin)) return <Navigate to="/login" replace />

  return (
    <div className="container page messages-page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Μηνύματα'}]} />
      <PageBackLink to={isOrganizer ? '/organizer' : '/account'}>Πίσω στον λογαριασμό</PageBackLink>
      <DashboardTabs role={isOrganizer ? 'organizer' : 'participant'} unreadCount={unreadCount} />
      <Reveal className="messages-heading">
        <div>
          <p className="eyebrow">ΕΠΙΚΟΙΝΩΝΙΑ</p>
          <h1 className="section-title">Μηνύματα</h1>
          <p className="section-note">Συζητήσεις που συνδέονται με τις εκδηλώσεις και τις κρατήσεις σου.</p>
        </div>
        <button className="btn primary messages-compose-button" type="button" onClick={() => startCompose()}><span aria-hidden="true">+</span> Νέο μήνυμα</button>
      </Reveal>

      <div className="messages-mail-layout">
        <aside className="messages-folders" aria-label="Φάκελοι μηνυμάτων">
          <p>ΦΑΚΕΛΟΙ</p>
          <button className={folder === 'inbox' ? 'active' : ''} type="button" onClick={() => changeFolder('inbox')}><MessageIcon type="inbox" /><span>Εισερχόμενα</span>{unreadCount > 0 && <b>{unreadCount}</b>}</button>
          <button className={folder === 'sent' ? 'active' : ''} type="button" onClick={() => changeFolder('sent')}><MessageIcon type="sent" /><span>Απεσταλμένα</span></button>
        </aside>

        <div className="messages-main">
          <div className="messages-toolbar" aria-label="Εργαλεία μηνυμάτων">
            <button className="message-toolbar-action danger" type="button" disabled={!selectedInfoIds.length || actionLoading} onClick={() => removeMessages(selectedInfoIds)} data-tooltip="Διαγραφή επιλεγμένων" aria-label="Διαγραφή επιλεγμένων"><MessageIcon type="trash" /></button>
            <button className="message-toolbar-action" type="button" onClick={() => loadFolder(folder, undefined, page)} disabled={loading} data-tooltip="Ανανέωση" aria-label="Ανανέωση"><MessageIcon type="refresh" /></button>
            <span className="message-toolbar-divider" />
            {folder === 'inbox' && <MessageFilterSelect label="Ανάγνωση" value={readFilter} onChange={value => changeFilter(setReadFilter, value)} options={[{value: 'all', label: 'Όλα'}, {value: 'unread', label: 'Μη αναγνωσμένα'}, {value: 'read', label: 'Αναγνωσμένα'}]} />}
            <MessageFilterSelect label="Ταξινόμηση" value={sortField} onChange={changeSortField} options={[{value: 'time', label: 'Ημερομηνία'}, {value: 'event', label: 'Εκδήλωση'}, {value: 'id', label: 'Κωδικός'}]} />
            <div className="message-sort-direction-wrap">
              <span>Σειρά</span>
              <button className="message-sort-direction" type="button" onClick={toggleSortOrder} aria-label={sortOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'} data-tooltip={sortOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}>{sortOrder === 'asc' ? '↑' : '↓'}</button>
            </div>
          </div>

      <div className="messages-shell">
        <Reveal className="message-list" aria-label={folder === 'inbox' ? 'Εισερχόμενα' : 'Απεσταλμένα'}>
          <div className="message-list-head"><span>{folder === 'inbox' ? 'Εισερχόμενα' : 'Απεσταλμένα'}</span></div>
          {loading && <p className="message-list-state">Φόρτωση μηνυμάτων...</p>}
          {!loading && error && <div className="message-list-state error"><strong>Δεν φορτώθηκαν τα μηνύματα</strong><span>{error}</span><button type="button" onClick={() => loadFolder(folder)}>Δοκιμή ξανά</button></div>}
          {!loading && !error && visible.map(message => (
            <div className={`message-item-row ${folder === 'inbox' && !message.read ? 'unread' : ''} ${selectedInfoId === message.infoId ? 'selected' : ''}`} key={message.infoId}>
              <label className="message-select"><input type="checkbox" checked={selectedInfoIds.includes(message.infoId)} onChange={() => toggleSelection(message.infoId)} /><span /></label>
              <button className="message-item" type="button" onClick={() => openMessage(message)}>
                <span className="message-item-topline"><span className="message-sender"><span className="message-avatar-tooltip" data-tooltip={message.counterpartEmail || (folder === 'inbox' ? 'Αποστολέας' : 'Παραλήπτης')}><span className="message-item-avatar" aria-hidden="true">{messageInitials(message)}</span></span><span className="message-sender-copy"><strong>{message.counterpartEmail || (folder === 'inbox' ? 'Αποστολέας' : 'Παραλήπτης')}</strong><time>{formatDate(message.createdAt)}</time></span></span></span>
                <span className="message-item-field"><small>ΘΕΜΑ</small><strong className="message-item-subject">{message.subject}</strong></span>
                <span className="message-item-field"><small>ΜΗΝΥΜΑ</small><span className="message-item-preview">{message.body}</span></span>
                <span className="message-item-field message-item-event"><small>ΕΚΔΗΛΩΣΗ</small><span className="message-event-label">{message.eventTitle || 'Χωρίς συσχετισμένη εκδήλωση'}</span></span>
              </button>
            </div>
          ))}
          {!loading && !error && !visible.length && <div className="message-list-state"><strong>Ο φάκελος είναι άδειος</strong><span>Δεν υπάρχουν {folder === 'inbox' ? 'εισερχόμενα' : 'απεσταλμένα'} μηνύματα.</span></div>}
        </Reveal>

        <Reveal className="message-workspace">
          {view === 'compose' ? (
            <form className="message-compose" onSubmit={submit}>
              <div className="message-workspace-head"><div><p className="eyebrow">ΝΕΟ ΜΗΝΥΜΑ</p><h2>Σύνταξη</h2></div><button className="message-icon-button" type="button" title="Κλείσιμο σύνταξης" aria-label="Κλείσιμο σύνταξης" onClick={() => setView('detail')}>×</button></div>
              <div className="message-compose-recipient-fields">
                <MessageFilterSelect className="message-compose-select" label="Εκδήλωση" value={draft.eventId} onChange={changeEvent} options={[{value: '', label: 'Επίλεξε εκδήλωση'}, ...eventOptions.map(event => ({value: String(event.eventId), label: event.eventTitle}))]} />
                {isOrganizer ? <MessageFilterSelect className="message-compose-select" label="Παραλήπτης" value={draft.userId} disabled={!draft.eventId} onChange={value => setDraft(previous => ({...previous, userId: value}))} options={[{value: '', label: draft.eventId ? 'Επίλεξε email' : 'Επίλεξε πρώτα εκδήλωση'}, ...recipientOptions.map(destination => ({value: String(destination.userId), label: destination.email}))]} /> : <label><span>Παραλήπτης</span><input value={selectedDestination?.email || ''} placeholder="Συμπληρώνεται από την εκδήλωση" readOnly disabled={!draft.eventId} /></label>}
              </div>
              {!destinations.length && <p className="form-hint">Μια συνομιλία γίνεται διαθέσιμη όταν υπάρχει σχετική κράτηση ή προηγούμενο μήνυμα.</p>}
              <label><span>Θέμα <small>προαιρετικό</small></span><input maxLength="64" value={draft.subject} onChange={event => setDraft(previous => ({...previous, subject: event.target.value}))} /></label>
              <label><span>Μήνυμα</span><textarea required maxLength="3000" value={draft.body} onChange={event => setDraft(previous => ({...previous, body: event.target.value}))} /></label>
              <div className="message-compose-footer"><span>{draft.body.length} / 3000</span><button className="btn primary" type="submit" disabled={!selectedDestination || !draft.body.trim() || actionLoading}>{actionLoading ? 'Αποστολή...' : 'Αποστολή'}</button></div>
            </form>
          ) : selectedMessage ? (
            <article className="message-detail">
              <div className="message-workspace-head"><div><p className="eyebrow">{folder === 'inbox' ? 'ΕΙΣΕΡΧΟΜΕΝΟ' : 'ΑΠΕΣΤΑΛΜΕΝΟ'}</p><h2>{detail?.subject || selectedMessage.subject}</h2></div><button className="message-icon-button danger" type="button" data-tooltip="Διαγραφή από τον φάκελο" aria-label="Διαγραφή από τον φάκελο" disabled={actionLoading} onClick={removeSelected}><MessageIcon type="trash" /></button></div>
              <dl className="message-meta"><div><dt>{folder === 'inbox' ? 'Από' : 'Προς'}</dt><dd>{selectedMessage.counterpartEmail || 'Χρήστης πλατφόρμας'}</dd></div><div><dt>Εκδήλωση</dt><dd><Link to={`/event/${selectedMessage.eventId}`}>{selectedMessage.eventTitle}</Link></dd></div><div><dt>Ημερομηνία</dt><dd>{formatDate(selectedMessage.createdAt)}</dd></div></dl>
              <div className="message-body">{detailLoading ? 'Φόρτωση περιεχομένου...' : (detail?.body || selectedMessage.body)}</div>
              {folder === 'inbox' && <div className="message-detail-actions"><button className="btn ghost" type="button" onClick={replyToMessage}>Απάντηση</button></div>}
            </article>
          ) : (
            <div className="message-placeholder"><h2>Επίλεξε ένα μήνυμα</h2><p>Το πλήρες περιεχόμενο θα εμφανιστεί εδώ.</p></div>
          )}
        </Reveal>
      </div>
          <div className="messages-pagination messages-pagination-bottom">
            <span>{folder === 'inbox' ? 'Εισερχόμενα' : 'Απεσταλμένα'}</span>
            <button type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1 || loading} aria-label="Προηγούμενη σελίδα">‹ Προηγούμενη</button>
            <strong aria-current="page">{page}</strong>
            <button type="button" onClick={() => setPage(current => current + 1)} disabled={!hasNextPage || loading} aria-label="Επόμενη σελίδα">Επόμενη ›</button>
          </div>
      </div>
      </div>
    </div>
  )
}
