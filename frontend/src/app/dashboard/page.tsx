"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { getToken, logout, type User } from "@/lib/auth";
import { extractSessionId, type Session } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";
import { buttonClass, inputClass } from "@/components/AuthCard";

// A protected page: without a valid token you are sent to /login.
export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [title, setTitle] = useState("");
  const [joinInput, setJoinInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(() => {
    apiGet<Session[]>("/api/sessions/mine").then(setSessions).catch(() => {});
  }, []);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    apiGet<User>("/api/auth/me")
      .then((u) => {
        setUser(u);
        loadSessions();
      })
      .catch(() => {
        logout();
        router.replace("/login");
      });
  }, [router, loadSessions]);

  // Mentor: create a session, then go straight into its room.
  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const session = await apiPost<Session>("/api/sessions/create", { title });
      router.push(`/session/${session.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  // Student: paste the invite link (or id) and open the room. The room page does the join.
  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const id = extractSessionId(joinInput);
    if (id) router.push(`/session/${id}`);
  }

  function handleLogout() {
    logout();
    router.push("/login");
  }

  if (!user) return <main className="p-8">Loading…</main>;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 p-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Hi, {user.name} 👋</h1>
          <p className="text-sm text-zinc-500">
            {user.email} ·{" "}
            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">{user.role}</span>
          </p>
        </div>
        <button onClick={handleLogout} className="text-sm text-red-600 underline">Log out</button>
      </header>

      {user.role === "MENTOR" ? (
        <section className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="font-semibold">Start a new session</h2>
          <form onSubmit={handleCreate} className="flex gap-2">
            <input className={inputClass} placeholder="Topic, e.g. Java OOP basics" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
            <button className={`${buttonClass} w-auto whitespace-nowrap`}>Create</button>
          </form>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="font-semibold">Join a session</h2>
          <form onSubmit={handleJoin} className="flex gap-2">
            <input className={inputClass} placeholder="Paste the invite link from your mentor" value={joinInput} onChange={(e) => setJoinInput(e.target.value)} required />
            <button className={`${buttonClass} w-auto`}>Join</button>
          </form>
        </section>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Your sessions</h2>
        {sessions.length === 0 && <p className="text-sm text-zinc-500">No sessions yet.</p>}
        {sessions.map((s) => (
          <Link key={s.id} href={`/session/${s.id}`}
            className="flex items-center justify-between rounded-md border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900">
            <div>
              <p className="font-medium">{s.title}</p>
              <p className="text-xs text-zinc-500">
                Mentor: {s.mentor.name} · Student: {s.student?.name ?? "not joined yet"}
              </p>
            </div>
            <StatusBadge status={s.status} />
          </Link>
        ))}
      </section>
    </main>
  );
}
