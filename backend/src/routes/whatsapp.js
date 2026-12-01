// Webhook de la Cloud API de Meta: verificación (GET) y mensajes entrantes (POST).
// Interpreta las respuestas del conductor: CONFIRMAR, REPROGRAMAR, CANCELAR y BAJA.
import { Router } from "express"
import { config } from "../config.js"
import { query } from "../db.js"
import { notify, logInbound, waNumber } from "../notify.js"

export const whatsapp = Router()

whatsapp.get("/", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === config.whatsapp.verifyToken) return res.status(200).send(req.query["hub.challenge"])
  res.sendStatus(403)
})

const intentOf = (text = "") => {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase()
  if (/^BAJA|STOP|NO QUIERO/.test(t)) return "BAJA"
  if (/^CANCEL/.test(t)) return "CANCELAR"
  if (/^REPROG|CAMBIAR/.test(t)) return "REPROGRAMAR"
  if (/^CONFIRM|^SI\b|^OK/.test(t)) return "CONFIRMAR"
  return null
}

export async function handleInbound(from, text) {
  const digits = waNumber(from)
  const users = await query("SELECT id, phone FROM users")
  const alerts = await query("SELECT owner_id, destination FROM alerts WHERE channel = 'WhatsApp'")
  const apts = await query("SELECT user_id, reminder_destination FROM appointments WHERE reminder_channel = 'WhatsApp'")
  const match = (p) => p && waNumber(p).slice(-10) === digits.slice(-10)
  const userId = users.find((u) => match(u.phone))?.id ?? alerts.find((a) => match(a.destination))?.owner_id ?? apts.find((a) => match(a.reminder_destination))?.user_id ?? null
  await logInbound({ userId, channel: "WhatsApp", destination: digits, kind: "respuesta", body: text })
  const intent = intentOf(text)
  if (!userId || !intent) return { userId, intent }
  const reply = (body, kind) => notify({ userId, channel: "WhatsApp", destination: digits, kind, body })
  const [apt] = await query("SELECT * FROM appointments WHERE user_id = ? AND status = 'Programado' ORDER BY date, time LIMIT 1", [userId])
  if (intent === "BAJA") {
    await query("UPDATE alerts SET active = FALSE WHERE owner_id = ? AND channel = 'WhatsApp'", [userId])
    await query("UPDATE appointments SET reminder_active = FALSE WHERE user_id = ? AND reminder_channel = 'WhatsApp'", [userId])
    await query("UPDATE users SET consent_accepted = FALSE WHERE id = ?", [userId])
    await reply("AvisAR: listo, te dimos de baja de los avisos por WhatsApp. Podés volver a activarlos desde la web cuando quieras.", "baja")
  } else if (!apt) {
    await reply("AvisAR: no encontramos un turno programado a tu nombre.", "sin-turno")
  } else if (intent === "CONFIRMAR") {
    await query("UPDATE appointments SET confirmed_at = NOW() WHERE id = ?", [apt.id])
    await reply(`AvisAR: ¡gracias! Tu turno ${apt.code} queda confirmado.`, "confirmado")
  } else if (intent === "CANCELAR") {
    await query("UPDATE appointments SET status = 'Cancelado' WHERE id = ?", [apt.id])
    const [v] = await query("SELECT id FROM vehicles WHERE plate = ? LIMIT 1", [apt.plate])
    if (v) await query("UPDATE repair_status SET status = 'Pendiente de revisión' WHERE owner_id = ? AND vehicle_id = ? AND campaign_id = ?", [userId, v.id, apt.recall_id])
    await reply(`AvisAR: cancelamos el turno ${apt.code}. La campaña sigue pendiente: podés reservar otro en ${config.frontUrl}`, "cancelado")
  } else if (intent === "REPROGRAMAR") {
    await reply(`AvisAR: para elegir otro día entrá a Mis turnos en ${config.frontUrl} y tocá Reprogramar en el turno ${apt.code}.`, "reprogramar")
  }
  return { userId, intent }
}

whatsapp.post("/", async (req, res) => {
  res.sendStatus(200) // Meta exige responder rápido; el procesamiento sigue después
  try {
    for (const entry of req.body?.entry ?? [])
      for (const change of entry.changes ?? [])
        for (const m of change.value?.messages ?? []) {
          const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? ""
          await handleInbound(m.from, text)
        }
  } catch (err) {
    console.error("[webhook] error:", err.message)
  }
})
