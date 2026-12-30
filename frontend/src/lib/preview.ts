// Builds the small web page that the sandboxed preview frame shows.

// CSS needs something to style, so it is shown on this sample page.
const CSS_SAMPLE =
  "<h1>Heading</h1><p>A paragraph with <a href='#'>a link</a>.</p><button>Button</button><ul><li>One</li><li>Two</li></ul>";

const MAX_SECONDS = 5;

export function previewPage(language: string, code: string): string {
  if (language === "css") return `<style>${code}</style>${CSS_SAMPLE}`;
  if (language === "html") return code;
  return consolePage(code);
}

/** TypeScript = JavaScript + types. Browsers can't read the types, so remove them first. */
export async function typescriptToJavascript(code: string): Promise<string> {
  const { transform } = await import("sucrase"); // only downloaded when someone runs TypeScript
  return transform(code, { transforms: ["typescript"] }).code;
}

// Runs before the user's code: sends everything it logs to the page. Must stay on ONE line,
// so that line numbers in error messages match the editor.
const LOGGER = [
  "const __show = (v) => { if (typeof v === 'string') return v; if (v instanceof Error) return String(v);",
  "if (typeof v === 'object' && v !== null) { try { return JSON.stringify(v) } catch {} } return String(v) };",
  "for (const level of ['log', 'info', 'debug', 'warn', 'error'])",
  "console[level] = (...args) => postMessage({ level, text: args.map(__show).join(' ') });",
].join(" ");

/**
 * Runs JavaScript and shows what it logs. The code runs in a Worker (a separate thread),
 * so an endless loop can be stopped and never freezes the room.
 */
function consolePage(code: string): string {
  const source = `${LOGGER} setTimeout(() => postMessage({ done: true }));${code}`;
  // Escaping "<" stops code that contains "</script>" from ending our script early.
  const literal = JSON.stringify(source).replaceAll("<", "\\u003c");
  return `<!doctype html><meta charset="utf-8">
<style>
  body { margin: 0; padding: 12px 16px; background: #1f0c1c; color: #fff; font: 15px/1.6 ui-monospace, Menlo, Consolas, monospace }
  div { white-space: pre-wrap; overflow-wrap: anywhere }
  .warn { color: #ffd9a0 } .error { color: #ff9aa8 } .note { color: #cdb3c6; font: 14px/1.6 system-ui, sans-serif }
</style>
<script>
  let lines = 0;
  const print = (text, kind) => {
    if (++lines > 2000) return;
    const row = document.createElement("div");
    row.className = kind;
    row.textContent = lines === 2000 ? "Output cut off, it was too long." : text;
    (document.body ?? document.documentElement).append(row);
  };
  const worker = new Worker(URL.createObjectURL(new Blob([${literal}], { type: "text/javascript" })));
  const stop = setTimeout(() => {
    worker.terminate();
    print("Stopped after ${MAX_SECONDS} seconds.", "note");
  }, ${MAX_SECONDS * 1000});
  worker.onmessage = ({ data }) => {
    if (!data.done) print(data.text, data.level);
    else if (!lines) print("Finished without printing anything.", "note");
  };
  worker.onerror = (e) => {
    clearTimeout(stop);
    print(e.message + (e.lineno ? " (line " + e.lineno + ")" : ""), "error");
  };
</script>`;
}
