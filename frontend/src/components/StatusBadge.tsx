import type { SessionStatus } from "@/lib/sessions";

const styles: Record<SessionStatus, string> = {
  WAITING: "bg-amber-100 text-amber-800",
  ACTIVE: "bg-green-100 text-green-800",
  ENDED: "bg-zinc-200 text-zinc-700",
};

export function StatusBadge({ status }: { status: SessionStatus }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status]}`}>{status}</span>;
}
