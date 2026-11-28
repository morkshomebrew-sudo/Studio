"use client";
import { useState, useEffect } from "react";
import { User, Mail, Lock, ImagePlus, Check, AlertCircle, Eye, EyeOff } from "lucide-react";

interface Profile {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/profile")
      .then(r => r.json())
      .then(d => { setProfile(d.data); setLoading(false); });
  }, []);

  if (loading) return <div className="text-muted italic text-center py-16">Loading...</div>;
  if (!profile) return <div className="text-red-400 text-center py-16">Failed to load profile.</div>;

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-3xl font-display text-gold tracking-wider flex items-center gap-3">
          <User size={24} /> Profile
        </h1>
        <p className="text-muted italic mt-1 text-sm">Manage your account settings</p>
      </div>

      <IdentitySection profile={profile} onSaved={p => setProfile(p)} />
      <AvatarSection profile={profile} onSaved={p => setProfile(p)} />
      <PasswordSection />
    </div>
  );
}

// ── Identity ──────────────────────────────────────────────────────────────────

function IdentitySection({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [name, setName]   = useState(profile.name ?? "");
  const [email, setEmail] = useState(profile.email);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]     = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null);
    const res = await fetch("/api/profile", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() || undefined, email: email.trim() }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? "Failed to save" }); return; }
    setMsg({ ok: true, text: "Saved!" });
    onSaved(data.data);
    setTimeout(() => setMsg(null), 2500);
  }

  return (
    <div className="card">
      <div className="card-header flex items-center gap-2">
        <User size={14} className="text-gold" />
        <h2 className="font-display tracking-wider text-sm">Identity</h2>
      </div>
      <div className="card-body">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label className="field-label">Display Name</label>
            <input className="field-input" value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name" />
          </div>
          <div>
            <label className="field-label flex items-center gap-1.5">
              <Mail size={11} /> Email
            </label>
            <input type="email" className="field-input" value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com" required />
            <p className="text-xs text-faint mt-1">Changing your email will affect how you log in.</p>
          </div>
          {msg && (
            <p className={`text-xs flex items-center gap-1.5 px-2 py-1.5 rounded font-mono ${msg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
              {msg.ok ? <Check size={12} /> : <AlertCircle size={12} />} {msg.text}
            </p>
          )}
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
              {saving ? "Saving..." : <><Check size={13} /> Save Changes</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Avatar ────────────────────────────────────────────────────────────────────

function AvatarSection({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [url, setUrl]   = useState(profile.image ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]   = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(profile.image ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null);
    const res = await fetch("/api/profile", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: url.trim() || null }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? "Failed to save" }); return; }
    setMsg({ ok: true, text: "Avatar updated!" });
    setPreview(url.trim());
    onSaved(data.data);
    setTimeout(() => setMsg(null), 2500);
  }

  return (
    <div className="card">
      <div className="card-header flex items-center gap-2">
        <ImagePlus size={14} className="text-gold" />
        <h2 className="font-display tracking-wider text-sm">Avatar</h2>
      </div>
      <div className="card-body">
        <form onSubmit={save} className="space-y-3">
          <div className="flex items-start gap-4">
            {/* Preview */}
            <div className="w-20 h-20 rounded-full overflow-hidden flex-shrink-0 border-2 flex items-center justify-center"
              style={{ borderColor: "var(--border)", background: "var(--bg-deep)" }}>
              {preview
                ? <img src={preview} alt="Avatar" className="w-full h-full object-cover"
                    onError={() => setPreview("")} />
                : <User size={28} className="text-faint" />}
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <label className="field-label">Image URL</label>
                <input className="field-input font-mono text-sm" value={url}
                  onChange={e => setUrl(e.target.value)}
                  placeholder="https://example.com/avatar.png" />
              </div>
              <p className="text-xs text-faint">Paste a direct link to an image. This appears next to your notes and characters.</p>
              {url !== preview && url && (
                <button type="button" onClick={() => setPreview(url)}
                  className="text-xs text-gold hover:underline">Preview</button>
              )}
            </div>
          </div>
          {msg && (
            <p className={`text-xs flex items-center gap-1.5 px-2 py-1.5 rounded font-mono ${msg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
              {msg.ok ? <Check size={12} /> : <AlertCircle size={12} />} {msg.text}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            {profile.image && (
              <button type="button" onClick={async () => {
                setUrl(""); setPreview("");
                await fetch("/api/profile", {
                  method: "PATCH", headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ image: null }),
                });
                onSaved({ ...profile, image: null });
              }} className="btn-ghost text-sm text-red-400 hover:text-red-300">
                Remove
              </button>
            )}
            <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
              {saving ? "Saving..." : <><Check size={13} /> Save Avatar</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Password ──────────────────────────────────────────────────────────────────

function PasswordSection() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]   = useState<{ ok: boolean; text: string } | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]         = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setMsg({ ok: false, text: "New passwords do not match" }); return;
    }
    if (form.next.length < 8) {
      setMsg({ ok: false, text: "Password must be at least 8 characters" }); return;
    }
    setSaving(true); setMsg(null);
    const res = await fetch("/api/profile", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: form.current, newPassword: form.next }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? "Failed to update password" }); return; }
    setMsg({ ok: true, text: "Password updated!" });
    setForm({ current: "", next: "", confirm: "" });
    setTimeout(() => setMsg(null), 3000);
  }

  return (
    <div className="card">
      <div className="card-header flex items-center gap-2">
        <Lock size={14} className="text-gold" />
        <h2 className="font-display tracking-wider text-sm">Change Password</h2>
      </div>
      <div className="card-body">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label className="field-label">Current Password</label>
            <div className="relative">
              <input type={showCurrent ? "text" : "password"} className="field-input pr-10"
                value={form.current} onChange={e => setForm({ ...form, current: e.target.value })}
                placeholder="Your current password" required />
              <button type="button" onClick={() => setShowCurrent(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-stone-300">
                {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className="field-label">New Password</label>
            <div className="relative">
              <input type={showNew ? "text" : "password"} className="field-input pr-10"
                value={form.next} onChange={e => setForm({ ...form, next: e.target.value })}
                placeholder="At least 8 characters" required />
              <button type="button" onClick={() => setShowNew(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-stone-300">
                {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className="field-label">Confirm New Password</label>
            <input type="password" className="field-input"
              value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })}
              placeholder="Repeat new password" required />
            {form.confirm && form.next !== form.confirm && (
              <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><AlertCircle size={11} /> Passwords don&apos;t match</p>
            )}
          </div>
          {msg && (
            <p className={`text-xs flex items-center gap-1.5 px-2 py-1.5 rounded font-mono ${msg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
              {msg.ok ? <Check size={12} /> : <AlertCircle size={12} />} {msg.text}
            </p>
          )}
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
              {saving ? "Updating..." : <><Lock size={13} /> Update Password</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
