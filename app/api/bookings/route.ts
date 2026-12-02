
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in to view your bookings." },
      { status: 401 }
    );
  }

  try {
    const result = await pool.query(
      `SELECT
         b.id,
         b.ride_id AS "rideId",
         b.seats_booked AS "seatsBooked",
         b.total_price AS "totalPrice",
         b.status,
         b.created_at AS "createdAt",
         b.cancelled_at AS "cancelledAt",
         r.driver_name AS "driverName",
         r.pickup,
         r.destination,
         r.ride_date AS "rideDate",
         r.status AS "rideStatus"
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.passenger_id = $1
       ORDER BY b.created_at DESC`,
      [user.id]
    );

    return NextResponse.json({ success: true, bookings: result.rows });
  } catch (error) {
    console.error("List bookings error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve your bookings." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in to book a ride." },
      { status: 401 }
    );
  }

  const client = await pool.connect();

  try {
    const body = await request.json();

    const { rideId, seatsBooked } = body;

    if (
      (typeof rideId !== "string" && typeof rideId !== "number") ||
      !/^\d+$/.test(String(rideId)) ||
      !Number.isSafeInteger(seatsBooked) ||
      seatsBooked < 1 ||
      seatsBooked > 100
    ) {
      return NextResponse.json(
        { error: "Please provide a valid ride ID and seat quantity." },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    // Lock the ride row to prevent concurrent overbooking.
    const rideResult = await client.query(
      `SELECT id, user_id, available_seats, price, status
       FROM rides
       WHERE id = $1
       FOR UPDATE`,
      [String(rideId)]
    );

    if (rideResult.rowCount === 0) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { error: "Ride not found." },
        { status: 404 }
      );
    }

    const ride = rideResult.rows[0];

    if (ride.status !== "active") {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { error: "This ride is no longer available." },
        { status: 400 }
      );
    }

    if (String(ride.user_id) === user.id) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { error: "You cannot book your own ride." },
        { status: 400 }
      );
    }

    if (ride.available_seats < seatsBooked) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        {
          error: `Only ${ride.available_seats} seat(s) are available.`,
        },
        { status: 400 }
      );
    }

    // Calculate total price in PostgreSQL to avoid floating-point errors.
    const bookingResult = await client.query(
      `INSERT INTO bookings (
         ride_id,
         passenger_id,
         seats_booked,
         total_price,
         status
       )
       VALUES (
         $1,
         $2,
         $3,
         (SELECT price * $3::INTEGER FROM rides WHERE id = $1),
         'confirmed'
       )
       RETURNING id, ride_id, passenger_id,
                 seats_booked, total_price, status, created_at`,
      [String(rideId), user.id, seatsBooked]
    );

    // Reduce available seats within the same transaction.
    await client.query(
      `UPDATE rides
       SET available_seats = available_seats - $1
       WHERE id = $2`,
      [seatsBooked, String(rideId)]
    );

    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message: "Ride booked successfully.",
        booking: bookingResult.rows[0],
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    await client.query("ROLLBACK");

    const pgError = error as { code?: string };

    if (pgError.code === "23505") {
      return NextResponse.json(
        { error: "You already have an active booking for this ride." },
        { status: 409 }
      );
    }

    console.error("Ride booking error:", error);

    return NextResponse.json(
      { error: "Unable to complete your booking." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
