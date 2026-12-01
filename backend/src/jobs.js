// Tareas programadas: recordatorio 24 h antes del turno y reintento de envíos fallidos.
import cron from "node-cron"
import { query } from "./db.js"
import { notify } from "./notify.js"
import { recordatorio } from "./messages.js"

export async function sendDueReminders() {
  const due = await query(`SELECT a.*, d.name dealer_name, d.address dealer_address FROM appointments a LEFT JOIN dealers d ON d.id = a.dealer_id
    WHERE a.status = 'Programado' AND a.reminder_active AND a.reminder_sent_at IS NULL AND a.reminder_destination IS NOT NULL
      AND TIMESTAMP(a.date, STR_TO_DATE(a.time, '%H:%i')) BETWEEN NOW() AND NOW() + INTERVAL 24 HOUR`)
  for (const a of due) {
    const appt = { ...a, date: String(a.date).slice(0, 10) }
    const m = recordatorio(appt, { name: a.dealer_name, address: a.dealer_address })
    const r = await notify({ userId: a.user_id, channel: a.reminder_channel, destination: a.reminder_destination, ...m })
    if (r.status !== "error") await query("UPDATE appointments SET reminder_sent_at = NOW() WHERE id = ?", [a.id])
  }
  return due.length
}

export function startJobs() {
  cron.schedule("*/5 * * * *", () => sendDueReminders().catch((e) => console.error("[jobs] recordatorios:", e.message)))
  console.log("Tareas programadas activas: recordatorios cada 5 minutos.")
}
