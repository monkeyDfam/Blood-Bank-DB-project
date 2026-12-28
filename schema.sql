-- Blood Bank Alert System - Centralized PostgreSQL Schema
-- Workflow: Hospitals submit Pending blood requests. Admins review and assign exact
-- units to dispatch (full or partial), updating central stock, hospital stock, and alerts.

CREATE TABLE IF NOT EXISTS admins (
  admin_id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(admin_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  hospital_id TEXT NOT NULL DEFAULT '',
  registration_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON users (LOWER(email));

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_hospital_id_unique
  ON users (LOWER(hospital_id))
  WHERE hospital_id <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_registration_id_unique
  ON users (LOWER(registration_id))
  WHERE registration_id <> '';

CREATE TABLE IF NOT EXISTS hospitals (
  hospital_id TEXT PRIMARY KEY,
  registration_id TEXT UNIQUE NOT NULL,
  hospital_name TEXT NOT NULL,
  contact_number TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT hospitals_id_reg_unique UNIQUE (hospital_id, registration_id)
);

CREATE TABLE IF NOT EXISTS blood_stock (
  blood_group TEXT PRIMARY KEY CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_available INTEGER NOT NULL DEFAULT 0 CHECK (units_available >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE blood_stock ALTER COLUMN low_stock_threshold SET DEFAULT 10;

CREATE TABLE IF NOT EXISTS hospital_stock (
  hospital_id TEXT NOT NULL,
  registration_id TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_available INTEGER NOT NULL DEFAULT 0 CHECK (units_available >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (hospital_id, blood_group),
  CONSTRAINT fk_hospital_stock_pair
    FOREIGN KEY (hospital_id, registration_id)
    REFERENCES hospitals(hospital_id, registration_id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS donors (
  donor_id SERIAL PRIMARY KEY,
  donor_name TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  age INTEGER CHECK (age IS NULL OR (age >= 18 AND age <= 65)),
  contact_number TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  last_donation_date DATE,
  availability TEXT NOT NULL DEFAULT 'Available' CHECK (availability IN ('Available', 'Unavailable')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blood_requests (
  request_id SERIAL PRIMARY KEY,
  hospital_id TEXT NOT NULL,
  registration_id TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_requested INTEGER NOT NULL CHECK (units_requested > 0),
  units_dispatched INTEGER NOT NULL DEFAULT 0 CHECK (units_dispatched >= 0),
  contact_number TEXT NOT NULL,
  needed_by DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  requested_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Partial', 'Dispatched')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dispatched_at TIMESTAMPTZ,
  CONSTRAINT fk_request_hospital_pair
    FOREIGN KEY (hospital_id, registration_id)
    REFERENCES hospitals(hospital_id, registration_id)
    ON UPDATE CASCADE
);

-- Allow 'Partial' status on existing installations.
ALTER TABLE blood_requests DROP CONSTRAINT IF EXISTS blood_requests_status_check;
ALTER TABLE blood_requests
  ADD CONSTRAINT blood_requests_status_check
  CHECK (status IN ('Pending', 'Partial', 'Dispatched'));

CREATE TABLE IF NOT EXISTS blood_dispatches (
  dispatch_id SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES blood_requests(request_id) ON DELETE CASCADE,
  hospital_id TEXT NOT NULL,
  registration_id TEXT NOT NULL,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_sent INTEGER NOT NULL CHECK (units_sent > 0),
  dispatch_status TEXT NOT NULL DEFAULT 'Sent',
  assigned_by TEXT NOT NULL DEFAULT '',
  dispatched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_dispatch_hospital_pair
    FOREIGN KEY (hospital_id, registration_id)
    REFERENCES hospitals(hospital_id, registration_id)
    ON UPDATE CASCADE
);

-- Allow multiple partial dispatches for a single request and track assigning admin.
ALTER TABLE blood_dispatches DROP CONSTRAINT IF EXISTS blood_dispatches_request_id_key;
ALTER TABLE blood_dispatches ADD COLUMN IF NOT EXISTS assigned_by TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS alerts (
  alert_id SERIAL PRIMARY KEY,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  request_id INTEGER REFERENCES blood_requests(request_id) ON DELETE SET NULL,
  hospital_id TEXT,
  registration_id TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('Low Stock', 'Emergency')),
  message TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE alerts ADD COLUMN IF NOT EXISTS hospital_id TEXT;
ALTER TABLE alerts ADD COLUMN IF NOT EXISTS registration_id TEXT;

CREATE INDEX IF NOT EXISTS idx_blood_requests_status_group
  ON blood_requests (status, blood_group, created_at);

CREATE INDEX IF NOT EXISTS idx_blood_requests_hospital
  ON blood_requests (hospital_id, registration_id);

CREATE INDEX IF NOT EXISTS idx_blood_requests_requested_by
  ON blood_requests (requested_by, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_hospital_stock_hospital
  ON hospital_stock (hospital_id);

CREATE INDEX IF NOT EXISTS idx_donors_group_availability
  ON donors (blood_group, availability);

CREATE INDEX IF NOT EXISTS idx_alerts_resolved_created
  ON alerts (resolved, created_at DESC);

-- Seed all 8 standard blood groups with minimum alert threshold = 10 units.
INSERT INTO blood_stock (blood_group, units_available, low_stock_threshold)
VALUES
  ('A+', 20, 10),
  ('A-', 8, 10),
  ('B+', 18, 10),
  ('B-', 6, 10),
  ('AB+', 12, 10),
  ('AB-', 4, 10),
  ('O+', 25, 10),
  ('O-', 5, 10)
ON CONFLICT (blood_group) DO NOTHING;

UPDATE blood_stock
   SET low_stock_threshold = 10
 WHERE low_stock_threshold < 10;

-- Remove old auto-dispatch triggers so only the admin assigns units to send.
DROP TRIGGER IF EXISTS trg_auto_dispatch_blood_request ON blood_requests;
DROP TRIGGER IF EXISTS trg_auto_dispatch_pending_on_restock ON blood_stock;

-- Keep central blood bank Low Stock alert (< low_stock_threshold, min 10) synchronized.
CREATE OR REPLACE FUNCTION fn_sync_central_low_stock_alert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_open_count INTEGER;
BEGIN
  IF NEW.units_available < NEW.low_stock_threshold THEN
    SELECT COUNT(*)
      INTO v_open_count
      FROM alerts
     WHERE blood_group = NEW.blood_group
       AND severity = 'Low Stock'
       AND hospital_id IS NULL
       AND resolved = FALSE;

    IF v_open_count = 0 THEN
      INSERT INTO alerts (blood_group, severity, message)
      VALUES (
        NEW.blood_group,
        'Low Stock',
        format(
          'Central blood bank low stock for %s: %s unit(s) available (minimum required: %s units).',
          NEW.blood_group, NEW.units_available, NEW.low_stock_threshold
        )
      );
    ELSE
      UPDATE alerts
         SET message = format(
               'Central blood bank low stock for %s: %s unit(s) available (minimum required: %s units).',
               NEW.blood_group, NEW.units_available, NEW.low_stock_threshold
             )
       WHERE blood_group = NEW.blood_group
         AND severity = 'Low Stock'
         AND hospital_id IS NULL
         AND resolved = FALSE;
    END IF;
  ELSE
    UPDATE alerts
       SET resolved = TRUE
     WHERE blood_group = NEW.blood_group
       AND severity = 'Low Stock'
       AND hospital_id IS NULL
       AND resolved = FALSE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_central_low_stock_alert ON blood_stock;
CREATE TRIGGER trg_sync_central_low_stock_alert
AFTER INSERT OR UPDATE OF units_available, low_stock_threshold ON blood_stock
FOR EACH ROW
EXECUTE FUNCTION fn_sync_central_low_stock_alert();

-- Keep per-hospital Low Stock alert (< 10 units) synchronized.
CREATE OR REPLACE FUNCTION fn_sync_hospital_low_stock_alert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_min_units CONSTANT INTEGER := 10;
  v_open_count INTEGER;
BEGIN
  IF NEW.units_available < v_min_units THEN
    SELECT COUNT(*)
      INTO v_open_count
      FROM alerts
     WHERE blood_group = NEW.blood_group
       AND severity = 'Low Stock'
       AND hospital_id = NEW.hospital_id
       AND resolved = FALSE;

    IF v_open_count = 0 THEN
      INSERT INTO alerts (blood_group, hospital_id, registration_id, severity, message)
      VALUES (
        NEW.blood_group,
        NEW.hospital_id,
        NEW.registration_id,
        'Low Stock',
        format(
          'Hospital %s (Reg: %s) low stock for %s: %s unit(s) available (minimum required: %s units).',
          NEW.hospital_id, NEW.registration_id, NEW.blood_group, NEW.units_available, v_min_units
        )
      );
    ELSE
      UPDATE alerts
         SET registration_id = NEW.registration_id,
             message = format(
               'Hospital %s (Reg: %s) low stock for %s: %s unit(s) available (minimum required: %s units).',
               NEW.hospital_id, NEW.registration_id, NEW.blood_group, NEW.units_available, v_min_units
             )
       WHERE blood_group = NEW.blood_group
         AND severity = 'Low Stock'
         AND hospital_id = NEW.hospital_id
         AND resolved = FALSE;
    END IF;
  ELSE
    UPDATE alerts
       SET resolved = TRUE
     WHERE blood_group = NEW.blood_group
       AND severity = 'Low Stock'
       AND hospital_id = NEW.hospital_id
       AND resolved = FALSE;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_hospital_low_stock_alert ON hospital_stock;
CREATE TRIGGER trg_sync_hospital_low_stock_alert
AFTER INSERT OR UPDATE OF units_available ON hospital_stock
FOR EACH ROW
EXECUTE FUNCTION fn_sync_hospital_low_stock_alert();

-- Immediately ensure any blood_stock group currently below threshold has an open alert.
INSERT INTO alerts (blood_group, severity, message)
SELECT
  s.blood_group,
  'Low Stock',
  format(
    'Central blood bank low stock for %s: %s unit(s) available (minimum required: %s units).',
    s.blood_group, s.units_available, s.low_stock_threshold
  )
FROM blood_stock s
WHERE s.units_available < s.low_stock_threshold
  AND NOT EXISTS (
    SELECT 1
      FROM alerts a
     WHERE a.blood_group = s.blood_group
       AND a.severity = 'Low Stock'
       AND a.hospital_id IS NULL
       AND a.resolved = FALSE
  );
