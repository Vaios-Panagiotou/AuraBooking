import MapOpenLink from './MapOpenLink'

function sanitizeCoordinate(value, maxDigits) {
  const raw = String(value ?? '').replace(',', '.')
  const sign = raw.startsWith('-') ? '-' : ''
  const unsigned = raw.replace(/^[+-]/, '').replace(/[^0-9.]/g, '')
  const [whole = '', ...fractionParts] = unsigned.split('.')
  const fraction = fractionParts.join('').slice(0, Math.max(0, maxDigits - whole.length))
  const limitedWhole = whole.slice(0, maxDigits)
  if (!limitedWhole && !fraction) return sign
  return `${sign}${limitedWhole}${fraction || unsigned.includes('.') ? `.${fraction}` : ''}`
}

function validCoordinate(value, max, maxDigits) {
  const text = String(value ?? '')
  if (!text || text === '-' || !/^[-]?\d+(\.\d+)?$/.test(text)) return false
  const digits = text.replace(/[-.]/g, '')
  const number = Number(text)
  return digits.length <= maxDigits && Number.isFinite(number) && number >= -max && number <= max
}

function statusText(state, label, error) {
  if (state === 'loading') return 'Αναζητείται η τοποθεσία στον χάρτη…'
  if (state === 'found') return `Η τοποθεσία ενημερώθηκε στον χάρτη${label ? `: ${label}` : '.'}`
  if (state === 'closest') return `Βρέθηκε η κοντινότερη διαθέσιμη τοποθεσία${label ? `: ${label}` : '.'}`
  if (state === 'not-found') return error || 'Δεν βρέθηκε ακριβής τοποθεσία. Δοκίμασε πιο συγκεκριμένη διεύθυνση.'
  if (state === 'error') return `${error || 'Δεν ήταν δυνατή η αναζήτηση της τοποθεσίας.'} Τα στοιχεία σου διατηρήθηκαν και μπορείς να δοκιμάσεις ξανά.`
  return ''
}

export default function LocationPicker({
  open = true,
  onToggle,
  address = '',
  city = '',
  latitude = '',
  longitude = '',
  onSearch,
  loading = false,
  lookupState = 'idle',
  locationError = '',
  locationLabel = '',
  onCoordinateChange,
  latitudeError = '',
  longitudeError = '',
  title = 'Προσθήκη τοποθεσίας στον χάρτη',
  subtitle = 'Προαιρετικό, συμπλήρωσε γεωγραφικές συντεταγμένες',
  className = '',
}) {
  const hasMapCoordinates = validCoordinate(latitude, 90, 7) && validCoordinate(longitude, 180, 8)
  const mapLatitude = hasMapCoordinates ? Number(latitude) : 39.0742
  const mapLongitude = hasMapCoordinates ? Number(longitude) : 21.8243
  const mapMarker = hasMapCoordinates ? `&marker=${mapLatitude}%2C${mapLongitude}` : ''
  const bboxSize = hasMapCoordinates ? [0.035, 0.025] : [2.8, 2.2]
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${mapLongitude - bboxSize[0]}%2C${mapLatitude - bboxSize[1]}%2C${mapLongitude + bboxSize[0]}%2C${mapLatitude + bboxSize[1]}&layer=mapnik${mapMarker}`
  const openMapUrl = `https://www.openstreetmap.org/?mlat=${mapLatitude}&mlon=${mapLongitude}#map=${hasMapCoordinates ? 16 : 6}/${mapLatitude}/${mapLongitude}`
  const message = statusText(lookupState, locationLabel, locationError)

  return (
    <div className={`location-picker ${className}`}>
      {onToggle && (
        <button className="organizer-location-toggle" type="button" onClick={onToggle} aria-expanded={open}>
          <span className="location-pin" aria-hidden="true">⌖</span>
          <span><b>{title}</b><small>{subtitle}</small></span>
          <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      )}
      {open && (
        <div className="organizer-map-picker location-picker-body">
          <button className="btn secondary organizer-location-search" type="button" onClick={onSearch} disabled={loading || !String(address).trim() || !String(city).trim()}>
            <span className="location-search-icon" aria-hidden="true">⌕</span>
            <span>{loading ? 'Αναζήτηση…' : 'Αναζήτηση διεύθυνσης στον χάρτη'}</span>
          </button>
          <div className="organizer-map-preview location-map-preview">
            <iframe
              title="Προεπισκόπηση τοποθεσίας"
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <MapOpenLink href={openMapUrl} />
          </div>
          <div className="form-grid location-coordinate-grid">
            <label className={`location-coordinate-field ${latitudeError ? 'has-error' : ''}`}>
              <span>Γεωγραφικό πλάτος</span>
              <input
                type="text"
                inputMode="decimal"
                maxLength="9"
                value={latitude ?? ''}
                onChange={event => onCoordinateChange?.('cord_latitude', sanitizeCoordinate(event.target.value, 7))}
                placeholder="37.98380"
                aria-invalid={Boolean(latitudeError)}
              />
              {latitudeError && <small className="field-error">{latitudeError}</small>}
            </label>
            <label className={`location-coordinate-field ${longitudeError ? 'has-error' : ''}`}>
              <span>Γεωγραφικό μήκος</span>
              <input
                type="text"
                inputMode="decimal"
                maxLength="10"
                value={longitude ?? ''}
                onChange={event => onCoordinateChange?.('cord_longitude', sanitizeCoordinate(event.target.value, 8))}
                placeholder="23.72750"
                aria-invalid={Boolean(longitudeError)}
              />
              {longitudeError && <small className="field-error">{longitudeError}</small>}
            </label>
          </div>
          <p className={`organizer-location-status ${lookupState}`} aria-live="polite">{message}</p>
        </div>
      )}
    </div>
  )
}
