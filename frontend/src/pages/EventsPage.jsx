import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import EventGrid from '../components/EventGrid'
import PageBackLink from '../components/PageBackLink'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { fetchCategories, fetchEventList } from '../lib/data'
import { useI18n } from '../lib/i18n'
import { apiErrorMessage } from '../lib/utils'

const PAGE_SIZE = 6
const DEFAULT_MAX_PRICE = 500

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
}

function GridIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
}

function ListIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h1M3 12h1M3 18h1" /></svg>
}

function TuneIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
}

function CalendarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></svg>
}

function ChevronIcon({direction = 'right'}) {
  return <svg className={direction} viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
}

function parseNumber(value, fallback) {
  if (value == null || value === '') return fallback
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function parseFilters(searchParams) {
  const categories = searchParams.getAll('category').filter(Boolean)
  return {
    q: searchParams.get('q') || '',
    title: searchParams.get('title') || '',
    description: searchParams.get('description') || '',
    searchCity: searchParams.get('city') || '',
    category: categories[0] || 'all',
    categories,
    city: 'all',
    minPrice: Math.max(0, parseNumber(searchParams.get('min'), 0)),
    maxPrice: Math.min(DEFAULT_MAX_PRICE, Math.max(5, parseNumber(searchParams.get('max'), DEFAULT_MAX_PRICE))),
    startDate: searchParams.get('start') || '',
    endDate: searchParams.get('end') || '',
  }
}

function searchInputValue(filters) {
  return filters.title || filters.q || ''
}

function isoDate(date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function paginationItems(page, totalPages) {
  if (totalPages <= 7) return Array.from({length: totalPages}, (_, index) => index + 1)
  const candidates = new Set([1, totalPages, page - 1, page, page + 1])
  const numbers = [...candidates].filter(value => value > 0 && value <= totalPages).sort((a, b) => a - b)
  return numbers.flatMap((value, index) => (!index || value === numbers[index - 1] + 1 ? [value] : [`gap-${value}`, value]))
}

function calendarDays(month) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())
  return Array.from({length: 42}, (_, index) => addDays(start, index))
}

function sameDay(left, right) {
  return Boolean(left && right) && isoDate(left) === isoDate(right)
}

function CatalogCalendar({month, startDate, endDate, activeField, language, onMonthChange, onSelect}) {
  const start = startDate ? new Date(`${startDate}T12:00:00`) : null
  const end = endDate ? new Date(`${endDate}T12:00:00`) : null
  const weekdays = language === 'en' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['Κ', 'Δ', 'Τ', 'Τ', 'Π', 'Π', 'Σ']
  const monthLabel = new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'el-GR', {month: 'long', year: 'numeric'}).format(month)

  return (
    <div className="catalog-calendar" role="dialog" aria-label={language === 'en' ? 'Choose date' : 'Επιλογή ημερομηνίας'}>
      <header>
        <button type="button" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label={language === 'en' ? 'Previous month' : 'Προηγούμενος μήνας'}><ChevronIcon direction="left" /></button>
        <strong>{monthLabel}</strong>
        <button type="button" onClick={() => onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label={language === 'en' ? 'Next month' : 'Επόμενος μήνας'}><ChevronIcon /></button>
      </header>
      <div className="catalog-calendar-weekdays" aria-hidden="true">{weekdays.map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="catalog-calendar-days">
        {calendarDays(month).map(day => {
          const dayIso = isoDate(day)
          const isOutside = day.getMonth() !== month.getMonth()
          const isStart = sameDay(day, start)
          const isEnd = sameDay(day, end)
          const inRange = start && end && day > start && day < end
          const beforeStart = activeField === 'end' && startDate && dayIso < startDate
          return <button className={`${isOutside ? 'outside' : ''} ${isStart ? 'range-start' : ''} ${isEnd ? 'range-end' : ''} ${inRange ? 'in-range' : ''} ${beforeStart ? 'before-start' : ''}`} type="button" key={dayIso} onClick={() => onSelect(dayIso)} disabled={beforeStart} aria-label={new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'el-GR', {dateStyle: 'long'}).format(day)} aria-pressed={activeField === 'start' ? isStart : isEnd}>{day.getDate()}</button>
        })}
      </div>
    </div>
  )
}

function FilterSelect({label, value, options, onChange}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const selected = options.find(option => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const close = event => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className={`catalog-select ${open ? 'open' : ''}`} ref={rootRef}>
      <span>{label}</span>
      <button className="catalog-select-trigger" type="button" onClick={() => setOpen(current => !current)} aria-haspopup="listbox" aria-expanded={open}>
        <strong>{selected.label}</strong><i aria-hidden="true">⌄</i>
      </button>
      {open && <div className="catalog-select-menu" role="listbox">
        {options.map(option => <button className={option.value === value ? 'active' : ''} type="button" role="option" aria-selected={option.value === value} value={option.value} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}><span>{option.label}</span>{option.value === value && <b aria-hidden="true">✓</b>}</button>)}
      </div>}
    </div>
  )
}

function AdvancedFilters({filters, language, onApply, onClose}) {
  const [draft, setDraft] = useState(() => ({minPrice: filters.minPrice, maxPrice: filters.maxPrice, startDate: filters.startDate, endDate: filters.endDate}))
  const [activeDateField, setActiveDateField] = useState(null)
  const [calendarMonth, setCalendarMonth] = useState(new Date())
  const dateFilterRef = useRef(null)

  useEffect(() => {
    setDraft({minPrice: filters.minPrice, maxPrice: filters.maxPrice, startDate: filters.startDate, endDate: filters.endDate})
  }, [filters.endDate, filters.maxPrice, filters.minPrice, filters.startDate])

  const dirty = draft.minPrice !== filters.minPrice || draft.maxPrice !== filters.maxPrice || draft.startDate !== filters.startDate || draft.endDate !== filters.endDate

  useEffect(() => {
    if (!activeDateField) return undefined
    const closeCalendar = event => {
      if (!dateFilterRef.current?.contains(event.target)) setActiveDateField(null)
    }
    document.addEventListener('pointerdown', closeCalendar)
    return () => document.removeEventListener('pointerdown', closeCalendar)
  }, [activeDateField])

  function applyPreset(days) {
    const today = new Date()
    setDraft(current => ({...current, startDate: isoDate(today), endDate: isoDate(addDays(today, days))}))
  }

  function openCalendar(field) {
    const value = field === 'start' ? draft.startDate : draft.endDate
    setCalendarMonth(value ? new Date(`${value}T12:00:00`) : new Date())
    setActiveDateField(current => current === field ? null : field)
  }

  function selectDate(value) {
    if (activeDateField === 'start') {
      setDraft(current => ({...current, startDate: value, endDate: current.endDate && current.endDate < value ? '' : current.endDate}))
      setActiveDateField('end')
      setCalendarMonth(new Date(`${value}T12:00:00`))
      return
    }
    setDraft(current => value < current.startDate ? {...current, startDate: value, endDate: ''} : {...current, endDate: value})
    setActiveDateField(null)
  }

  function formatSelectedDate(value) {
    if (!value) return language === 'en' ? 'Choose date' : 'Επίλεξε ημερομηνία'
    return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'el-GR', {day: '2-digit', month: 'short', year: 'numeric'}).format(new Date(`${value}T12:00:00`))
  }

  return (
    <div className="catalog-filter-popover">
      <div className="catalog-filter-popover-head">
        <span><TuneIcon /></span>
        <strong>{language === 'en' ? 'Price & date' : 'Τιμή και ημερομηνία'}</strong>
        <button type="button" onClick={onClose} aria-label={language === 'en' ? 'Close filters' : 'Κλείσιμο φίλτρων'}>×</button>
      </div>
      <div className="catalog-filter-popover-body">
        <section className="catalog-budget-filter" aria-labelledby="catalog-budget-title">
          <div className="catalog-filter-label-row">
            <span id="catalog-budget-title">{language === 'en' ? 'Ticket price' : 'Τιμή εισιτηρίου'}</span>
            <strong>€{draft.minPrice} <i>—</i> €{draft.maxPrice === DEFAULT_MAX_PRICE ? `${DEFAULT_MAX_PRICE}+` : draft.maxPrice}</strong>
          </div>
          <div className="catalog-range-track" style={{'--range-start': `${(draft.minPrice / DEFAULT_MAX_PRICE) * 100}%`, '--range-end': `${(draft.maxPrice / DEFAULT_MAX_PRICE) * 100}%`}}>
            <input type="range" min="0" max={DEFAULT_MAX_PRICE} step="5" value={draft.minPrice} onChange={event => setDraft(current => ({...current, minPrice: Math.min(Number(event.target.value), current.maxPrice - 5)}))} aria-label={language === 'en' ? 'Minimum ticket price' : 'Ελάχιστη τιμή εισιτηρίου'} />
            <input type="range" min="0" max={DEFAULT_MAX_PRICE} step="5" value={draft.maxPrice} onChange={event => setDraft(current => ({...current, maxPrice: Math.max(Number(event.target.value), current.minPrice + 5)}))} aria-label={language === 'en' ? 'Maximum ticket price' : 'Μέγιστη τιμή εισιτηρίου'} />
          </div>
          <div className="catalog-range-scale" aria-hidden="true"><span>€0</span><span>€250</span><span>€500+</span></div>
        </section>

        <section className="catalog-date-filter" aria-labelledby="catalog-date-title" ref={dateFilterRef}>
          <div className="catalog-filter-label-row"><span id="catalog-date-title">{language === 'en' ? 'Date range' : 'Χρονικό διάστημα'}</span><CalendarIcon /></div>
          <div className="catalog-date-fields">
            <div><span>{language === 'en' ? 'From' : 'Από'}</span><button className={activeDateField === 'start' ? 'active' : ''} type="button" onClick={() => openCalendar('start')}><strong>{formatSelectedDate(draft.startDate)}</strong><CalendarIcon /></button></div>
            <span aria-hidden="true">→</span>
            <div><span>{language === 'en' ? 'To' : 'Έως'}</span><button className={activeDateField === 'end' ? 'active' : ''} type="button" onClick={() => openCalendar('end')}><strong>{formatSelectedDate(draft.endDate)}</strong><CalendarIcon /></button></div>
          </div>
          {activeDateField && <CatalogCalendar month={calendarMonth} startDate={draft.startDate} endDate={draft.endDate} activeField={activeDateField} language={language} onMonthChange={setCalendarMonth} onSelect={selectDate} />}
          <div className="catalog-date-presets">
            <button type="button" onClick={() => applyPreset(0)}>{language === 'en' ? 'Today' : 'Σήμερα'}</button>
            <button type="button" onClick={() => applyPreset(7)}>{language === 'en' ? 'Next 7 days' : 'Επόμενες 7 ημέρες'}</button>
            <button type="button" onClick={() => applyPreset(30)}>{language === 'en' ? 'Next 30 days' : 'Επόμενες 30 ημέρες'}</button>
          </div>
        </section>

        <div className="catalog-filter-actions">
          <button className="catalog-filter-clear" type="button" onClick={() => setDraft({minPrice: 0, maxPrice: DEFAULT_MAX_PRICE, startDate: '', endDate: ''})}>{language === 'en' ? 'Clear' : 'Καθαρισμός'}</button>
          <button className="catalog-filter-apply" type="button" disabled={!dirty} onClick={() => onApply(draft)}>{language === 'en' ? 'Apply' : 'Εφαρμογή'}<span aria-hidden="true">→</span></button>
        </div>
      </div>
    </div>
  )
}

export default function EventsPage() {
  const {isAdmin, setApiState} = useApp()
  const {language} = useI18n()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [events, setEvents] = useState([])
  const [categories, setCategories] = useState([])
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [categoriesExpanded, setCategoriesExpanded] = useState(false)
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false)
  const searchTimer = useRef(null)
  const categoryRailRef = useRef(null)
  const filterKey = ['q', 'title', 'description', 'city', 'min', 'max', 'start', 'end'].map(key => searchParams.get(key) || '').concat(searchParams.getAll('category').join(',')).join('|')
  const filters = useMemo(() => parseFilters(searchParams), [filterKey])
  const sort = searchParams.get('sort') || 'date'
  const view = searchParams.get('view') || 'grid'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const [draftQuery, setDraftQuery] = useState(searchInputValue(filters))
  const [draftSearchFields, setDraftSearchFields] = useState({title: filters.title, city: filters.searchCity, description: filters.description})

  function updateParams(patch, replace = true) {
    const params = new URLSearchParams(window.location.search)
    Object.entries(patch).forEach(([key, rawValue]) => {
      const value = String(rawValue ?? '')
      const isDefault = value === '' || value === 'all' || value === '0' || value === String(DEFAULT_MAX_PRICE) || value === 'date' || value === 'grid' || value === '1'
      if (isDefault) params.delete(key)
      else params.set(key, value)
    })
    setSearchParams(params, {replace})
  }

  function applyCatalogPatch(patch) {
    clearTimeout(searchTimer.current)
    const nextQuery = draftQuery.trim()
    const queryPatch = nextQuery.length !== 1 && nextQuery !== (filters.title || filters.q) ? {q: '', title: nextQuery} : {}
    updateParams({...queryPatch, ...patch, page: 1})
  }

  function toggleCategory(category) {
    clearTimeout(searchTimer.current)
    const params = new URLSearchParams(window.location.search)
    const selected = params.getAll('category')
    params.delete('category')
    if (category !== 'all') {
      const next = selected.includes(category) ? selected.filter(value => value !== category) : [...selected, category]
      next.forEach(value => params.append('category', value))
    }
    const nextQuery = draftQuery.trim()
    if (nextQuery.length !== 1 && nextQuery !== (filters.title || filters.q)) {
      if (nextQuery) {
        params.delete('q')
        params.set('title', nextQuery)
      } else {
        params.delete('q')
        params.delete('title')
      }
    }
    params.delete('page')
    setSearchParams(params, {replace: true})
  }

  function resetFilters() {
    clearTimeout(searchTimer.current)
    setDraftQuery('')
    setDraftSearchFields({title: '', city: '', description: ''})
    setAdvancedSearchOpen(false)
    setSearchParams(new URLSearchParams(), {replace: true})
  }

  function submitSearch(value = draftQuery, fields = draftSearchFields) {
    clearTimeout(searchTimer.current)
    const normalized = value.trim()
    const hasAdvancedFields = Object.values(fields).some(field => field.trim())
    const parsed = hasAdvancedFields
      ? {q: '', title: fields.title.trim(), city: fields.city.trim(), description: fields.description.trim()}
      : {q: '', title: normalized, city: '', description: ''}
    const current = {q: filters.q, title: filters.title, city: filters.searchCity, description: filters.description}
    if (Object.keys(current).some(key => current[key] !== parsed[key])) {
      updateParams({...parsed, page: 1})
    }
    setAdvancedSearchOpen(false)
  }

  function handleQuery(value) {
    setDraftQuery(value)
    setDraftSearchFields({title: '', city: '', description: ''})
  }

  useEffect(() => setDraftQuery(searchInputValue(filters)), [filters.q, filters.title, filters.description, filters.searchCity])
  useEffect(() => setDraftSearchFields({title: filters.title, city: filters.searchCity, description: filters.description}), [filters.title, filters.description, filters.searchCity])
  useEffect(() => () => clearTimeout(searchTimer.current), [])

  useEffect(() => {
    let ignore = false
    fetchCategories().then(result => {
      if (!ignore) setCategories(result.categories || [])
    }).catch(() => {
      if (!ignore) setCategories([])
    })
    return () => { ignore = true }
  }, [])

  useEffect(() => {
    if (isAdmin) return undefined
    let ignore = false
    setIsLoading(true)
    setError('')
    fetchEventList({filters, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE, sort, includeDefaultCostFilter: false})
      .then(result => {
        if (ignore) return
        const nextTotal = Number(result.total ?? result.events.length)
        const lastPage = Math.max(1, Math.ceil(nextTotal / PAGE_SIZE))
        if (page > lastPage) {
          updateParams({page: lastPage})
          return
        }
        setEvents(result.events)
        setTotal(nextTotal)
        setApiState(result.state)
      })
      .catch(requestError => {
        if (ignore) return
        setEvents([])
        setTotal(0)
        setApiState('error')
        setError(apiErrorMessage(requestError, language === 'en' ? 'Events could not be loaded.' : 'Δεν φορτώθηκαν οι εκδηλώσεις.', language))
      })
      .finally(() => {
        if (!ignore) { setIsLoading(false); setHasLoaded(true) }
      })
    return () => { ignore = true }
  }, [filters, isAdmin, page, setApiState, sort])

  const categoryOptions = [{value: 'all', label: language === 'en' ? 'All events' : 'Όλες'}, ...categories.map(category => ({value: category.name, label: category.name}))]
  const sortOptions = [
    {value: 'date', label: language === 'en' ? 'Soonest first' : 'Πιο σύντομα'},
    {value: 'price-asc', label: language === 'en' ? 'Lowest price' : 'Χαμηλότερη τιμή'},
    {value: 'price-desc', label: language === 'en' ? 'Highest price' : 'Υψηλότερη τιμή'},
    {value: 'title', label: language === 'en' ? 'Title A–Z' : 'Τίτλος Α–Ω'},
  ]
  const activeFilters = [
    filters.q && {key: 'q', label: `${language === 'en' ? 'Search' : 'Αναζήτηση'}: ${filters.q}`},
    filters.title && {key: 'title', label: `${language === 'en' ? 'Title' : 'Τίτλος'}: ${filters.title}`},
    filters.searchCity && {key: 'city', label: `${language === 'en' ? 'City' : 'Πόλη'}: ${filters.searchCity}`},
    filters.description && {key: 'description', label: `${language === 'en' ? 'Description' : 'Περιγραφή'}: ${filters.description}`},
    ...filters.categories.map(category => ({key: `category-${category}`, label: category})),
    filters.minPrice > 0 && {key: 'min', label: `${language === 'en' ? 'From' : 'Από'} €${filters.minPrice}`},
    filters.maxPrice !== DEFAULT_MAX_PRICE && {key: 'max', label: `${language === 'en' ? 'Up to' : 'Έως'} €${filters.maxPrice}`},
    filters.startDate && {key: 'start', label: `${language === 'en' ? 'From' : 'Από'} ${filters.startDate}`},
    filters.endDate && {key: 'end', label: `${language === 'en' ? 'To' : 'Έως'} ${filters.endDate}`},
  ].filter(Boolean)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const firstResult = total ? (page - 1) * PAGE_SIZE + 1 : 0
  const lastResult = Math.min(page * PAGE_SIZE, total)

  function removeFilter(key) {
    if (key.startsWith('category-')) {
      toggleCategory(key.slice('category-'.length))
      return
    }
    const defaults = {q: '', category: 'all', min: 0, max: DEFAULT_MAX_PRICE, start: '', end: ''}
    if (key === 'q') setDraftQuery('')
    updateParams({[key]: defaults[key], page: 1})
  }

  if (isAdmin) return <Navigate to="/admin/events" replace />

  return (
    <main className="container page events-catalog-page">
      <PageBackLink to="/">{language === 'en' ? 'Back home' : 'Πίσω στην αρχική'}</PageBackLink>
      <Reveal className="events-catalog-intro">
        <div><p className="eyebrow">{language === 'en' ? 'Live catalog' : 'Ζωντανός κατάλογος'}</p><h1>{language === 'en' ? 'Find your next event.' : 'Βρες την επόμενη έξοδό σου.'}</h1><p>{language === 'en' ? 'Search every published event by title, description, or city.' : 'Αναζήτησε όλες τις δημοσιευμένες εκδηλώσεις με τίτλο, περιγραφή ή πόλη.'}</p></div>
      </Reveal>

      <Reveal className="events-catalog-tools" delay={40}>
        <form className="events-master-search" onSubmit={event => { event.preventDefault(); submitSearch() }}>
          <SearchIcon />
          <label><span>{language === 'en' ? 'Search event titles' : 'Αναζήτηση τίτλου εκδήλωσης'}</span><input value={draftQuery} onChange={event => handleQuery(event.target.value)} onFocus={() => setAdvancedSearchOpen(true)} onClick={() => setAdvancedSearchOpen(true)} placeholder={language === 'en' ? 'Search by event title…' : 'Αναζήτησε με τίτλο εκδήλωσης…'} title={language === 'en' ? 'Search event titles. Use the advanced fields below for city and description.' : 'Αναζήτηση τίτλων εκδηλώσεων. Για πόλη και περιγραφή χρησιμοποίησε τα advanced πεδία.'} autoComplete="off" /></label>
          {(draftQuery || Object.values(draftSearchFields).some(field => field)) && <button className="events-search-clear" type="button" onClick={() => { const emptyFields = {title: '', city: '', description: ''}; setDraftQuery(''); setDraftSearchFields(emptyFields); submitSearch('', emptyFields) }} aria-label={language === 'en' ? 'Clear search' : 'Καθαρισμός αναζήτησης'}>×</button>}
          <button className="events-search-submit" type="submit">{language === 'en' ? 'Search' : 'Αναζήτηση'} <span aria-hidden="true">→</span></button>
        </form>
        {advancedSearchOpen && <div className="events-advanced-search" aria-label={language === 'en' ? 'Advanced search fields' : 'Προχωρημένη αναζήτηση'}>
          <div className="events-advanced-search-head"><strong>{language === 'en' ? 'Refine your search' : 'Κάνε την αναζήτηση πιο συγκεκριμένη'}</strong><span>{language === 'en' ? 'Optional fields, applied together' : 'Προαιρετικά πεδία, εφαρμόζονται μαζί'}</span></div>
          <div className="events-advanced-search-fields">
            <label><span>{language === 'en' ? 'Title' : 'Τίτλος'}</span><input value={draftSearchFields.title} onChange={event => { setDraftQuery(''); setDraftSearchFields(current => ({...current, title: event.target.value})) }} placeholder={language === 'en' ? 'Event title' : 'Τίτλος εκδήλωσης'} /></label>
            <label><span>{language === 'en' ? 'City' : 'Πόλη'}</span><input value={draftSearchFields.city} onChange={event => { setDraftQuery(''); setDraftSearchFields(current => ({...current, city: event.target.value})) }} placeholder={language === 'en' ? 'e.g. Athens' : 'π.χ. Αθήνα'} /></label>
            <label><span>{language === 'en' ? 'Description' : 'Περιγραφή'}</span><input maxLength="200" value={draftSearchFields.description} onChange={event => { setDraftQuery(''); setDraftSearchFields(current => ({...current, description: event.target.value.slice(0, 200)})) }} placeholder={language === 'en' ? 'What is it about?' : 'Τι αφορά;'} /><small className="events-description-counter">{draftSearchFields.description.length}/200</small></label>
          </div>
        </div>}

        <div className={`events-category-browser ${categoriesExpanded ? 'expanded' : ''}`}>
          <button className="events-category-scroll previous" type="button" onClick={() => categoryRailRef.current?.scrollBy({left: -320, behavior: 'smooth'})} aria-label={language === 'en' ? 'Previous categories' : 'Προηγούμενες κατηγορίες'}><ChevronIcon direction="left" /></button>
          <div className="events-category-strip" ref={categoryRailRef} aria-label={language === 'en' ? 'Event categories' : 'Κατηγορίες εκδηλώσεων'}>
            {categoryOptions.map(option => <button className={(option.value === 'all' ? filters.categories.length === 0 : filters.categories.includes(option.value)) ? 'active' : ''} type="button" key={option.value} onClick={() => toggleCategory(option.value)}><span>{option.label}</span>{(option.value === 'all' ? filters.categories.length === 0 : filters.categories.includes(option.value)) && <i aria-hidden="true" />}</button>)}
          </div>
          <button className="events-category-scroll next" type="button" onClick={() => categoryRailRef.current?.scrollBy({left: 320, behavior: 'smooth'})} aria-label={language === 'en' ? 'Next categories' : 'Επόμενες κατηγορίες'}><ChevronIcon /></button>
          <button className="events-category-expand" type="button" onClick={() => setCategoriesExpanded(current => !current)} aria-expanded={categoriesExpanded}>{categoriesExpanded ? (language === 'en' ? 'Single row' : 'Μία σειρά') : (language === 'en' ? 'View all' : 'Προβολή όλων')} <ChevronIcon direction={categoriesExpanded ? 'up' : 'down'} /></button>
        </div>

        <div className="events-catalog-utility">
          <FilterSelect label={language === 'en' ? 'Sort results' : 'Ταξινόμηση'} value={sort} options={sortOptions} onChange={value => applyCatalogPatch({sort: value})} />
          <div className="events-view-toggle" aria-label={language === 'en' ? 'Result view' : 'Προβολή αποτελεσμάτων'}><button className={view === 'grid' ? 'active' : ''} type="button" onClick={() => updateParams({view: 'grid'})} aria-label={language === 'en' ? 'Grid view' : 'Προβολή πλέγματος'}><GridIcon /></button><button className={view === 'list' ? 'active' : ''} type="button" onClick={() => updateParams({view: 'list'})} aria-label={language === 'en' ? 'List view' : 'Προβολή λίστας'}><ListIcon /></button></div>
          <button className={`events-filter-trigger ${filtersOpen ? 'active' : ''}`} type="button" onClick={() => setFiltersOpen(current => !current)} aria-expanded={filtersOpen}>
            <TuneIcon />
            <span>{language === 'en' ? 'Filters' : 'Φίλτρα'}</span>
            {activeFilters.filter(filter => ['min', 'max', 'start', 'end'].includes(filter.key)).length > 0 && <b>{activeFilters.filter(filter => ['min', 'max', 'start', 'end'].includes(filter.key)).length}</b>}
          </button>
        </div>

        {filtersOpen && <AdvancedFilters filters={filters} language={language} onClose={() => setFiltersOpen(false)} onApply={draft => { applyCatalogPatch({min: draft.minPrice, max: draft.maxPrice, start: draft.startDate, end: draft.endDate}); setFiltersOpen(false) }} />}

        {activeFilters.length > 0 && <div className="events-active-filters" aria-label={language === 'en' ? 'Active filters' : 'Ενεργά φίλτρα'}><span>{language === 'en' ? 'Active' : 'Ενεργά'}</span>{activeFilters.map(filter => <button type="button" key={filter.key} onClick={() => removeFilter(filter.key)}>{filter.label}<b aria-hidden="true">×</b></button>)}<button className="clear-all" type="button" onClick={resetFilters}>{language === 'en' ? 'Clear all' : 'Καθαρισμός όλων'}</button></div>}
      </Reveal>

      <section className={`events-results ${isLoading && hasLoaded ? 'updating' : ''}`} aria-busy={isLoading}>
        <header className="events-results-head"><div><p className="eyebrow">{language === 'en' ? 'Browse' : 'Εξερεύνηση'}</p><h2>{filters.q ? (language === 'en' ? `Results for “${filters.q}”` : `Αποτελέσματα για «${filters.q}»`) : (language === 'en' ? 'Events worth your time' : 'Εκδηλώσεις που αξίζουν τον χρόνο σου')}</h2></div><p aria-live="polite">{isLoading ? (language === 'en' ? 'Updating…' : 'Ενημέρωση…') : total ? `${firstResult}–${lastResult} / ${total}` : '0'}</p></header>
        {error && <div className="events-load-error" role="alert"><strong>{language === 'en' ? 'Something interrupted the search.' : 'Κάτι διέκοψε την αναζήτηση.'}</strong><span>{error}</span></div>}
        <EventGrid events={events} view={view} isLoading={isLoading && !hasLoaded} onOpen={event => navigate(`/event/${event.id}?from=events`, {state: {event, from: '/events'}})} onReset={resetFilters} />
        {!isLoading && <nav className="events-pagination" aria-label={language === 'en' ? 'Event pages' : 'Σελίδες εκδηλώσεων'}><button className="edge" type="button" onClick={() => updateParams({page: page - 1})} disabled={page === 1} aria-label={language === 'en' ? 'Previous page' : 'Προηγούμενη σελίδα'}>←</button>{paginationItems(page, totalPages).map(item => typeof item === 'number' ? <button className={item === page ? 'active' : ''} type="button" key={item} onClick={() => updateParams({page: item})} aria-current={item === page ? 'page' : undefined}>{String(item).padStart(2, '0')}</button> : <span key={item}>…</span>)}<button className="edge" type="button" onClick={() => updateParams({page: page + 1})} disabled={page === totalPages} aria-label={language === 'en' ? 'Next page' : 'Επόμενη σελίδα'}>→</button></nav>}
      </section>
    </main>
  )
}
