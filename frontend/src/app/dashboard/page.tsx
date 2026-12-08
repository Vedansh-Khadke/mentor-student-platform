"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, apiGet } from "@/lib/api";
import { getToken, logout, type User } from "@/lib/auth";

// A protected page: without a valid token you are sent to /login.
export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [roleCheck, setRoleCheck] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    // Ask the backend who we are. If the token expired, it answers 401.
    apiGet<User>("/api/auth/me")
      .then(setUser)
      .catch(() => {
        logout();
        router.replace("/login");
      });
  }, [router]);

  async function tryMentorOnly() {
    try {
      const res = await apiGet<{ message: string }>("/api/auth/mentor-only");
      setRoleCheck(`✅ ${res.message}`);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : "?";
      setRoleCheck(`⛔ Blocked with status ${status}: only mentors can call this.`);
    }
  }

  function handleLogout() {
    logout();
    router.push("/login");
  }

  if (!user) return <main className="p-8">Loading…</main>;

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8">
      <h1 className="text-3xl font-semibold">Hi, {user.name} 👋</h1>
      <p>
        You are logged in as <b>{user.email}</b> with role{" "}
        <span className="rounded bg-blue-100 px-2 py-0.5 text-sm font-medium text-blue-800">{user.role}</span>
      </p>
      <p className="text-zinc-600 dark:text-zinc-400">
        Sessions come in Step 3. For now, test the role rules:
      </p>
      <button onClick={tryMentorOnly} className="w-fit rounded-md border px-3 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-900">
        Call the mentor-only API
      </button>
      {roleCheck && <p>{roleCheck}</p>}
      <button onClick={handleLogout} className="w-fit text-sm text-red-600 underline">Log out</button>
    </main>
  );
}
