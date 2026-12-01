// Envío de WhatsApp (Cloud API de Meta) y e-mail (SMTP). Sin credenciales, el mensaje se registra como "simulado".
import nodemailer from "nodemailer"
import { config, whatsappMode, emailMode } from "./config.js"
import { query } from "./db.js"

const log = (row) =>
  query("INSERT INTO messages (user_id, direction, channel, destination, kind, body, status, provider_id, error) VALUES (?,?,?,?,?,?,?,?,?)",
    [row.userId ?? null, row.direction ?? "saliente", row.channel, row.destination, row.kind, row.body, row.status, row.providerId ?? null, row.error ?? null])

/** Deja solo dígitos con código de país, como lo pide la Cloud API (ej. 5491123456789). */
export const waNumber = (phone = "") => phone.replace(/\D/g, "")

async function sendWhatsApp({ to, body, template }) {
  const { token, phoneNumberId, apiVersion, lang } = config.whatsapp
  const payload = template?.name
    ? { messaging_product: "whatsapp", to, type: "template", template: { name: template.name, language: { code: lang },
        components: template.params?.length ? [{ type: "body", parameters: template.params.map((text) => ({ type: "text", text: String(text) })) }] : undefined } }
    : { messaging_product: "whatsapp", to, type: "text", text: { preview_url: true, body } }
  const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`)
  return data?.messages?.[0]?.id
}

let transporter
async function sendEmail({ to, subject, text, attachments }) {
  transporter ??= nodemailer.createTransport({ host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined })
  const info = await transporter.sendMail({ from: config.smtp.from, to, subject, text, attachments })
  return info.messageId
}

/**
 * Envía un aviso por el canal elegido.
 * @param {{userId?:string, channel:'WhatsApp'|'E-mail', destination:string, kind:string, subject?:string, body:string,
 *          template?:{name:string, params?:string[]}, attachments?:any[]}} msg
 */
export async function notify(msg) {
  const isWa = msg.channel === "WhatsApp"
  const mode = isWa ? whatsappMode() : emailMode()
  const destination = isWa ? waNumber(msg.destination) : msg.destination
  if (mode === "simulado") {
    console.log(`[${msg.channel} simulado] ${msg.kind} → ${destination}\n${msg.body}\n`)
    await log({ ...msg, destination, status: "simulado" })
    return { status: "simulado" }
  }
  try {
    const providerId = isWa
      ? await sendWhatsApp({ to: destination, body: msg.body, template: msg.template })
      : await sendEmail({ to: destination, subject: msg.subject || "AvisAR", text: msg.body, attachments: msg.attachments })
    await log({ ...msg, destination, status: "enviado", providerId })
    return { status: "enviado", providerId }
  } catch (err) {
    console.error(`[${msg.channel}] error al enviar ${msg.kind}:`, err.message)
    await log({ ...msg, destination, status: "error", error: err.message })
    return { status: "error", error: err.message }
  }
}

export const logInbound = (row) => log({ ...row, direction: "entrante", status: "recibido" })
