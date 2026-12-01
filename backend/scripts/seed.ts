// Carga la base de demostración desde la misma fuente que usa el front (frontend/src/data/avisar-db.ts),
// para que el back y el modo local del front muestren exactamente los mismos datos.
import bcrypt from "bcryptjs"
import { pool } from "../src/db.js"
import { USERS, VEHICLES, OWNERSHIPS, CAMPAIGNS, REPAIR_STATUS, ALERTS, QUERY_HISTORY, DEALERS, appointmentsOf, toAppVehicle } from "../../frontend/src/data/avisar-db"

const dmy = (s: string | null) => {
  if (!s) return null
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const [d, m, y] = s.split("/")
  return y && m && d ? `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : null
}

async function bulk(table: string, cols: string[], rows: unknown[][]) {
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500)
    await pool.query(`INSERT INTO ${table} (${cols.join(",")}) VALUES ?`, [chunk])
  }
  console.log(`${table}: ${rows.length}`)
}

const conn = pool
await conn.query("SET FOREIGN_KEY_CHECKS=0")
for (const t of ["messages", "sessions", "appointments", "queries", "alerts", "repair_status", "dealers", "campaigns", "ownerships", "vehicles", "users"]) await conn.query(`TRUNCATE TABLE ${t}`)
await conn.query("SET FOREIGN_KEY_CHECKS=1")

await bulk("users", ["id", "name", "full_name", "email", "password_hash", "phone", "province", "consent_accepted", "consent_at", "consent_text", "created_at"],
  USERS.map((u) => [u.id, u.name, u.fullName, u.email, bcrypt.hashSync(u.password, 10), u.phone, u.province, u.consent.accepted, dmy(u.consent.acceptedAt), u.consent.text, dmy(u.createdAt) ?? new Date()]))
await bulk("vehicles", ["id", "plate", "plate_normalized", "vin", "brand", "model", "version", "year", "province"],
  VEHICLES.map((v) => [v.id, v.plate, v.plateNormalized, v.vin, v.brand, v.model, v.version, Number(v.year), v.province ?? null]))
await bulk("ownerships", ["id", "vehicle_id", "owner_id", "role", "since", "until", "source", "verified"],
  OWNERSHIPS.map((o) => [o.id, o.vehicleId, o.ownerId, o.role, dmy(o.since), dmy(o.until), o.source, o.verified]))
await bulk("campaigns", ["id", "campaign", "brand", "model", "year_from", "year_to", "title", "component", "risk", "description", "danger", "action", "date_label", "published_at", "contact"],
  CAMPAIGNS.map((c) => [c.id, c.campaign, c.brand, c.model, c.yearFrom, c.yearTo, c.title, c.component, c.risk, c.description, c.danger, c.action, c.date, dmy(c.publishedAt), c.contact]))
await bulk("dealers", ["id", "name", "brand", "address", "neighborhood", "distance_km", "days", "hours", "x", "y", "lat", "lng"],
  DEALERS.map((d) => [d.id, d.name, d.brand, d.address, d.neighborhood, d.distanceKm, d.days, d.hours, d.x, d.y, d.lat, d.lng]))
await bulk("repair_status", ["owner_id", "vehicle_id", "campaign_id", "status"], REPAIR_STATUS.map((r) => [r.ownerId, r.vehicleId, r.campaignId, r.status]))
await bulk("alerts", ["id", "owner_id", "vehicle", "plate", "channel", "destination", "active"], ALERTS.map((a) => [a.id, a.ownerId, a.vehicle, a.plate, a.channel, a.destination, a.active]))
const byId = new Map(VEHICLES.map((v) => [v.id, v]))
const seen = new Set<string>()
const qrows: unknown[][] = []
QUERY_HISTORY.forEach((q, i) => {
  const v = byId.get(q.vehicleId)
  if (!v || seen.has(`${q.ownerId}|${v.plate}`)) return
  seen.add(`${q.ownerId}|${v.plate}`)
  qrows.push([q.ownerId, v.plate, i, JSON.stringify(toAppVehicle(v, q.consultedAt)), q.consultedAt])
})
await bulk("queries", ["owner_id", "plate", "position", "vehicle_json", "consulted_at"], qrows)
const apts = USERS.flatMap((u) => appointmentsOf(u.id))
await bulk("appointments", ["id", "code", "user_id", "plate", "vehicle", "recall_id", "dealer_id", "date", "time", "reminder_channel", "reminder_destination", "reminder_active", "status"],
  apts.map((a) => [a.id, a.code, a.userId, a.plate, a.vehicle, a.recallId, a.dealerId, a.date, a.time, a.reminderChannel, a.reminderDestination ?? null, a.reminderActive, a.status]))
await pool.end()
console.log("Base de demostración cargada.")
