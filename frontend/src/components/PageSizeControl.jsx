export default function PageSizeControl({value, onChange, label = 'Ανά σελίδα'}) {
  return (
    <div className="page-size-control" aria-label={label}>
      <span>{label}</span>
      {[5, 10].map(size => (
        <button
          key={size}
          className={value === size ? 'active' : ''}
          type="button"
          onClick={() => onChange(size)}
        >
          {size}
        </button>
      ))}
    </div>
  )
}
