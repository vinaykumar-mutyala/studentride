import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "./logout-button";

export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-xl bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome, {user.fullName}
          </h1>

          <p className="mt-2 text-gray-600">
            Welcome to your StudentRide dashboard.
          </p>

          <div className="mt-8 rounded-lg border p-5">
            <h2 className="text-lg font-semibold">Account Details</h2>

            <p className="mt-3 text-gray-700">
              <span className="font-medium">Name:</span> {user.fullName}
            </p>

            <p className="mt-2 text-gray-700">
              <span className="font-medium">Email:</span> {user.email}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-4">
            <a
              href="/"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700"
            >
              Go to Home
            </a>

            <LogoutButton />
          </div>
        </div>
      </div>
    </main>
  );
}