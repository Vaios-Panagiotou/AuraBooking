import { useEffect, useRef } from 'react'

export default function Reveal({children, delay = 0, className = ''}) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            node.classList.add('is-in')
            observer.disconnect()
          }
        })
      },
      {threshold: 0.1, rootMargin: '0px 0px -40px 0px'}
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className={`reveal ${className}`} style={{transitionDelay: `${delay}ms`}}>
      {children}
    </div>
  )
}
