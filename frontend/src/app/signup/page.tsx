"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api";
import { afterLoginPath, saveToken, type AuthResponse, type Role } from "@/lib/auth";
import { AuthCard, AuthSwitchLink } from "@/components/AuthCard";
import { darkButton, Field } from "@/components/ui";

const ROLES: { value: Role; label: string; text: string; color: string }[] = [
  { value: "STUDENT", label: "Student", text: "I join sessions", color: "bg-student" },
  { value: "MENTOR", label: "Mentor", text: "I create sessions", color: "bg-mentor" },
];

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
    <AuthCard title="Create your account">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-1.5 text-sm font-medium">I am a</legend>
          {ROLES.map((r) => (
            <label key={r.value}
              className={`flex cursor-pointer flex-col rounded-lg border-2 px-4 py-3 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 ${
                role === r.value ? `border-ink ${r.color}` : "border-line hover:border-ink-soft"}`}>
              <input type="radio" name="role" className="sr-only" checked={role === r.value} onChange={() => setRole(r.value)} />
              <span className="font-bold">{r.label}</span>
              <span className="text-sm">{r.text}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password" hint="At least 8 characters" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button className={`${darkButton} mt-2`} disabled={loading}>{loading ? "Creating…" : "Create account"}</button>
      </form>
      <p>Already have an account? <AuthSwitchLink href="/login">Log in</AuthSwitchLink></p>
    </AuthCard>
  );
}
