import { Logo } from "./ui";
import { PairScene } from "./PairScene";

// Shared layout for the login and signup forms: picture on the left, form on the right.
export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-1 flex-col md:grid md:grid-cols-2">
      <div className="flex flex-col justify-between bg-plum p-5 md:p-8">
        <Logo />
        <PairScene className="mx-auto hidden w-full max-w-xl md:-mb-8 md:block" />
      </div>
      <div className="on-white flex flex-col justify-center px-5 py-10 md:px-12">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
          <h1 className="text-4xl leading-tight font-bold">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

/** Switches between login and signup, and keeps ?next=… so an invited student still lands in the session. */
export function AuthSwitchLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="font-semibold underline underline-offset-4" href={href}
      onClick={(e) => { e.currentTarget.href = href + window.location.search; }}>
      {children}
    </a>
  );
}
