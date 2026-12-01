// Crea la base y el usuario de la aplicación, y aplica el esquema. Se corre una sola vez.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import mysql from "mysql2/promise"
import { config } from "../src/config.js"

const here = path.dirname(fileURLToPath(import.meta.url))
const rootUser = process.env.DB_ROOT_USER || "root"
const rootPassword = process.env.DB_ROOT_PASSWORD || ""
const { host, port, user, password, database, allowPublicKeyRetrieval } = config.db

const admin = await mysql.createConnection({ host, port, user: rootUser, password: rootPassword, multipleStatements: true, allowPublicKeyRetrieval })
await admin.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
await admin.query(`CREATE USER IF NOT EXISTS ?@'localhost' IDENTIFIED BY ?`, [user, password])
await admin.query(`ALTER USER ?@'localhost' IDENTIFIED BY ?`, [user, password])
await admin.query(`GRANT ALL PRIVILEGES ON \`${database}\`.* TO ?@'localhost'`, [user])
await admin.query(`USE \`${database}\``)
await admin.query(fs.readFileSync(path.join(here, "../db/schema.sql"), "utf8"))
await admin.end()
console.log(`Base "${database}" lista y usuario "${user}" con permisos.`)
