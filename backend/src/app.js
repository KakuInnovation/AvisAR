import express from "express"
import cors from "cors"
import { config } from "./config.js"
import { api } from "./routes/api.js"
import { whatsapp } from "./routes/whatsapp.js"

export function createApp() {
  const app = express()
  app.disable("x-powered-by")
  // Permite que el front publicado en Vercel (https) llame a la API en la notebook (localhost):
  // Chrome pide este encabezado para pedidos de un sitio público a la red local.
  app.use((req, res, next) => {
    if (req.headers["access-control-request-private-network"]) res.setHeader("Access-Control-Allow-Private-Network", "true")
    next()
  })
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)), credentials: false }))
  app.use(express.json({ limit: "200kb" }))
  app.use("/api", api)
  app.use("/webhooks/whatsapp", whatsapp)
  app.get("/", (_req, res) => res.json({ servicio: "AvisAR API", salud: "/api/health" }))
  app.use((err, _req, res, _next) => {
    console.error(err)
    res.status(500).json({ error: "Error interno del servidor" })
  })
  return app
}
