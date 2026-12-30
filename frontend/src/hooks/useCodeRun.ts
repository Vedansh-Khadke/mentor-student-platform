"use client";

import type { Client } from "@stomp/stompjs";
import { useEffect, useState } from "react";
import { apiPost } from "@/lib/api";
import { typescriptToJavascript } from "@/lib/preview";

export type RunResult = { compileOutput: string; output: string; errorOutput: string; exitCode: number; timedOut: boolean };

export type CodeRun = {
  runId: string;
  state: "RUNNING" | "DONE" | "PREVIEW" | "FAILED";
  language: string;
  runById: string;
  runByName: string;
  result: RunResult | null;
  preview: string | null;
  error: string | null;
};

/**
 * The latest run in this session.
 * Pressing Run sends the code to the backend. The backend tells BOTH people "running" and then
 * the result on /topic/session/{id}/run, so mentor and student always look at the same output.
 */
export function useCodeRun(sessionId: string, client: Client | null, connected: boolean) {
  const [run, setRun] = useState<CodeRun | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The result can arrive twice (WebSocket + POST answer). Never let a late RUNNING replace it.
  function receive(next: CodeRun) {
    setError(null);
    setRun((prev) => (prev?.runId === next.runId && prev.state !== "RUNNING" ? prev : next));
  }

  useEffect(() => {
    if (!client || !connected) return;
    const sub = client.subscribe(`/topic/session/${sessionId}/run`, (msg) => receive(JSON.parse(msg.body)));
    return () => {
      sub.unsubscribe();
      // Connection lost in the middle of a run: we'd miss the result, so don't wait for it forever.
      setRun((prev) => (prev?.state === "RUNNING" ? null : prev));
    };
  }, [client, connected, sessionId]);

  async function start(code: string, language: string, stdin: string) {
    if (!code.trim()) {
      setError("Write some code first, then press Run.");
      return;
    }
    setError(null);
    setStarting(true);
    try {
      const runnable = language === "typescript" ? await typescriptToJavascript(code) : code;
      receive(await apiPost<CodeRun>(`/api/sessions/${sessionId}/run`, { code: runnable, language, stdin }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  }

  return { run, error, start, running: starting || run?.state === "RUNNING" };
}
