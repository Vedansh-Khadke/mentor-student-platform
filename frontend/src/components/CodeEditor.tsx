"use client";

import Editor, { type OnMount } from "@monaco-editor/react";
import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { apiGet } from "@/lib/api";

type CodeUpdate = { code: string; language: string; senderId: string | null };
type MonacoEditor = Parameters<OnMount>[0];

const LANGUAGES = ["java", "javascript", "typescript", "python", "cpp", "c", "go", "sql", "html", "css"];
const SEND_EVERY_MS = 150; // throttle: send at most ~7 updates per second while typing

type Props = {
  sessionId: string;
  myUserId: string;
  client: Client | null;
  connected: boolean;
  readOnly: boolean;
};

/**
 * The shared editor (Monaco = the editor inside VS Code).
 *
 * Sending:   you type -> wait up to 150 ms -> send the whole code to /app/session/{id}/code
 * Receiving: /topic/session/{id}/code -> if it came from the other person, put it in the editor
 * Conflicts: "last write wins" - the newest message replaces the code.
 */
export function CodeEditor({ sessionId, myUserId, client, connected, readOnly }: Props) {
  const editorRef = useRef<MonacoEditor | null>(null);
  const applyingRemote = useRef(false); // true while WE put remote code in, so we don't send it back
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [language, setLanguage] = useState("java");
  const [initialCode, setInitialCode] = useState<string | null>(null);

  // 1) Load the latest saved code once.
  useEffect(() => {
    apiGet<CodeUpdate>(`/api/sessions/${sessionId}/code`).then((u) => {
      setInitialCode(u.code);
      setLanguage(u.language);
    });
  }, [sessionId]);

  // Put code from the other person (or the server) into my editor.
  function applyRemote(update: CodeUpdate) {
    setLanguage(update.language);
    const editor = editorRef.current;
    if (editor && editor.getValue() !== update.code) {
      applyingRemote.current = true;
      const view = editor.saveViewState(); // keep my cursor and scroll position
      editor.setValue(update.code);
      if (view) editor.restoreViewState(view);
      applyingRemote.current = false;
    }
  }

  // 2) Listen for the other person's changes.
  useEffect(() => {
    if (!client || !connected) return;
    const sub = client.subscribe(`/topic/session/${sessionId}/code`, (msg) => {
      const update: CodeUpdate = JSON.parse(msg.body);
      if (update.senderId === myUserId) return; // our own echo
      applyRemote(update);
    });
    // After a (re)connect we may have missed changes while offline: fetch the latest once.
    // Skip it if I have unsent typing, so my own edit isn't thrown away.
    apiGet<CodeUpdate>(`/api/sessions/${sessionId}/code`)
      .then((u) => { if (!sendTimer.current) applyRemote(u); })
      .catch(() => {});
    return () => sub.unsubscribe();
  }, [client, connected, sessionId, myUserId]);

  function send(code: string, lang: string) {
    if (!client || !client.connected) return;
    client.publish({
      destination: `/app/session/${sessionId}/code`,
      body: JSON.stringify({ code, language: lang }),
    });
  }

  // 3) Send my changes, throttled.
  function handleChange() {
    if (applyingRemote.current || readOnly) return;
    if (sendTimer.current) return; // a send is already scheduled; it will pick up the latest code
    sendTimer.current = setTimeout(() => {
      sendTimer.current = null;
      send(editorRef.current?.getValue() ?? "", language);
    }, SEND_EVERY_MS);
  }

  function handleLanguage(lang: string) {
    setLanguage(lang);
    send(editorRef.current?.getValue() ?? "", lang);
  }

  if (initialCode === null) {
    return <div className="flex h-full items-center justify-center text-zinc-400">Loading editor…</div>;
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
        <select value={language} onChange={(e) => handleLanguage(e.target.value)} disabled={readOnly}
          className="rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700">
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <span className={connected ? "text-green-600" : "text-amber-600"}>
          {connected ? "● Live" : "○ Connecting…"}
        </span>
      </div>
      <div className="min-h-[400px] flex-1">
        <Editor
          height="100%"
          theme="vs-dark"
          language={language}
          defaultValue={initialCode}
          onMount={(editor) => { editorRef.current = editor; }}
          onChange={handleChange}
          options={{ readOnly, minimap: { enabled: false }, fontSize: 14, automaticLayout: true }}
        />
      </div>
    </div>
  );
}
