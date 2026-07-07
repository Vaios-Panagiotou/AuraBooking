export default function CategoryHover({category, children}) {
  const description = typeof category === 'string' ? '' : category?.description
  return (
    <span className="category-hover">
      {children || (typeof category === 'string' ? category : category?.name)}
      <span className="category-hover-tooltip" role="tooltip">{description || 'Δεν υπάρχει περιγραφή.'}</span>
    </span>
  )
}
