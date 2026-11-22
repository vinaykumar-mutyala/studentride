
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const result = await pool.query(
      `SELECT
         id,
         driver_name,
         pickup,
         destination,
         ride_date,
         available_seats,
         price,
         created_at
       FROM rides
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [user.id]
    );

    return NextResponse.json({
      success: true,
      rides: result.rows,
    });
  } catch (error) {
    console.error("My Rides API error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve your rides." },
      { status: 500 }
    );
  }
}
