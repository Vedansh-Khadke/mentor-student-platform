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
import { lightButton, outlineButton } from "@/components/ui";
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
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-plum p-8 text-center text-white">
        <h1 className="text-3xl font-bold">{error}</h1>
        <Link href="/dashboard" className={lightButton}>Back to dashboard</Link>
      </main>
    );
  }
  if (!session) return <main className="min-h-dvh bg-plum p-8 text-haze">Joining session…</main>;

  const ended = session.status === "ENDED";
  const room = { sessionId: id, client, connected, readOnly: ended };

  return (
    // On a laptop the room fills the window exactly; on a phone the parts stack and scroll.
    <main className="flex min-h-dvh flex-col gap-3 bg-plum p-3 text-white [color-scheme:dark] lg:h-dvh">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1">
          <h1 className="flex min-w-0 items-center gap-3 text-xl font-bold">
            <span className="truncate">{session.title}</span>
            <StatusBadge status={session.status} />
          </h1>
          <Person name={session.mentor.name} role="Mentor" color="bg-mentor" online={online.includes(session.mentor.id)} />
          {session.student ? (
            <Person name={session.student.name} role="Student" color="bg-student" online={online.includes(session.student.id)} />
          ) : (
            <span className="text-sm text-haze">Waiting for a student</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/dashboard" className={`${outlineButton} px-3!`}>Dashboard</Link>
          {!ended && (
            <>
              <button onClick={copyLink} className={`${outlineButton} px-3!`}>{copied ? "Copied" : "Copy invite link"}</button>
              <button onClick={endSession} className={`${outlineButton} border-danger-soft! px-3! text-danger-soft!`}>End session</button>
            </>
          )}
        </div>
      </header>

      {reconnecting && !ended && <Notice>Connection lost, reconnecting. Your code and messages will catch up automatically.</Notice>}
      {session.status === "WAITING" && <Notice>Send the invite link to your student. This page updates when they join.</Notice>}
      {ended && <Notice>This session has ended. You can still read the code and the chat.</Notice>}

      {/* Editor and output on the left; video and chat on the right */}
      {me && (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
          <CodeEditor {...room} myUserId={me.id} mentorId={session.mentor.id} />
          <div className="flex min-h-0 min-w-0 flex-col gap-3">
            <VideoPanel {...room} myUserId={me.id} isMentor={me.id === session.mentor.id} />
            <ChatPanel {...room} myUserId={me.id} mentorId={session.mentor.id} />
          </div>
        </div>
      )}
    </main>
  );
}

/** A name with that person's colour. The dot is filled while they have the room open. */
function Person({ name, role, color, online }: { name: string; role: string; color: string; online: boolean }) {
  return (
    <span className="flex items-center gap-2 text-sm" title={`${role}, ${online ? "online" : "offline"}`}>
      <span className={`h-3 w-3 rounded-full ${online ? color : "border-2 border-haze"}`} />
      <span className={online ? "" : "text-haze"}>{name}<span className="sr-only"> ({role}, {online ? "online" : "offline"})</span></span>
    </span>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p role="status" className="rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-plum">{children}</p>;
}
