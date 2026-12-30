"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api";
import { afterLoginPath, saveToken, type AuthResponse } from "@/lib/auth";
import { AuthCard, AuthSwitchLink } from "@/components/AuthCard";
import { darkButton, Field } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiPost<AuthResponse>("/api/auth/login", { email, password });
      saveToken(res.token);
      router.push(afterLoginPath());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Log in">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className={`${darkButton} mt-2`} disabled={loading}>{loading ? "Logging in…" : "Log in"}</button>
      </form>
      <p>New here? <AuthSwitchLink href="/signup">Create an account</AuthSwitchLink></p>
    </AuthCard>
  );
}
