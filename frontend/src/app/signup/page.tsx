"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api";
import { afterLoginPath, saveToken, type AuthResponse, type Role } from "@/lib/auth";
import { AuthCard, buttonClass, inputClass } from "@/components/AuthCard";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("STUDENT");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); // stop the browser from reloading the page
    setError(null);
    setLoading(true);
    try {
      const res = await apiPost<AuthResponse>("/api/auth/signup", { name, email, password, role });
      saveToken(res.token);
      router.push(afterLoginPath());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard title="Create an account">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input className={inputClass} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className={inputClass} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputClass} type="password" placeholder="Password (min 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        <div className="flex gap-4">
          {(["STUDENT", "MENTOR"] as Role[]).map((r) => (
            <label key={r} className="flex items-center gap-2">
              <input type="radio" name="role" checked={role === r} onChange={() => setRole(r)} />
              I am a {r.toLowerCase()}
            </label>
          ))}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className={buttonClass} disabled={loading}>{loading ? "Creating…" : "Sign up"}</button>
      </form>
      <p className="text-sm">
        Already have an account? <Link className="text-blue-600 underline" href="/login">Log in</Link>
      </p>
    </AuthCard>
  );
}
