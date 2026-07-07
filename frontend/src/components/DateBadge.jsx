import { formatDay, formatMonth } from '../lib/utils'
import { useI18n } from '../lib/i18n'

export default function DateBadge({value}) {
  const {language, t} = useI18n()
  const eventDate = value ? new Date(value) : null
  const daysUntil = eventDate ? Math.ceil((eventDate.getTime() - Date.now()) / 86400000) : null
  const countdown = daysUntil >= 0 && daysUntil <= 14
    ? daysUntil === 0 ? t('Σήμερα') : daysUntil === 1 ? t('Αύριο') : language === 'en' ? `In ${daysUntil} days` : `Σε ${daysUntil} ημέρες`
    : null

  return (
    <span className="date-badge">
      <strong>{formatDay(value, language)}</strong>
      <span>{formatMonth(value, language)}</span>
      {countdown && <em className="date-badge-countdown">{countdown}</em>}
    </span>
  )
}
