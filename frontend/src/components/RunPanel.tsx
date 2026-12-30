import { useState } from "react";
import type { CodeRun } from "@/hooks/useCodeRun";
import { previewPage } from "@/lib/preview";

type Props = {
  run: CodeRun | null;
  error: string | null;
  mentorId: string;
  myUserId: string;
  stdin: string;
  onStdin: (text: string) => void;
  readOnly: boolean;
  usesInput: boolean; // false for web languages, which have no keyboard input
};

/** Below the editor: what the last run printed, and the text the program can read as input. */
export function RunPanel({ run, error, mentorId, myUserId, stdin, onStdin, readOnly, usesInput }: Props) {
  const [tab, setTab] = useState<"output" | "input">("output");
  const [seenRun, setSeenRun] = useState<string | null>(null);

  // A new run started (by either person): show its output.
  if (run && run.runId !== seenRun) {
    setSeenRun(run.runId);
    setTab("output");
  }

  const showInput = tab === "input" && usesInput;
  const tabClass = (active: boolean) =>
    `min-h-11 border-b-2 px-1 font-semibold ${active ? "border-white" : "border-transparent text-haze hover:text-white"}`;

  return (
    <div className="flex h-72 flex-col border-t border-plum-line lg:h-auto lg:min-h-0 lg:flex-[2]">
      <div className="flex items-center gap-5 px-4 text-sm">
        <button onClick={() => setTab("output")} aria-pressed={!showInput} className={tabClass(!showInput)}>Output</button>
        {usesInput && (
          <button onClick={() => setTab("input")} aria-pressed={showInput} className={tabClass(showInput)}>
            Input{stdin && " (set)"}
          </button>
        )}
        {run && (
          <span className="ml-auto flex min-w-0 items-center gap-2 text-haze">
            <span className={`h-3 w-3 shrink-0 rounded-full ${run.runById === mentorId ? "bg-mentor" : "bg-student"}`} />
            <span className="truncate">Run by {run.runById === myUserId ? "you" : run.runByName}</span>
          </span>
        )}
      </div>
      {showInput ? (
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
  if (run.state === "RUNNING") return <p className="px-4 py-3 text-haze">Running…{run.language === "go" && " Go programs can take up to a minute to build."}</p>;
  if (run.state === "FAILED") return <p className="px-4 py-3 text-danger-soft">{run.error}</p>;
  if (run.state === "PREVIEW") return <Preview key={run.runId} run={run} />;

  const { compileOutput, output, errorOutput, exitCode, timedOut } = run.result!;
  const ok = exitCode === 0 && !timedOut;
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <pre className="font-mono text-[15px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
        {compileOutput && <span className={ok ? "text-haze" : "text-danger-soft"}>{compileOutput}</span>}
        {output}
        {errorOutput && <span className="text-danger-soft">{errorOutput}</span>}
      </pre>
      <p className={`text-sm ${ok ? "text-haze" : "text-danger-soft"}`}>
        {timedOut
          ? "The program was stopped because it ran too long. Check for a loop that never ends."
          : !ok
            ? `Finished with an error (exit code ${exitCode}).`
            : output || errorOutput
              ? "Finished."
              : "Finished without printing anything."}
      </p>
    </div>
  );
}

/**
 * HTML, CSS, JavaScript and TypeScript run in an iframe. The sandbox keeps them away from our site:
 * the code can't read the login token or touch the rest of the room.
 */
function Preview({ run }: { run: CodeRun }) {
  return (
    <iframe title="Preview" sandbox="allow-scripts" srcDoc={previewPage(run.language, run.preview ?? "")}
      className="min-h-0 w-full flex-1 bg-white [color-scheme:light]" />
  );
}
