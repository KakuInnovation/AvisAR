import "dotenv/config"

const env = process.env
export const config = {
  port: Number(env.PORT || 3000),
  corsOrigins: (env.CORS_ORIGINS || "http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean),
  frontUrl: env.FRONT_URL || "http://localhost:5173",
  db: {
    host: env.DB_HOST || "127.0.0.1",
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || "avisar",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "avisar",
    // MySQL 8 pide la clave pública del servidor para autenticar sin TLS. Solo se permite
    // cuando la base está en la misma máquina, donde la conexión no pasa por ninguna red.
    allowPublicKeyRetrieval: ["127.0.0.1", "localhost", "::1"].includes(env.DB_HOST || "127.0.0.1"),
  },
  whatsapp: {
    token: env.WHATSAPP_TOKEN || "",
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || "",
    apiVersion: env.WHATSAPP_API_VERSION || "v21.0",
    verifyToken: env.WHATSAPP_VERIFY_TOKEN || "avisar-verify",
    templates: {
      alerta: env.WHATSAPP_TEMPLATE_ALERTA || "",
      recordatorio: env.WHATSAPP_TEMPLATE_RECORDATORIO || "",
      confirmacion: env.WHATSAPP_TEMPLATE_CONFIRMACION || "",
    },
    lang: env.WHATSAPP_TEMPLATE_LANG || "es_AR",
  },
  smtp: {
    host: env.SMTP_HOST || "",
    port: Number(env.SMTP_PORT || 587),
    user: env.SMTP_USER || "",
    password: env.SMTP_PASSWORD || "",
    from: env.SMTP_FROM || "AvisAR <avisos@avisar.com.ar>",
  },
}
export const whatsappMode = () => (config.whatsapp.token && config.whatsapp.phoneNumberId ? "real" : "simulado")
export const emailMode = () => (config.smtp.host ? "real" : "simulado")
