import { useState } from "react";
import type { CodeRun } from "@/hooks/useCodeRun";

type Props = {
  run: CodeRun | null;
  error: string | null;
  mentorId: string;
  myUserId: string;
  stdin: string;
  onStdin: (text: string) => void;
  readOnly: boolean;
};

/** Below the editor: what the last run printed, and the text the program can read as input. */
export function RunPanel({ run, error, mentorId, myUserId, stdin, onStdin, readOnly }: Props) {
  const [tab, setTab] = useState<"output" | "input">("output");
  const [seenRun, setSeenRun] = useState<string | null>(null);

  // A new run started (by either person): show its output.
  if (run && run.runId !== seenRun) {
    setSeenRun(run.runId);
    setTab("output");
  }

  const tabClass = (active: boolean) =>
    `min-h-11 border-b-2 px-1 font-semibold ${active ? "border-white" : "border-transparent text-haze hover:text-white"}`;

  return (
    <div className="flex h-72 flex-col border-t border-plum-line lg:h-auto lg:min-h-0 lg:flex-[2]">
      <div className="flex items-center gap-5 px-4 text-sm">
        <button onClick={() => setTab("output")} aria-pressed={tab === "output"} className={tabClass(tab === "output")}>Output</button>
        <button onClick={() => setTab("input")} aria-pressed={tab === "input"} className={tabClass(tab === "input")}>
          Input{stdin && " (set)"}
        </button>
        {run && (
          <span className="ml-auto flex min-w-0 items-center gap-2 text-haze">
            <span className={`h-3 w-3 shrink-0 rounded-full ${run.runById === mentorId ? "bg-mentor" : "bg-student"}`} />
            <span className="truncate">Run by {run.runById === myUserId ? "you" : run.runByName}</span>
          </span>
        )}
      </div>
      {tab === "input" ? (
        <textarea value={stdin} onChange={(e) => onStdin(e.target.value)} readOnly={readOnly} maxLength={10000} aria-label="Program input"
          placeholder="Text your program reads as keyboard input, for example with Scanner or input(). One value per line."
          className="min-h-0 flex-1 resize-none px-4 py-3 font-mono text-base placeholder:font-sans placeholder:text-haze" />
      ) : (
        <div aria-live="polite" className="flex min-h-0 flex-1 flex-col overflow-auto">
          {error && <p className="px-4 pt-3 text-danger-soft">{error}</p>}
          {run ? <Output run={run} /> : !error && <p className="px-4 py-3 text-haze">Press Run to see what the code does. You both see the result.</p>}
        </div>
      )}
    </div>
  );
}

function Output({ run }: { run: CodeRun }) {
  if (run.state === "RUNNING") return <p className="px-4 py-3 text-haze">Running…</p>;
  if (run.state === "FAILED") return <p className="px-4 py-3 text-danger-soft">{run.error}</p>;
  if (run.state === "PREVIEW") return <Preview key={run.runId} run={run} />;

  const { compileOutput, output, errorOutput, exitCode, signal } = run.result!;
  const ok = exitCode === 0 && !signal;
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <pre className="font-mono text-[15px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
        {compileOutput && <span className={ok ? "text-haze" : "text-danger-soft"}>{compileOutput}</span>}
        {output}
        {errorOutput && <span className="text-danger-soft">{errorOutput}</span>}
      </pre>
      <p className={`text-sm ${ok ? "text-haze" : "text-danger-soft"}`}>
        {signal
          ? `The program was stopped (${signal}). It may be running forever or using too much memory.`
          : !ok
            ? `Finished with an error (exit code ${exitCode}).`
            : output || errorOutput
              ? "Finished."
              : "Finished without printing anything."}
      </p>
    </div>
  );
}

// CSS needs something to style, so it is shown on this small sample page.
const CSS_SAMPLE = "<h1>Heading</h1><p>A paragraph with <a href='#'>a link</a>.</p><button>Button</button><ul><li>One</li><li>Two</li></ul>";

/**
 * Shows HTML/CSS in an iframe. The sandbox keeps it away from our site: the page may run its own
 * scripts, but it can't read the login token or touch the rest of the room.
 */
function Preview({ run }: { run: CodeRun }) {
  const html = run.language === "css" ? `<style>${run.preview}</style>${CSS_SAMPLE}` : (run.preview ?? "");
  return <iframe title="Preview" sandbox="allow-scripts" srcDoc={html} className="min-h-0 w-full flex-1 bg-white [color-scheme:light]" />;
}
