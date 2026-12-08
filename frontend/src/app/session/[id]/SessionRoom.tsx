"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { inviteLink, type Session } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";

/**
 * The session room: /session/{id}
 * Opening it = joining it. The backend decides what that means:
 * mentor -> just loads it, student -> becomes the session's student.
 * Editor, chat and video will be added here in Steps 4-6.
 */
export default function SessionRoom() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // 1) Join on first load.
  useEffect(() => {
    if (!getToken()) {
      // Not logged in: go to login, then come back here.
      router.replace(`/login?next=/session/${id}`);
      return;
    }
    apiPost<Session>("/api/sessions/join", { sessionId: id })
      .then(setSession)
      .catch((err: Error) => setError(err.message));
  }, [id, router]);

  // 2) While waiting for the student, check every 3 seconds.
  //    (Polling is a simple stand-in. In Step 4 the WebSocket will push updates instantly.)
  const isWaiting = session?.status === "WAITING";
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => {
      apiGet<Session>(`/api/sessions/${id}`).then(setSession).catch(() => {});
    }, 3000);
    return () => clearInterval(timer); // stop polling when leaving the page
  }, [id, isWaiting]);

  async function copyLink() {
    await navigator.clipboard.writeText(inviteLink(id));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function endSession() {
    if (!window.confirm("End this session for both of you?")) return;
    try {
      setSession(await apiPost<Session>("/api/sessions/end", { sessionId: id }));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-8">
        <p className="text-red-600">{error}</p>
        <Link href="/dashboard" className="text-blue-600 underline">Back to dashboard</Link>
      </main>
    );
  }
  if (!session) return <main className="p-8">Joining session…</main>;

  return (
    <main className="flex min-h-screen flex-col gap-4 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{session.title}</h1>
            <StatusBadge status={session.status} />
          </div>
          <p className="text-sm text-zinc-500">
            Mentor: {session.mentor.name} · Student: {session.student?.name ?? "waiting to join…"}
          </p>
        </div>
        <div className="flex gap-2">
          {session.status !== "ENDED" && (
            <>
              <button onClick={copyLink} className="rounded-md border px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-900">
                {copied ? "Copied!" : "Copy invite link"}
              </button>
              <button onClick={endSession} className="rounded-md bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700">
                End session
              </button>
            </>
          )}
          <Link href="/dashboard" className="rounded-md px-3 py-1.5 text-sm underline">Dashboard</Link>
        </div>
      </header>

      {session.status === "WAITING" && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Send the invite link to your student. This page updates when they join.
        </p>
      )}
      {session.status === "ENDED" && (
        <p className="rounded-md bg-zinc-100 p-3 text-sm text-zinc-700">This session has ended.</p>
      )}

      {/* Placeholders for the next steps */}
      <div className="grid flex-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border-2 border-dashed border-zinc-300 p-4 text-zinc-400 md:col-span-2 dark:border-zinc-700">
          Code editor (Step 4)
        </div>
        <div className="flex flex-col gap-4">
          <div className="h-48 rounded-lg border-2 border-dashed border-zinc-300 p-4 text-zinc-400 dark:border-zinc-700">Video (Step 6)</div>
          <div className="flex-1 rounded-lg border-2 border-dashed border-zinc-300 p-4 text-zinc-400 dark:border-zinc-700">Chat (Step 5)</div>
        </div>
      </div>
    </main>
  );
}
