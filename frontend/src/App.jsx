import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import MobileDock from './components/MobileDock'
import Toast from './components/Toast'
import AccountStatusStrip from './components/AccountStatusStrip'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import EventsPage from './pages/EventsPage'
import EventPage from './pages/EventPage'
import CategoriesPage from './pages/CategoriesPage'
import HowItWorksPage from './pages/HowItWorksPage'
import FaqPage from './pages/FaqPage'
import SettingsPage from './pages/SettingsPage'
import InfoPage from './pages/InfoPage'
import GuidePage from './pages/GuidePage'
import PendingApprovalPage from './pages/PendingApprovalPage'
import AdminLandingPage from './pages/AdminLandingPage'
import AdminCategoriesPage from './pages/AdminCategoriesPage'
import AdminUsersPage from './pages/AdminUsersPage'
import AdminUserDetailPage from './pages/AdminUserDetailPage'
import OrganizerEventsPage from './pages/OrganizerEventsPage'
import OrganizerOverviewPage from './pages/OrganizerOverviewPage'
import OrganizerEventBookingsPage from './pages/OrganizerEventBookingsPage'
import OrganizerEventViewPage from './pages/OrganizerEventViewPage'
import MessagesPage from './pages/MessagesPage'
import ParticipantDashboardPage from './pages/ParticipantDashboardPage'
import BookingsPage from './pages/BookingsPage'
import TicketPage from './pages/TicketPage'
import { AppProvider, useApp } from './lib/context'
import PageBackLink from './components/PageBackLink'
import { I18nProvider } from './lib/i18n'

function ScrollToTop() {
  const {pathname, hash} = useLocation()
  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash)
      if (target) {
        target.scrollIntoView({behavior: 'smooth'})
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function ScrollTopFab() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 320)
    onScroll()
    window.addEventListener('scroll', onScroll, {passive: true})
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null
  return (
    <button
      className="scroll-top"
      type="button"
      onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
      aria-label="Επιστροφή στην κορυφή"
    >
      ↑
    </button>
  )
}

function NotFound() {
  return (
    <div className="container page">
      <div className="empty">
        <span className="empty-mark">404</span>
        <h3>Η σελίδα δεν βρέθηκε</h3>
        <p>Το link που ακολούθησες δεν οδηγεί πουθενά.</p>
        <PageBackLink className="btn primary sm" to="/">Επιστροφή στην αρχική</PageBackLink>
      </div>
    </div>
  )
}

function HomeRoute() {
  const {isAdmin, isOrganizer, profile} = useApp()
  if (String(profile?.state || '').toLowerCase() === 'pending') return <HomePage />
  if (isOrganizer) return <Navigate to="/organizer" replace />
  return isAdmin ? <Navigate to="/admin" replace /> : <HomePage />
}

function AccountStateAccess({children}) {
  const {token, profile} = useApp()
  const location = useLocation()
  const accountState = token ? String(profile?.state || '').toLowerCase() : ''
  const isPending = accountState === 'pending'
  const isRejected = accountState === 'rejected'
  const canBrowse = location.pathname === '/'
    || location.pathname === '/events'
    || location.pathname.startsWith('/event/')
    || location.pathname === '/settings'
    || location.pathname === '/account/settings'

  if (isPending && !canBrowse) return <Navigate to="/settings?section=account" replace />
  if (isRejected && location.pathname !== '/settings' && location.pathname !== '/account/settings') {
    return <Navigate to="/settings?section=account" replace />
  }
  return children
}

function Shell() {
  const {toast, dismissToast, token, isAdmin} = useApp()

  useEffect(() => {
    function trimFieldOnBlur(event) {
      const field = event.target
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
      if (field.type === 'file' || field.type === 'range' || field.readOnly) return

      const trimmedValue = field.value.replace(/\s+$/u, '')
      if (trimmedValue === field.value) return

      const prototype = field instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
      const valueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
      valueSetter?.call(field, trimmedValue)
      field.dispatchEvent(new Event('input', {bubbles: true}))
    }

    document.addEventListener('focusout', trimFieldOnBlur, true)
    return () => document.removeEventListener('focusout', trimFieldOnBlur, true)
  }, [])

  return (
    <div className="site">
      <Header />
      <AccountStatusStrip />
      <main>
        <AccountStateAccess>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/events" element={isAdmin ? <Navigate to="/admin/events" replace /> : <EventsPage />} />
          <Route path="/event/:id" element={<EventPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/login" element={token ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/settings" element={token ? <SettingsPage /> : <Navigate to="/login" replace />} />
          <Route path="/account" element={token ? <ParticipantDashboardPage /> : <Navigate to="/login" replace />} />
          <Route path="/account/recommendations" element={token ? <ParticipantDashboardPage /> : <Navigate to="/login" replace />} />
          <Route path="/account/bookings" element={token ? <Navigate to="/bookings" replace /> : <Navigate to="/login" replace />} />
          <Route path="/account/messages" element={token ? <Navigate to="/messages" replace /> : <Navigate to="/login" replace />} />
          <Route path="/account/settings" element={token ? <Navigate to="/settings" replace /> : <Navigate to="/login" replace />} />
          <Route path="/bookings" element={token ? <BookingsPage /> : <Navigate to="/login" replace />} />
          <Route path="/ticket/:id" element={token ? <TicketPage /> : <Navigate to="/login" replace />} />
          <Route path="/info/:slug" element={<InfoPage />} />
          <Route path="/guides/:slug" element={<GuidePage />} />
          <Route path="/pending-approval" element={<PendingApprovalPage />} />
          <Route path="/admin" element={<AdminLandingPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/users/:id" element={<AdminUserDetailPage />} />
          <Route path="/admin/categories" element={<AdminCategoriesPage />} />
          <Route path="/admin/events" element={<OrganizerEventsPage />} />
          <Route path="/organizer" element={<OrganizerOverviewPage />} />
          <Route path="/organizer/events" element={<OrganizerEventsPage />} />
          <Route path="/organizer/events/new" element={<OrganizerEventsPage />} />
          <Route path="/organizer/events/:id" element={<OrganizerEventViewPage />} />
          <Route path="/organizer/events/:id/edit" element={<OrganizerEventsPage />} />
          <Route path="/organizer/events/:id/bookings" element={<OrganizerEventBookingsPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/organizer/messages" element={<MessagesPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </AccountStateAccess>
      </main>
      <Footer />
      <MobileDock />
      <ScrollToTop />
      <ScrollTopFab />
      <Toast toast={toast} onClose={dismissToast} />
    </div>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </I18nProvider>
  )
}
