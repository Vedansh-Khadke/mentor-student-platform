// Small building blocks shared by every page, so buttons and inputs look the same everywhere.
import Link from "next/link";
import type { Session } from "@/lib/sessions";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
export const darkButton = `${button} bg-plum text-white hover:bg-plum-line`; // main action on white
export const lightButton = `${button} bg-white text-plum hover:bg-haze`; // main action on plum
export const outlineButton = `${button} border border-plum-line text-white hover:bg-plum-panel`; // second action on plum

export const inputClass =
  "min-h-11 w-full rounded-lg border border-ink-soft/50 bg-white px-3 text-base text-ink placeholder:text-ink-soft";

/** A form field with its label above it. */
export function Field({ label, hint, ...input }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <input className={inputClass} {...input} />
      {hint && <span className="font-normal text-ink-soft">{hint}</span>}
    </label>
  );
}

/** The logo: two overlapping circles, one per person. */
export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-bold text-white">
      <svg viewBox="0 0 34 22" className="h-5 shrink-0" aria-hidden="true">
        <circle cx="11" cy="11" r="11" fill="var(--color-mentor)" />
        <circle cx="23" cy="11" r="11" fill="var(--color-student)" />
        <path d="M17 1.8a11 11 0 0 1 0 18.4a11 11 0 0 1 0-18.4Z" fill="#ffffff" />
      </svg>
      Mentor–Student Platform
    </Link>
  );
}

/** Mentor and student as two initials. The student's circle is dashed until someone joins. */
export function Pair({ session }: { session: Session }) {
  const circle = "flex h-10 w-10 items-center justify-center rounded-full font-bold text-plum";
  return (
    <span className="flex shrink-0" aria-hidden="true">
      <span className={`${circle} bg-mentor`}>{initial(session.mentor.name)}</span>
      {session.student ? (
        <span className={`${circle} -ml-2 bg-student ring-2 ring-white`}>{initial(session.student.name)}</span>
      ) : (
        <span className={`${circle} -ml-2 border-2 border-dashed border-ink-soft bg-white`} />
      )}
    </span>
  );
}

const initial = (name: string) => name.trim().charAt(0).toUpperCase();

const ICONS = {
  play: "M7 4.5v15l12-7.5Z",
  mic: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
  micOff: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3M4 3l16 18",
  camera: "M3 7h12v10H3ZM15 11l6-3.5v9L15 13",
  cameraOff: "M3 7h12v10H3ZM15 11l6-3.5v9L15 13M4 3l16 18",
};

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true" fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
