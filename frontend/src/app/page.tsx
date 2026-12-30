"use client";

// "use client" = this component runs in the browser, so it can use state and effects.
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { Logo, lightButton, outlineButton } from "@/components/ui";
import { PairScene } from "@/components/PairScene";

type Health = { status: string; database: string; databaseType: string };

const STEPS = [
  { title: "The mentor opens a room", text: "Give the session a topic and copy its invite link." },
  { title: "The student joins", text: "The link lets in one student. After that the room is full." },
  { title: "You code together", text: "Talk on video, type in the same editor and press Run. You both see the output." },
];

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  // Runs once after the page loads: ask the backend if it and the database are up.
  useEffect(() => {
    // The backend keeps itself awake, but after a restart it can still need ~1 minute.
    // If the check takes more than 4 s, tell the user instead of looking broken.
    const timer = setTimeout(() => setSlow(true), 4000);
    apiGet<Health>("/api/health/db")
      .then(setHealth)
      .catch((e: Error) => setError(e.message))
      .finally(() => clearTimeout(timer));
    return () => clearTimeout(timer);
  }, []);

  return (
    <main className="flex flex-1 flex-col">
      <section className="flex flex-col bg-plum text-white lg:min-h-[78dvh]">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <Logo />
          <Link href="/login" className="font-semibold underline-offset-4 hover:underline">Log in</Link>
        </header>
        <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-5 pt-6 md:grid-cols-[5fr_6fr] md:items-end">
          <div className="flex flex-col items-start gap-6 self-center md:pb-14">
            <h1 className="text-4xl leading-[1.05] font-bold text-balance lg:text-[52px]">
              One mentor, one student, one editor
            </h1>
            <p className="max-w-md text-lg text-haze">
              A private room for two, with video, chat and a shared code editor you can run.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className={lightButton}>Create an account</Link>
              <Link href="/login" className={outlineButton}>Log in</Link>
            </div>
            <p className="text-sm text-haze" role="status">
              {error
                ? `Backend not reachable: ${error}`
                : health
                  ? `Backend ${health.status}, database ${health.database} (${health.databaseType})`
                  : slow
                    ? "Waking up the free server. This can take up to a minute."
                    : "Checking the server…"}
            </p>
          </div>
          <PairScene className="mx-auto block w-full max-w-2xl" />
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <h2 className="text-3xl font-bold">How a session works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.title} className="border-t-2 border-ink pt-4">
              <h3 className="text-xl font-bold">{s.title}</h3>
              <p className="mt-2 max-w-sm text-ink-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
