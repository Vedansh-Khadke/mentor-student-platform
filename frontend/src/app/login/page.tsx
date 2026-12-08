"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api";
import { afterLoginPath, saveToken, type AuthResponse } from "@/lib/auth";
import { AuthCard, buttonClass, inputClass } from "@/components/AuthCard";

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
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input className={inputClass} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputClass} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className={buttonClass} disabled={loading}>{loading ? "Logging in…" : "Log in"}</button>
      </form>
      <p className="text-sm">
        New here? <Link className="text-blue-600 underline" href="/signup">Create an account</Link>
      </p>
    </AuthCard>
  );
}
