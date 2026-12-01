import crypto from "node:crypto"
import { query } from "./db.js"

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex")
  await query("INSERT INTO sessions (token, user_id) VALUES (?, ?)", [token, userId])
  return token
}

/** Middleware: exige "Authorization: Bearer <token>" y deja el usuario en req.user. */
export async function requireUser(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "")
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(401).json({ error: "Sesión requerida" })
  const [user] = await query("SELECT u.id, u.name, u.email, u.phone FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?", [token])
  if (!user) return res.status(401).json({ error: "Sesión vencida" })
  req.user = user
  req.token = token
  next()
}
