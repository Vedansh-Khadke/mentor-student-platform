"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { getToken, type User } from "@/lib/auth";
import { inviteLink, type Session } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";
import { CodeEditor } from "@/components/CodeEditor";
import { ChatPanel } from "@/components/ChatPanel";
import { VideoPanel } from "@/components/VideoPanel";
import { useStomp } from "@/hooks/useStomp";

/**
 * The session room: /session/{id}
 * Opening it = joining it. The backend decides what that means:
 * mentor -> just loads it, student -> becomes the session's student.
 * Live updates and the editor use one WebSocket (STOMP) connection.
 */
export default function SessionRoom() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [me, setMe] = useState<User | null>(null);

  // 1) Join on first load.
  useEffect(() => {
    if (!getToken()) {
      // Not logged in: go to login, then come back here.
      router.replace(`/login?next=/session/${id}`);
      return;
    }
    apiGet<User>("/api/auth/me").then(setMe).catch(() => {});
    apiPost<Session>("/api/sessions/join", { sessionId: id })
      .then(setSession)
      .catch((err: Error) => setError(err.message));
  }, [id, router]);

  // 2) Open the WebSocket once we're in the session.
  const { client, connected, reconnecting } = useStomp(session !== null);
  const [online, setOnline] = useState<string[]>([]);

  // 3) Live session updates (student joined / session ended) pushed by the server.
  //    This replaces the 3-second polling from Step 3.
  //    Presence (who has the room open) is subscribed FIRST, because subscribing to
  //    /status is what marks us online and triggers the presence broadcast.
  useEffect(() => {
    if (!client || !connected) return;
    const presenceSub = client.subscribe(`/topic/session/${id}/presence`, (msg) => setOnline(JSON.parse(msg.body).online));
    const statusSub = client.subscribe(`/topic/session/${id}/status`, (msg) => setSession(JSON.parse(msg.body)));
    return () => {
      presenceSub.unsubscribe();
      statusSub.unsubscribe();
    };
  }, [client, connected, id]);

  // Small green/grey dot next to a name.
  const dot = (userId?: string) =>
    userId && (
      <span title={online.includes(userId) ? "online" : "offline"}
        className={`ml-1 inline-block h-2 w-2 rounded-full ${online.includes(userId) ? "bg-green-500" : "bg-zinc-400"}`} />
    );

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
            Mentor: {session.mentor.name}{dot(session.mentor.id)} · Student:{" "}
            {session.student ? <>{session.student.name}{dot(session.student.id)}</> : "waiting to join…"}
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

      {reconnecting && session.status !== "ENDED" && (
        <p className="rounded-md bg-amber-100 p-3 text-sm text-amber-900">
          Connection lost. Reconnecting… (your code and messages will catch up automatically)
        </p>
      )}
      {session.status === "WAITING" && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Send the invite link to your student. This page updates when they join.
        </p>
      )}
      {session.status === "ENDED" && (
        <p className="rounded-md bg-zinc-100 p-3 text-sm text-zinc-700">This session has ended.</p>
      )}

      {/* Editor on the left; video and chat on the right */}
      <div className="grid flex-1 gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          {me && (
            <CodeEditor sessionId={id} myUserId={me.id} client={client} connected={connected}
              readOnly={session.status === "ENDED"} />
          )}
        </div>
        <div className="flex flex-col gap-4">
          {me && (
            <VideoPanel sessionId={id} myUserId={me.id} isMentor={me.id === session.mentor.id}
              client={client} connected={connected} readOnly={session.status === "ENDED"} />
          )}
          <div className="flex-1">
            {me && (
              <ChatPanel sessionId={id} myUserId={me.id} client={client} connected={connected}
                readOnly={session.status === "ENDED"} />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
