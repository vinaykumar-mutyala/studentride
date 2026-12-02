# DATABASE_SCHEMA
Source: `db/migrations/*.sql`. Baseline was reconstructed from code and must be verified against the live database.
- users(id, full_name, email UNIQUE, password_hash, created_at)
- rides(id, user_id→users, driver_name, pickup, destination, ride_date, available_seats ≥0, price ≥0, status 'active'|'cancelled', created_at)
- bookings(id, ride_id→rides, passenger_id→users, seats_booked >0, total_price, status 'confirmed'|'cancelled', created_at, cancelled_at)
- Unique partial index: one `confirmed` booking per (ride_id, passenger_id).
- Locking order everywhere: ride row first, then booking row.
