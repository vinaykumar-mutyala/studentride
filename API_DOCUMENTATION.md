# API_DOCUMENTATION
Auth via HTTP-only cookie `studentride_session`.
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /api/auth/register | no | fullName, email, password → 201 |
| POST | /api/auth/login | no | email, password |
| POST | /api/auth/logout | no | clears cookie |
| GET | /api/auth/me | no | current session |
| GET | /api/rides | no | active rides |
| POST | /api/rides | yes | pickup, destination, date, availableSeats, price |
| GET | /api/my-rides | yes | own rides |
| PATCH/DELETE | /api/my-rides/[id] | yes | edit / cancel own ride |
| POST | /api/bookings | yes | rideId, seatsBooked → 201, 400, 404, 409 |
| GET | /api/bookings | yes | own booking history |
| GET | /api/bookings/[id] | yes | own booking, else 404 |
| DELETE | /api/bookings/[id] | yes | cancel; 409 if already cancelled; restores seats |
| GET | /api/health | no | liveness |
| GET | /api/db-test | no | **to be removed/protected** |
