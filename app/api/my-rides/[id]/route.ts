
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    if (!/^\d+$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid ride ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const {
      pickup,
      destination,
      rideDate,
      availableSeats,
      price,
    } = body;

    if (
      typeof pickup !== "string" ||
      typeof destination !== "string" ||
      !pickup.trim() ||
      !destination.trim() ||
      pickup.trim().length > 150 ||
      destination.trim().length > 150 ||
      pickup.trim().toLowerCase() === destination.trim().toLowerCase() ||
      typeof rideDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(rideDate) ||
      Number.isNaN(Date.parse(`${rideDate}T00:00:00Z`)) ||
      new Date(`${rideDate}T00:00:00Z`).toISOString().slice(0, 10) !== rideDate ||
      !Number.isInteger(availableSeats) ||
      availableSeats < 1 ||
      availableSeats > 100 ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 99999999.99
    ) {
      return NextResponse.json(
        { error: "Please provide valid ride details." },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE rides
       SET pickup = $1,
           destination = $2,
           ride_date = $3,
           available_seats = $4,
           price = $5
       WHERE id = $6
         AND user_id = $7
         AND status = 'active'
       RETURNING *`,
      [
        pickup.trim(),
        destination.trim(),
        rideDate,
        availableSeats,
        price,
        id,
        user.id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Active ride not found or you do not own this ride." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Ride updated successfully.",
      ride: result.rows[0],
    });
  } catch (error) {
    console.error("Update ride error:", error);

    return NextResponse.json(
      { error: "Unable to update ride." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    if (!/^\d+$/.test(id)) {
      return NextResponse.json(
        { error: "Invalid ride ID." },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `UPDATE rides
       SET status = 'cancelled'
       WHERE id = $1
         AND user_id = $2
         AND status = 'active'
       RETURNING id, status`,
      [id, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Active ride not found or you do not own this ride." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Ride cancelled successfully.",
      ride: result.rows[0],
    });
  } catch (error) {
    console.error("Cancel ride error:", error);

    return NextResponse.json(
      { error: "Unable to cancel ride." },
      { status: 500 }
    );
  }
}
