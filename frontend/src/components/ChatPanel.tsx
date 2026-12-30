"use client";

import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { apiGet } from "@/lib/api";
import { lightButton } from "./ui";

type ChatMessage = { id: string; senderId: string; senderName: string; content: string; sentAt: string };

type Props = {
  sessionId: string;
  myUserId: string;
  mentorId: string;
  client: Client | null;
  connected: boolean;
  readOnly: boolean;
};

/**
 * Session chat.
 * 1) load old messages over REST   2) listen for new ones on the WebSocket
 * 3) send with /app/session/{id}/chat (the server saves it, then broadcasts it to both of you)
 */
export function ChatPanel({ sessionId, myUserId, mentorId, client, connected, readOnly }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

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
    // Only this list moves. scrollIntoView would also scroll the whole page on a phone.
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content || !client?.connected) return;
    client.publish({ destination: `/app/session/${sessionId}/chat`, body: JSON.stringify({ content }) });
    setText(""); // our own message comes back through the topic, like everyone else's
  }

  return (
    <section aria-label="Chat" className="flex h-96 min-h-0 flex-col overflow-hidden rounded-xl bg-plum-panel lg:h-auto lg:flex-1">
      <h2 className="px-4 pt-3 font-bold">Chat</h2>
      <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        {messages.length === 0 && <p className="text-sm text-haze">No messages yet.</p>}
        {messages.map((m) => {
          const mine = m.senderId === myUserId;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {/* Coral = written by the mentor, aqua = written by the student */}
              <div className={`max-w-[85%] rounded-xl px-3 py-2 text-[15px] wrap-anywhere whitespace-pre-wrap text-plum ${
                m.senderId === mentorId ? "bg-mentor" : "bg-student"} ${mine ? "rounded-br-sm" : "rounded-bl-sm"}`}>
                {m.content}
              </div>
              <span className="mt-1 text-[13px] text-haze">
                {mine ? "You" : m.senderName}, {new Date(m.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          );
        })}
      </div>
      <form onSubmit={handleSend} className="flex gap-2 p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Message"
          disabled={readOnly || !connected}
          placeholder={readOnly ? "Session ended" : connected ? "Type a message" : "Connecting…"}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-plum-line bg-plum px-3 text-base placeholder:text-haze" />
        <button disabled={readOnly || !connected || !text.trim()} className={`${lightButton} px-4!`}>Send</button>
      </form>
    </section>
  );
}
