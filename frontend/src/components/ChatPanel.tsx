"use client";

import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { apiGet } from "@/lib/api";

type ChatMessage = { id: string; senderId: string; senderName: string; content: string; sentAt: string };

type Props = {
  sessionId: string;
  myUserId: string;
  client: Client | null;
  connected: boolean;
  readOnly: boolean;
};

/**
 * Session chat.
 * 1) load old messages over REST   2) listen for new ones on the WebSocket
 * 3) send with /app/session/{id}/chat (the server saves it, then broadcasts it to both of you)
 */
export function ChatPanel({ sessionId, myUserId, client, connected, readOnly }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiGet<ChatMessage[]>(`/api/sessions/${sessionId}/messages`).then(setMessages).catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    if (!client || !connected) return;
    const sub = client.subscribe(`/topic/session/${sessionId}/chat`, (msg) => {
      const m: ChatMessage = JSON.parse(msg.body);
      // Skip duplicates (e.g. history and live message arriving at the same time).
      setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m]));
    });
    // After a (re)connect, reload the history to catch messages sent while we were offline.
    apiGet<ChatMessage[]>(`/api/sessions/${sessionId}/messages`).then(setMessages).catch(() => {});
    return () => sub.unsubscribe();
  }, [client, connected, sessionId]);

  // Scroll to the newest message whenever the list changes.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content || !client?.connected) return;
    client.publish({ destination: `/app/session/${sessionId}/chat`, body: JSON.stringify({ content }) });
    setText(""); // our own message comes back through the topic, like everyone else's
  }

  return (
    <div className="flex h-full min-h-[300px] flex-col overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="border-b border-zinc-200 px-3 py-2 text-sm font-medium dark:border-zinc-800">Chat</div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
        {messages.length === 0 && <p className="text-sm text-zinc-400">No messages yet. Say hi 👋</p>}
        {messages.map((m) => {
          const mine = m.senderId === myUserId;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-1.5 text-sm ${
                mine ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"}`}>
                {m.content}
              </div>
              <span className="mt-0.5 text-[11px] text-zinc-400">
                {mine ? "You" : m.senderName} · {new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} className="flex gap-2 border-t border-zinc-200 p-2 dark:border-zinc-800">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
          disabled={readOnly || !connected}
          placeholder={readOnly ? "Session ended" : connected ? "Type a message…" : "Connecting…"}
          className="flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-1.5 text-sm outline-none focus:border-blue-500 dark:border-zinc-700" />
        <button disabled={readOnly || !connected || !text.trim()}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  );
}
