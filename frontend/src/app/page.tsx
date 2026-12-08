"use client";

// "use client" = this component runs in the browser, so it can use state and effects.
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";

type Health = { status: string; database: string; databaseType: string };

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  // Runs once after the page loads: ask the backend if it and the database are up.
  useEffect(() => {
    // The free Render server sleeps after 15 idle minutes and needs ~1 minute to wake up.
    // If the check takes more than 4 s, tell the user instead of looking broken.
    const timer = setTimeout(() => setSlow(true), 4000);
    apiGet<Health>("/api/health")
      .then(setHealth)
      .catch((e: Error) => setError(e.message))
      .finally(() => clearTimeout(timer));
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">Mentor–Student Platform</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Video call, chat and edit code together in a private 1-on-1 session.
      </p>
      <div className="flex gap-3">
        <Link href="/signup" className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">Sign up</Link>
        <Link href="/login" className="rounded-md border px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900">Log in</Link>
      </div>
      <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        {error && <p className="text-red-600">Backend not reachable: {error}</p>}
        {!error && !health && (
          <p>{slow ? "Waking up the free server… this can take up to a minute ☕" : "Checking…"}</p>
        )}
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
