export default function MapOpenLink({href, label = 'Άνοιξε χάρτη'}) {
  return (
    <a className="map-open" href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  )
}
