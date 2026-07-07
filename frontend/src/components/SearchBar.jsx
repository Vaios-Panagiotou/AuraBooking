import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

export default function SearchBar() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  function submit(value) {
    const term = (value ?? query).trim()
    navigate(term ? `/events?q=${encodeURIComponent(term)}` : '/events')
  }

  return (
    <div className="hero-search">
      <form
        className="hero-search-box"
        role="search"
        onSubmit={event => {
          event.preventDefault()
          submit()
        }}
      >
        <SearchIcon />
        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Αναζήτησε καλλιτέχνη, εκδήλωση, χώρο ή πόλη…"
          aria-label="Αναζήτηση εκδηλώσεων"
        />
        <button
          className="search-clear-button"
          type="button"
          disabled={!query}
          onClick={() => setQuery('')}
        >
          Καθαρισμός
        </button>
        <button className="btn primary sm search-submit-button" type="submit">Αναζήτηση</button>
      </form>
    </div>
  )
}
