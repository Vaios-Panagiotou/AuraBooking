import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import AdminTabs from '../components/AdminTabs'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import CategoryHover from '../components/CategoryHover'
import PageSizeControl from '../components/PageSizeControl'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { createCategory, fetchCategories, updateCategory } from '../lib/data'
import { apiErrorMessage } from '../lib/utils'

const EMPTY_FORM = {name: '', description: ''}

export default function AdminCategoriesPage() {
  const {isAdmin, showToast} = useApp()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [error, setError] = useState('')
  const [loadState, setLoadState] = useState('loading')
  const [searchDraft, setSearchDraft] = useState('')
  const [searchName, setSearchName] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [sortOrder, setSortOrder] = useState('asc')
  const [requestError, setRequestError] = useState('')

  const hasNextPage = categories.length === pageSize

  useEffect(() => {
    let ignore = false
    setLoadState('loading')
    setRequestError('')
    fetchCategories({name: searchName, limit: pageSize, offset: (page - 1) * pageSize, field: 'name', order: sortOrder})
      .then(result => {
        if (ignore) return
        if (!result.categories.length && page > 1) {
          setPage(current => Math.max(1, current - 1))
          return
        }
        setCategories(result.categories)
        setLoadState('live')
      })
      .catch(requestError => {
        if (ignore) return
        setCategories([])
        setLoadState('error')
        setRequestError(apiErrorMessage(requestError, 'Δεν έγινε σύνδεση με τα δεδομένα κατηγοριών.'))
      })
    return () => {
      ignore = true
    }
  }, [page, pageSize, searchName, sortOrder])

  if (!isAdmin) return <Navigate to="/login" replace />

  async function submit(event) {
    event.preventDefault()
    setError('')
    const clean = form.name.trim()
    if (!clean) return
    try {
      if (editing) {
        const category = categories.find(item => item.id === editing)
        const result = await updateCategory(category, form, categories)
        setCategories(result.categories || categories.map(item => item.id === editing ? result.category : item))
        showToast(result.state === 'live' ? 'Η κατηγορία ενημερώθηκε.' : 'Η κατηγορία ενημερώθηκε τοπικά.')
      } else {
        const result = await createCategory(form, categories)
        setCategories(result.categories || [result.category, ...categories])
        showToast(result.state === 'live' ? 'Η κατηγορία δημιουργήθηκε.' : 'Η κατηγορία δημιουργήθηκε τοπικά.')
      }
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Η κατηγορία δεν αποθηκεύτηκε.'))
      return
    }
    setForm(EMPTY_FORM)
    setEditing(null)
    setEditorOpen(false)
  }

  function edit(category) {
    setEditing(category.id)
    setForm({name: category.name || '', description: category.description || ''})
    setEditorOpen(true)
  }

  function updateField(key, value) {
    setError('')
    setForm(previous => ({...previous, [key]: value}))
  }

  function closeEdit() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setEditorOpen(false)
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setEditorOpen(true)
  }

  function submitSearch(event) {
    event.preventDefault()
    setPage(1)
    setSearchName(searchDraft.trim())
  }

  function changePageSize(nextSize) {
    setPage(current => Math.floor(((current - 1) * pageSize) / nextSize) + 1)
    setPageSize(nextSize)
  }

  function toggleSortOrder() {
    setPage(1)
    setSortOrder(current => current === 'asc' ? 'desc' : 'asc')
  }

  return (
    <div className="container page admin-page admin-categories-page taxonomy-page">
      <Breadcrumbs items={[{label: 'Admin', to: '/admin'}, {label: 'Categories'}]} />
      <PageBackLink to="/admin">Πίσω στον πίνακα διαχείρισης</PageBackLink>
      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Διαχείριση καταλόγου</p>
          <h1 className="section-title">Κατηγορίες</h1>
          <p className="admin-page-intro">
            Οργάνωσε την ταξινομία των εκδηλώσεων με καθαρές ονομασίες και σύντομες περιγραφές.
          </p>
        </div>
      </Reveal>

      <Reveal className="admin-list-tools">
        <AdminTabs />
        <div className="admin-event-toolbar admin-category-toolbar">
          <button className="admin-toolbar-sort-toggle" type="button" onClick={toggleSortOrder} aria-label={sortOrder === 'asc' ? 'Αύξουσα ταξινόμηση ονόματος' : 'Φθίνουσα ταξινόμηση ονόματος'}>
            <span>Όνομα</span>
            <span aria-hidden="true">{sortOrder === 'asc' ? '↑' : '↓'}</span>
          </button>
          <PageSizeControl value={pageSize} onChange={changePageSize} />
        </div>
        <form className="admin-event-search" onSubmit={submitSearch}>
          <label>
            <span>Αναζήτηση κατηγορίας</span>
            <input value={searchDraft} onChange={event => setSearchDraft(event.target.value)} placeholder="π.χ. Music" />
          </label>
          <button className="admin-event-search-button search-submit-button" type="submit">Αναζήτηση</button>
          <button className="admin-event-search-clear" type="button" disabled={!searchDraft && !searchName} onClick={() => {
            setSearchDraft('')
            setSearchName('')
          }}>
            Καθαρισμός
          </button>
          <button className="admin-event-search-clear create" type="button" onClick={openCreate}>Νέα κατηγορία</button>
        </form>
      </Reveal>

      <section className="section organizer-layout admin-readonly">
        <div className="manager-list admin-category-list">
          {loadState === 'error' && (
            <Reveal className="empty compact-empty">
              <span className="empty-mark">!</span>
              <h3>Δεν φορτώθηκαν οι κατηγορίες</h3>
              <p>{requestError}</p>
            </Reveal>
          )}
          {loadState === 'live' && !categories.length && (
            <Reveal className="empty compact-empty">
              <span className="empty-mark">0</span>
              <h3>Δεν βρέθηκαν κατηγορίες</h3>
              <p>{searchName ? 'Άλλαξε την αναζήτηση.' : 'Δεν υπάρχουν διαθέσιμες κατηγορίες.'}</p>
            </Reveal>
          )}
          {categories.map(category => (
            <Reveal className="manager-event admin-event-row admin-category-row active" key={category.id || category.name}>
              <div>
                <h3><CategoryHover category={category}>{category.name}</CategoryHover></h3>
                {category.description ? <p>{category.description}</p> : null}
              </div>
              <div className="category-row-actions">
                <button className="admin-action-icon-btn neutral" type="button" onClick={() => edit(category)} aria-label="Επεξεργασία κατηγορίας">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 4.8-1.1L19 8.7 15.3 5 5.1 15.2 4 20Z" /><path d="m13.8 6.5 3.7 3.7" /></svg>
                  <span role="tooltip">Επεξεργασία</span>
                </button>
              </div>
            </Reveal>
          ))}
        </div>
        {loadState === 'live' && (page > 1 || hasNextPage) && (
          <nav className="admin-pagination" aria-label="Σελίδες κατηγοριών">
            <button className="page-control" type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}>‹</button>
            {page > 1 && <button className="page-number" type="button" onClick={() => setPage(page - 1)}>{page - 1}</button>}
            <button className="page-number active" type="button" aria-current="page">{page}</button>
            {hasNextPage && <button className="page-number" type="button" onClick={() => setPage(page + 1)}>{page + 1}</button>}
            <button className="page-control" type="button" onClick={() => setPage(current => current + 1)} disabled={!hasNextPage}>›</button>
          </nav>
        )}
      </section>
      {editorOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) closeEdit()
        }}>
          <div className="confirm-modal category-editor-modal" role="dialog" aria-modal="true" aria-labelledby="category-editor-title">
            <div className="taxonomy-panel-head">
              <div>
                <span className="taxonomy-kicker">{editing ? 'Edit mode' : 'Create mode'}</span>
                <h2 id="category-editor-title">{editing ? 'Επεξεργασία κατηγορίας' : 'Νέα κατηγορία'}</h2>
              </div>
              <button className="event-info-close category-editor-close" type="button" onClick={closeEdit} aria-label="Κλείσιμο">×</button>
            </div>
            <form className="manager-form taxonomy-editor-form" onSubmit={submit}>
              <label><span>Όνομα κατηγορίας</span><input value={form.name} onChange={event => updateField('name', event.target.value)} placeholder="π.χ. Θέατρο" required /></label>
              <label><span>Περιγραφή προαιρετικά</span><textarea value={form.description} onChange={event => updateField('description', event.target.value)} maxLength="256" placeholder="Μικρή περιγραφή της κατηγορίας" /></label>
              {error ? <p className="form-error">{error}</p> : null}
              <div className="category-form-actions">
                <button className="btn primary sm" type="submit">{editing ? 'Αποθήκευση' : 'Δημιουργία'}</button>
                <button className="btn ghost sm" type="button" onClick={closeEdit}>Άκυρο</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
