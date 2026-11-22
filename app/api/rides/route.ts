
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const result = await pool.query(
      `SELECT
        id,
        driver_name AS "driverName",
        pickup,
        destination,
        ride_date AS date,
        available_seats AS "availableSeats",
        price
      FROM rides
      WHERE status = 'active'
      ORDER BY created_at DESC`
    );

    return NextResponse.json({
      success: true,
      totalRides: result.rows.length,
      rides: result.rows,
    });
  } catch (error) {
    console.error("Failed to fetch rides:", error);

    return NextResponse.json(
      { success: false, message: "Unable to fetch rides" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    // Verify the user's login session
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Please log in to offer a ride." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      pickup,
      destination,
      date,
      availableSeats,
      price,
    } = body;

    // Validate ride details
    const parsedDate =
      typeof date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(date)
        ? new Date(`${date}T00:00:00.000Z`)
        : null;

    const validDate =
      parsedDate !== null &&
      !Number.isNaN(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date;

    if (
      typeof pickup !== "string" ||
      !pickup.trim() ||
      pickup.trim().length > 150 ||
      typeof destination !== "string" ||
      !destination.trim() ||
      destination.trim().length > 150 ||
      !validDate ||
      !Number.isInteger(availableSeats) ||
      availableSeats < 1 ||
      availableSeats > 100 ||
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 1000000
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid ride details" },
        { status: 400 }
      );
    }

    // Create the ride using the authenticated user's identity
    const result = await pool.query(
      `INSERT INTO rides
        (user_id, driver_name, pickup, destination, ride_date, available_seats, price)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING
        id,
        driver_name AS "driverName",
        pickup,
        destination,
        ride_date AS date,
        available_seats AS "availableSeats",
        price`,
      [
        user.id,
        user.fullName,
        pickup.trim(),
        destination.trim(),
        date,
        availableSeats,
        price,
      ]
    );

    return NextResponse.json(
      {
        success: true,
        message: "Ride created successfully",
        ride: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create ride:", error);

    return NextResponse.json(
      { success: false, message: "Unable to create ride" },
      { status: 500 }
    );
  }
}
