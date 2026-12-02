-- Baseline schema reconstructed from application queries (no schema file existed in the repo).
-- Idempotent: safe to run against an existing StudentRide database.
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rides (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  driver_name VARCHAR(100) NOT NULL,
  pickup VARCHAR(150) NOT NULL,
  destination VARCHAR(150) NOT NULL,
  ride_date DATE NOT NULL,
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
  id BIGSERIAL PRIMARY KEY,
  ride_id BIGINT NOT NULL REFERENCES rides(id),
  passenger_id BIGINT NOT NULL REFERENCES users(id),
  seats_booked INTEGER NOT NULL CHECK (seats_booked > 0),
  total_price NUMERIC(12,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One active booking per passenger per ride (booking API relies on error 23505).
CREATE UNIQUE INDEX IF NOT EXISTS bookings_one_confirmed_per_ride
  ON bookings (ride_id, passenger_id) WHERE status = 'confirmed';
