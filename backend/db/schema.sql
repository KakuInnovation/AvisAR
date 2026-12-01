-- AvisAR · esquema MySQL 8 (utf8mb4)
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  phone VARCHAR(30),
  province VARCHAR(60),
  consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_at DATETIME NULL,
  consent_text TEXT,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicles (
  id VARCHAR(80) PRIMARY KEY,
  plate VARCHAR(12) NOT NULL,
  plate_normalized VARCHAR(10) NOT NULL,
  vin VARCHAR(17) NOT NULL DEFAULT '',
  brand VARCHAR(40) NOT NULL,
  model VARCHAR(60) NOT NULL,
  version VARCHAR(80) NOT NULL,
  year SMALLINT NOT NULL,
  province VARCHAR(60) NULL,
  INDEX ix_plate (plate_normalized),
  INDEX ix_vin (vin),
  INDEX ix_bmy (brand, model, year)
);

CREATE TABLE IF NOT EXISTS ownerships (
  id VARCHAR(20) PRIMARY KEY,
  vehicle_id VARCHAR(80) NOT NULL,
  owner_id VARCHAR(20) NOT NULL,
  role VARCHAR(30) NOT NULL,
  since DATE NULL,
  until DATE NULL,
  source VARCHAR(80),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS campaigns (
  id VARCHAR(30) PRIMARY KEY,
  campaign VARCHAR(40) NOT NULL,
  brand VARCHAR(40) NOT NULL,
  model VARCHAR(60) NOT NULL,
  year_from SMALLINT NOT NULL,
  year_to SMALLINT NOT NULL,
  title VARCHAR(160) NOT NULL,
  component VARCHAR(160) NOT NULL,
  risk ENUM('CRÍTICO','ALTO','MEDIO') NOT NULL,
  description TEXT NOT NULL,
  danger TEXT NOT NULL,
  action TEXT NOT NULL,
  date_label VARCHAR(40) NOT NULL,
  published_at DATE NULL,
  contact VARCHAR(160) NOT NULL,
  INDEX ix_scope (brand, model, year_from, year_to)
);

CREATE TABLE IF NOT EXISTS dealers (
  id VARCHAR(60) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  brand VARCHAR(40) NOT NULL,
  address VARCHAR(160) NOT NULL,
  neighborhood VARCHAR(80) NOT NULL,
  distance_km DECIMAL(5,1) NOT NULL,
  days VARCHAR(60) NOT NULL,
  hours VARCHAR(60) NOT NULL,
  x DECIMAL(6,2) NOT NULL,
  y DECIMAL(6,2) NOT NULL,
  lat DECIMAL(9,6) NOT NULL,
  lng DECIMAL(9,6) NOT NULL,
  INDEX ix_brand (brand)
);

CREATE TABLE IF NOT EXISTS repair_status (
  owner_id VARCHAR(20) NOT NULL,
  vehicle_id VARCHAR(80) NOT NULL,
  campaign_id VARCHAR(30) NOT NULL,
  status VARCHAR(40) NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (owner_id, vehicle_id, campaign_id)
);

CREATE TABLE IF NOT EXISTS alerts (
  id VARCHAR(40) PRIMARY KEY,
  owner_id VARCHAR(20) NOT NULL,
  vehicle VARCHAR(160) NOT NULL,
  plate VARCHAR(12) NOT NULL,
  channel ENUM('WhatsApp','E-mail') NOT NULL,
  destination VARCHAR(160) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS queries (
  owner_id VARCHAR(20) NOT NULL,
  plate VARCHAR(12) NOT NULL,
  position TINYINT NOT NULL,
  vehicle_json JSON NOT NULL,
  consulted_at VARCHAR(10) NOT NULL,
  PRIMARY KEY (owner_id, plate)
);

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(40) PRIMARY KEY,
  code VARCHAR(20) NOT NULL,
  user_id VARCHAR(20) NOT NULL,
  plate VARCHAR(12) NOT NULL,
  vehicle VARCHAR(160) NOT NULL,
  recall_id VARCHAR(30) NOT NULL,
  dealer_id VARCHAR(60) NOT NULL,
  date DATE NOT NULL,
  time VARCHAR(5) NOT NULL,
  reminder_channel ENUM('WhatsApp','E-mail') NOT NULL,
  reminder_destination VARCHAR(160) NULL,
  reminder_active BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_sent_at DATETIME NULL,
  confirmed_at DATETIME NULL,
  status ENUM('Programado','Cancelado','Realizado','No realizado') NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX ix_slot (dealer_id, date, time),
  INDEX ix_reminder (status, reminder_active, reminder_sent_at)
);

CREATE TABLE IF NOT EXISTS sessions (
  token CHAR(64) PRIMARY KEY,
  user_id VARCHAR(20) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Todo mensaje que AvisAR envía o recibe, real o simulado
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id VARCHAR(20) NULL,
  direction ENUM('saliente','entrante') NOT NULL,
  channel ENUM('WhatsApp','E-mail') NOT NULL,
  destination VARCHAR(160) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(20) NOT NULL,
  provider_id VARCHAR(120) NULL,
  error TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX ix_user (user_id, created_at)
);
