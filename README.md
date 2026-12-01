# AvisAR
La seguridad de tu auto, en claro y a tiempo.

Webapp AvisAR: consulta de campañas de seguridad (recalls) por patente, VIN o marca y modelo; alertas por WhatsApp o e-mail; y reserva de turno de reparación en un concesionario oficial, con recordatorio y cierre del caso. Proyecto del Equipo 10 del Seminario de Integración Profesional (UADE).

Prototipo en [Figma Make](https://www.figma.com/make/vhgCbh50d0p20249fDlzC3/Prototipo-AvisaAR-plataforma) · Webapp publicada: https://avisar-eta.vercel.app/

## Estructura

| Carpeta | Qué contiene | Dónde corre |
|---|---|---|
| `frontend/` | Webapp en React 19, TypeScript, Vite y Tailwind CSS v4 | Vercel |
| `backend/` | API REST en Node.js, MySQL, webhook de WhatsApp y tareas programadas | Servidor propio (en el MVP, una notebook que simula el VPS) |

Los datos personales quedan en el servidor propio; Vercel solo entrega archivos públicos. `vercel.json` le indica a Vercel que construya la carpeta `frontend/`.

## Correrlo

Requiere Node.js 20 o superior. Para el backend, además, MySQL 8: ver [backend/README.md](backend/README.md).

```bash
# Front
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # build de producción en frontend/dist/
```

Sin la variable `VITE_API_URL`, la webapp funciona en **modo demo local**: los datos viven en el navegador, como en el prototipo. Con `VITE_API_URL=http://localhost:3000` (archivo `frontend/.env.local`, ver `frontend/.env.example`) se conecta a la API; si el servidor no responde, vuelve sola al modo local. Un indicador abajo a la izquierda muestra en qué modo está.

La webapp publicada en Vercel también puede usar un servidor propio sin cambiar la configuración de Vercel: abrí https://avisar-eta.vercel.app/?api=local en la computadora donde corre el backend (queda recordado en ese navegador). Con `?api=off` vuelve al modo demo local. Chrome puede pedir permiso para acceder a la red local: hay que aceptarlo.

Cuentas demo: `usuario@avisar.com` / `segura123` y `martina@demo.avisar.com` / `demo1234` (vehículos del parque real).

## Datos

- **Vehículos:** además de los de las cuentas demo, la base incluye una muestra de autos y SUV del parque real tomada de los datos abiertos de la DNRPA ([datos.gob.ar](https://datos.gob.ar), licencia CC BY 4.0): transferencias de enero a septiembre de 2026 e inscripciones iniciales de septiembre de 2026. De cada registro se usan solo marca, modelo, versión, año y provincia; los datos de los titulares no se usan.
- **Patentes y VIN:** son ficticios. El dataset de la DNRPA no publica dominio ni VIN.
- **Campañas:** son ficticias (códigos `DEMO-`) y no corresponden a recalls reales.
- **Personas y turnos:** las cuentas son ficticias. El mapa de concesionarios usa OpenStreetMap con coordenadas aproximadas.

La base de demostración se define en `frontend/src/data/avisar-db.ts`; el backend la carga en MySQL con `npm run setup`. Para regenerar la muestra de vehículos, descargá los CSV de la DNRPA y corré:

```bash
pip install pandas
python3 frontend/scripts/ampliar_datos_demo.py --altas dnrpa-inscripciones-iniciales-autos-202609.csv \
  --transferencias dnrpa-transferencias-autos-2026*.csv
```
