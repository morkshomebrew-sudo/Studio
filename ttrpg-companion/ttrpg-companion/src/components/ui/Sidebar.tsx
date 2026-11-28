// src/components/ui/Sidebar.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Swords, Scroll, Users, Dices, BookOpen, LogOut, Shield, Skull, Menu, X, UserCircle } from "lucide-react";
import { useState, useEffect } from "react";

interface SidebarProps {
  user: { id?: string | null; name?: string | null; email?: string | null; image?: string | null };
}

const navItems = [
  { href: "/dashboard", label: "Overview", icon: Shield, exact: true },
  { href: "/dashboard/campaigns", label: "Campaigns", icon: Scroll },
  { href: "/dashboard/characters", label: "Characters", icon: Users },
  { href: "/dashboard/dice", label: "Dice", icon: Dices },
  { href: "/dashboard/rolls", label: "History", icon: BookOpen },
];

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const [gmCampaigns, setGmCampaigns] = useState<{ id: string; name: string }[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/campaigns")
      .then(r => r.json())
      .then(d => {
        const gm = (d.data ?? []).filter((c: { role: string; id: string; name: string }) => c.role === "GM");
        setGmCampaigns(gm);
      })
      .catch(() => {});
  }, []);

  // Close mobile menu on navigation
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }

  const isOnGMPage = pathname.startsWith("/dashboard/gm");
  const currentGMCampaignId = isOnGMPage ? pathname.split("/")[3] : null;

  // ── Bottom tab bar items (mobile) — just the 5 main nav items + menu
  const bottomTabs = navItems.slice(0, 4); // show 4 + hamburger

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────────────────── */}
      <aside className="hidden md:flex fixed top-0 left-0 h-screen w-60 flex-col border-r z-40" style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
      }}>
        {/* Logo */}
        <div className="px-5 py-6 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3">
            <Swords size={20} className="text-gold flex-shrink-0" />
            <div>
              <p className="font-display text-sm tracking-wider text-gold leading-tight">TTRPG</p>
              <p className="font-display text-xs tracking-widest text-muted leading-tight">Companion</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ href, label, icon: Icon, exact }) => (
            <Link key={href} href={href}
              className={`nav-link ${isActive(href, exact) ? "nav-link-active" : ""}`}>
              <Icon size={15} />
              <span>{label}</span>
            </Link>
          ))}

          {gmCampaigns.length > 0 && (
            <div className="pt-3 mt-3 border-t" style={{ borderColor: "var(--border)" }}>
              <p className="px-3 text-xs font-mono text-faint tracking-widest uppercase mb-2">GM Tools</p>
              {gmCampaigns.map(c => {
                const active = isOnGMPage && currentGMCampaignId === c.id;
                return (
                  <Link key={c.id} href={`/dashboard/gm/${c.id}`}
                    className={`nav-link ${active ? "nav-link-active" : ""}`}>
                    <Skull size={14} className="flex-shrink-0" />
                    <span className="truncate">{c.name}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t" style={{ borderColor: "var(--border)" }}>
          <Link href="/dashboard/profile"
            className={`flex items-center gap-3 px-3 py-2 mb-2 rounded transition-colors hover:bg-stone-800 ${isActive("/dashboard/profile") ? "ring-1 ring-yellow-700/40" : ""}`}
            style={{ background: "var(--bg-raised)" }}>
            <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-stone-700 flex items-center justify-center"
              style={{ background: "var(--bg-deep)" }}>
              {user.image
                ? <img src={user.image} alt={user.name ?? ""} className="w-full h-full object-cover" />
                : <UserCircle size={20} className="text-faint" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-display tracking-wider text-gold truncate">{user.name ?? "Profile"}</p>
              <p className="text-xs text-faint truncate">{user.email}</p>
            </div>
          </Link>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="nav-link w-full text-left hover:text-red-400"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ── Mobile: top bar ─────────────────────────────────────────────── */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-3 border-b" style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border)",
      }}>
        <div className="flex items-center gap-2">
          <Swords size={16} className="text-gold" />
          <span className="font-display text-sm tracking-wider text-gold">TTRPG Companion</span>
        </div>
        <button onClick={() => setMobileOpen(o => !o)} className="p-1 rounded text-muted hover:text-gold transition-colors">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* ── Mobile: slide-down full menu ────────────────────────────────── */}
      {mobileOpen && (
        <div className="md:hidden fixed top-[49px] left-0 right-0 bottom-0 z-40 overflow-y-auto" style={{ background: "var(--bg-surface)" }}>
          <nav className="px-3 py-4 space-y-1">
            {navItems.map(({ href, label, icon: Icon, exact }) => (
              <Link key={href} href={href}
                className={`nav-link text-base py-3 ${isActive(href, exact) ? "nav-link-active" : ""}`}>
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            ))}

            {gmCampaigns.length > 0 && (
              <div className="pt-3 mt-3 border-t" style={{ borderColor: "var(--border)" }}>
                <p className="px-3 text-xs font-mono text-faint tracking-widest uppercase mb-2">GM Tools</p>
                {gmCampaigns.map(c => {
                  const active = isOnGMPage && currentGMCampaignId === c.id;
                  return (
                    <Link key={c.id} href={`/dashboard/gm/${c.id}`}
                      className={`nav-link text-base py-3 ${active ? "nav-link-active" : ""}`}>
                      <Skull size={16} className="flex-shrink-0" />
                      <span className="truncate">{c.name}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>

          <div className="px-3 py-4 border-t mx-3" style={{ borderColor: "var(--border)" }}>
            <Link href="/dashboard/profile"
              className="flex items-center gap-3 px-3 py-2 mb-3 rounded transition-colors hover:bg-stone-800"
              style={{ background: "var(--bg-raised)" }}>
              <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 border border-stone-700 flex items-center justify-center"
                style={{ background: "var(--bg-deep)" }}>
                {user.image
                  ? <img src={user.image} alt={user.name ?? ""} className="w-full h-full object-cover" />
                  : <UserCircle size={22} className="text-faint" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-display tracking-wider text-gold truncate">{user.name ?? "Profile"}</p>
                <p className="text-xs text-faint truncate">{user.email}</p>
              </div>
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="nav-link w-full text-left hover:text-red-400 text-base py-3"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
