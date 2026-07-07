import { Link, useNavigate } from 'react-router-dom'

export default function PageBackLink({to, children = 'Πίσω', preferHistory = true, className = 'page-back-link'}) {
  const navigate = useNavigate()
  const canGoBack = Number.isInteger(window.history.state?.idx) && window.history.state.idx > 0

  function handleClick(event) {
    if (!preferHistory || !canGoBack) return
    event.preventDefault()
    navigate(-1)
  }

  return (
    <Link className={className} to={to} onClick={handleClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
      <span>{children}</span>
    </Link>
  )
}
