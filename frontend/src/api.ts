// Cliente de la API de AvisAR. Si VITE_API_URL no está definida o el servidor no responde,
// la app funciona en modo demo local (datos en el navegador), como el prototipo original.
import type { AppAlert, AppAppointment, AppDealer, AppVehicle, AppointmentDay, SearchInput } from "./data/avisar-db"

/**
 * Dirección de la API. Orden de prioridad:
 * 1. VITE_API_URL (build local con frontend/.env.local).
 * 2. Parámetro ?api= en la URL, que queda recordado en este navegador:
 *    ?api=local → http://localhost:3000 · ?api=https://otra-url → esa URL · ?api=off → modo demo local.
 * Sin ninguno, la app no intenta conectarse a nada y funciona en modo demo local.
 */
function resolveBase(): string {
  const fromEnv = (import.meta.env.VITE_API_URL as string | undefined) || ""
  if (fromEnv) return fromEnv.replace(/\/$/, "")
  try {
    const param = new URLSearchParams(window.location.search).get("api")
    if (param === "off") localStorage.removeItem("avisar-api")
    else if (param === "local") localStorage.setItem("avisar-api", "http://localhost:3000")
    else if (param && /^https?:\/\//.test(param)) localStorage.setItem("avisar-api", param)
    return (localStorage.getItem("avisar-api") || "").replace(/\/$/, "")
  } catch {
    return ""
  }
}
const BASE = resolveBase()
let online = false
let token = ""

export const apiConfigured = () => Boolean(BASE)
export const isOnline = () => online
export const setToken = (t: string | undefined) => { token = t || "" }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers || {}) },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw Object.assign(new Error(body.error || `HTTP ${res.status}`), { status: res.status })
  }
  return res.json() as Promise<T>
}

export interface Health { ok: boolean; db: string; whatsapp: "real" | "simulado"; email: "real" | "simulado" }

/** Comprueba si el servidor está disponible. Se llama una vez al iniciar la app. */
export async function checkHealth(): Promise<Health | null> {
  if (!BASE) return null
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 3000)
    const h = await call<Health>("/health", { signal: ctrl.signal })
    clearTimeout(t)
    online = h.ok
    return h
  } catch {
    online = false
    return null
  }
}

export const api = {
  login: (email: string, password: string) =>
    call<{ token: string; user: { id: string; name: string; email: string } }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: () => call("/auth/logout", { method: "POST" }).catch(() => undefined),
  search: (input: SearchInput) => {
    const q = new URLSearchParams(
      input.mode === "plate" ? { plate: input.plate } : input.mode === "vin" ? { vin: input.vin } : { brand: input.brand, model: input.model, version: input.version, year: input.year },
    )
    return call<AppVehicle>(`/vehicles/search?${q}`).catch((e) => { if (e.status === 404) return null; throw e })
  },
  dealers: (brand: string) => call<AppDealer[]>(`/dealers?brand=${encodeURIComponent(brand)}`),
  days: (dealerId: string) => call<AppointmentDay[]>(`/dealers/${encodeURIComponent(dealerId)}/days`),
  state: () => call<{ queries: AppVehicle[]; alerts: AppAlert[]; repairStatuses: Record<string, string>; appointments: AppAppointment[] }>("/me/state"),
  saveQueries: (list: AppVehicle[]) => call("/me/queries", { method: "PUT", body: JSON.stringify(list) }),
  createAlert: (a: AppAlert) => call("/me/alerts", { method: "POST", body: JSON.stringify(a) }),
  updateAlert: (a: AppAlert) => call(`/me/alerts/${encodeURIComponent(a.id)}`, { method: "PATCH", body: JSON.stringify({ active: a.active }) }),
  deleteAlert: (id: string) => call(`/me/alerts/${encodeURIComponent(id)}`, { method: "DELETE" }),
  saveRepairs: (changes: Record<string, string>) => call("/me/repairs", { method: "PUT", body: JSON.stringify(changes) }),
  saveAppointment: (a: AppAppointment) => call<{ ok: boolean; notification: string }>(`/me/appointments/${encodeURIComponent(a.id)}`, { method: "PUT", body: JSON.stringify(a) }),
}

/** Diferencia entre dos listas con id: qué se creó, qué cambió y qué se borró. */
export function diffById<T extends { id: string }>(prev: T[], next: T[]) {
  const before = new Map(prev.map((x) => [x.id, x]))
  const after = new Map(next.map((x) => [x.id, x]))
  return {
    created: next.filter((x) => !before.has(x.id)),
    updated: next.filter((x) => before.has(x.id) && JSON.stringify(before.get(x.id)) !== JSON.stringify(x)),
    deleted: prev.filter((x) => !after.has(x.id)).map((x) => x.id),
  }
}
