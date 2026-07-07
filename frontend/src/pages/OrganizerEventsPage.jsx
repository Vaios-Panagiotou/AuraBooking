import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import AdminTabs from '../components/AdminTabs'
import Breadcrumbs from '../components/Breadcrumbs'
import CancelNotifyModal from '../components/CancelNotifyModal'
import PageSizeControl from '../components/PageSizeControl'
import PageBackLink from '../components/PageBackLink'
import CategoryHover from '../components/CategoryHover'
import LocationPicker from '../components/LocationPicker'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { cancelEventToBackend, completeEventsToBackend, deleteEventFromBackend, fetchCategories, fetchEventById, fetchManagedEvents, publishEventToBackend, saveEventToBackend } from '../lib/data'
import { api, apiErrorMessage, formatDate, resolveMediaUrl } from '../lib/utils'

const EMPTY_EVENT = {
  title: '',
  type: 'Concert',
  categories: [],
  venue: '',
  address: '',
  city: '',
  country: 'Greece',
  cord_latitude: '',
  cord_longitude: '',
  start_time: '',
  end_time: '',
  capacity: 100,
  description: '',
  media: [],
  media_options: [],
  media_files: [],
  original_category_ids: [],
  original_ticket_ids: [],
  original_tickets: [],
  original_media_ids: [],
  original_media: [],
  removed_media: [],
  original_event_fields: null,
  state: 'draft',
  ticket_types: [],
}

const CORE_EVENT_FIELDS = new Set([
  'title', 'type', 'venue', 'address', 'city', 'country', 'cord_latitude',
  'cord_longitude', 'start_time', 'end_time', 'capacity', 'description',
])

function categoryNames(categories) {
  return (categories || []).map(category => typeof category === 'string' ? category : category.name).filter(Boolean)
}

function categoryObjects(categories) {
  return categoryNames(categories).map((name, index) => ({id: name || index, name}))
}

function sanitizeCoordinate(value, maxDigits) {
  const raw = String(value || '').replace(',', '.')
  const sign = raw.startsWith('-') ? '-' : ''
  const unsigned = raw.replace(/^[+-]/, '').replace(/[^0-9.]/g, '')
  const [whole = '', ...fractionParts] = unsigned.split('.')
  const fraction = fractionParts.join('').slice(0, Math.max(0, maxDigits - whole.length))
  const limitedWhole = whole.slice(0, maxDigits)
  if (!limitedWhole && !fraction) return sign
  return `${sign}${limitedWhole}${fraction || unsigned.includes('.') ? `.${fraction}` : ''}`
}

function validCoordinate(value, max, maxDigits) {
  const text = String(value || '')
  if (!text || text === '-' || !/^[-]?\d+(\.\d+)?$/.test(text)) return false
  const digits = text.replace(/[-.]/g, '')
  const number = Number(text)
  return digits.length <= maxDigits && Number.isFinite(number) && number >= -max && number <= max
}

function displayMediaUrl(value) {
  const raw = typeof value === 'string' ? value : value?.url
  const url = String(raw || '').trim()
  if (!url) return ''
  if (/^(https?:|blob:|data:)/i.test(url)) return url
  return resolveMediaUrl(url.startsWith('/') ? url : `/${url}`)
}

function StatusMarker({state}) {
  const labels = {
    draft: 'Πρόχειρη',
    published: 'Δημοσιευμένη',
    cancelled: 'Ακυρωμένη',
    completed: 'Ολοκληρωμένη',
  }

  return (
    <span className={`event-status-marker ${state}`}>
      <span aria-hidden="true" />
      {labels[state] || state}
    </span>
  )
}

function DeleteIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></svg>
}

function EventPagination({page, hasNext, onPrevious, onNext, onPage}) {
  return (
    <nav className="admin-pagination" aria-label="Σελίδες events">
      <button className="page-control" type="button" onClick={onPrevious} disabled={page === 1}>‹</button>
      {page > 1 && <button className="page-number" type="button" onClick={() => onPage(page - 1)}>{page - 1}</button>}
      <button className="page-number active" type="button" aria-current="page">{page}</button>
      {hasNext && <button className="page-number" type="button" onClick={() => onPage(page + 1)}>{page + 1}</button>}
      <button className="page-control" type="button" onClick={onNext} disabled={!hasNext}>›</button>
    </nav>
  )
}

const EVENT_STATE_FILTERS = [
  {value: 'all', label: 'Όλες οι καταστάσεις'},
  {value: 'draft', label: 'Πρόχειρες'},
  {value: 'published', label: 'Δημοσιευμένες'},
  {value: 'cancelled', label: 'Ακυρωμένες'},
  {value: 'completed', label: 'Ολοκληρωμένες'},
]

const EVENT_SORT_FIELDS = [
  {value: 'title', label: 'Όνομα'},
  {value: 'city', label: 'Πόλη'},
  {value: 'state', label: 'Κατάσταση'},
  {value: 'start', label: 'Έναρξη'},
  {value: 'end', label: 'Λήξη'},
]

const ORGANIZER_STATE_FILTERS = EVENT_STATE_FILTERS
const ORGANIZER_SORT_FIELDS = [
  {value: 'start', label: 'Έναρξη'},
  {value: 'end', label: 'Λήξη'},
  {value: 'title', label: 'Όνομα'},
  {value: 'city', label: 'Πόλη'},
]

const EVENT_FORM_LABELS = {
  title: 'Τίτλος',
  type: 'Τύπος εκδήλωσης',
  categories: 'Κατηγορίες',
  venue: 'Χώρος',
  address: 'Διεύθυνση',
  city: 'Πόλη',
  country: 'Χώρα',
  cord_latitude: 'Γεωγραφικό πλάτος',
  cord_longitude: 'Γεωγραφικό μήκος',
  start_time: 'Έναρξη',
  end_time: 'Λήξη',
  capacity: 'Χωρητικότητα',
  description: 'Περιγραφή',
  media: 'Φωτογραφίες',
}

const FORM_STEPS = [
  {label: 'Event', title: 'Τι διοργανώνεις;', caption: 'Όλα τα βασικά στοιχεία της εκδήλωσης'},
  {label: 'Κατηγορίες', title: 'Σε ποια κατηγορία ανήκει;', caption: 'Πρόσθεσε ή αφαίρεσε κατηγορίες'},
  {label: 'Φωτογραφίες', title: 'Πώς θα παρουσιαστεί;', caption: 'Πρόσθεσε ή αφαίρεσε φωτογραφίες'},
  {label: 'Εισιτήρια', title: 'Πώς θα διατεθεί;', caption: 'Πρόσθεσε ή τροποποίησε εισιτήρια'},
  {label: 'Έλεγχος', title: 'Έτοιμο για δημοσίευση;', caption: 'Έλεγξε τα στοιχεία πριν το αποθηκεύσεις'},
]

function FormField({name, required = false, error, children}) {
  return (
    <label className={`organizer-field ${error ? 'has-error' : ''}`}>
      <span>{EVENT_FORM_LABELS[name] || name}{required && <b aria-hidden="true">*</b>}</span>
      {children}
      {error && <small className="field-error">{error}</small>}
    </label>
  )
}

function FormSection({id, eyebrow, title, visible = true, children}) {
  if (!visible) return null
  return (
    <section className="organizer-form-section" id={id}>
      <div className="organizer-form-section-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  )
}

function formatFormDate(value) {
  if (!value) return 'Δεν έχει οριστεί'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Δεν έχει οριστεί'
  const months = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαΐ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ']
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function toLocalDateTime(date) {
  const pad = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function CalendarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 9h16" /></svg>
}

function DateTimePicker({value, min, onChange, label}) {
  const pickerRef = useRef(null)
  const selectedDate = value ? new Date(value) : null
  const minimumDate = min ? new Date(min) : null
  const [open, setOpen] = useState(false)
  const [timeOpen, setTimeOpen] = useState(null)
  const [viewDate, setViewDate] = useState(() => selectedDate && !Number.isNaN(selectedDate.getTime()) ? selectedDate : new Date())

  useEffect(() => {
    const closePicker = event => {
      if (!pickerRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', closePicker)
    return () => document.removeEventListener('mousedown', closePicker)
  }, [])

  const currentDate = selectedDate && !Number.isNaN(selectedDate.getTime()) ? selectedDate : new Date()
  const firstDay = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1)
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate()
  const leadingDays = (firstDay.getDay() + 6) % 7
  const monthLabel = viewDate.toLocaleDateString('el-GR', {month: 'long', year: 'numeric'})
  const weekdays = ['Δε', 'Τρ', 'Τε', 'Πε', 'Πα', 'Σα', 'Κυ']
  const sameDay = (left, right) => Boolean(left && right && left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate())
  const isBeforeMinimum = date => minimumDate && new Date(date.getFullYear(), date.getMonth(), date.getDate()) < new Date(minimumDate.getFullYear(), minimumDate.getMonth(), minimumDate.getDate())
  const chooseDate = day => {
    const next = new Date(viewDate.getFullYear(), viewDate.getMonth(), day, currentDate.getHours(), currentDate.getMinutes())
    if (isBeforeMinimum(next)) return
    if (minimumDate && next < minimumDate) next.setHours(minimumDate.getHours(), minimumDate.getMinutes())
    onChange(toLocalDateTime(next))
  }
  const changeTime = (key, nextValue) => {
    const next = new Date(currentDate)
    next[key === 'hours' ? 'setHours' : 'setMinutes'](Number(nextValue))
    if (minimumDate && next < minimumDate) return
    onChange(toLocalDateTime(next))
  }
  const cells = Array.from({length: leadingDays + daysInMonth}, (_, index) => index < leadingDays ? null : index - leadingDays + 1)

  return (
    <div className="organizer-date-picker" ref={pickerRef}>
      <button className={`organizer-date-trigger ${open ? 'open' : ''}`} type="button" onClick={() => { setOpen(current => !current); setViewDate(currentDate) }} aria-haspopup="dialog" aria-expanded={open} aria-label={label}>
        <span>{value ? formatFormDate(value) : 'Δεν έχει οριστεί'}</span>
        <span className="organizer-date-trigger-icon"><CalendarIcon /></span>
      </button>
      {open && <div className="organizer-date-popover" role="dialog" aria-label={label}>
        <div className="organizer-date-popover-head">
          <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))} aria-label="Προηγούμενος μήνας">‹</button>
          <strong>{monthLabel}</strong>
          <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))} aria-label="Επόμενος μήνας">›</button>
        </div>
        <div className="organizer-date-weekdays">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
        <div className="organizer-date-grid">
          {cells.map((day, index) => {
            if (!day) return <span className="organizer-date-empty" key={`empty-${index}`} />
            const candidate = new Date(viewDate.getFullYear(), viewDate.getMonth(), day)
            const disabled = isBeforeMinimum(candidate)
            return <button className={sameDay(candidate, selectedDate) ? 'selected' : ''} disabled={disabled} type="button" key={day} onClick={() => chooseDate(day)}>{day}</button>
          })}
        </div>
        <div className="organizer-date-time">
          {[['hours', 'Ώρα', Array.from({length: 24}, (_, hour) => hour)], ['minutes', 'Λεπτά', [0, 15, 30, 45]]].map(([key, title, options]) => {
            const selected = currentDate[key === 'hours' ? 'getHours' : 'getMinutes']()
            return <div className="organizer-time-control" key={key}>
              <span>{title}</span>
              <button className={`organizer-time-trigger ${timeOpen === key ? 'open' : ''}`} type="button" onClick={() => setTimeOpen(current => current === key ? null : key)}>{String(selected).padStart(2, '0')}</button>
              {timeOpen === key && <div className="organizer-time-menu" role="listbox" aria-label={title}>{options.map(option => <button className={option === selected ? 'selected' : ''} type="button" role="option" aria-selected={option === selected} key={option} onClick={() => { changeTime(key, option); setTimeOpen(null) }}>{String(option).padStart(2, '0')}</button>)}</div>}
            </div>
          })}
        </div>
      </div>}
    </div>
  )
}

function CategoryChipSelect({options, value, onChange, error}) {
  const [hoveredCategory, setHoveredCategory] = useState(null)

  return (
    <div className={`organizer-category-picker ${error ? 'has-error' : ''}`}>
      <div className="organizer-chip-row">
        {options.map(category => {
          const name = typeof category === 'string' ? category : category.name
          const description = typeof category === 'string' ? '' : category.description
          const normalizedName = String(name || '').trim().toLowerCase()
          const hoverKey = typeof category === 'string' ? name : category.id
          const selected = value.some(item => String(item || '').trim().toLowerCase() === normalizedName)
          const hovered = hoveredCategory === hoverKey
          return (
            <button
              className={`organizer-category-chip ${selected ? 'active' : ''} ${hovered ? 'hovered' : ''}`}
              key={category.id || name}
              type="button"
              aria-pressed={selected}
              onMouseEnter={() => setHoveredCategory(hoverKey)}
              onMouseLeave={() => setHoveredCategory(null)}
              onPointerDown={event => {
                // Pointer selection should not leave a second chip visually focused.
                event.currentTarget.blur()
              }}
              onClick={event => {
                onChange(selected
                  ? value.filter(item => String(item || '').trim().toLowerCase() !== normalizedName)
                  : [...value, name])
                // Remove the pointer-created focus state after selection.
                event.currentTarget.blur()
              }}
            >
              <span className="organizer-category-label">{name}</span>
              <span className="organizer-category-tooltip" role="tooltip" aria-hidden={!hovered}>
                {description || 'Δεν υπάρχει περιγραφή.'}
              </span>
              {selected && <span className="organizer-category-selected" aria-hidden="true">✓</span>}
            </button>
          )
        })}
      </div>
      {error && <small className="field-error">{error}</small>}
    </div>
  )
}

function ChevronDownIcon() {
  return (
    <svg className="toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m7 10 5 5 5-5" />
    </svg>
  )
}

function SortDirectionIcon({order}) {
  return (
    <svg className="toolbar-icon direction-icon" viewBox="0 0 24 24" aria-hidden="true">
      {order === 'asc' ? (
        <>
          <path d="M12 19V5" />
          <path d="m7 10 5-5 5 5" />
        </>
      ) : (
        <>
          <path d="M12 5v14" />
          <path d="m7 14 5 5 5-5" />
        </>
      )}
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
              key={option.value}
              className={`select-option ${option.value === value ? 'active' : ''}`}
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

export default function OrganizerEventsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const {pathname} = location
  const editEventFromNavigation = location.state?.event
  const [searchParams] = useSearchParams()
  const {profile, isAdmin, isOrganizer, organizerEvents, saveOrganizerEvent, deleteOrganizerEvent, cancelOrganizerEvent, showToast} = useApp()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_EVENT)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [categoryOptions, setCategoryOptions] = useState([])
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [showLocationPicker, setShowLocationPicker] = useState(false)
  const [locationLookup, setLocationLookup] = useState('idle')
  const [locationError, setLocationError] = useState('')
  const [locationLabel, setLocationLabel] = useState('')
  const lastLocationQuery = useRef('')
  const [formStep, setFormStep] = useState(0)
  const [draftEventId, setDraftEventId] = useState(null)
  const [submittingMode, setSubmittingMode] = useState(null)
  const [stepWarning, setStepWarning] = useState(null)
  const mediaInputRef = useRef(null)
  const [formDirty, setFormDirty] = useState(false)
  const [coreFormDirty, setCoreFormDirty] = useState(false)
  const [adminPage, setAdminPage] = useState(() => Math.max(1, Number(searchParams.get('page')) || 1))
  const [adminPageSize, setAdminPageSize] = useState(() => Number(searchParams.get('limit')) === 10 ? 10 : 5)
  const [adminStateFilter, setAdminStateFilter] = useState(() => searchParams.get('state') || 'all')
  const [adminEvents, setAdminEvents] = useState([])
  const [adminEventsLoading, setAdminEventsLoading] = useState(false)
  const [adminEventsError, setAdminEventsError] = useState('')
  const [completeEventsLoading, setCompleteEventsLoading] = useState(false)
  const [adminSortField, setAdminSortField] = useState(() => searchParams.get('field') || 'title')
  const [adminSortOrder, setAdminSortOrder] = useState(() => searchParams.get('order') === 'desc' ? 'desc' : 'asc')
  const [adminSearchDraft, setAdminSearchDraft] = useState(searchParams.get('title') || '')
  const [adminTitleSearch, setAdminTitleSearch] = useState(searchParams.get('title') || '')
  const organizerStatus = searchParams.get('status') || 'all'
  const organizerSort = searchParams.get('sort') || 'start'
  const organizerOrder = searchParams.get('order') === 'desc' ? 'desc' : 'asc'
  const organizerPage = Math.max(1, Number(searchParams.get('page')) || 1)
  const organizerPageSize = Number(searchParams.get('limit')) === 10 ? 10 : 5
  const organizerTitle = searchParams.get('title') || ''
  const organizerCity = searchParams.get('city') || ''
  const [organizerSearchDraft, setOrganizerSearchDraft] = useState(organizerTitle)
  const [organizerCityDraft, setOrganizerCityDraft] = useState(organizerCity)
  const [organizerList, setOrganizerList] = useState([])
  const [organizerLoading, setOrganizerLoading] = useState(false)
  const [organizerError, setOrganizerError] = useState('')
  const [organizerRefresh, setOrganizerRefresh] = useState(0)
  const canManageEvents = isOrganizer && !isAdmin
  const showOrganizerForm = canManageEvents && (pathname.endsWith('/new') || /\/organizer\/events\/\d+\/edit$/.test(pathname))
  const myEvents = useMemo(() => (
    isAdmin ? adminEvents : organizerList
  ), [adminEvents, isAdmin, organizerList])
  const hasNextAdminPage = isAdmin && adminEvents.length === adminPageSize
  const hasNextOrganizerPage = !isAdmin && organizerList.length === organizerPageSize
  const visibleEvents = myEvents
  const teaserLocalMedia = (form.media_files || []).find(media => media.is_teaser) || form.media_files?.[0]
  const teaserMediaIndex = (form.media_options || []).findIndex(option => option?.is_teaser)
  const storedPreviewMedia = teaserMediaIndex >= 0
    ? (form.original_media?.[teaserMediaIndex] || form.media?.[teaserMediaIndex])
    : (form.original_media?.find(media => media?.is_teaser) || form.original_media?.[0] || (form.media || []).find(Boolean))
  const previewMediaUrl = teaserLocalMedia?.preview || displayMediaUrl(storedPreviewMedia)
  const ticketTotal = (form.ticket_types || []).reduce((total, ticket) => total + (Number(ticket.quantity) || 0), 0)
  const ticketCapacity = Math.max(0, Number(form.capacity) || 0)
  const ticketFillPercent = ticketCapacity ? Math.min(100, Math.round((ticketTotal / ticketCapacity) * 100)) : 0
  const reviewIssues = getReviewIssues()

  useEffect(() => {
    if (!canManageEvents) return undefined
    let ignore = false
    fetchCategories().then(result => {
      if (ignore) return
      setCategoryOptions(result.categories || [])
    }).catch(() => {})
    return () => {
      ignore = true
    }
  }, [canManageEvents])

  useEffect(() => {
    if (!isAdmin) return undefined
    let ignore = false
    setAdminEventsLoading(true)
    setAdminEventsError('')
    fetchManagedEvents({
      isAdmin: true,
      state: adminStateFilter,
      title: adminTitleSearch,
      offset: (adminPage - 1) * adminPageSize,
      limit: adminPageSize,
      field: adminSortField,
      order: adminSortOrder,
    }).then(result => {
      if (ignore) return
      if (!result.events.length && adminPage > 1) {
        setAdminPage(current => Math.max(1, current - 1))
        return
      }
      setAdminEvents(result.events)
    }).catch(requestError => {
      if (!ignore) {
        setAdminEvents([])
        setAdminEventsError('Δεν ήταν δυνατή η φόρτωση των εκδηλώσεων.')
      }
    }).finally(() => {
      if (!ignore) setAdminEventsLoading(false)
    })
    return () => {
      ignore = true
    }
  }, [adminPage, adminPageSize, adminSortField, adminSortOrder, adminStateFilter, adminTitleSearch, isAdmin])

  useEffect(() => {
    if (isAdmin || !isOrganizer || showOrganizerForm) return undefined
    let ignore = false
    setOrganizerLoading(true)
    setOrganizerError('')
    const fields = {start: 'start', end: 'end', title: 'title', city: 'city'}
    fetchManagedEvents({
      isAdmin: false,
      state: organizerStatus,
      title: organizerTitle,
      city: organizerCity,
      offset: (organizerPage - 1) * organizerPageSize,
      limit: organizerPageSize,
      field: fields[organizerSort] || 'start',
      order: organizerOrder,
    }).then(result => {
      if (!ignore) {
        const sharedEvents = organizerEvents
        const canUseSharedFallback = organizerPage === 1 && organizerStatus === 'all' && !organizerTitle && !organizerCity && organizerSort === 'start'
        setOrganizerList(result.events.length || !canUseSharedFallback ? result.events : sharedEvents)
      }
    }).catch(() => {
      if (!ignore) {
        // The provider may already have a valid /events/my response. Keep it
        // visible if the paged request fails, instead of hiding known events.
        if (organizerEvents.length) {
          setOrganizerList(organizerEvents)
          setOrganizerError('')
        } else {
          setOrganizerList([])
          setOrganizerError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η φόρτωση των εκδηλώσεων.'))
        }
      }
    }).finally(() => {
      if (!ignore) setOrganizerLoading(false)
    })
    return () => { ignore = true }
  }, [isAdmin, isOrganizer, location.state, organizerCity, organizerOrder, organizerPage, organizerPageSize, organizerRefresh, organizerSort, organizerStatus, organizerTitle, organizerEvents, profile, showOrganizerForm])

  useEffect(() => {
    if (!isAdmin) return
    const title = searchParams.get('title') || ''
    setAdminSearchDraft(title)
    setAdminTitleSearch(title)
  }, [isAdmin, searchParams])

  useEffect(() => {
    if (isAdmin) return
    setOrganizerSearchDraft(organizerTitle)
    setOrganizerCityDraft(organizerCity)
  }, [isAdmin, organizerCity, organizerTitle])

  useEffect(() => {
    if (!canManageEvents) return
    if (pathname.endsWith('/new')) {
      setEditing(null)
      setFieldErrors({})
      setShowLocationPicker(false)
      setFormStep(0)
      setDraftEventId(null)
      setFormDirty(false)
      setCoreFormDirty(false)
      setForm({...EMPTY_EVENT, ticket_types: EMPTY_EVENT.ticket_types.map(ticket => ({...ticket}))})
      return
    }
    const match = pathname.match(/\/organizer\/events\/(\d+)\/edit$/)
    if (!match) return
    const localEvent = organizerEvents.find(item => String(item.id) === match[1])
    const applyEvent = event => {
      if (!event) return
      if (event.state !== 'draft') {
        showToast('Οι δημοσιευμένες εκδηλώσεις δεν μπορούν να επεξεργαστούν.', 'error')
        navigate('/organizer/events', {replace: true})
        return
      }
      setEditing(event.id)
      setFormDirty(false)
      setCoreFormDirty(false)
      setForm({
        ...EMPTY_EVENT,
        ...event,
        categories: categoryNames(event.categories),
        media: (event.medias || (event.media ? [event.media] : [])).map(media => typeof media === 'string' ? media : media.url).filter(Boolean),
        media_options: (event.medias || []).map(media => ({name: media.name || '', is_teaser: Boolean(media.is_teaser)})),
        media_files: [],
        ticket_types: event.ticket_types?.length ? event.ticket_types : EMPTY_EVENT.ticket_types.map(ticket => ({...ticket})),
        original_category_ids: (event.categories || []).map(category => category.id).filter(Boolean),
        original_ticket_ids: (event.ticket_types || []).map(ticket => ticket.id).filter(Boolean),
        original_tickets: (event.ticket_types || []).map(ticket => ({...ticket})),
        original_media_ids: (event.medias || []).map(media => media.id).filter(Boolean),
        original_media: (event.medias || []).map(media => ({id: media.id, url: media.url, name: media.name, type: media.type, is_teaser: media.is_teaser})),
        original_event_fields: {
          title: event.title,
          type: event.type,
          venue: event.venue,
          address: event.address,
          city: event.city,
          country: 'Greece',
          cord_latitude: event.cord_latitude,
          cord_longitude: event.cord_longitude,
          start_time: event.start_time,
          end_time: event.end_time,
          capacity: event.capacity,
          description: event.description,
        },
      })
      setShowLocationPicker(event.cord_latitude != null || event.cord_longitude != null)
    }
    let ignore = false
    const passedEvent = editEventFromNavigation && String(editEventFromNavigation.id) === match[1]
      ? editEventFromNavigation
      : null
    applyEvent(passedEvent || localEvent)
    if (passedEvent) return () => { ignore = true }
    fetchEventById(match[1]).then(result => {
      if (!ignore) applyEvent(result.event)
    }).catch(() => {})
    return () => { ignore = true }
  }, [canManageEvents, editEventFromNavigation, navigate, organizerEvents, pathname, showToast])

  if (!isOrganizer && !isAdmin) return <Navigate to="/login" replace />

  function changeAdminPageSize(nextSize) {
    setAdminPage(current => Math.floor(((current - 1) * adminPageSize) / nextSize) + 1)
    setAdminPageSize(nextSize)
  }

  function toggleAdminSortOrder() {
    setAdminPage(1)
    setAdminSortOrder(current => current === 'asc' ? 'desc' : 'asc')
  }

  function submitAdminSearch(event) {
    event.preventDefault()
    setAdminPage(1)
    setAdminTitleSearch(adminSearchDraft.trim())
  }

  function updateOrganizerParams(changes) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => {
      if (value === '' || value === 'all' || value == null) next.delete(key)
      else next.set(key, String(value))
    })
    navigate(`${pathname}?${next.toString()}`, {replace: true})
  }

  function submitOrganizerSearch(event) {
    event.preventDefault()
    updateOrganizerParams({
      title: organizerSearchDraft.trim(),
      city: organizerCityDraft.trim(),
      page: 1,
    })
  }

  function toggleOrganizerOrder() {
    updateOrganizerParams({order: organizerOrder === 'asc' ? 'desc' : 'asc', page: 1})
  }

  function changeOrganizerPageSize(size) {
    const currentIndex = (organizerPage - 1) * organizerPageSize
    updateOrganizerParams({limit: size, page: Math.floor(currentIndex / size) + 1})
  }

  function changeAdminStateFilter(value) {
    setAdminPage(1)
    setAdminStateFilter(value)
  }

  function changeAdminSortField(value) {
    setAdminPage(1)
    setAdminSortField(value)
  }

  function adminReturnPath() {
    const params = new URLSearchParams({
      page: String(adminPage),
      limit: String(adminPageSize),
      field: adminSortField,
      order: adminSortOrder,
    })
    if (adminStateFilter !== 'all') params.set('state', adminStateFilter)
    if (adminTitleSearch) params.set('title', adminTitleSearch)
    return `/admin/events?${params.toString()}`
  }

  async function completeFinishedEvents() {
    if (!isAdmin || completeEventsLoading) return
    setCompleteEventsLoading(true)
    try {
      const completedEvents = await completeEventsToBackend()
      const completedById = new Map(completedEvents.map(event => [Number(event.id), event]))
      setAdminEvents(previous => previous.map(event => {
        const completed = completedById.get(Number(event.id))
        return completed ? {...event, ...completed, state: 'completed'} : event
      }))
      showToast(completedEvents.length
        ? `Ολοκληρώθηκαν επιτυχώς ${completedEvents.length} ${completedEvents.length === 1 ? 'εκδήλωση' : 'εκδηλώσεις'}.`
        : 'Δεν υπάρχουν δημοσιευμένες εκδηλώσεις που έχουν ολοκληρωθεί.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Οι εκδηλώσεις δεν μπόρεσαν να ολοκληρωθούν.'), 'error')
    } finally {
      setCompleteEventsLoading(false)
    }
  }

  function edit(event) {
    setEditing(event.id)
    setForm({...event, country: 'Greece', categories: categoryNames(event.categories)})
  }

  function reset() {
    setEditing(null)
    setDraftEventId(null)
    setFieldErrors({})
    setShowLocationPicker(false)
    setLocationLookup('idle')
    setLocationError('')
    setLocationLabel('')
    lastLocationQuery.current = ''
    setFormStep(0)
    setFormDirty(false)
    setCoreFormDirty(false)
    setForm({...EMPTY_EVENT, ticket_types: []})
  }

  function update(key, value) {
    setFormDirty(true)
    if (CORE_EVENT_FIELDS.has(key)) setCoreFormDirty(true)
    setFormError('')
    setFieldErrors(previous => ({...previous, [key]: ''}))
    if (['address', 'city', 'country'].includes(key)) {
      lastLocationQuery.current = ''
      setLocationLookup('idle')
      setLocationError('')
      setLocationLabel('')
    }
    setForm(previous => ({
      ...previous,
      [key]: value,
      ...(key === 'address' || key === 'city' ? {cord_latitude: '', cord_longitude: ''} : {}),
    }))
  }

  function updateTicket(index, key, value) {
    setFormDirty(true)
    setFormError('')
    setFieldErrors(previous => ({...previous, tickets: ''}))
    setForm(previous => ({
      ...previous,
      ticket_types: previous.ticket_types.map((ticket, current) => {
        if (current !== index) return ticket
        const nextTicket = {...ticket, [key]: value}
        if (key === 'quantity' && Number(ticket.available) === Number(ticket.quantity)) {
          nextTicket.available = value
        }
        return nextTicket
      }),
    }))
  }

  function addLocalMedia(fileList) {
    const supportedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])
    const selectedFiles = Array.from(fileList || [])
    const files = selectedFiles.filter(file => supportedTypes.has(file.type) && file.size <= 10 * 1024 * 1024)
    if (files.length !== selectedFiles.length) {
      showToast('Υποστηρίζονται φωτογραφίες JPG, PNG και WEBP έως 10 MB.', 'error')
    }
    if (!files.length) return
    setFormDirty(true)
    setForm(previous => {
      const hasTeaser = (previous.media_options || []).some(option => option?.is_teaser) || (previous.media_files || []).some(media => media.is_teaser)
      return {
        ...previous,
        media_files: [...(previous.media_files || []), ...files.map((file, index) => ({
          file,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 32),
          is_teaser: !hasTeaser && index === 0,
          preview: URL.createObjectURL(file),
        }))],
      }
    })
  }

  function removeLocalMedia(index) {
    setFormDirty(true)
    setForm(previous => {
      const media = previous.media_files || []
      const removed = media[index]
      if (removed?.preview) URL.revokeObjectURL(removed.preview)
      return {...previous, media_files: media.filter((_, current) => current !== index)}
    })
  }

  function updateLocalMedia(index, key, value) {
    setFormDirty(true)
    setForm(previous => ({
      ...previous,
      media_files: (previous.media_files || []).map((media, current) => current === index
        ? {...media, [key]: value}
        : (key === 'is_teaser' && value ? {...media, is_teaser: false} : media)),
      media_options: key === 'is_teaser' && value
        ? (previous.media_options || []).map(option => ({...option, is_teaser: false}))
        : previous.media_options,
    }))
  }

  function updateMediaOption(index, key, value) {
    setFormDirty(true)
    setForm(previous => {
      const options = [...(previous.media_options || [])]
      options[index] = {...(options[index] || {}), [key]: value}
      return {
        ...previous,
        media_options: key === 'is_teaser' && value
          ? options.map((option, current) => ({...option, is_teaser: current === index}))
          : options,
        media_files: key === 'is_teaser' && value
          ? (previous.media_files || []).map(media => ({...media, is_teaser: false}))
          : previous.media_files,
      }
    })
  }

  function removeMedia(index) {
    setFormDirty(true)
    setForm(previous => {
      const removed = previous.original_media?.[index]
      return {
        ...previous,
        media: (previous.media || []).filter((_, current) => current !== index),
        media_options: (previous.media_options || []).filter((_, current) => current !== index),
        original_media: (previous.original_media || []).filter((_, current) => current !== index),
        original_media_ids: removed?.id
          ? (previous.original_media_ids || []).filter(id => Number(id) !== Number(removed.id))
          : previous.original_media_ids,
        removed_media: removed?.id ? [...(previous.removed_media || []), removed] : previous.removed_media,
      }
    })
  }

  function addTicket() {
    setFormDirty(true)
    setForm(previous => ({
      ...previous,
      ticket_types: [...previous.ticket_types, {id: Date.now(), name: '', price: 0, quantity: 1, available: 1}],
    }))
  }

  function removeTicket(index) {
    setFormDirty(true)
    setForm(previous => ({
      ...previous,
      ticket_types: previous.ticket_types.filter((_, current) => current !== index),
    }))
  }

  function getStepErrors(step) {
    const errors = {}
    if (form.cord_latitude && !validCoordinate(form.cord_latitude, 90, 7)) errors.cord_latitude = 'Χρησιμοποίησε έως 7 ψηφία συνολικά και τιμή από -90 έως 90.'
    if (form.cord_longitude && !validCoordinate(form.cord_longitude, 180, 8)) errors.cord_longitude = 'Χρησιμοποίησε έως 8 ψηφία συνολικά και τιμή από -180 έως 180.'
    if (step === 0) {
      if (!String(form.title || '').trim()) errors.title = 'Το πεδίο είναι απαραίτητο.'
      if (!String(form.type || '').trim()) errors.type = 'Το πεδίο είναι απαραίτητο.'
      if (!(form.categories || []).length) errors.categories = 'Επίλεξε τουλάχιστον μία κατηγορία.'
    }
    if (step === 1) {
      ;['venue', 'address', 'city', 'country', 'start_time'].forEach(key => {
        if (!String(form[key] || '').trim()) errors[key] = 'Το πεδίο είναι απαραίτητο.'
      })
      if (!form.end_time) errors.end_time = 'Το πεδίο είναι απαραίτητο.'
      if (form.start_time && form.end_time && new Date(form.end_time) <= new Date(form.start_time)) errors.end_time = 'Η λήξη πρέπει να είναι μετά την έναρξη.'
    }
    if (step === 2) {
      if (!Number.isFinite(Number(form.capacity)) || Number(form.capacity) < 1) errors.capacity = 'Η χωρητικότητα πρέπει να είναι μεγαλύτερη από μηδέν.'
      if ((form.ticket_types || []).some(ticket => !String(ticket.name || '').trim() || Number(ticket.quantity) < 1 || Number(ticket.price) < 0)) errors.tickets = errors.tickets || 'Συμπλήρωσε σωστά όλους τους τύπους εισιτηρίων.'
    }
    return errors
  }

  function getReviewIssues() {
    const issues = []
    const requiredFields = [
      ['title', 'Τίτλος'],
      ['type', 'Τύπος'],
      ['venue', 'Χώρος'],
      ['address', 'Διεύθυνση'],
      ['city', 'Πόλη'],
      ['country', 'Χώρα'],
      ['start_time', 'Έναρξη'],
      ['end_time', 'Λήξη'],
    ]
    requiredFields.forEach(([key, label]) => {
      if (!String(form[key] || '').trim()) issues.push(label)
    })
    if (form.start_time && form.end_time && new Date(form.end_time) <= new Date(form.start_time)) issues.push('Πρόγραμμα')
    if (form.cord_latitude && !validCoordinate(form.cord_latitude, 90, 7)) issues.push('Γεωγραφικό πλάτος')
    if (form.cord_longitude && !validCoordinate(form.cord_longitude, 180, 8)) issues.push('Γεωγραφικό μήκος')
    if (!(form.categories || []).length) issues.push('Κατηγορία')
    if (!Number.isFinite(Number(form.capacity)) || Number(form.capacity) < 1) issues.push('Χωρητικότητα')
    if (!(form.ticket_types || []).length || (form.ticket_types || []).some(ticket => (
      !String(ticket.name || '').trim() || Number(ticket.quantity) < 1 || Number(ticket.price) < 0
    ))) issues.push('Εισιτήρια')
    if ((form.ticket_types || []).length && ticketTotal !== Number(form.capacity)) issues.push('Σύνολο εισιτηρίων')
    return [...new Set(issues)]
  }

  function validateStep(step) {
    const errors = getStepErrors(step)
    setFieldErrors(errors)
    if (Object.keys(errors).length) {
      setFormError('Έλεγξε τα πεδία αυτού του βήματος.')
      return false
    }
    setFormError('')
    return true
  }

  function buildStepEvent() {
    return {
      ...form,
      state: 'draft',
      id: editing || draftEventId || Date.now(),
      owner_id: profile?.id,
      categories: categoryObjects(form.categories),
      capacity: Number(form.capacity),
      cord_latitude: form.cord_latitude === '' ? null : Number(form.cord_latitude),
      cord_longitude: form.cord_longitude === '' ? null : Number(form.cord_longitude),
      ticket_types: (form.ticket_types || []).map(ticket => ({
        ...ticket,
        id: ticket.id || Date.now(),
        price: Number(ticket.price),
        quantity: Number(ticket.quantity),
        available: Number(ticket.available ?? ticket.quantity),
      })),
    }
  }

  async function goToNextStep() {
    if (submittingMode) return
    setSubmittingMode('step')
    try {
      const nextEvent = buildStepEvent()
      const backendId = editing || draftEventId
      const saved = await saveEventToBackend(nextEvent, backendId, true, {
        updateCore: !backendId || coreFormDirty,
        syncCategories: formStep === 1,
        syncMedia: formStep === 2,
        syncTickets: formStep === 3,
      })
      if (!editing && !draftEventId && saved.id) setDraftEventId(saved.id)
      applySavedStep(saved)
      const nextStep = Math.min(FORM_STEPS.length - 1, formStep + 1)
      if (nextStep === 4 && saved.id) {
        const latest = await fetchEventById(saved.id)
        const latestEvent = latest.event
        setForm(previous => ({
          ...previous,
          ...latestEvent,
          id: latestEvent.id,
          categories: categoryNames(latestEvent.categories),
          media: (latestEvent.medias || []).map(media => typeof media === 'string' ? media : media.url).filter(Boolean),
          ticket_types: latestEvent.ticket_types || [],
          original_category_ids: (latestEvent.categories || []).map(category => category.id).filter(Boolean),
          original_ticket_ids: (latestEvent.ticket_types || []).map(ticket => ticket.id).filter(Boolean),
          original_tickets: (latestEvent.ticket_types || []).map(ticket => ({...ticket})),
          original_media: (latestEvent.medias || []).map(media => ({id: media.id, url: media.url, name: media.name, type: media.type, is_teaser: media.is_teaser})),
          original_media_ids: (latestEvent.medias || []).map(media => media.id).filter(Boolean),
        }))
      }
      setFormError('')
      setFieldErrors({})
      setFormStep(nextStep)
    } catch (requestError) {
      setFormError(apiErrorMessage(requestError, 'Το στάδιο δεν αποθηκεύτηκε.'))
    } finally {
      setSubmittingMode(null)
    }
  }

  function applySavedStep(saved) {
    if (!saved) return
    if (formStep === 0) setCoreFormDirty(false)
    if (formStep === 1) {
      const categoryIds = form.categories
        .map(name => categoryOptions.find(option => option.name === name)?.id)
        .filter(Boolean)
      setForm(previous => ({...previous, original_category_ids: categoryIds}))
    }
    if (formStep === 3 && saved.ticket_types) {
      setForm(previous => ({
        ...previous,
        ticket_types: saved.ticket_types,
        original_ticket_ids: saved.ticket_types.map(ticket => Number(ticket.id)).filter(Number.isInteger),
        original_tickets: saved.ticket_types.map(ticket => ({...ticket})),
      }))
    }
    if (formStep === 2 && saved.original_media) {
      ;(form.media_files || []).forEach(media => {
        if (media.preview) URL.revokeObjectURL(media.preview)
      })
      setForm(previous => ({
        ...previous,
        media: saved.original_media.map(media => media.url).filter(Boolean),
        media_options: saved.original_media.map(media => ({name: media.name || '', is_teaser: Boolean(media.is_teaser)})),
        media_files: [],
        original_media: saved.original_media,
        original_media_ids: saved.original_media.map(media => media.id).filter(Boolean),
        removed_media: [],
      }))
    }
  }

  async function goToPreviousStep() {
    if (submittingMode || formStep === 0) return
    setSubmittingMode('step')
    try {
      const currentEvent = buildStepEvent()
      const backendId = editing || draftEventId
      const saved = await saveEventToBackend(currentEvent, backendId, true, {
        updateCore: !backendId || coreFormDirty,
        syncCategories: formStep === 1,
        syncMedia: formStep === 2,
        syncTickets: formStep === 3,
      })
      if (!editing && !draftEventId && saved.id) setDraftEventId(saved.id)
      applySavedStep(saved)
      setFormError('')
      setFieldErrors({})
      setFormStep(current => Math.max(0, current - 1))
    } catch (requestError) {
      setFormError(apiErrorMessage(requestError, 'Το στάδιο δεν αποθηκεύτηκε.'))
    } finally {
      setSubmittingMode(null)
    }
  }

  function continueToStep() {
    if (!stepWarning) return
    setFormStep(stepWarning.target)
    setStepWarning(null)
    setFieldErrors({})
    setFormError('')
  }

  async function geocodeLocation(force = false) {
    const address = String(form.address || '').trim()
    const city = String(form.city || '').trim()
    const query = `${address}|${city}`.toLocaleLowerCase('el-GR')
    if (!address || !city || (!force && query === lastLocationQuery.current)) return
    lastLocationQuery.current = query
    setLocationLookup('loading')
    setLocationError('')
    setShowLocationPicker(true)
    try {
      const {data} = await api.get('/locations/geocode', {
        params: {address, city},
        timeout: 20000,
      })
      update('cord_latitude', sanitizeCoordinate(data.latitude, 7))
      update('cord_longitude', sanitizeCoordinate(data.longitude, 8))
      setLocationLabel(data.label || '')
      setLocationLookup(data.quality === 'exact' ? 'found' : 'closest')
    } catch (requestError) {
      lastLocationQuery.current = ''
      setLocationLookup(requestError?.response?.status === 404 ? 'not-found' : 'error')
      setLocationError(apiErrorMessage(requestError, 'Δεν ήταν δυνατή η αναζήτηση της διεύθυνσης.'))
    }
  }

  async function submit(event, requestedState = 'draft') {
    event.preventDefault()
    setFormError('')
    const errors = {}
    const requiredFields = ['title', 'type', 'venue', 'address', 'city', 'country', 'start_time', 'end_time']
    requiredFields.forEach(key => {
      if (!String(form[key] || '').trim()) errors[key] = 'Το πεδίο είναι απαραίτητο.'
    })
    if (!form.categories.length) errors.categories = 'Επίλεξε τουλάχιστον μία κατηγορία.'
    if (form.cord_latitude && !validCoordinate(form.cord_latitude, 90, 7)) errors.cord_latitude = 'Το γεωγραφικό πλάτος δεν είναι έγκυρο.'
    if (form.cord_longitude && !validCoordinate(form.cord_longitude, 180, 8)) errors.cord_longitude = 'Το γεωγραφικό μήκος δεν είναι έγκυρο.'
    const capacity = Number(form.capacity)
    if (!Number.isFinite(capacity) || capacity < 1) {
      errors.capacity = 'Η χωρητικότητα πρέπει να είναι μεγαλύτερη από μηδέν.'
    }
    if (form.start_time && form.end_time && new Date(form.end_time) <= new Date(form.start_time)) {
      errors.end_time = 'Η λήξη πρέπει να είναι μετά την έναρξη.'
    }
    if ((form.ticket_types || []).some(ticket => !String(ticket.name || '').trim() || Number(ticket.quantity) < 1 || Number(ticket.price) < 0)) {
      errors.tickets = errors.tickets || 'Συμπλήρωσε σωστά όλους τους τύπους εισιτηρίων.'
    }
    const ticketTotal = (form.ticket_types || []).reduce((total, ticket) => total + (Number(ticket.quantity) || 0), 0)
    if (!(form.ticket_types || []).length) {
      errors.tickets = 'Πρόσθεσε τουλάχιστον έναν τύπο εισιτηρίου πριν δημοσιεύσεις την εκδήλωση.'
    } else if (ticketTotal !== capacity) {
      errors.tickets = `Το σύνολο των εισιτηρίων (${ticketTotal}) πρέπει να είναι ίσο με τη χωρητικότητα (${capacity}).`
    }
    if (Object.keys(errors).length && requestedState === 'published') {
      setFieldErrors(errors)
      setFormError(errors.tickets || 'Για δημοσίευση πρέπει να συμπληρώσεις όλα τα απαραίτητα πεδία.')
      return
    }
    if (editing && !formDirty && requestedState === 'draft') {
      navigate('/organizer/events', {replace: true})
      showToast('Δεν υπήρχαν αλλαγές για αποθήκευση.')
      reset()
      return
    }

    // Drafts must still go through the API. The backend decides whether the
    // current event data is sufficient and its validation error is displayed below.
    setFieldErrors({})
    setSubmittingMode(requestedState)
    const backendId = editing || draftEventId
    const nextEvent = {
      ...form,
      state: 'draft',
      id: backendId || Date.now(),
      owner_id: profile?.id,
      categories: categoryObjects(form.categories),
      capacity,
      cord_latitude: form.cord_latitude === '' ? null : Number(form.cord_latitude),
      cord_longitude: form.cord_longitude === '' ? null : Number(form.cord_longitude),
      ticket_types: form.ticket_types.map(ticket => ({
        ...ticket,
        id: ticket.id || Date.now(),
        price: Number(ticket.price),
        quantity: Number(ticket.quantity),
        available: Number(ticket.available ?? ticket.quantity),
      })),
      bookings: form.bookings || [],
    }
    try {
      const savedDraft = await saveEventToBackend(nextEvent, backendId, requestedState === 'draft', {
        updateCore: !backendId,
        syncCategories: false,
        syncMedia: false,
        syncTickets: false,
      })
      const saved = requestedState === 'published'
        ? await publishEventToBackend(savedDraft.id)
        : savedDraft
      navigate(editing ? '/organizer/events' : '/organizer', {replace: true})
      saveOrganizerEvent({...nextEvent, ...saved, state: requestedState})
      showToast(requestedState === 'published' ? 'Η εκδήλωση δημοσιεύτηκε.' : (editing ? 'Η εκδήλωση ενημερώθηκε.' : 'Η εκδήλωση δημιουργήθηκε.'))
    } catch (requestError) {
      setFormError(apiErrorMessage(requestError, 'Η εκδήλωση δεν αποθηκεύτηκε.'))
      return
    } finally {
      setSubmittingMode(null)
    }
    reset()
  }

  async function cancelWithMessage(message) {
    if (!cancelTarget) return
    try {
      const cancelled = await cancelEventToBackend(cancelTarget.id, message)
      cancelOrganizerEvent(cancelTarget.id)
      setOrganizerList(previous => previous.map(event => event.id === cancelTarget.id ? {...event, ...cancelled, state: 'cancelled'} : event))
      setCancelTarget(null)
      showToast('Η εκδήλωση ακυρώθηκε και στάλθηκε ενημέρωση στους συμμετέχοντες.')
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Η εκδήλωση δεν μπορεί να ακυρωθεί.'), 'error')
    }
  }

  async function deleteEvent() {
    if (!deleteTarget || deleteLoading) return
    setDeleteLoading(true)
    try {
      await deleteEventFromBackend(deleteTarget.id)
      deleteOrganizerEvent(deleteTarget.id)
      setOrganizerRefresh(value => value + 1)
      showToast('Η εκδήλωση διαγράφηκε.')
      setDeleteTarget(null)
    } catch (requestError) {
      showToast(apiErrorMessage(requestError, 'Η εκδήλωση δεν μπορεί να διαγραφεί.'), 'error')
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className={`container page ${isAdmin ? 'admin-page admin-events-page' : ''}`}>
      <Breadcrumbs items={isAdmin ? [{label: 'Admin', to: '/admin'}, {label: 'Events overview'}] : [{label: 'Αρχική', to: '/'}, {label: 'Τα events μου'}]} />
      <PageBackLink to={isAdmin ? '/admin' : '/organizer'}>{isAdmin ? 'Πίσω στον πίνακα διαχείρισης' : 'Πίσω στην επισκόπηση'}</PageBackLink>
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">{isAdmin ? 'Διαχείριση' : 'Organizer'}</p>
          <h1 className="section-title">{isAdmin ? 'Προβολή όλων των εκδηλώσεων' : 'Διαχείριση εκδηλώσεων'}</h1>
          {isAdmin && (
            <p className="admin-page-intro">
              Παρακολούθησε όλες τις εκδηλώσεις και άνοιξε κάθε γραμμή στην πραγματική δημόσια σελίδα με admin mode.
            </p>
          )}
        </div>
        {isAdmin && (
          <button className="btn primary sm" type="button" onClick={completeFinishedEvents} disabled={completeEventsLoading}>
            {completeEventsLoading ? 'Ολοκλήρωση…' : 'Ολοκλήρωση εκδηλώσεων'}
          </button>
        )}
      </Reveal>
      {isAdmin && (
        <Reveal className="admin-list-tools">
          <AdminTabs />
          <div className="admin-event-toolbar">
            <AdminToolbarSelect className="admin-state-menu" value={adminStateFilter} options={EVENT_STATE_FILTERS} onChange={changeAdminStateFilter} />
            <div className="admin-toolbar-sort" aria-label="Ταξινόμηση εκδηλώσεων">
              <AdminToolbarSelect className="admin-sort-menu" value={adminSortField} options={EVENT_SORT_FIELDS} onChange={changeAdminSortField} />
              <button className={`admin-dir-toggle ${adminSortOrder}`} type="button" onClick={toggleAdminSortOrder} aria-label={adminSortOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}>
                <SortDirectionIcon order={adminSortOrder} />
              </button>
            </div>
            <PageSizeControl value={adminPageSize} onChange={changeAdminPageSize} />
          </div>
          <form className="admin-event-search" onSubmit={submitAdminSearch}>
            <label>
              <span>Αναζήτηση τίτλου</span>
              <input
                value={adminSearchDraft}
                onChange={event => setAdminSearchDraft(event.target.value)}
                placeholder="π.χ. Rock Wave"
              />
            </label>
            <button className="admin-event-search-button search-submit-button" type="submit">Αναζήτηση</button>
            <button
              className="admin-event-search-clear"
              type="button"
              disabled={!adminSearchDraft && !adminTitleSearch}
              onClick={() => {
                setAdminSearchDraft('')
                setAdminTitleSearch('')
              }}
            >
              Καθαρισμός
            </button>
          </form>
        </Reveal>
      )}
      {!isAdmin && !showOrganizerForm && (
        <Reveal className="admin-list-tools organizer-list-tools">
          <div className="admin-event-toolbar">
            <AdminToolbarSelect className="admin-state-menu" value={organizerStatus} options={ORGANIZER_STATE_FILTERS} onChange={value => updateOrganizerParams({status: value, page: 1})} />
            <div className="admin-toolbar-sort" aria-label="Ταξινόμηση εκδηλώσεων">
              <AdminToolbarSelect className="admin-sort-menu" value={organizerSort} options={ORGANIZER_SORT_FIELDS} onChange={value => updateOrganizerParams({sort: value, page: 1})} />
              <button className={`admin-dir-toggle ${organizerOrder}`} type="button" onClick={toggleOrganizerOrder} aria-label={organizerOrder === 'asc' ? 'Αύξουσα ταξινόμηση' : 'Φθίνουσα ταξινόμηση'}><SortDirectionIcon order={organizerOrder} /></button>
            </div>
            <PageSizeControl value={organizerPageSize} onChange={changeOrganizerPageSize} />
          </div>
          <form className="admin-event-search organizer-event-search" onSubmit={submitOrganizerSearch}>
            <label><span>Αναζήτηση τίτλου</span><input name="title" value={organizerSearchDraft} onChange={event => setOrganizerSearchDraft(event.target.value)} placeholder="π.χ. Rock Wave" /></label>
            <label><span>Πόλη</span><input name="city" value={organizerCityDraft} onChange={event => setOrganizerCityDraft(event.target.value)} placeholder="π.χ. Αθήνα" /></label>
            <button className="admin-event-search-button search-submit-button" type="submit">Αναζήτηση</button>
            <button className="admin-event-search-clear" type="button" disabled={!organizerSearchDraft && !organizerCityDraft} onClick={() => { setOrganizerSearchDraft(''); setOrganizerCityDraft(''); updateOrganizerParams({title: '', city: '', page: 1}) }}>Καθαρισμός</button>
          </form>
        </Reveal>
      )}

      <section className={`section organizer-layout ${isAdmin ? 'admin-readonly' : ''} ${showOrganizerForm ? 'organizer-form-layout' : 'organizer-list-layout'}`}>
        {showOrganizerForm && (
          <Reveal className="manager-panel">
            <div className="organizer-form-header">
              <div>
                <p className="eyebrow">{editing ? 'ΕΠΕΞΕΡΓΑΣΙΑ' : 'ΝΕΑ ΕΚΔΗΛΩΣΗ'}</p>
                <h2>{editing ? 'Επεξεργασία εκδήλωσης' : 'Δημιούργησε την εκδήλωσή σου'}</h2>
                <p>Συμπλήρωσε τα βασικά στοιχεία, την τοποθεσία και τα εισιτήρια σε ένα καθαρό workflow.</p>
              </div>
            </div>
            <ol className="organizer-stepper" aria-label="Πρόοδος δημιουργίας εκδήλωσης">
              {FORM_STEPS.map((step, index) => (
                <li className={`${index === formStep ? 'active' : ''} ${index < formStep ? 'complete' : ''}`} key={step.label}>
                  <button type="button" disabled aria-label={`Βήμα ${index + 1}: ${step.label}`}>
                    <span>{index < formStep ? '✓' : index + 1}</span>
                    <strong>{step.label}</strong>
                  </button>
                  {index < FORM_STEPS.length - 1 && (
                    <button
                      className="organizer-step-arrow"
                      type="button"
                      disabled
                      aria-label="Η μετάβαση γίνεται από το κουμπί Συνέχεια"
                    >
                      <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M1 12h91" />
                        <path d="m84 5 7 7-7 7" />
                      </svg>
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <div className="organizer-step-heading">
              <p className="eyebrow">ΒΗΜΑ {formStep + 1} ΑΠΟ {FORM_STEPS.length}</p>
              <h3>{FORM_STEPS[formStep].title}</h3>
              <p>{FORM_STEPS[formStep].caption}</p>
            </div>
            <form className="organizer-event-form" onSubmit={event => submit(event, 'draft')} noValidate>
              <div className={`organizer-form-columns form-step-${formStep}`}>
                <div>
                  <FormSection visible={formStep === 0} id="event-basics" eyebrow="01, ΠΕΡΙΓΡΑΦΗ" title="Βασικά στοιχεία">
                    <FormField name="title" required error={fieldErrors.title}>
                      <input value={form.title} onChange={event => update('title', event.target.value)} placeholder="π.χ. Rock Wave Summer Fest" aria-invalid={Boolean(fieldErrors.title)} />
                    </FormField>
                    <FormField name="description">
                      <textarea value={form.description} onChange={event => update('description', event.target.value)} placeholder="Πες στους επισκέπτες τι κάνει αυτή την εκδήλωση ξεχωριστή." />
                    </FormField>
                  </FormSection>

                  <FormSection visible={formStep === 1} id="event-categories" eyebrow="01, ΚΑΤΗΓΟΡΙΕΣ" title="Κατηγορίες εκδήλωσης">
                    <FormField name="type" required error={fieldErrors.type}>
                      <input
                        value={form.type}
                        onChange={event => update('type', event.target.value)}
                        placeholder="π.χ. Concert"
                        maxLength={32}
                        aria-invalid={Boolean(fieldErrors.type)}
                      />
                    </FormField>
                    <FormField name="categories" required error={fieldErrors.categories}>
                      <CategoryChipSelect options={categoryOptions} value={form.categories} onChange={value => update('categories', value)} error={fieldErrors.categories} />
                    </FormField>
                  </FormSection>

                  <FormSection visible={formStep === 0} id="event-location" eyebrow="02, ΤΟΠΟΘΕΣΙΑ" title="Πού θα γίνει;"><div className="form-grid">
                      <FormField name="venue" required error={fieldErrors.venue}><input value={form.venue} onChange={event => update('venue', event.target.value)} placeholder="π.χ. OAKA Stadium" /></FormField>
                      <FormField name="city" required error={fieldErrors.city}><input value={form.city} onChange={event => update('city', event.target.value)} placeholder="π.χ. Αθήνα" /></FormField>
                    </div>
                    <FormField name="address" required error={fieldErrors.address}>
                      <input
                        value={form.address}
                        onChange={event => update('address', event.target.value)}
                        onBlur={() => geocodeLocation()}
                        onKeyDown={event => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            geocodeLocation()
                          }
                        }}
                        placeholder="π.χ. Λεωφ. Κηφισίας 37"
                      />
                    </FormField>
                    <FormField name="country" required error={fieldErrors.country}><input value="Greece" readOnly aria-readonly="true" /></FormField>
                    <LocationPicker
                      open={showLocationPicker}
                      onToggle={() => setShowLocationPicker(current => !current)}
                      address={form.address}
                      city={form.city}
                      latitude={form.cord_latitude}
                      longitude={form.cord_longitude}
                      onSearch={() => geocodeLocation(true)}
                      loading={locationLookup === 'loading'}
                      lookupState={locationLookup}
                      locationError={locationError}
                      locationLabel={locationLabel}
                      latitudeError={fieldErrors.cord_latitude}
                      longitudeError={fieldErrors.cord_longitude}
                      onCoordinateChange={update}
                    />
                  </FormSection>

                  <FormSection visible={formStep === 2} id="event-media-preview" eyebrow="01, ΠΡΟΕΠΙΣΚΟΠΗΣΗ" title="Η εικόνα της εκδήλωσης">
                    <div className="organizer-media-preview">
                      {previewMediaUrl ? (
                        <img src={previewMediaUrl} alt="Προεπισκόπηση εκδήλωσης" />
                      ) : (
                        <div className="organizer-media-empty">
                          <span className="organizer-media-empty-icon" aria-hidden="true">▧</span>
                          <strong>Η φωτογραφία σου θα εμφανιστεί εδώ</strong>
                          <p>Πρόσθεσε ένα URL φωτογραφίας από το πεδίο δεξιά για να δεις την προεπισκόπηση της εκδήλωσης.</p>
                        </div>
                      )}
                    </div>
                  </FormSection>
                </div>

                <div>
                  <FormSection visible={formStep === 0} id="event-schedule" eyebrow="03, ΠΡΟΓΡΑΜΜΑ" title="Πότε θα γίνει;"><div className="form-grid">
                      <FormField name="start_time" required error={fieldErrors.start_time}>
                        <DateTimePicker value={form.start_time} onChange={value => update('start_time', value)} label="Ημερομηνία και ώρα έναρξης" />
                        <small className="organizer-date-preview">{formatFormDate(form.start_time)}</small>
                      </FormField>
                      <FormField name="end_time" required error={fieldErrors.end_time}>
                        <DateTimePicker value={form.end_time} min={form.start_time} onChange={value => update('end_time', value)} label="Ημερομηνία και ώρα λήξης" />
                        <small className="organizer-date-preview">{formatFormDate(form.end_time)}</small>
                      </FormField>
                    </div>
                    <FormField name="capacity" required error={fieldErrors.capacity}><input type="number" min="1" value={form.capacity} onChange={event => update('capacity', event.target.value)} /></FormField>
                  </FormSection>

                  <FormSection visible={formStep === 2} id="event-media" eyebrow="01, ΕΙΚΟΝΑ" title="Φωτογραφίες">
                    <p className="organizer-section-note">Πρόσθεσε φωτογραφίες από τη συσκευή σου.</p>
                    <div
                      className="organizer-media-dropzone"
                      onDragOver={event => event.preventDefault()}
                      onDrop={event => {
                        event.preventDefault()
                        addLocalMedia(event.dataTransfer.files)
                      }}
                      onClick={() => mediaInputRef.current?.click()}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') mediaInputRef.current?.click()
                      }}
                      role="button"
                      tabIndex="0"
                    >
                      <strong>Σύρε τις φωτογραφίες εδώ</strong>
                      <span>ή επίλεξε τοπικά αρχεία</span>
                      <input ref={mediaInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={event => { addLocalMedia(event.target.files); event.target.value = '' }} />
                    </div>
                    {(form.media_files || []).map((media, index) => (
                      <div className="organizer-local-media-row" key={media.preview || media.file?.name || `local-media-${index}`}>
                        <img src={media.preview} alt="" />
                        <div className="organizer-local-media-fields">
                          <span>Τοπικό αρχείο: {media.file.name}</span>
                          <input maxLength="32" value={media.name || ''} onChange={event => updateLocalMedia(index, 'name', event.target.value)} placeholder="Όνομα φωτογραφίας" aria-label="Όνομα φωτογραφίας" />
                        </div>
                        <label className="organizer-media-teaser"><input type="checkbox" checked={Boolean(media.is_teaser)} onChange={event => updateLocalMedia(index, 'is_teaser', event.target.checked)} /> Κύρια</label>
                        <button className="icon-btn" type="button" onClick={() => removeLocalMedia(index)} aria-label="Αφαίρεση τοπικής φωτογραφίας">×</button>
                      </div>
                    ))}
                    <div className="organizer-media-list">
                      {(form.media || []).map((url, index) => (
                        <div className="organizer-media-row" key={`${url}-${index}`}>
                          <div className="organizer-media-thumb">
                            {displayMediaUrl(url) ? <img src={displayMediaUrl(url)} alt="" loading="lazy" /> : <span aria-hidden="true">▧</span>}
                          </div>
                          <input value={url} readOnly={String(url).startsWith('/uploads/')} onChange={event => update('media', form.media.map((item, current) => current === index ? event.target.value : item))} placeholder="https://..." aria-label="Διεύθυνση φωτογραφίας" />
                          <input maxLength="32" value={form.media_options?.[index]?.name || ''} onChange={event => updateMediaOption(index, 'name', event.target.value)} placeholder="Όνομα (προαιρετικό)" aria-label="Όνομα φωτογραφίας" />
                          <label className="organizer-media-teaser"><input type="checkbox" checked={Boolean(form.media_options?.[index]?.is_teaser)} onChange={event => updateMediaOption(index, 'is_teaser', event.target.checked)} /> Κύρια</label>
                          <button className="icon-btn" type="button" onClick={() => removeMedia(index)} aria-label="Αφαίρεση φωτογραφίας">×</button>
                        </div>
                      ))}
                    </div>
                  </FormSection>

                  <FormSection visible={formStep === 3} id="event-tickets" eyebrow="01, ΠΩΛΗΣΕΙΣ" title="Τύποι εισιτηρίων">
                    <div className="ticket-editor organizer-ticket-editor">
                      <div className="organizer-ticket-head"><span>Όνομα</span><span>Τιμή (€)</span><span>Ποσότητα</span><span /></div>
                      {form.ticket_types.map((ticket, index) => (
                        <div className="ticket-edit-row" key={ticket.id || index}>
                          <input aria-label="Όνομα εισιτηρίου" placeholder="π.χ. Γενική είσοδος" value={ticket.name} onChange={event => updateTicket(index, 'name', event.target.value)} />
                          <input aria-label="Τιμή εισιτηρίου" type="number" min="0" step="0.01" placeholder="45.00" value={ticket.price} onChange={event => updateTicket(index, 'price', event.target.value)} />
                          <input aria-label="Ποσότητα εισιτηρίων" type="number" min="1" placeholder="100" value={ticket.quantity} onChange={event => updateTicket(index, 'quantity', event.target.value)} />
                          <textarea className="ticket-description" aria-label="Περιγραφή εισιτηρίου" placeholder="Περιγραφή εισιτηρίου (προαιρετικό)" value={ticket.description || ''} onChange={event => updateTicket(index, 'description', event.target.value)} />
                          <button
                            className="icon-btn"
                            type="button"
                            onClick={event => {
                              event.preventDefault()
                              event.stopPropagation()
                              removeTicket(index)
                            }}
                            aria-label="Αφαίρεση τύπου εισιτηρίου"
                          >×</button>
                        </div>
                      ))}
                      {fieldErrors.tickets && <small className="field-error">{fieldErrors.tickets}</small>}
                      <button className="organizer-add-link" type="button" onClick={addTicket}>+ Προσθήκη τύπου εισιτηρίου</button>
                    </div>
                  </FormSection>
                </div>
              </div>
              {formStep === 4 && (
                <section className="organizer-review-step">
                  <div className="organizer-review-summary">
                    <div><span>Τίτλος</span><strong>{form.title || 'Δεν έχει συμπληρωθεί'}</strong></div>
                    <div><span>Κατηγορία</span><strong>{form.categories?.join(', ') || 'Δεν έχει επιλεγεί'}</strong></div>
                    <div><span>Τόπος</span><strong>{[form.venue, form.city].filter(Boolean).join(', ') || 'Δεν έχει συμπληρωθεί'}</strong></div>
                    <div><span>Πρόγραμμα</span><strong>{formatFormDate(form.start_time)}, {formatFormDate(form.end_time)}</strong></div>
                    <div><span>Χωρητικότητα</span><strong>{ticketCapacity.toLocaleString('el-GR')} θέσεις</strong></div>
                    <div><span>Εισιτήρια</span><strong>{ticketTotal.toLocaleString('el-GR')} θέσεις, {form.ticket_types?.length || 0} τύποι</strong></div>
                  </div>
                  <div className={`organizer-review-check ${reviewIssues.length ? 'has-issues' : 'is-valid'}`} role="status">
                    <span className="organizer-review-check-dot" aria-hidden="true" />
                    {reviewIssues.length
                      ? <><strong>Χρειάζονται έλεγχο:</strong> <span>{reviewIssues.join(', ')}</span></>
                      : <span>Όλα τα απαραίτητα στοιχεία είναι συμπληρωμένα.</span>}
                  </div>
                  <div className="organizer-ticket-capacity" aria-label={`Πληρότητα εισιτηρίων ${ticketFillPercent}%`}>
                    <div className="organizer-ticket-capacity-head">
                      <span>Πληρότητα εισιτηρίων</span>
                      <strong>{ticketFillPercent}%</strong>
                    </div>
                    <div className="organizer-ticket-capacity-track"><span style={{width: `${ticketFillPercent}%`}} /></div>
                    <small>{ticketTotal.toLocaleString('el-GR')} από {ticketCapacity.toLocaleString('el-GR')} διαθέσιμες θέσεις</small>
                  </div>
                  <p className="organizer-review-note">Η δημοσίευση θα κάνει την εκδήλωση ορατή στους επισκέπτες. Μπορείς να την αποθηκεύσεις ως πρόχειρη και να επιστρέψεις αργότερα.</p>
                </section>
              )}
              {formError && <p className="form-error organizer-form-error">{formError}</p>}
              <div className="organizer-form-actions">
                {formStep > 0 && <button className="btn ghost" type="button" onClick={goToPreviousStep} disabled={Boolean(submittingMode)}>{submittingMode === 'step' ? 'Αποθήκευση…' : 'Πίσω'}</button>}
                {formStep < FORM_STEPS.length - 1 && <button className="btn primary" type="button" onClick={goToNextStep}>Συνέχεια</button>}
                {formStep === FORM_STEPS.length - 1 && <>
                  <button className="btn ghost" type="submit" disabled={Boolean(submittingMode)}>{submittingMode === 'draft' ? 'Αποθήκευση…' : 'Αποθήκευση προχείρου'}</button>
                  <button className="btn primary" type="button" onClick={event => submit(event, 'published')} disabled={Boolean(submittingMode)}>{submittingMode === 'published' ? 'Δημοσίευση…' : 'Δημοσίευση εκδήλωσης'}</button>
                </>}
              </div>
            </form>
          </Reveal>
        )}

        <div className="manager-list">
          {!isAdmin && !showOrganizerForm && organizerLoading && (
            <div className="organizer-skeleton-list" aria-label="Φορτώνονται οι εκδηλώσεις">
              {[1, 2, 3, 4, 5].map(item => <div className="skeleton organizer-skeleton-row" key={item} />)}
            </div>
          )}
          {!isAdmin && !showOrganizerForm && !organizerLoading && organizerError && (
            <Reveal className="empty compact-empty"><span className="empty-mark">!</span><h3>Δεν φορτώθηκαν οι εκδηλώσεις</h3><p>{organizerError}</p></Reveal>
          )}
          {!isAdmin && !showOrganizerForm && !organizerLoading && !organizerError && !visibleEvents.length && (
            <Reveal className="empty compact-empty"><span className="empty-mark">⌕</span><h3>Δεν έχεις εκδηλώσεις ακόμα</h3><p>{organizerTitle ? 'Δεν βρέθηκαν εκδηλώσεις με αυτόν τον τίτλο.' : 'Δημιούργησε την πρώτη σου εκδήλωση για να ξεκινήσεις.'}</p>{!organizerTitle && <Link className="btn primary sm" to="/organizer/events/new">Νέα εκδήλωση</Link>}</Reveal>
          )}
          {isAdmin && adminEventsLoading && (
            <Reveal className="empty compact-empty">
              <span className="empty-mark">…</span>
              <h3>Φορτώνονται οι εκδηλώσεις</h3>
              <p>Περίμενε λίγο για τα αποτελέσματα.</p>
            </Reveal>
          )}
          {isAdmin && !adminEventsLoading && adminEventsError && (
            <Reveal className="empty compact-empty">
              <span className="empty-mark">!</span>
              <h3>Δεν φορτώθηκαν οι εκδηλώσεις</h3>
              <p>{adminEventsError}</p>
            </Reveal>
          )}
          {isAdmin && !adminEventsLoading && !adminEventsError && !visibleEvents.length && (
            <Reveal className="empty compact-empty">
              <span className="empty-mark">⌕</span>
              <h3>Δεν βρέθηκαν εκδηλώσεις</h3>
              <p>{adminTitleSearch ? 'Δεν βρέθηκε εκδήλωση.' : 'Δεν υπάρχουν εκδηλώσεις με αυτά τα φίλτρα.'}</p>
            </Reveal>
          )}
          {!organizerLoading && !organizerError && visibleEvents.map(event => {
            if (isAdmin) {
              return (
                <Reveal className="admin-event-row-wrap" key={event.id}>
                  <div className="manager-event admin-event-row admin-event-click-row">
                    <div>
                      <h3><StatusMarker state={event.state} />{event.title}</h3>
                      <p>{event.city}, {formatDate(event.start_time)} - {formatDate(event.end_time)}</p>
                    </div>
                    <button className="admin-event-chevron admin-action-chevron" type="button" onClick={() => navigate(`/event/${event.id}?admin=1`, {state: {from: adminReturnPath()}})} aria-label="Αναλυτικές πληροφορίες">
                      ›
                      <span className="admin-chevron-tooltip" role="tooltip">Αναλυτικές πληροφορίες</span>
                    </button>
                  </div>
                </Reveal>
              )
            }
            return (
              <Reveal className="manager-event organizer-event-index-row" key={event.id}>
                <div className="organizer-event-index-link">
                  <div>
                    <h3><StatusMarker state={event.state} />{event.title}</h3>
                    <p>{[formatDate(event.start_time), formatDate(event.end_time), event.city].filter(Boolean).join(', ') || 'Λεπτομέρειες μη διαθέσιμες'}</p>
                  </div>
                </div>
                <button
                  className="admin-event-chevron organizer-event-index-chevron"
                  type="button"
                  onClick={() => navigate(`/organizer/events/${event.id}`, {state: {from: `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`}})}
                  aria-label={`Αναλυτικές πληροφορίες για ${event.title}`}
                >
                  ›
                  <span className="admin-chevron-tooltip" role="tooltip">Αναλυτικές πληροφορίες</span>
                </button>
                {!['cancelled', 'completed'].includes(event.state) && (
                  <button className="organizer-event-delete" type="button" onClick={() => setDeleteTarget(event)} aria-label={`Διαγραφή ${event.title}`}>
                    <DeleteIcon />
                    <span role="tooltip">Διαγραφή εκδήλωσης</span>
                  </button>
                )}
              </Reveal>
            )
          })}
        </div>
        {!showOrganizerForm && (
          <EventPagination
            page={isAdmin ? adminPage : organizerPage}
            hasNext={isAdmin ? hasNextAdminPage : hasNextOrganizerPage}
            onPrevious={() => isAdmin ? setAdminPage(current => Math.max(1, current - 1)) : updateOrganizerParams({page: Math.max(1, organizerPage - 1)})}
            onNext={() => isAdmin ? setAdminPage(current => current + 1) : updateOrganizerParams({page: organizerPage + 1})}
            onPage={nextPage => isAdmin ? setAdminPage(nextPage) : updateOrganizerParams({page: nextPage})}
          />
        )}
      </section>
      {stepWarning && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setStepWarning(null) }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="step-warning-title">
            <p className="eyebrow">Ημιτελές βήμα</p>
            <h2 id="step-warning-title">Δεν έχουν συμπληρωθεί όλα τα πεδία</h2>
            <p>Μπορείς να συνεχίσεις στο επόμενο βήμα, όμως η εκδήλωση θα μπορεί να αποθηκευτεί μόνο ως πρόχειρη μέχρι να συμπληρωθούν τα απαραίτητα στοιχεία.</p>
            <div className="modal-actions">
              <button className="btn ghost sm" type="button" onClick={() => setStepWarning(null)}>Επιστροφή</button>
              <button className="btn primary sm" type="button" onClick={continueToStep}>Συνέχεια ως πρόχειρη</button>
            </div>
          </section>
        </div>
      )}
      <CancelNotifyModal event={cancelTarget} onClose={() => setCancelTarget(null)} onConfirm={cancelWithMessage} />
      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !deleteLoading) setDeleteTarget(null) }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-event-title">
            <p className="eyebrow">Διαγραφή εκδήλωσης</p>
            <h2 id="delete-event-title">Διαγραφή εκδήλωσης;</h2>
            <p>Είσαι σίγουρος ότι θέλεις να διαγράψεις την εκδήλωση «{deleteTarget.title}»; Δημοσιευμένη εκδήλωση διαγράφεται μόνο όταν δεν έχει κρατήσεις και η ενέργεια δεν μπορεί να αναιρεθεί.</p>
            <div className="modal-actions">
              <button className="btn ghost sm" type="button" onClick={() => setDeleteTarget(null)} disabled={deleteLoading}>Ακύρωση</button>
              <button className="btn danger sm" type="button" onClick={deleteEvent} disabled={deleteLoading}>{deleteLoading ? 'Διαγράφεται…' : 'Διαγραφή'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
