import { config, whatsappMode, emailMode } from "./config.js"
import { createApp } from "./app.js"
import { startJobs } from "./jobs.js"

createApp().listen(config.port, () => {
  console.log(`AvisAR API escuchando en http://localhost:${config.port}`)
  console.log(`WhatsApp: ${whatsappMode()} · E-mail: ${emailMode()} · CORS: ${config.corsOrigins.join(", ")}`)
  startJobs()
})
