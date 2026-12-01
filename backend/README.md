# AvisAR · Backend

API REST, webhook de WhatsApp y tareas programadas de AvisAR, sobre Node.js y MySQL.
En el MVP corre en una notebook que simula el VPS de producción; la carpeta `deploy/` tiene la configuración para el VPS.

## Qué hace

| Pieza | Ruta | Para qué |
|---|---|---|
| Salud | `GET /api/health` | Estado de la base y modo de WhatsApp y e-mail (`real` o `simulado`) |
| Login | `POST /api/auth/login` | Devuelve un token de sesión |
| Consulta | `GET /api/vehicles/search?plate=` · `?vin=` · `?brand&model&version&year` | Vehículo con sus campañas, sin registro |
| Concesionarios | `GET /api/dealers?brand=` · `GET /api/dealers/:id/days` | Red oficial por cercanía y agenda; los horarios ya reservados aparecen ocupados |
| Cuenta | `GET /api/me/state` | Consultas, alertas, estados de reparación y turnos del usuario |
| Alertas | `POST/PATCH/DELETE /api/me/alerts` | Al activar una alerta envía la confirmación por WhatsApp o e-mail |
| Turnos | `PUT /api/me/appointments/:id` | Crea o reprograma; controla que el horario esté libre y envía la confirmación (con .ics por e-mail) |
| Mensajes | `GET /api/me/messages` | Lo que se envió y recibió, real o simulado |
| Webhook | `GET/POST /webhooks/whatsapp` | Verificación de Meta y respuestas del conductor: CONFIRMAR, REPROGRAMAR, CANCELAR y BAJA |
| Tareas | cada 5 minutos | Recordatorio 24 h antes del turno |

Sin credenciales de Meta o SMTP, los mensajes no salen: se guardan en la tabla `messages` con estado `simulado` y se muestran en la consola. La demo funciona igual.

## Instalación en Windows (una sola vez)

1. **Node.js 20 o superior.** En una terminal (PowerShell): `winget install OpenJS.NodeJS.LTS`, o descargarlo de nodejs.org.
2. **MySQL 8 Community Server.** `winget install Oracle.MySQL`, o el instalador de dev.mysql.com. Durante la instalación, anotar la contraseña de `root`.
3. En esta carpeta (`backend`), copiar `.env.example` como `.env` y completar:
   - `DB_PASSWORD`: una clave nueva para el usuario `avisar` que se va a crear.
   - `DB_ROOT_PASSWORD`: la contraseña de `root` del paso 2.
4. Instalar y crear la base con los datos de demostración:

```powershell
cd backend
npm install
npm run setup
```

`npm run setup` crea la base `avisar`, el usuario de la aplicación y las tablas, y carga los mismos datos de demostración que usa el front (`frontend/src/data/avisar-db.ts`). Se puede volver a correr para reiniciar la demo.

## Uso

```powershell
cd backend
npm start
```

O doble clic en `iniciar-api.cmd`. La API queda en http://localhost:3000; `http://localhost:3000/api/health` debe responder `"ok": true`.

Para el front, en otra terminal:

```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

La webapp queda en http://localhost:5173 y abajo a la izquierda muestra «Servidor conectado».

## WhatsApp real (opcional)

1. En developers.facebook.com, crear una app de tipo Business y agregar el producto WhatsApp. Meta entrega un número de prueba.
2. En «API Setup», agregar como destinatarios los celulares que se van a usar en la demo y copiar el token temporal y el «Phone number ID» en `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID`.
3. Meta solo entrega texto libre si el conductor le escribió al número en las últimas 24 horas. Para la demo alcanza con mandar un «Hola» desde el celular antes de empezar. Fuera de esa ventana hay que usar plantillas aprobadas (`WHATSAPP_TEMPLATE_*`).
4. Para recibir las respuestas, Meta necesita una URL pública con HTTPS. Con la notebook alcanza un túnel: `winget install Cloudflare.cloudflared` y `cloudflared tunnel --url http://localhost:3000`. La URL que muestra, más `/webhooks/whatsapp`, se carga en Meta como «Callback URL», con `WHATSAPP_VERIFY_TOKEN` como «Verify token», y se suscribe el campo `messages`.

## E-mail real (opcional)

Completar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASSWORD` con un proveedor transaccional o con una cuenta de Gmail y una contraseña de aplicación.

## Producción (VPS)

`deploy/nginx-avisar.conf` publica la API con HTTPS detrás de Nginx y `deploy/avisar-api.service` la deja como servicio que se reinicia solo. En el VPS, MySQL no se expone a internet y el firewall abre solo los puertos 22, 80 y 443.
