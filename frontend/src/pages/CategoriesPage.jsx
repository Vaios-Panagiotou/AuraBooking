import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Breadcrumbs from '../components/Breadcrumbs'
import PageBackLink from '../components/PageBackLink'
import CategoryHover from '../components/CategoryHover'
import Reveal from '../components/Reveal'
import { useApp } from '../lib/context'
import { fetchCategories } from '../lib/data'

export default function CategoriesPage() {
  const {setApiState} = useApp()
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ignore = false
    async function load() {
      const result = await fetchCategories()
      if (ignore) return
      setCategories(result.categories)
      setApiState(result.state)
      setLoading(false)
    }
    load()
    return () => {
      ignore = true
    }
  }, [setApiState])

  return (
    <div className="container page">
      <Breadcrumbs items={[{label: 'Αρχική', to: '/'}, {label: 'Κατηγορίες'}]} />
      <PageBackLink to="/">Πίσω στην αρχική</PageBackLink>

      <Reveal className="section-head">
        <div>
          <p className="eyebrow">Περιήγηση</p>
          <h1 className="section-title">Κατηγορίες</h1>
        </div>
        <p className="section-note">
          Εξερεύνησε εκδηλώσεις ανά κατηγορία. Κάθε κατηγορία οδηγεί σε φιλτραρισμένη αναζήτηση.
        </p>
      </Reveal>

      {loading ? (
        <div className="category-grid">
          {[1, 2, 3, 4, 5, 6].map(item => <div className="skeleton" key={item} />)}
        </div>
      ) : (
        <div className="category-grid">
          {categories.map((category, index) => (
            <Reveal key={category.id || category.name} delay={Math.min(index * 40, 240)}>
              <button
                className="category-card"
                type="button"
                onClick={() => navigate(`/events?category=${encodeURIComponent(category.name)}`)}
              >
                <span className="category-glyph">{category.name.charAt(0)}</span>
                <span className="category-info">
                  <span className="category-name"><CategoryHover category={category}>{category.name}</CategoryHover></span>
                  <span className="category-desc">{category.description || `Εκδηλώσεις στην κατηγορία ${category.name}.`}</span>
                </span>
                <span className="category-foot">
                  <span className="category-arrow">→</span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  )
}
