// src/app/dashboard/campaigns/page.tsx
"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Users, Copy, Check, Scroll } from "lucide-react";
import type { CampaignSummary } from "@/types";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", description: "" });
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCampaigns();
  }, []);

  async function fetchCampaigns() {
    const res = await fetch("/api/campaigns");
    const data = await res.json();
    setCampaigns(data.data ?? []);
    setLoading(false);
  }

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createForm),
    });
    if (res.ok) {
      setShowCreate(false);
      setCreateForm({ name: "", description: "" });
      fetchCampaigns();
    }
  }

  async function joinCampaign(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/campaigns/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode: joinCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to join.");
    } else {
      setShowJoin(false);
      setJoinCode("");
      fetchCampaigns();
    }
  }

  async function copyInviteCode(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display text-gold tracking-wider">Campaigns</h1>
          <p className="text-muted mt-1 italic">Your adventures await.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowJoin(true)} className="btn-ghost text-sm">Join Campaign</button>
          <button onClick={() => setShowCreate(true)} className="btn-primary text-sm">
            <Plus size={14} /> New Campaign
          </button>
        </div>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="card-header"><h2 className="font-display tracking-wider">Create Campaign</h2></div>
            <div className="card-body">
              <form onSubmit={createCampaign} className="space-y-4">
                <div>
                  <label className="field-label">Campaign Name</label>
                  <input className="field-input" value={createForm.name} onChange={e => setCreateForm({...createForm, name: e.target.value})} placeholder="The Lost Mines of..." required />
                </div>
                <div>
                  <label className="field-label">Description (optional)</label>
                  <textarea className="field-input h-20 resize-none" value={createForm.description} onChange={e => setCreateForm({...createForm, description: e.target.value})} placeholder="A short description of your campaign..." />
                </div>
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" className="btn-primary">Create</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Join Modal */}
      {showJoin && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm">
            <div className="card-header"><h2 className="font-display tracking-wider">Join Campaign</h2></div>
            <div className="card-body">
              <form onSubmit={joinCampaign} className="space-y-4">
                <div>
                  <label className="field-label">Invite Code</label>
                  <input className="field-input font-mono" value={joinCode} onChange={e => setJoinCode(e.target.value)} placeholder="Enter invite code..." required />
                </div>
                {error && <p className="text-red-400 text-sm">{error}</p>}
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowJoin(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" className="btn-primary">Join</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Campaign list */}
      {loading ? (
        <div className="text-muted text-center py-16 italic">Loading campaigns...</div>
      ) : campaigns.length === 0 ? (
        <div className="card text-center py-16">
          <Scroll size={40} className="mx-auto text-faint mb-4" />
          <p className="text-muted italic">No campaigns yet. Create one or join with an invite code.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((campaign) => (
            <div key={campaign.id} className="card hover:border-stone-500 transition-colors">
              <div className="card-body flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <Link href={`/dashboard/campaigns/${campaign.id}`} className="font-display text-lg text-gold hover:underline truncate">
                      {campaign.name}
                    </Link>
                    <span className={`tag text-xs ${campaign.role === "GM" ? "border-yellow-600 text-yellow-500" : ""}`}>
                      {campaign.role}
                    </span>
                  </div>
                  {campaign.description && (
                    <p className="text-muted text-sm mt-1 italic truncate">{campaign.description}</p>
                  )}
                  <div className="flex items-center gap-4 mt-2 text-xs text-faint font-mono">
                    <span className="flex items-center gap-1"><Users size={10} /> {campaign.memberCount} members</span>
                    <span>{campaign.characterCount} characters</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={() => copyInviteCode(campaign.inviteCode)}
                    className="btn-ghost px-2 py-1 text-xs"
                    title="Copy invite code"
                  >
                    {copied === campaign.inviteCode ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    <span className="hidden sm:inline">{copied === campaign.inviteCode ? "Copied!" : "Invite"}</span>
                  </button>
                  <Link href={`/dashboard/campaigns/${campaign.id}`} className="btn-primary px-3 py-1 text-xs">
                    Open
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
