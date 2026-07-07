import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/context'
import CategoryHover from './CategoryHover'
import { fetchCategories } from '../lib/data'
import { useI18n } from '../lib/i18n'

function roleLabel(role) {
  if (role === 'superuser') return 'Διαχειριστής'
  if (role === 'organizer') return 'Διοργανωτής'
  if (role === 'participant') return 'Συμμετέχων'
  return role || 'Λογαριασμός'
}

function displayName(profile) {
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
  return fullName || profile?.nick_name || 'Χρήστης'
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

function ChevronDown() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function LanguageIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.3 2.45 3.5 5.45 3.5 9S14.3 18.55 12 21M12 3c-2.3 2.45-3.5 5.45-3.5 9S9.7 18.55 12 21" /></svg>
}

function MailIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="m5 7 7 5 7-5" /></svg>
}

export default function Header() {
  const {token, profile, isAdmin, isOrganizer, unreadCount, theme, setTheme, logout} = useApp()
  const {language, toggleLanguage} = useI18n()
  const navigate = useNavigate()
  const [progress, setProgress] = useState(0)
  const [categories, setCategories] = useState([])
  const [openMenu, setOpenMenu] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchCategory, setSearchCategory] = useState('all')
  const closeTimer = useRef(null)
  const searchInputRef = useRef(null)
  const searchPanelRef = useRef(null)
  const accountMenuRef = useRef(null)

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const total = doc.scrollHeight - window.innerHeight
      setProgress(total > 0 ? window.scrollY / total : 0)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, {passive: true})
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (isAdmin) {
      setCategories([])
      return undefined
    }
    let ignore = false
    fetchCategories().then(result => {
      if (!ignore) setCategories(result.categories || [])
    }).catch(() => {
      if (!ignore) setCategories([])
    })
    return () => {
      ignore = true
    }
  }, [isAdmin])

  useEffect(() => {
    if (!searchOpen) return
    const timer = setTimeout(() => searchInputRef.current?.focus(), 40)
    const onKeyDown = event => {
      if (event.key === 'Escape') setSearchOpen(false)
    }
    const onPointerDown = event => {
      if (searchPanelRef.current?.contains(event.target)) return
      setSearchOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [searchOpen])

  useEffect(() => {
    if (openMenu !== 'account') return
    const onKeyDown = event => {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    const onPointerDown = event => {
      if (accountMenuRef.current?.contains(event.target)) return
      setOpenMenu(null)
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [openMenu])

  function openPlainMenu(name) {
    clearTimeout(closeTimer.current)
    setOpenMenu(name)
  }

  function scheduleClose() {
    clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setOpenMenu(null), 260)
  }

  function keepOpen() {
    clearTimeout(closeTimer.current)
  }

  function closeSearch() {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchCategory('all')
  }

  function submitSearch(event) {
    event.preventDefault()
    const term = searchQuery.trim()
    const params = new URLSearchParams()
    if (term) params.set('q', term)
    if (searchCategory !== 'all') params.set('category', searchCategory)
    setSearchOpen(false)
    if (isAdmin) {
      const adminParams = new URLSearchParams()
      if (term) adminParams.set('title', term)
      navigate(`/admin/events${adminParams.toString() ? `?${adminParams.toString()}` : ''}`)
      return
    }
    navigate(`/events${params.toString() ? `?${params.toString()}` : ''}`)
  }

  return (
    <header className="site-header">
      <div className="progress-bar" style={{transform: `scaleX(${progress})`}} aria-hidden="true" />
      <div className="header-inner">
        <NavLink className="brand" to="/" aria-label="AuraBooking αρχική">
          <img className="brand-logo" src="/logo-dark.png" alt="AuraBooking" />
        </NavLink>

        <nav className="nav" aria-label="Κύρια πλοήγηση" onMouseLeave={scheduleClose}>
          <NavLink className="nav-pill" to="/" end>Αρχική</NavLink>
          {token && profile?.role === 'participant' && <NavLink className="nav-pill" to="/account">Ο χώρος μου</NavLink>}
          {!isAdmin && <NavLink className="nav-pill" to="/events">Εκδηλώσεις</NavLink>}
          {isAdmin && (
            <div className="nav-item" onMouseEnter={() => openPlainMenu('admin')} onMouseLeave={scheduleClose}>
              <span className="nav-pill nav-more">Διαχείριση <ChevronDown /></span>
              {openMenu === 'admin' && (
                <div className="more-menu" onMouseEnter={keepOpen}>
                  <Link className="more-link" to="/admin" onClick={() => setOpenMenu(null)}>Επισκόπηση</Link>
                  <Link className="more-link" to="/admin/users" onClick={() => setOpenMenu(null)}>Χρήστες</Link>
                  <Link className="more-link" to="/admin/categories" onClick={() => setOpenMenu(null)}>Κατηγορίες</Link>
                  <Link className="more-link" to="/admin/events" onClick={() => setOpenMenu(null)}>Επισκόπηση εκδηλώσεων</Link>
                </div>
              )}
            </div>
          )}

          {isOrganizer && (
            <div className="nav-item" onMouseEnter={() => openPlainMenu('organizer')} onMouseLeave={scheduleClose}>
              <span className="nav-pill nav-more">Διοργανωτής <ChevronDown /></span>
              {openMenu === 'organizer' && (
                <div className="more-menu" onMouseEnter={keepOpen}>
                  <Link className="more-link" to="/organizer" onClick={() => setOpenMenu(null)}>Επισκόπηση</Link>
                  <Link className="more-link" to="/organizer/events" onClick={() => setOpenMenu(null)}>Οι εκδηλώσεις μου</Link>
                  <Link className="more-link" to="/organizer/events/new" onClick={() => setOpenMenu(null)}>Νέα εκδήλωση</Link>
                  <Link className="more-link" to="/organizer/messages" onClick={() => setOpenMenu(null)}>Μηνύματα</Link>
                </div>
              )}
            </div>
          )}

        </nav>

        <div className="tools">
          <div className="header-utility-group" aria-label={language === 'el' ? 'Εργαλεία' : 'Utilities'}>
            <button className="icon-btn language-toggle" data-i18n-ignore type="button" onClick={toggleLanguage} aria-label={language === 'el' ? 'Switch to English' : 'Αλλαγή στα Ελληνικά'} title={language === 'el' ? 'English' : 'Ελληνικά'}>
              <LanguageIcon /><span>{language === 'el' ? 'EN' : 'EL'}</span>
            </button>
            <button className="icon-btn" type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Φωτεινό θέμα' : 'Σκούρο θέμα'}>
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>

            {token && (
              <span className="header-icons-divider" aria-hidden="true" />
            )}

            {token && (
              <NavLink className="icon-btn" to="/settings" aria-label="Ρυθμίσεις">
                <GearIcon />
              </NavLink>
            )}

            {token && (
              <NavLink className="icon-btn icon-btn-badge" to={isOrganizer ? '/organizer/messages' : '/messages'} aria-label={unreadCount > 0 ? `${unreadCount} unread messages` : 'Messages'}>
                <MailIcon />
                {unreadCount > 0 && <span className="badge-dot" aria-hidden="true" />}
              </NavLink>
            )}
          </div>

          {token ? (
            <div className="account-menu" ref={accountMenuRef}>
              <button
                className="btn ghost sm user-btn"
                type="button"
                onClick={() => setOpenMenu(openMenu === 'account' ? null : 'account')}
                aria-expanded={openMenu === 'account'}
                aria-haspopup="menu"
              >
                <span className="user-dot" />
                <span className="user-summary">
                  <span className="user-name">{displayName(profile)}</span>
                  <span className="user-meta">@{profile?.nick_name || 'user'}, {roleLabel(profile?.role)}</span>
                </span>
                <ChevronDown />
              </button>
              {openMenu === 'account' && (
                <div className="account-dropdown" role="menu">
                  <div className="account-card">
                    <strong>{displayName(profile)}</strong>
                    <span>@{profile?.nick_name || 'user'}, {roleLabel(profile?.role)}</span>
                  </div>
                  <button className="account-link" type="button" role="menuitem" onClick={() => {
                    setOpenMenu(null)
                    navigate('/settings')
                  }}>
                    Ρυθμίσεις λογαριασμού
                  </button>
                  {profile?.role === 'participant' && <button className="account-link" type="button" role="menuitem" onClick={() => {
                    setOpenMenu(null)
                    navigate('/account')
                  }}>
                    Ο χώρος μου
                  </button>}
                  <button className="account-link danger" type="button" role="menuitem" onClick={() => {
                    setOpenMenu(null)
                    logout()
                    navigate('/')
                  }}>
                    Αποσύνδεση
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="btn primary sm" type="button" onClick={() => navigate('/login')}>Σύνδεση</button>
          )}
        </div>
      </div>

      {searchOpen && !isAdmin && (
        <div className="site-search-backdrop" role="presentation">
          <div ref={searchPanelRef} className="site-search-panel" role="dialog" aria-modal="true" aria-label="Αναζήτηση εκδηλώσεων">
            <form className="site-search-form" role="search" onSubmit={submitSearch}>
              <SearchIcon />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                placeholder="Αναζήτηση με όνομα ή πόλη..."
                aria-label="Αναζήτηση"
              />
              <button className="search-clear-button" type="button" disabled={!searchQuery && searchCategory === 'all'} onClick={() => {
                setSearchQuery('')
                setSearchCategory('all')
              }}>
                Καθαρισμός
              </button>
              <button className="btn primary sm search-submit-button" type="submit">Αναζήτηση</button>
            </form>

            <div className="site-search-filters" aria-label="Φίλτρα αναζήτησης">
              <div className="site-search-filter-group">
                <span>Κατηγορία</span>
                <div className="site-search-chip-row">
                  <button className={`search-chip ${searchCategory === 'all' ? 'active' : ''}`} type="button" onClick={() => setSearchCategory('all')}>Όλες</button>
                  {categories.map(category => (
                    <button className={`search-chip ${searchCategory === category.name ? 'active' : ''}`} type="button" key={category.id || category.name} onClick={() => setSearchCategory(category.name)}>
                      <CategoryHover category={category}>{category.name}</CategoryHover>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="site-search-results">
              <div className="site-search-empty">
                <p>Η αναζήτηση γίνεται στον κατάλογο εκδηλώσεων.</p>
                <button className="btn ghost sm" type="button" onClick={submitSearch}>Άνοιγμα αποτελεσμάτων</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
