import type { SessionStatus } from "@/lib/sessions";

const styles: Record<SessionStatus, { label: string; className: string }> = {
  WAITING: { label: "Waiting", className: "border border-current" },
  ACTIVE: { label: "Active", className: "bg-[#c9f2d0] text-[#0d4a1f]" },
  ENDED: { label: "Ended", className: "opacity-70" },
};

export function StatusBadge({ status }: { status: SessionStatus }) {
  const { label, className } = styles[status];
  return <span className={`shrink-0 rounded-md px-2 py-0.5 text-sm font-medium ${className}`}>{label}</span>;
}
