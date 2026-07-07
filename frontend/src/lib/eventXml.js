function xmlEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function xmlElement(name, value, indent = '  ') {
  return `${indent}<${name}>${xmlEscape(value)}</${name}>`
}

function formatDate(value) {
  return value ? new Date(value).toISOString() : ''
}

function ticketById(event, id) {
  return event.ticket_types?.find(ticket => Number(ticket.id) === Number(id))
}

function eventXml({event, bookings, owner}) {
  const categories = Array.isArray(event.categories) ? event.categories : []
  const lines = [`  <Event EventID="${xmlEscape(event.id)}">`]
  lines.push(xmlElement('Title', event.title))
  categories.forEach(category => lines.push(xmlElement('Category', category.name || category)))
  lines.push(xmlElement('EventType', event.type))
  lines.push(xmlElement('Venue', event.venue))
  lines.push(xmlElement('Address', event.address))
  lines.push(xmlElement('City', event.city))
  lines.push(xmlElement('Country', event.country))
  if (event.cord_latitude != null || event.cord_longitude != null) {
    lines.push(`  <GeoLocation Latitude="${xmlEscape(event.cord_latitude)}" Longitude="${xmlEscape(event.cord_longitude)}"/>`)
  }
  lines.push(xmlElement('StartDateTime', formatDate(event.start_time)))
  lines.push(xmlElement('EndDateTime', formatDate(event.end_time)))
  lines.push(xmlElement('Capacity', event.capacity))
  lines.push('  <TicketTypes>')
  event.ticket_types?.forEach(ticket => {
    lines.push(`    <TicketType TicketTypeID="${xmlEscape(ticket.id)}">`)
    lines.push(xmlElement('Name', ticket.name, '      '))
    lines.push(xmlElement('Price', Number(ticket.price || 0).toFixed(2), '      '))
    lines.push(xmlElement('Quantity', ticket.quantity, '      '))
    lines.push(xmlElement('Available', ticket.available, '      '))
    lines.push(xmlElement('Description', ticket.description, '      '))
    lines.push('    </TicketType>')
  })
  lines.push('  </TicketTypes>')
  lines.push('  <Bookings>')
  bookings.forEach(booking => {
    const ticket = ticketById(event, booking.ticket_type_id)
    lines.push(`    <Booking BookingID="${xmlEscape(booking.id)}">`)
    lines.push(`      <Attendee UserID="${xmlEscape(booking.user?.id)}"/>`)
    lines.push(xmlElement('Time', formatDate(booking.created_time), '      '))
    lines.push(xmlElement('TicketTypeRef', ticket?.id ?? booking.ticket_type_id, '      '))
    lines.push(xmlElement('NumberOfTickets', booking.count, '      '))
    lines.push(xmlElement('TotalCost', Number(booking.total_cost || 0).toFixed(2), '      '))
    lines.push(xmlElement('BookingStatus', booking.state, '      '))
    lines.push('    </Booking>')
  })
  lines.push('  </Bookings>')
  lines.push(`  <Organizer UserID="${xmlEscape(owner?.id ?? event.user_id)}"/>`)
  lines.push(xmlElement('Status', event.state))
  lines.push(xmlElement('Description', event.description))
  if (event.medias?.length) {
    lines.push('  <Media>')
    event.medias.forEach(media => lines.push(xmlElement('Photo', media.url, '    ')))
    lines.push('  </Media>')
  }
  lines.push('  </Event>')
  return lines.join('\n')
}

export function buildEventsXml(records) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Events>',
    ...records.map(eventXml),
    '</Events>',
    '',
  ].join('\n')
}

function eventJson({event, bookings, owner}) {
  return {
    event_id: event.id,
    title: event.title,
    categories: (event.categories || []).map(category => category.name || category),
    event_type: event.type,
    venue: event.venue,
    address: event.address,
    city: event.city,
    country: event.country,
    geo_location: event.cord_latitude != null || event.cord_longitude != null
      ? {latitude: event.cord_latitude, longitude: event.cord_longitude}
      : null,
    start_date_time: formatDate(event.start_time),
    end_date_time: formatDate(event.end_time),
    capacity: event.capacity,
    ticket_types: (event.ticket_types || []).map(ticket => ({
      ticket_type_id: ticket.id,
      name: ticket.name,
      price: Number(ticket.price || 0),
      quantity: ticket.quantity,
      available: ticket.available,
      description: ticket.description,
    })),
    bookings: bookings.map(booking => ({
      booking_id: booking.id,
      attendee_user_id: booking.user?.id,
      time: formatDate(booking.created_time),
      ticket_type_ref: booking.ticket_type_id,
      number_of_tickets: booking.count,
      total_cost: Number(booking.total_cost || 0),
      booking_status: booking.state,
    })),
    organizer_user_id: owner?.id ?? event.user_id,
    status: event.state,
    description: event.description,
    media: (event.medias || []).map(media => media.url),
  }
}

export function buildEventsJson(records) {
  return JSON.stringify({events: records.map(eventJson)}, null, 2)
}

export function downloadXml(xml, filename) {
  const blob = new Blob([xml], {type: 'application/xml;charset=utf-8'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function downloadJson(json, filename) {
  const blob = new Blob([json], {type: 'application/json;charset=utf-8'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
