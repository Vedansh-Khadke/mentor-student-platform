"use client";

import Editor, { type BeforeMount, type OnMount } from "@monaco-editor/react";
import type { Client } from "@stomp/stompjs";
import { useEffect, useRef, useState } from "react";
import { useCodeRun } from "@/hooks/useCodeRun";
import { apiGet } from "@/lib/api";
import { LANGUAGES, starterFor } from "@/lib/languages";
import { RunPanel } from "./RunPanel";
import { Icon, lightButton } from "./ui";

type CodeUpdate = { code: string; language: string; senderId: string | null };
type MonacoEditor = Parameters<OnMount>[0];

const SEND_EVERY_MS = 150; // throttle: send at most ~7 updates per second while typing

// Monaco's dark theme on our plum background.
const defineTheme: BeforeMount = (monaco) =>
  monaco.editor.defineTheme("plum", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: { "editor.background": "#1f0c1c", "editor.lineHighlightBorder": "#3b1b36", "editorLineNumber.foreground": "#8d6c85" },
  });

type Props = {
  sessionId: string;
  myUserId: string;
  mentorId: string;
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
 * Running:   the Run button (or Ctrl+Enter) runs the code; RunPanel below shows the output to both people.
 */
export function CodeEditor({ sessionId, myUserId, mentorId, client, connected, readOnly }: Props) {
  const editorRef = useRef<MonacoEditor | null>(null);
  const applyingRemote = useRef(false); // true while WE put remote code in, so we don't send it back
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const languageRef = useRef("java"); // same value as the state below, but always current inside timers
  const runRef = useRef(() => {});
  const [language, setLanguageState] = useState("java");
  const [stdin, setStdin] = useState("");
  const { run, running, error: runError, start } = useCodeRun(sessionId, client, connected);
  const [initialCode, setInitialCode] = useState<string | null>(null);

  // 1) Load the latest saved code once.
  useEffect(() => {
    apiGet<CodeUpdate>(`/api/sessions/${sessionId}/code`).then((u) => {
      setInitialCode(u.code);
      languageRef.current = u.language;
      setLanguageState(u.language);
    });
  }, [sessionId]);

  // Put code from the other person (or the server) into my editor.
  function applyRemote(update: CodeUpdate) {
    languageRef.current = update.language;
    setLanguageState(update.language);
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
      send(editorRef.current?.getValue() ?? "", languageRef.current);
    }, SEND_EVERY_MS);
  }

  function handleLanguage(lang: string) {
    const editor = editorRef.current;
    // Nobody has written anything yet? Then show the example for the new language.
    const code = editor?.getValue() ?? "";
    const untouched = !code.trim() || code.trim() === starterFor(language).trim();
    languageRef.current = lang;
    setLanguageState(lang);
    if (untouched) editor?.setValue(starterFor(lang));
    send(editor?.getValue() ?? "", lang);
  }

  function handleRun() {
    if (readOnly || running) return;
    const code = editorRef.current?.getValue() ?? "";
    // Typing is sent with a small delay. Send it now, so the output never appears before the code that made it.
    if (sendTimer.current) {
      clearTimeout(sendTimer.current);
      sendTimer.current = null;
      send(code, languageRef.current);
    }
    start(code, languageRef.current, stdin);
  }

  // Monaco remembers the shortcut from when it loaded, so the shortcut calls whatever is in runRef.
  useEffect(() => {
    runRef.current = handleRun;
  });

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
  };

  if (initialCode === null) {
    return <div className="flex min-h-96 items-center justify-center rounded-xl bg-plum-deep text-haze">Loading editor…</div>;
  }

  return (
    <section aria-label="Code" className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-plum-deep">
      <div className="flex items-center gap-3 bg-plum-panel p-2">
        <select value={language} onChange={(e) => handleLanguage(e.target.value)} disabled={readOnly} aria-label="Language"
          className="min-h-11 rounded-lg border border-plum-line bg-plum px-3 text-base">
          {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
        <span className="text-sm text-haze" role="status">{connected ? "Live" : "Connecting…"}</span>
        <button onClick={handleRun} disabled={readOnly || running} title="Run the code (Ctrl+Enter)" className={`${lightButton} ml-auto`}>
          <Icon name="play" /> {running ? "Running…" : "Run"}
        </button>
      </div>
      <div className="h-[55dvh] lg:h-auto lg:min-h-0 lg:flex-[3]">
        <Editor
          height="100%"
          theme="plum"
          beforeMount={defineTheme}
          language={language}
          defaultValue={initialCode}
          onMount={handleMount}
          onChange={handleChange}
          options={{ readOnly, minimap: { enabled: false }, fontSize: 15, automaticLayout: true, padding: { top: 12 }, scrollBeyondLastLine: false }}
        />
      </div>
      <RunPanel run={run} error={runError} mentorId={mentorId} myUserId={myUserId} stdin={stdin} onStdin={setStdin} readOnly={readOnly}
        usesInput={["java", "python", "cpp", "c", "go"].includes(language)} />
    </section>
  );
}
