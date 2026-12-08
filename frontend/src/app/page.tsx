"use client";

// "use client" = this component runs in the browser, so it can use state and effects.
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";

type Health = { status: string; database: string; databaseType: string };

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Runs once after the page loads: ask the backend if it and the database are up.
  useEffect(() => {
    apiGet<Health>("/api/health")
      .then(setHealth)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">Mentor–Student Platform</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Step 1 check: is the frontend talking to the backend and database?
      </p>
      <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        {error && <p className="text-red-600">Backend not reachable: {error}</p>}
        {!error && !health && <p>Checking…</p>}
        {health && (
          <ul className="space-y-1">
            <li>Backend: <b>{health.status}</b></li>
            <li>Database: <b>{health.database}</b> ({health.databaseType})</li>
          </ul>
        )}
      </div>
    </main>
  );
}
