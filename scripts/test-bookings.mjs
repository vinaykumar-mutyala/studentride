// Integration test against a running server. Usage: BASE=http://localhost:3100 node scripts/test-bookings.mjs
const BASE = process.env.BASE || "http://localhost:3100";
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { (ok ? pass++ : fail++); console.log(`${ok ? "PASS" : "FAIL"} ${name} ${ok ? "" : extra}`); };

async function client(label) {
  let cookie = "";
  const email = `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.local`;
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    let json = null; try { json = await res.json(); } catch {}
    return { status: res.status, json };
  };
  const r = await call("POST", "/api/auth/register", { fullName: `User ${label}`, email, password: "password123" });
  if (r.status !== 201) throw new Error("register failed " + JSON.stringify(r));
  return call.bind(null) && Object.assign(call, { email });
}

const driver = await client("driver"), p1 = await client("p1"), p2 = await client("p2");
const created = await driver("POST", "/api/rides", { pickup: "Campus A", destination: "City B", date: "2030-01-15", availableSeats: 2, price: 50 });
check("ride created (201)", created.status === 201);
const rideId = created.json.ride.id;
const seats = async () => (await driver("GET", "/api/rides")).json.rides.find((r) => String(r.id) === String(rideId))?.availableSeats;

const b1 = await p1("POST", "/api/bookings", { rideId, seatsBooked: 1 });
check("passenger 1 books 1 seat (201)", b1.status === 201, JSON.stringify(b1));
check("seats now 1", (await seats()) === 1);
const dup = await p1("POST", "/api/bookings", { rideId, seatsBooked: 1 });
check("duplicate booking blocked (409)", dup.status === 409, JSON.stringify(dup));
const over = await p2("POST", "/api/bookings", { rideId, seatsBooked: 2 });
check("overbooking blocked (400)", over.status === 400, JSON.stringify(over));
const last = await p2("POST", "/api/bookings", { rideId, seatsBooked: 1 });
check("last seat booked (201)", last.status === 201, JSON.stringify(last));
check("seats now 0 and ride hidden? (seats=undefined or 0)", [0, undefined].includes(await seats()));

const bookingId = b1.json.booking.id;
const list = await p1("GET", "/api/bookings");
check("my bookings lists own booking only", list.status === 200 && list.json.bookings.length === 1 && String(list.json.bookings[0].id) === String(bookingId), JSON.stringify(list));
const det = await p1("GET", `/api/bookings/${bookingId}`);
check("booking details (200)", det.status === 200 && det.json.booking.pickup === "Campus A", JSON.stringify(det));
const detOther = await p2("GET", `/api/bookings/${bookingId}`);
check("other user cannot view booking (404)", detOther.status === 404, JSON.stringify(detOther));
const cancelOther = await p2("DELETE", `/api/bookings/${bookingId}`);
check("other user cannot cancel (404)", cancelOther.status === 404, JSON.stringify(cancelOther));
check("seats unchanged after unauthorized cancel", (await seats()) === 0 || (await seats()) === undefined);
const anon = await fetch(BASE + `/api/bookings/${bookingId}`, { method: "DELETE" });
check("unauthenticated cancel (401)", anon.status === 401);
const c1 = await p1("DELETE", `/api/bookings/${bookingId}`);
check("owner cancels booking (200)", c1.status === 200 && c1.json.booking.status === "cancelled", JSON.stringify(c1));
check("seat restored (1)", (await seats()) === 1);
const c2 = await p1("DELETE", `/api/bookings/${bookingId}`);
check("double cancellation blocked (409)", c2.status === 409, JSON.stringify(c2));
check("no double seat restore (still 1)", (await seats()) === 1);
const rebook = await p1("POST", "/api/bookings", { rideId, seatsBooked: 1 });
check("can rebook after cancelling (201)", rebook.status === 201, JSON.stringify(rebook));
const bad = await p1("GET", "/api/bookings/abc");
check("invalid id rejected (400)", bad.status === 400);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
