// src/app/dashboard/characters/page.tsx
"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Plus, Users, Swords } from "lucide-react";
import type { CharacterWithDetails, CampaignSummary } from "@/types";

export default function CharactersPage() {
  const [characters, setCharacters] = useState<CharacterWithDetails[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "", archetype: "", background: "", campaignId: ""
  });

  useEffect(() => {
    Promise.all([
      fetch("/api/characters").then(r => r.json()),
      fetch("/api/campaigns").then(r => r.json()),
    ]).then(([chars, camps]) => {
      setCharacters(chars.data ?? []);
      setCampaigns(camps.data ?? []);
      if (camps.data?.length > 0) setCreateForm(f => ({ ...f, campaignId: camps.data[0].id }));
      setLoading(false);
    });
  }, []);

  async function createCharacter(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...createForm,
        attributes: [
          { name: "Strength", value: 10, modifier: 0, sortOrder: 0 },
          { name: "Dexterity", value: 10, modifier: 0, sortOrder: 1 },
          { name: "Constitution", value: 10, modifier: 0, sortOrder: 2 },
          { name: "Intelligence", value: 10, modifier: 0, sortOrder: 3 },
          { name: "Wisdom", value: 10, modifier: 0, sortOrder: 4 },
          { name: "Charisma", value: 10, modifier: 0, sortOrder: 5 },
        ],
        resources: [
          { name: "Hit Points", currentValue: 10, maxValue: 10, sortOrder: 0 },
        ],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setShowCreate(false);
      setCharacters(prev => [data.data, ...prev]);
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display text-gold tracking-wider">Characters</h1>
          <p className="text-muted mt-1 italic">Your party of adventurers.</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary text-sm">
          <Plus size={14} /> New Character
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md">
            <div className="card-header"><h2 className="font-display tracking-wider">New Character</h2></div>
            <div className="card-body">
              <form onSubmit={createCharacter} className="space-y-4">
                <div>
                  <label className="field-label">Campaign</label>
                  <select className="field-input" value={createForm.campaignId} onChange={e => setCreateForm({...createForm, campaignId: e.target.value})} required>
                    {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Character Name</label>
                  <input className="field-input" value={createForm.name} onChange={e => setCreateForm({...createForm, name: e.target.value})} placeholder="Thalindra Swiftarrow" required />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field-label">Class / Archetype</label>
                    <input className="field-input" value={createForm.archetype} onChange={e => setCreateForm({...createForm, archetype: e.target.value})} placeholder="Ranger" />
                  </div>
                  <div>
                    <label className="field-label">Background</label>
                    <input className="field-input" value={createForm.background} onChange={e => setCreateForm({...createForm, background: e.target.value})} placeholder="Outlander" />
                  </div>
                </div>
                <p className="text-xs text-muted italic">Stats and abilities can be configured after creation.</p>
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" className="btn-primary">Create Character</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-muted text-center py-16 italic">Loading characters...</div>
      ) : characters.length === 0 ? (
        <div className="card text-center py-16">
          <Users size={40} className="mx-auto text-faint mb-4" />
          <p className="text-muted italic">No characters yet. Create your first adventurer!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {characters.map(char => (
            <Link key={char.id} href={`/dashboard/characters/${char.id}`} className="card hover:border-stone-500 transition-colors block">
              <div className="card-body flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded bg-stone-800 flex items-center justify-center border border-stone-700">
                    <Swords size={20} className="text-gold" />
                  </div>
                  <div>
                    <h3 className="font-display text-gold text-lg leading-tight">{char.name}</h3>
                    <p className="text-muted text-sm italic">
                      {[char.archetype, char.background].filter(Boolean).join(" · ")}
                    </p>
                    <div className="flex gap-3 mt-1">
                      {char.resources.slice(0, 1).map(r => (
                        <div key={r.id} className="text-xs font-mono text-faint">
                          {r.name}: <span className="text-green-400">{r.currentValue}</span>/{r.maxValue}
                        </div>
                      ))}
                      <span className="text-xs text-faint">{char.actions.length} actions</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3">
                  {char.attributes.slice(0, 3).map(attr => (
                    <div key={attr.id} className="stat-box w-14">
                      <span className="stat-name text-xs">{attr.name.slice(0, 3).toUpperCase()}</span>
                      <span className="stat-value text-lg">{attr.value}</span>
                      {attr.modifier !== null && attr.modifier !== undefined && (
                        <span className="stat-modifier text-xs">{attr.modifier >= 0 ? "+" : ""}{attr.modifier}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
