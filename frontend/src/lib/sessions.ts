import type { User } from "./auth";

export type SessionStatus = "WAITING" | "ACTIVE" | "ENDED";

export type Session = {
  id: string;
  title: string;
  status: SessionStatus;
  mentor: User;
  student: User | null;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
};

/** The link a mentor sends to a student. */
export function inviteLink(id: string) {
  return `${window.location.origin}/session/${id}`;
}

/** Accepts a full invite link or just the id, returns the id. */
export function extractSessionId(input: string) {
  const trimmed = input.trim();
  const match = trimmed.match(/session\/([0-9a-f-]{36})/i);
  return match ? match[1] : trimmed;
}
