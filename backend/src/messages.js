// Textos de los avisos, en lenguaje llano. El texto libre es el que se usa sin plantilla aprobada.
import { config } from "./config.js"

const fecha = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })

export function alertaActivada({ vehicle, plate }) {
  return {
    kind: "alerta-activada", subject: `AvisAR: alerta activada para ${plate}`,
    body: `AvisAR: activaste las alertas de campañas de seguridad para ${vehicle} (${plate}). Te avisamos por este medio si aparece una campaña. Para darte de baja respondé BAJA.`,
    template: config.whatsapp.templates.alerta ? { name: config.whatsapp.templates.alerta, params: [vehicle, plate] } : undefined,
  }
}

export function turnoConfirmado(a, dealer, recallTitle) {
  return {
    kind: "turno-confirmado", subject: `AvisAR: turno ${a.code} confirmado`,
    body: `AvisAR: tu turno ${a.code} está confirmado.\n${recallTitle} · ${a.vehicle} (${a.plate})\n${dealer?.name ?? ""}, ${dealer?.address ?? ""}\n${fecha(a.date)} a las ${a.time} h.\nLa reparación es gratuita. Te vamos a recordar el turno 24 h antes.`,
    template: config.whatsapp.templates.confirmacion ? { name: config.whatsapp.templates.confirmacion, params: [a.code, `${fecha(a.date)} ${a.time} h`, dealer?.name ?? ""] } : undefined,
  }
}

export function recordatorio(a, dealer) {
  return {
    kind: "recordatorio-24h", subject: `AvisAR: recordatorio de tu turno ${a.code}`,
    body: `AvisAR: te recordamos tu turno ${a.code} del ${fecha(a.date)} a las ${a.time} h, en ${dealer?.name ?? "el concesionario"} (${dealer?.address ?? ""}). La reparación es gratuita.\nRespondé CONFIRMAR, REPROGRAMAR o CANCELAR.`,
    template: config.whatsapp.templates.recordatorio ? { name: config.whatsapp.templates.recordatorio, params: [a.code, `${fecha(a.date)} ${a.time} h`, dealer?.name ?? ""] } : undefined,
  }
}

/** Archivo de calendario (.ics) para adjuntar al e-mail del turno. */
export function icsFor(a, dealer, recallTitle) {
  const [h, m] = a.time.split(":").map(Number)
  const start = new Date(`${a.date}T00:00:00`); start.setHours(h, m)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AvisAR//Turnos//ES", "BEGIN:VEVENT", `UID:${a.id}@avisar`,
    `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`, `SUMMARY:Turno AvisAR ${a.code}: ${recallTitle}`,
    `LOCATION:${dealer?.name ?? ""} - ${dealer?.address ?? ""}`, "DESCRIPTION:Reparación gratuita de campaña de seguridad.", "END:VEVENT", "END:VCALENDAR"].join("\r\n")
}
