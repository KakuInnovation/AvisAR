// Convierte filas de MySQL al mismo formato que usa el front (frontend/src/data/avisar-db.ts).
export const normalizePlate = (p = "") => p.replace(/[\s-]/g, "").toUpperCase()

export const toRecall = (c) => ({
  id: c.id, title: c.title, component: c.component, risk: c.risk, description: c.description,
  danger: c.danger, action: c.action, campaign: c.campaign, date: c.date_label, contact: c.contact,
})

export const today = () => {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
}

export const toVehicle = (v, recalls, consultedAt = today()) => ({
  id: v.id, plate: v.plate, vin: v.vin || undefined, brand: v.brand, model: v.model,
  version: v.version, year: String(v.year), recalls: recalls.map(toRecall), consultedAt,
})

export const toAlert = (a) => ({ id: a.id, vehicle: a.vehicle, plate: a.plate, channel: a.channel, destination: a.destination, active: Boolean(a.active) })

export const toDealer = (d) => ({
  id: d.id, name: d.name, brand: d.brand, address: d.address, neighborhood: d.neighborhood,
  distanceKm: Number(d.distance_km), days: d.days, hours: d.hours, x: Number(d.x), y: Number(d.y), lat: Number(d.lat), lng: Number(d.lng),
})

export const toAppointment = (a) => ({
  id: a.id, code: a.code, userId: a.user_id, plate: a.plate, vehicle: a.vehicle, recallId: a.recall_id,
  dealerId: a.dealer_id, date: String(a.date).slice(0, 10), time: a.time, reminderChannel: a.reminder_channel,
  reminderDestination: a.reminder_destination ?? undefined, reminderActive: Boolean(a.reminder_active), status: a.status,
})
