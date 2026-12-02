import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in to view this booking." },
      { status: 401 }
    );
  }

  const { id } = await context.params;

  if (!/^\d{1,18}$/.test(id)) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }

  try {
    // Filtering by passenger_id means other users' bookings look like "not found".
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
         r.price AS "pricePerSeat",
         r.status AS "rideStatus"
       FROM bookings b
       JOIN rides r ON r.id = b.ride_id
       WHERE b.id = $1 AND b.passenger_id = $2`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, booking: result.rows[0] });
  } catch (error) {
    console.error("Booking details error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve this booking." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please log in to cancel a booking." },
      { status: 401 }
    );
  }

  const { id } = await context.params;

  if (!/^\d{1,18}$/.test(id)) {
    return NextResponse.json({ error: "Invalid booking ID." }, { status: 400 });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Same lock order as booking creation (ride first, then booking) to avoid deadlocks.
    const lookup = await client.query(
      `SELECT ride_id FROM bookings WHERE id = $1 AND passenger_id = $2`,
      [id, user.id]
    );

    if (lookup.rowCount === 0) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { error: "Booking not found." },
        { status: 404 }
      );
    }

    await client.query(`SELECT id FROM rides WHERE id = $1 FOR UPDATE`, [
      lookup.rows[0].ride_id,
    ]);

    const booking = await client.query(
      `SELECT id, ride_id, seats_booked, status
       FROM bookings
       WHERE id = $1 AND passenger_id = $2
       FOR UPDATE`,
      [id, user.id]
    );

    if (booking.rows[0].status !== "confirmed") {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { error: "This booking is already cancelled." },
        { status: 409 }
      );
    }

    const cancelled = await client.query(
      `UPDATE bookings
       SET status = 'cancelled', cancelled_at = NOW()
       WHERE id = $1
       RETURNING id, ride_id AS "rideId", seats_booked AS "seatsBooked",
                 status, cancelled_at AS "cancelledAt"`,
      [id]
    );

    await client.query(
      `UPDATE rides
       SET available_seats = available_seats + $1
       WHERE id = $2`,
      [booking.rows[0].seats_booked, booking.rows[0].ride_id]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Booking cancelled. Seats have been restored.",
      booking: cancelled.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Cancel booking error:", error);

    return NextResponse.json(
      { error: "Unable to cancel this booking." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
