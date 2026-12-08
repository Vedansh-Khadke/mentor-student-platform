import { Suspense } from "react";
import SessionRoom from "./SessionRoom";

// Next.js 16 pre-builds pages ahead of time, but the session id in the URL is only
// known when someone opens the link. <Suspense> tells Next.js: show the fallback first,
// then render the real room in the browser once the id is available.
export default function SessionPage() {
  return (
    <Suspense fallback={<main className="p-8">Loading session…</main>}>
      <SessionRoom />
    </Suspense>
  );
}
