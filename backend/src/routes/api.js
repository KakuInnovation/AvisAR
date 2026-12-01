import { Router } from "express"
import bcrypt from "bcryptjs"
import { query, pool } from "../db.js"
import { createSession, requireUser } from "../auth.js"
import { normalizePlate, toVehicle, toAlert, toDealer, toAppointment } from "../mappers.js"
import { notify } from "../notify.js"
import { alertaActivada, turnoConfirmado, icsFor } from "../messages.js"
import { whatsappMode, emailMode } from "../config.js"

export const api = Router()
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next)
const SLOTS = ["8:30", "9:30", "10:30", "11:30", "12:30", "13:30", "14:30", "15:30"]

const campaignsFor = (v) => query("SELECT * FROM campaigns WHERE brand = ? AND model = ? AND ? BETWEEN year_from AND year_to ORDER BY FIELD(risk,'CRÍTICO','ALTO','MEDIO')", [v.brand, v.model, Number(v.year)])

api.get("/health", wrap(async (_req, res) => {
  await query("SELECT 1")
  res.json({ ok: true, db: "conectada", whatsapp: whatsappMode(), email: emailMode() })
}))

/* ---------- Autenticación ---------- */
api.post("/auth/login", wrap(async (req, res) => {
  const { email = "", password = "" } = req.body || {}
  const [u] = await query("SELECT * FROM users WHERE email = ?", [String(email).trim().toLowerCase()])
  if (!u || !bcrypt.compareSync(String(password), u.password_hash)) return res.status(401).json({ error: "El e-mail o la contraseña no son correctos." })
  const token = await createSession(u.id)
  res.json({ token, user: { id: u.id, name: u.name, email: u.email } })
}))

api.post("/auth/logout", requireUser, wrap(async (req, res) => {
  await query("DELETE FROM sessions WHERE token = ?", [req.token])
  res.json({ ok: true })
}))

/* ---------- Consulta de vehículos y campañas (sin registro) ---------- */
api.get("/vehicles/search", wrap(async (req, res) => {
  const { plate, vin, brand, model, version, year } = req.query
  let v
  if (plate) [v] = await query("SELECT * FROM vehicles WHERE plate_normalized = ? LIMIT 1", [normalizePlate(String(plate))])
  else if (vin) [v] = await query("SELECT * FROM vehicles WHERE vin = ? LIMIT 1", [String(vin).toUpperCase()])
  else if (brand && model && version && year) {
    const [exists] = await query("SELECT 1 FROM vehicles WHERE brand = ? AND model = ? AND version = ? LIMIT 1", [brand, model, version])
    if (exists) v = { id: `${brand}-${model}-${year}`.toLowerCase().replace(/\s+/g, "-"), plate: "Sin patente", vin: "", brand, model, version, year }
  }
  if (!v) return res.status(404).json({ error: "No encontramos ese vehículo" })
  res.json(toVehicle(v, await campaignsFor(v)))
}))

/* ---------- Concesionarios y agenda ---------- */
api.get("/dealers", wrap(async (req, res) => {
  const rows = await query("SELECT * FROM dealers WHERE brand = ? ORDER BY distance_km", [String(req.query.brand || "")])
  res.json(rows.map(toDealer))
}))

/** Próximos 10 días hábiles; un horario está ocupado si ya hay un turno programado en ese concesionario. */
api.get("/dealers/:id/days", wrap(async (req, res) => {
  const booked = await query("SELECT DATE_FORMAT(date,'%Y-%m-%d') d, time FROM appointments WHERE dealer_id = ? AND status = 'Programado' AND date >= CURDATE()", [req.params.id])
  const taken = new Set(booked.map((b) => `${b.d} ${b.time}`))
  const days = []
  const cursor = new Date(); cursor.setHours(12, 0, 0, 0); cursor.setDate(cursor.getDate() + 1)
  while (days.length < 10) {
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6) {
      const date = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`
      const seed = [...`${req.params.id}-${date}`].reduce((s, c) => s + c.charCodeAt(0), 0)
      days.push({ date, slots: SLOTS.map((time, i) => ({ time, occupied: days.length === 4 || (seed + i * 3) % 4 === 0 || taken.has(`${date} ${time}`) })) })
    }
    cursor.setDate(cursor.getDate() + 1)
  }
  res.json(days)
}))

/* ---------- Cuenta del usuario ---------- */
api.use("/me", requireUser)

api.get("/me/state", wrap(async (req, res) => {
  const id = req.user.id
  const [queries, alerts, repairs, appointments] = await Promise.all([
    query("SELECT vehicle_json FROM queries WHERE owner_id = ? ORDER BY position", [id]),
    query("SELECT * FROM alerts WHERE owner_id = ? ORDER BY created_at DESC", [id]),
    query("SELECT vehicle_id, campaign_id, status FROM repair_status WHERE owner_id = ?", [id]),
    query("SELECT * FROM appointments WHERE user_id = ? ORDER BY date DESC, time DESC", [id]),
  ])
  res.json({
    queries: queries.map((q) => (typeof q.vehicle_json === "string" ? JSON.parse(q.vehicle_json) : q.vehicle_json)),
    alerts: alerts.map(toAlert),
    repairStatuses: Object.fromEntries(repairs.map((r) => [`${r.vehicle_id}:${r.campaign_id}`, r.status])),
    appointments: appointments.map(toAppointment),
  })
}))

/** Reemplaza el historial de "Mis consultas" (máximo 8, el más reciente primero). */
api.put("/me/queries", wrap(async (req, res) => {
  const list = Array.isArray(req.body) ? req.body.slice(0, 8) : []
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.query("DELETE FROM queries WHERE owner_id = ?", [req.user.id])
    if (list.length) await conn.query("INSERT INTO queries (owner_id, plate, position, vehicle_json, consulted_at) VALUES ?",
      [list.map((v, i) => [req.user.id, v.plate, i, JSON.stringify(v), v.consultedAt || ""])])
    await conn.commit()
  } catch (e) { await conn.rollback(); throw e } finally { conn.release() }
  res.json({ ok: true })
}))

api.post("/me/alerts", wrap(async (req, res) => {
  const a = req.body || {}
  if (!a.id || !a.plate || !["WhatsApp", "E-mail"].includes(a.channel) || !a.destination) return res.status(400).json({ error: "Alerta incompleta" })
  await query("INSERT INTO alerts (id, owner_id, vehicle, plate, channel, destination, active) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE channel=VALUES(channel), destination=VALUES(destination), active=VALUES(active)",
    [a.id, req.user.id, a.vehicle || a.plate, a.plate, a.channel, a.destination, a.active !== false])
  await query("UPDATE users SET consent_accepted = TRUE, consent_at = COALESCE(consent_at, NOW()) WHERE id = ?", [req.user.id])
  const m = alertaActivada(a)
  const sent = await notify({ userId: req.user.id, channel: a.channel, destination: a.destination, ...m })
  res.status(201).json({ ok: true, notification: sent.status })
}))

api.patch("/me/alerts/:id", wrap(async (req, res) => {
  await query("UPDATE alerts SET active = ? WHERE id = ? AND owner_id = ?", [Boolean(req.body?.active), req.params.id, req.user.id])
  res.json({ ok: true })
}))

api.delete("/me/alerts/:id", wrap(async (req, res) => {
  await query("DELETE FROM alerts WHERE id = ? AND owner_id = ?", [req.params.id, req.user.id])
  res.json({ ok: true })
}))

/** Estados de reparación por "vehicleId:campaignId". */
api.put("/me/repairs", wrap(async (req, res) => {
  const entries = Object.entries(req.body || {})
  for (const [key, status] of entries) {
    const i = key.lastIndexOf(":")
    await query("INSERT INTO repair_status (owner_id, vehicle_id, campaign_id, status) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status = VALUES(status)",
      [req.user.id, key.slice(0, i), key.slice(i + 1), status])
  }
  res.json({ ok: true })
}))

/** Crea o actualiza un turno. Al crearlo (o reprogramarlo) envía la confirmación por el canal elegido. */
api.put("/me/appointments/:id", wrap(async (req, res) => {
  const a = { ...req.body, id: req.params.id }
  const [prev] = await query("SELECT * FROM appointments WHERE id = ? AND user_id = ?", [a.id, req.user.id])
  if (a.status === "Programado" && (!prev || prev.date !== a.date || prev.time !== a.time || prev.dealer_id !== a.dealerId)) {
    const [clash] = await query("SELECT id FROM appointments WHERE dealer_id = ? AND date = ? AND time = ? AND status = 'Programado' AND id <> ?", [a.dealerId, a.date, a.time, a.id])
    if (clash) return res.status(409).json({ error: "Ese horario ya fue tomado. Elegí otro." })
  }
  const rescheduled = prev && (prev.date !== a.date || prev.time !== a.time)
  await query(`INSERT INTO appointments (id, code, user_id, plate, vehicle, recall_id, dealer_id, date, time, reminder_channel, reminder_destination, reminder_active, status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE dealer_id=VALUES(dealer_id), date=VALUES(date), time=VALUES(time),
    reminder_channel=VALUES(reminder_channel), reminder_destination=VALUES(reminder_destination), reminder_active=VALUES(reminder_active), status=VALUES(status),
    reminder_sent_at = IF(VALUES(date) <> date OR VALUES(time) <> time, NULL, reminder_sent_at)`,
    [a.id, a.code, req.user.id, a.plate, a.vehicle, a.recallId, a.dealerId, a.date, a.time, a.reminderChannel, a.reminderDestination ?? null, a.reminderActive !== false, a.status])
  let notification = "sin-envio"
  const todayIso = new Date().toLocaleDateString("sv-SE") // AAAA-MM-DD en hora local
  if (a.status === "Programado" && (!prev || rescheduled) && a.reminderDestination && a.date >= todayIso) {
    const [dealer] = await query("SELECT * FROM dealers WHERE id = ?", [a.dealerId])
    const [camp] = await query("SELECT title FROM campaigns WHERE id = ?", [a.recallId])
    const m = turnoConfirmado(a, dealer, camp?.title ?? "Reparación de campaña")
    const attachments = a.reminderChannel === "E-mail" ? [{ filename: `turno-${a.code}.ics`, content: icsFor(a, dealer, camp?.title ?? ""), contentType: "text/calendar" }] : undefined
    notification = (await notify({ userId: req.user.id, channel: a.reminderChannel, destination: a.reminderDestination, attachments, ...m })).status
  }
  res.json({ ok: true, notification })
}))

/** Mensajes enviados y recibidos por la cuenta (para mostrar en la demo). */
api.get("/me/messages", wrap(async (req, res) => {
  res.json(await query("SELECT direction, channel, destination, kind, body, status, created_at FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT 50", [req.user.id]))
}))
