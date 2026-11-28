// src/app/login/page.tsx
"use client";
import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("error") ? "Invalid credentials." : "");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Invalid email or password.");
    } else {
      router.push("/dashboard");
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="text-lg font-display tracking-wider">Enter the Campaign</h2>
      </div>
      <div className="card-body">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="field-label">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
              placeholder="your@email.com"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label className="field-label">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <p className="text-red-400 text-sm bg-red-950/40 border border-red-800 rounded px-3 py-2">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? "Entering..." : "Enter Campaign"}
          </button>
        </form>

        <div className="divider-ornamental mt-6">⬦ OR ⬦</div>

        <p className="text-center text-sm text-muted">
          New adventurer?{" "}
          <Link href="/register" className="text-gold hover:underline">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{
      background: "radial-gradient(ellipse at 50% 0%, rgba(212,168,58,0.06) 0%, transparent 60%), var(--bg-deep)"
    }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">⚔️</div>
          <h1 className="text-3xl font-display text-gold tracking-widest">TTRPG Companion</h1>
          <p className="text-muted text-sm mt-2 font-body italic">Tabletop.Morkusporkus</p>
        </div>

        <Suspense fallback={<div className="card"><div className="card-body text-center text-muted">Loading...</div></div>}>
          <LoginForm />
        </Suspense>

        <p className="text-center text-faint text-xs mt-6">
          Demo: gm@demo.com / demo1234
        </p>
      </div>
    </div>
  );
}
