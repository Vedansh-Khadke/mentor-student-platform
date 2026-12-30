"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { getToken, logout, type User } from "@/lib/auth";
import { extractSessionId, type Session } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";
import { inputClass, lightButton, Logo, Pair } from "@/components/ui";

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

  if (!user) return <main className="p-8 text-ink-soft">Loading…</main>;

  const isMentor = user.role === "MENTOR";

  return (
    <main className="flex flex-1 flex-col">
      <div className="bg-plum text-white">
        <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5">
          <Logo />
          <div className="flex items-center gap-4 text-sm">
            <span className="text-haze">{user.email}</span>
            <button onClick={handleLogout} className="min-h-11 font-semibold underline-offset-4 hover:underline">Log out</button>
          </div>
        </header>
        <section className="mx-auto max-w-5xl px-5 pt-8 pb-12">
          <p className="flex items-center gap-2 text-lg">
            Hi, {user.name}
            <span className={`rounded-md px-2 py-0.5 text-sm font-semibold text-plum ${isMentor ? "bg-mentor" : "bg-student"}`}>
              {isMentor ? "Mentor" : "Student"}
            </span>
          </p>
          <h1 className="mt-2 text-4xl leading-tight font-bold">{isMentor ? "Start a new session" : "Join a session"}</h1>
          <form onSubmit={isMentor ? handleCreate : handleJoin} className="mt-6 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
              {isMentor ? "Topic" : "Invite link from your mentor"}
              {isMentor ? (
                <input className={inputClass} placeholder="Java OOP basics" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
              ) : (
                <input className={inputClass} placeholder="https://…/session/…" value={joinInput} onChange={(e) => setJoinInput(e.target.value)} required />
              )}
            </label>
            <button className={lightButton}>{isMentor ? "Create session" : "Join session"}</button>
          </form>
          {error && <p role="alert" className="mt-3 text-danger-soft">{error}</p>}
        </section>
      </div>

      <section className="on-white mx-auto w-full max-w-5xl px-5 py-10">
        <h2 className="text-2xl font-bold">Your sessions</h2>
        {sessions.length === 0 && (
          <p className="mt-3 text-ink-soft">
            {isMentor ? "No sessions yet. Create one above, then send the invite link to your student." : "No sessions yet. Ask your mentor for an invite link."}
          </p>
        )}
        <ul className="mt-4 divide-y divide-line">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/session/${s.id}`} className="-mx-3 flex items-center gap-4 rounded-lg px-3 py-4 hover:bg-line/50">
                <Pair session={s} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-semibold">{s.title}</span>
                  <span className="block text-sm text-ink-soft">
                    {s.mentor.name} and {s.student?.name ?? "no student yet"},{" "}
                    {new Date(s.createdAt).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </span>
                <StatusBadge status={s.status} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
