ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS bookings_passenger_idx ON bookings (passenger_id, created_at DESC);
