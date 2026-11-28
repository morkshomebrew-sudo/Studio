// src/app/dashboard/gm/[campaignId]/page.tsx
"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import {
  Swords, Zap, Plus, Trash2, Check, X, RotateCcw,
  Skull, ChevronDown, ChevronUp, Shield, Target, Users, Minus, Copy
} from "lucide-react";

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface MonsterAction {
  id: string; name: string; description: string | null; rollFormula: string | null;
  damageFormula: string | null; damageType: string | null; range: string | null;
}
interface Monster {
  id: string; name: string; imageUrl: string | null; maxHp: number; notes: string | null;
  stats: Record<string, number>;
  resistances: string[]; immunities: string[]; vulnerabilities: string[];
  actions: MonsterAction[];
}
interface Participant {
  id: string; label: string; currentHp: number; maxHp: number; sortOrder: number;
  monsterId: string | null; monster: Monster | null;
}
interface InitEntry {
  id: string; label: string; initiative: number; isCurrent: boolean; sortOrder: number;
  characterId: string | null;
  monsterId: string | null;
  participantId: string | null;
  monster: Monster | null;
  participant: { id: string; currentHp: number; maxHp: number } | null;
}
interface Encounter {
  id: string; name: string; round: number; isActive: boolean;
  participants: Participant[]; initiative: InitEntry[];
}
interface CampaignMember {
  userId: string; role: string;
  user: { id: string; name: string | null; email: string };
}
interface CharAction {
  id: string; name: string; description: string | null;
  rollFormula: string | null; damageFormula: string | null;
  damageType: string | null; range: string | null; resourceCost: string | null;
  tags: string[];
}
interface CharInventoryItem {
  id: string; name: string; equipped: boolean;
  actions: CharAction[];
}
interface CharacterCard {
  id: string; name: string; archetype: string | null; portraitUrl: string | null;
  attributes: { name: string; value: number }[];
  owner: { id: string; name: string | null; email: string };
  actions: CharAction[];
  inventoryItems: CharInventoryItem[];
  resistances: string[]; immunities: string[]; vulnerabilities: string[];
}
interface Campaign {
  id: string; name: string; role: string;
  characters: CharacterCard[];
  members: CampaignMember[];
}

// â”€â”€â”€ Main GM Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

type GMTab = "encounter" | "initiative" | "characters";

export default function GMPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<GMTab>("encounter");

  const load = useCallback(async () => {
    const [campRes, monRes, encRes] = await Promise.all([
      fetch(`/api/campaigns/${campaignId}`),
      fetch(`/api/monsters?campaignId=${campaignId}`),
      fetch(`/api/encounters?campaignId=${campaignId}`),
    ]);
    const [campData, monData, encData] = await Promise.all([
      campRes.json(), monRes.json(), encRes.json(),
    ]);

    if (!campRes.ok || campData.data?.role !== "GM") {
      window.location.href = "/dashboard/campaigns";
      return;
    }
    setCampaign(campData.data);
    setMonsters(monData.data ?? []);
    setEncounters(encData.data ?? []);
    setLoading(false);
  }, [campaignId]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="text-muted text-center py-16 italic">Loading GM Tools...</div>;
  if (!campaign) return null;

  const activeEncounter = encounters.find(e => e.isActive) ?? null;

  const tabs: { id: GMTab; label: string; icon: React.ReactNode }[] = [
    { id: "encounter",  label: "Encounter",  icon: <Swords size={13} /> },
    { id: "initiative", label: "Initiative", icon: <span className="font-mono text-xs">âš¡</span> },
    { id: "characters", label: "Characters", icon: <Users size={13} /> },
  ];

  return (
    <div className="max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-6 gap-4">
        <div>
          <div className="mb-1">
            <a href={`/dashboard/campaigns/${campaignId}`} className="text-faint hover:text-stone-300 text-xs font-mono">
              â† {campaign.name}
            </a>
          </div>
          <h1 className="text-xl sm:text-3xl font-display text-gold tracking-wider flex items-center gap-3">
            <Skull size={24} /> GM Tools
          </h1>
          <p className="text-muted italic mt-1 text-sm">
            {campaign.characters.length} characters Â·{" "}
            {monsters.length} monsters Â·{" "}
            <a href={`/dashboard/gm/${campaignId}/monsters`} className="text-gold hover:underline">
              Manage Bestiary â†’
            </a>
          </p>
        </div>
        <span className="tag border-yellow-600 text-yellow-500 text-xs flex-shrink-0">Game Master</span>
      </div>

      {/* Tab strip */}
      <div className="flex gap-0.5 mb-6 border-b border-stone-800 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-5 py-2.5 text-sm font-display tracking-wider transition-colors border-b-2 -mb-px
              ${tab === t.id ? "border-yellow-600 text-yellow-500" : "border-transparent text-muted hover:text-stone-300"}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {tab === "encounter" && (
        <EncounterTab
          campaignId={campaignId}
          characters={campaign.characters}
          monsters={monsters}
          encounters={encounters}
          activeEncounter={activeEncounter}
          onChanged={load}
        />
      )}
      {tab === "initiative" && (
        <InitiativeTab
          campaignId={campaignId}
          characters={campaign.characters}
          monsters={monsters}
          activeEncounter={activeEncounter}
          onChanged={load}
        />
      )}
      {tab === "characters" && (
        <CharactersTab
          campaignId={campaignId}
          campaign={campaign}
          onChanged={load}
        />
      )}
    </div>
  );
}

// â”€â”€â”€ Encounter Tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function EncounterTab({ campaignId, characters, monsters, encounters, activeEncounter, onChanged }: {
  campaignId: string;
  characters: CharacterCard[];
  monsters: Monster[];
  encounters: Encounter[];
  activeEncounter: Encounter | null;
  onChanged: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [hpEdits, setHpEdits] = useState<Record<string, string>>({});
  const [spawnMonsterId, setSpawnMonsterId] = useState(monsters[0]?.id ?? "");
  const [spawnCount, setSpawnCount] = useState(1);

  async function createEncounter(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/encounters", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, name: newName }),
    });
    if (res.ok) { setNewName(""); setShowCreate(false); onChanged(); }
  }

  async function spawnMonster() {
    if (!activeEncounter || !spawnMonsterId) return;
    const m = monsters.find(x => x.id === spawnMonsterId);
    if (!m) return;
    for (let i = 0; i < spawnCount; i++) {
      const label = spawnCount > 1 ? `${m.name} ${i + 1}` : m.name;
      await fetch(`/api/encounters/${activeEncounter.id}/participants`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monsterId: m.id, label, maxHp: m.maxHp }),
      });
    }
    onChanged();
  }

  async function updateHp(pid: string, val: string) {
    const n = parseInt(val);
    if (isNaN(n) || !activeEncounter) return;
    await fetch(`/api/participants/${pid}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentHp: n }),
    });
    setHpEdits(prev => { const nx = { ...prev }; delete nx[pid]; return nx; });
    onChanged();
  }

  async function removeParticipant(pid: string) {
    await fetch(`/api/participants/${pid}`, { method: "DELETE" });
    onChanged();
  }

  async function endEncounter() {
    if (!activeEncounter) return;
    await fetch(`/api/encounters/${activeEncounter.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: false }),
    });
    onChanged();
  }

  return (
    <div className="space-y-5">
      {/* No active encounter */}
      {!activeEncounter && (
        <div>
          {!showCreate ? (
            <div className="card text-center py-12 border-dashed">
              <Swords size={32} className="mx-auto text-faint mb-3" />
              <p className="text-muted italic mb-4">No active encounter.</p>
              <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus size={13} /> Start Encounter</button>
            </div>
          ) : (
            <div className="card max-w-sm">
              <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Encounter</h3></div>
              <div className="card-body">
                <form onSubmit={createEncounter} className="space-y-3">
                  <div>
                    <label className="field-label">Encounter Name</label>
                    <input className="field-input" value={newName} onChange={e => setNewName(e.target.value)}
                      placeholder="Ambush at the crossroads..." required autoFocus />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost text-sm">Cancel</button>
                    <button type="submit" className="btn-primary text-sm">Begin</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {encounters.filter(e => !e.isActive).length > 0 && (
            <div className="mt-5">
              <p className="field-label text-xs mb-2">Past Encounters</p>
              <div className="space-y-1">
                {encounters.filter(e => !e.isActive).map(e => (
                  <div key={e.id} className="flex items-center gap-3 px-3 py-2 rounded text-sm opacity-60"
                    style={{ background: "var(--bg-raised)" }}>
                    <span className="font-display">{e.name}</span>
                    <span className="text-faint text-xs ml-auto">{e.participants.length} combatants Â· {e.round} rounds</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active encounter */}
      {activeEncounter && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl tracking-wider" style={{ color: "var(--text-primary)" }}>
                {activeEncounter.name}
              </h2>
              <p className="text-xs text-faint font-mono mt-0.5">
                Round {activeEncounter.round} Â· {activeEncounter.participants.length} combatants
              </p>
            </div>
            <button onClick={endEncounter} className="btn-ghost text-xs border-red-900 text-red-400 hover:border-red-700">
              End Encounter
            </button>
          </div>

          {/* Spawn row */}
          {monsters.length > 0 ? (
            <div className="card">
              <div className="card-body py-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <select className="field-input flex-1 text-sm min-w-40"
                    value={spawnMonsterId}
                    onChange={e => setSpawnMonsterId(e.target.value)}>
                    {monsters.map(m => (
                      <option key={m.id} value={m.id}>{m.name} ({m.maxHp} HP)</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-faint">Ã—</span>
                    <input type="number" min={1} max={20} className="field-input w-14 text-sm text-center py-1.5"
                      value={spawnCount} onChange={e => setSpawnCount(Math.max(1, parseInt(e.target.value) || 1))} />
                  </div>
                  <button onClick={spawnMonster} className="btn-primary text-sm">
                    <Plus size={13} /> Spawn
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="card py-3 text-center text-sm text-muted border-dashed">
              <a href={`/dashboard/gm/${campaignId}/monsters`} className="text-gold hover:underline">
                Build your bestiary â†’
              </a> to spawn monsters here.
            </div>
          )}

          {/* Combatant list */}
          {activeEncounter.participants.length === 0 ? (
            <div className="card text-center py-8 text-muted italic text-sm border-dashed">
              Spawn monsters above to begin.
            </div>
          ) : (
            <div className="space-y-2">
              {activeEncounter.participants.map(p => {
                const hpPct = p.maxHp > 0 ? Math.min(100, (p.currentHp / p.maxHp) * 100) : 0;
                const hpColor = hpPct < 25 ? "var(--accent-crimson)" : hpPct < 50 ? "#d97706" : undefined;
                const isEditing = hpEdits[p.id] !== undefined;
                return (
                  <CombatantRow
                    key={p.id}
                    participant={p}
                    hpPct={hpPct}
                    hpColor={hpColor}
                    isEditing={isEditing}
                    editVal={hpEdits[p.id] ?? ""}
                    onEditStart={() => setHpEdits(prev => ({ ...prev, [p.id]: String(p.currentHp) }))}
                    onEditChange={val => setHpEdits(prev => ({ ...prev, [p.id]: val }))}
                    onEditConfirm={() => updateHp(p.id, hpEdits[p.id])}
                    onEditCancel={() => setHpEdits(prev => { const nx = { ...prev }; delete nx[p.id]; return nx; })}
                    onRemove={() => removeParticipant(p.id)}
                    campaignId={campaignId}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// â”€â”€â”€ Combatant Row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CombatantRow({ participant: p, hpPct, hpColor, isEditing, editVal,
  onEditStart, onEditChange, onEditConfirm, onEditCancel, onRemove, campaignId }: {
  participant: Participant; hpPct: number; hpColor: string | undefined;
  isEditing: boolean; editVal: string;
  onEditStart: () => void; onEditChange: (v: string) => void;
  onEditConfirm: () => void; onEditCancel: () => void;
  onRemove: () => void; campaignId: string;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card">
      <div className="card-body py-3">
        <div className="flex items-center gap-3">
          {/* Name + HP bar */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="font-display text-sm" style={{ color: "var(--text-primary)" }}>{p.label}</span>
              <span className={`font-mono text-xs ${p.currentHp === 0 ? "text-red-500 font-bold" : "text-faint"}`}>
                {p.currentHp === 0 ? "â˜  Down" : `${p.currentHp}/${p.maxHp} HP`}
              </span>
            </div>
            <div className="resource-bar-track">
              <div className="resource-bar-fill" style={{ width: `${hpPct}%`, background: hpColor }} />
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isEditing ? (
              <>
                <input type="number" className="field-input w-16 text-sm text-center py-1"
                  value={editVal} onChange={e => onEditChange(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") onEditConfirm(); if (e.key === "Escape") onEditCancel(); }}
                  autoFocus />
                <button onClick={onEditConfirm} className="btn-primary px-2 py-1 text-xs"><Check size={11} /></button>
                <button onClick={onEditCancel} className="btn-ghost px-2 py-1 text-xs"><X size={11} /></button>
              </>
            ) : (
              <button onClick={onEditStart} className="btn-ghost text-xs px-2 py-1">HP</button>
            )}
            {p.monster && p.monster.actions.length > 0 && (
              <button onClick={() => setExpanded(!expanded)} className="p-1.5 text-faint hover:text-stone-300">
                {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            )}
            <button onClick={onRemove} className="p-1.5 text-faint hover:text-red-400"><Trash2 size={13} /></button>
          </div>
        </div>

        {/* Monster actions */}
        {expanded && p.monster && p.monster.actions.length > 0 && (
          <div className="mt-2 pt-2 border-t border-stone-800 space-y-1">
            {p.monster.actions.map(a => (
              <div key={a.id} className="flex items-center gap-2 text-xs font-mono px-2 py-1 rounded"
                style={{ background: "var(--bg-deep)" }}>
                <span className="font-display font-normal text-gold">{a.name}</span>
                {a.damageType && <span className="tag text-xs">{a.damageType}</span>}
                {a.rollFormula && <span className="text-faint">{a.rollFormula}</span>}
                {a.damageFormula && <span className="text-stone-300">{a.damageFormula}</span>}
                {a.range && <span className="text-faint ml-auto">{a.range}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// â”€â”€â”€ Initiative Tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface InitCombatant {
  key: string;           // local unique key
  label: string;
  initiative: string;    // string for controlled input
  isPlayer: boolean;
  characterId: string | null;
  monsterId: string | null;
  participantId: string | null;
  dexMod: number;        // for auto-roll
  // tracked state (once initiative is live)
  hp: number;
  maxHp: number;
  ac: string;
  dc: string;
}

function calcDexMod(stats: Record<string, number>) {
  return Math.floor(((stats["DEX"] ?? 10) - 10) / 2);
}

function InitiativeTab({ campaignId, characters, monsters, activeEncounter, onChanged }: {
  campaignId: string;
  characters: CharacterCard[];
  monsters: Monster[];
  activeEncounter: Encounter | null;
  onChanged: () => void;
}) {
  const [initiated, setInitiated] = useState(false);
  const [liveEntries, setLiveEntries] = useState<InitEntry[]>([]);
  const [round, setRound] = useState(1);
  const [advancing, setAdvancing] = useState(false);

  // Builder state (pre-submit)
  const [combatants, setCombatants] = useState<InitCombatant[]>([]);
  const [customLabel, setCustomLabel] = useState("");
  const [customMonsterId, setCustomMonsterId] = useState("");
  const [addMode, setAddMode] = useState<"monster" | "npc" | null>(null);

  // Per-entry live tracking (hp, ac, dc)
  const [tracking, setTracking] = useState<Record<string, { hp: number; maxHp: number; ac: string; dc: string; participantId: string | null }>>({});
  const [hpEditId, setHpEditId] = useState<string | null>(null);
  const [hpEditVal, setHpEditVal] = useState("");

  // Map characterId â†’ all their actions (standalone + item-equipped)
  const characterActionsMap = Object.fromEntries(
    characters.map(c => {
      const standalone = c.actions ?? [];
      const itemActions = (c.inventoryItems ?? [])
        .filter(i => i.equipped)
        .flatMap(i => i.actions.map(a => ({ ...a, _itemName: i.name })));
      const unequippedItemActions = (c.inventoryItems ?? [])
        .filter(i => !i.equipped)
        .flatMap(i => i.actions.map(a => ({ ...a, _itemName: i.name })));
      return [c.id, { standalone, equippedItemActions: itemActions, unequippedItemActions }];
    })
  );

  // Monster lookup map for client-side enrichment
  const monsterMap = Object.fromEntries(monsters.map(m => [m.id, m]));

  // Enrich initiative entries with monster data from local state.
  // The API includes monster on each entry, but we also fill it in from monsterMap
  // as a fallback so the stat block works even before the monsterId DB migration runs.
  function enrichEntries(raw: InitEntry[]): InitEntry[] {
    return raw.map(e => {
      if (e.monster) return e; // already has data from API
      if (e.monsterId && monsterMap[e.monsterId]) {
        return { ...e, monster: monsterMap[e.monsterId] };
      }
      // Last resort: match by label name
      const byName = monsters.find(m => m.name === e.label);
      if (byName) return { ...e, monsterId: byName.id, monster: byName };
      return e;
    });
  }

  // Initialise combatants from characters on first render / encounter change
  useEffect(() => {
    if (activeEncounter && activeEncounter.initiative.length > 0) {
      setInitiated(true);
      setLiveEntries(enrichEntries(activeEncounter.initiative));
      setRound(activeEncounter.round);
      // Build tracking map â€” seed HP from participant record if available
      const t: Record<string, { hp: number; maxHp: number; ac: string; dc: string; participantId: string | null }> = {};
      activeEncounter.initiative.forEach(e => {
        const pid = e.participant?.id ?? null;
        t[e.id] = {
          hp: e.participant?.currentHp ?? 0,
          maxHp: e.participant?.maxHp ?? 0,
          ac: "", dc: "",
          participantId: pid,
        };
      });
      setTracking(prev => ({ ...t, ...prev }));
    } else {
      setInitiated(false);
      setLiveEntries([]);
      // Seed with players
      setCombatants(characters.map(c => ({
        key: c.id,
        label: c.name,
        initiative: "",
        isPlayer: true,
        characterId: c.id,
        monsterId: null,
        participantId: null,
        dexMod: calcDexMod(
          Object.fromEntries((c.attributes ?? []).map(a => [a.name.slice(0,3).toUpperCase(), a.value]))
        ),
        hp: 0, maxHp: 0, ac: "", dc: "",
      })));
    }
  }, [activeEncounter?.id, characters]);

  function addMonsterEntry() {
    const m = monsters.find(x => x.id === customMonsterId) ?? monsters[0];
    if (!m) return;
    setCombatants(prev => [...prev, {
      key: `${m.id}-${Date.now()}`,
      label: m.name,
      initiative: "",
      isPlayer: false,
      characterId: null,
      monsterId: m.id,
      participantId: null,
      dexMod: calcDexMod(m.stats),
      hp: m.maxHp, maxHp: m.maxHp, ac: "", dc: "",
    }]);
    setAddMode(null);
  }

  function addNPCEntry() {
    if (!customLabel.trim()) return;
    setCombatants(prev => [...prev, {
      key: `npc-${Date.now()}`,
      label: customLabel,
      initiative: "",
      isPlayer: false,
      characterId: null,
      monsterId: null,
      participantId: null,
      dexMod: 0,
      hp: 10, maxHp: 10, ac: "", dc: "",
    }]);
    setCustomLabel("");
    setAddMode(null);
  }

  function rollAllNonPlayers() {
    setCombatants(prev => prev.map(c => {
      if (c.isPlayer) return c;
      const roll = Math.ceil(Math.random() * 20);
      return { ...c, initiative: String(roll + c.dexMod) };
    }));
  }

  function removeEntry(key: string) {
    setCombatants(prev => prev.filter(c => c.key !== key));
  }

  async function submitInitiative() {
    if (!activeEncounter) return;
    const filled = combatants.filter(c => c.initiative !== "");
    if (filled.length === 0) return;

    const res = await fetch(`/api/encounters/${activeEncounter.id}/initiative`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entries: filled.map(c => ({
          label: c.label,
          initiative: parseInt(c.initiative) || 0,
          characterId: c.characterId,
          monsterId: c.monsterId,
          participantId: c.participantId,
        })),
      }),
    });
    const d = await res.json();
    const entries: InitEntry[] = enrichEntries(d.data ?? []);
    setLiveEntries(entries);

    // Build tracking from combatant data (keyed by label match)
    const t: Record<string, { hp: number; maxHp: number; ac: string; dc: string; participantId: string | null }> = {};
    entries.forEach(e => {
      const src = filled.find(c => c.label === e.label);
      t[e.id] = {
        hp: src?.hp ?? 0, maxHp: src?.maxHp ?? 0,
        ac: src?.ac ?? "", dc: src?.dc ?? "",
        participantId: e.participantId ?? null,
      };
    });
    setTracking(t);
    setInitiated(true);
    setRound(1);
    onChanged();
  }

  async function advanceTurn() {
    if (!activeEncounter) return;
    setAdvancing(true);
    const res = await fetch(`/api/encounters/${activeEncounter.id}/initiative/advance`, { method: "POST" });
    const d = await res.json();
    setLiveEntries(enrichEntries(d.data?.entries ?? []));
    setRound(d.data?.round ?? round);
    setAdvancing(false);
  }

  async function resetInitiative() {
    if (!activeEncounter) return;
    await fetch(`/api/encounters/${activeEncounter.id}/initiative`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries: [] }),
    });
    setInitiated(false);
    setLiveEntries([]);
    setCombatants(characters.map(c => ({
      key: c.id, label: c.name, initiative: "", isPlayer: true,
      characterId: c.id, monsterId: null, participantId: null,
      dexMod: calcDexMod(Object.fromEntries((c.attributes ?? []).map(a => [a.name.slice(0,3).toUpperCase(), a.value]))),
      hp: 0, maxHp: 0, ac: "", dc: "",
    })));
    onChanged();
  }

  const [tabRollResults, setTabRollResults] = useState<Record<string, { total: number; dice: { value: number; sides: number }[]; formula: string }>>({});

  function updateTracking(id: string, field: "hp" | "maxHp" | "ac" | "dc", val: string | number) {
    setTracking(prev => {
      const next = { ...prev, [id]: { ...prev[id], [field]: val } };
      // Persist HP/maxHp to DB via participant if linked
      if ((field === "hp" || field === "maxHp") && prev[id]?.participantId) {
        const pid = prev[id].participantId!;
        const updated = next[id];
        fetch(`/api/participants/${pid}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentHp: updated.hp, maxHp: updated.maxHp }),
        }).catch(() => {});
      }
      return next;
    });
  }

  if (!activeEncounter) return (
    <div className="space-y-4">
      <div className="card text-center py-12 border-dashed">
        <p className="text-muted italic mb-2">No active encounter.</p>
        <p className="text-sm text-faint">Start one in the Encounter tab first.</p>
      </div>
      {/* GM Dice always available */}
      <GMDicePanel campaignId={campaignId} />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Encounter header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl tracking-wider" style={{ color: "var(--text-primary)" }}>
            {activeEncounter.name}
          </h2>
          {initiated && <p className="text-xs font-mono text-gold mt-0.5">Round {round}</p>}
        </div>
        {initiated && (
          <div className="flex gap-2">
            <button onClick={resetInitiative} className="btn-ghost text-xs"><RotateCcw size={11} /> Reset</button>
            <button onClick={advanceTurn} disabled={advancing} className="btn-primary px-5">
              {advancing ? "..." : "Next Turn â–¶"}
            </button>
          </div>
        )}
      </div>

      {/* Builder (pre-initiative) */}
      {!initiated && (
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-display text-sm tracking-wider">Set Initiative Order</h3>
            <button onClick={rollAllNonPlayers}
              disabled={combatants.filter(c => !c.isPlayer).length === 0}
              className="btn-ghost text-xs flex items-center gap-1.5"
              title="Roll d20 + DEX for all non-player combatants">
              ðŸŽ² Roll Non-Players
            </button>
          </div>
          <div className="card-body space-y-2">
            {combatants.map((c, i) => (
              <div key={c.key} className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${c.isPlayer ? "bg-blue-500" : "bg-orange-500"}`} />
                <span className="flex-1 text-sm font-display truncate" style={{ color: "var(--text-primary)" }}>{c.label}</span>
                {!c.isPlayer && (
                  <span className="text-xs text-faint font-mono w-10 text-right">
                    DEX {c.dexMod >= 0 ? `+${c.dexMod}` : c.dexMod}
                  </span>
                )}
                <input type="number" className="field-input w-20 text-sm text-center py-1 font-mono"
                  value={c.initiative}
                  onChange={ev => setCombatants(prev => prev.map((x, j) => j === i ? { ...x, initiative: ev.target.value } : x))}
                  placeholder="â€”" />
                {!c.isPlayer && (
                  <button onClick={() => removeEntry(c.key)} className="p-1 text-faint hover:text-red-400 flex-shrink-0">
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}

            {/* Add monster/NPC */}
            <div className="border-t border-stone-800 pt-3 space-y-2">
              {addMode === "monster" && monsters.length > 0 && (
                <div className="flex gap-2">
                  <select className="field-input flex-1 text-sm"
                    value={customMonsterId || monsters[0]?.id}
                    onChange={e => setCustomMonsterId(e.target.value)}>
                    {monsters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <button onClick={addMonsterEntry} className="btn-primary text-sm">Add</button>
                  <button onClick={() => setAddMode(null)} className="btn-ghost text-sm"><X size={13} /></button>
                </div>
              )}
              {addMode === "npc" && (
                <div className="flex gap-2">
                  <input className="field-input flex-1 text-sm" value={customLabel}
                    onChange={e => setCustomLabel(e.target.value)}
                    placeholder="NPC name..." autoFocus
                    onKeyDown={e => e.key === "Enter" && addNPCEntry()} />
                  <button onClick={addNPCEntry} className="btn-primary text-sm">Add</button>
                  <button onClick={() => setAddMode(null)} className="btn-ghost text-sm"><X size={13} /></button>
                </div>
              )}
              {addMode === null && (
                <div className="flex gap-2">
                  {monsters.length > 0 && (
                    <button onClick={() => setAddMode("monster")} className="btn-ghost text-xs flex-1">
                      <Skull size={11} /> + Monster
                    </button>
                  )}
                  <button onClick={() => setAddMode("npc")} className="btn-ghost text-xs flex-1">
                    <Plus size={11} /> + NPC
                  </button>
                </div>
              )}
            </div>

            <button onClick={submitInitiative}
              disabled={!combatants.some(c => c.initiative !== "")}
              className="btn-primary w-full mt-1">
              <Zap size={13} /> Set Initiative Order
            </button>
          </div>
        </div>
      )}

      {/* Live tracker */}
      {initiated && liveEntries.length > 0 && (
        <div className="space-y-1.5">
          {liveEntries.map(entry => {
            const t = tracking[entry.id] ?? { hp: 0, maxHp: 0, ac: "", dc: "", participantId: null };
            const isEditingHp = hpEditId === entry.id;
            const hpPct = t.maxHp > 0 ? Math.min(100, (t.hp / t.maxHp) * 100) : 0;
            const hpColor = hpPct < 25 ? "var(--accent-crimson)" : hpPct < 50 ? "#d97706" : undefined;
            const isPlayer = !!entry.characterId;

            return (
              <InitiativeCombatantRow
                key={entry.id}
                entry={entry}
                tracking={t}
                isPlayer={isPlayer}
                isEditingHp={isEditingHp}
                hpEditVal={hpEditVal}
                hpPct={hpPct}
                hpColor={hpColor}
                campaignId={campaignId}
                characterActions={entry.characterId ? characterActionsMap[entry.characterId] : undefined}
                rollResults={tabRollResults}
                onRollResult={(id, result) => setTabRollResults(prev => ({ ...prev, [id]: result }))}
                onRemove={() => { setLiveEntries(prev => prev.filter(x => x.id !== entry.id)); }}
                characterCard={entry.characterId ? characters.find(c => c.id === entry.characterId) : undefined}
                onHpEditStart={() => { setHpEditId(entry.id); setHpEditVal(String(t.hp)); }}
                onHpEditChange={setHpEditVal}
                onHpEditConfirm={() => {
                  updateTracking(entry.id, "hp", parseInt(hpEditVal) || 0);
                  setHpEditId(null);
                }}
                onHpEditCancel={() => setHpEditId(null)}
                onTrackingChange={(field, val) => updateTracking(entry.id, field, val)}
              />
            );
          })}
        </div>
      )}
      {/* GM Dice Panel embedded below initiative */}
      <div className="border-t border-stone-800 pt-6">
        <GMDicePanel campaignId={campaignId} />
      </div>
    </div>
  );
}

// â”€â”€â”€ Initiative Combatant Row â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface TrackingState { hp: number; maxHp: number; ac: string; dc: string; participantId: string | null; }
type RollResultMap = Record<string, { total: number; dice: { value: number; sides: number }[]; formula: string }>;
type CharActionsBundle = {
  standalone: CharAction[];
  equippedItemActions: (CharAction & { _itemName: string })[];
  unequippedItemActions: (CharAction & { _itemName: string })[];
} | undefined;

function statMod(val: number) {
  const m = Math.floor((val - 10) / 2);
  return (m >= 0 ? "+" : "") + m;
}
const STAT_KEYS = ["STR","DEX","CON","INT","WIS","CHA"];

const DMG_COLORS: Record<string, string> = {
  fire: "#f97316", cold: "#60a5fa", lightning: "#facc15", poison: "#86efac",
  acid: "#a3e635", necrotic: "#c084fc", radiant: "#fde68a", thunder: "#94a3b8",
  psychic: "#f0abfc", force: "#7dd3fc", bludgeoning: "#d1d5db",
  piercing: "#d1d5db", slashing: "#d1d5db",
};
function tagColor(s: string) { return DMG_COLORS[s.toLowerCase()] ?? "#d1d5db"; }

function ResistanceChips({ label, items, color }: { label: string; items: string[]; color: string }) {
  if (!items.length) return null;
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color }}>{label}</span>
      {items.map(t => (
        <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full font-medium border"
          style={{ color, borderColor: color + "50", background: color + "15" }}>
          {t}
        </span>
      ))}
    </div>
  );
}

function InitiativeCombatantRow({ entry, tracking: t, isPlayer, isEditingHp,
  hpEditVal, hpPct, hpColor, campaignId, characterActions, characterCard,
  rollResults, onRollResult, onRemove,
  onHpEditStart, onHpEditChange, onHpEditConfirm, onHpEditCancel, onTrackingChange,
}: {
  entry: InitEntry; tracking: TrackingState; isPlayer: boolean;
  isEditingHp: boolean; hpEditVal: string; hpPct: number; hpColor: string | undefined;
  campaignId: string;
  characterActions: CharActionsBundle;
  characterCard?: { resistances: string[]; immunities: string[]; vulnerabilities: string[] };
  rollResults: RollResultMap;
  onRollResult: (id: string, r: RollResultMap[string]) => void;
  onRemove: () => void;
  onHpEditStart: () => void; onHpEditChange: (v: string) => void;
  onHpEditConfirm: () => void; onHpEditCancel: () => void;
  onTrackingChange: (field: "hp" | "maxHp" | "ac" | "dc", val: string | number) => void;
}) {
  const [expanded, setExpanded] = useState(entry.isCurrent && !isPlayer);
  const [rollingId, setRollingId] = useState<string | null>(null);
  const [deltaInput, setDeltaInput] = useState("");
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (entry.isCurrent && !isPlayer) {
      setExpanded(true);
      setTimeout(() => rowRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
  }, [entry.isCurrent, isPlayer]);

  const monster  = entry.monster;
  const mActions = monster?.actions ?? [];
  const stats    = monster?.stats ?? {};

  const charStandalone = characterActions?.standalone ?? [];
  const charEquipped   = characterActions?.equippedItemActions ?? [];
  const charUnequipped = characterActions?.unequippedItemActions ?? [];
  const allCharActions = [...charStandalone, ...charEquipped];
  const hasActions = isPlayer
    ? allCharActions.length > 0 || charUnequipped.length > 0
    : mActions.length > 0;

  const isDead = !isPlayer && t.maxHp > 0 && t.hp <= 0;

  async function fireRoll(id: string, formula: string) {
    setRollingId(id);
    const res = await fetch("/api/dice/roll", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula, campaignId, actorLabel: entry.label }),
    });
    const d = await res.json();
    setRollingId(null);
    if (res.ok) {
      const r = d.data.roll;
      onRollResult(id, { total: r.total, dice: r.rolls, formula: r.formula });
    }
  }

  function applyDelta(sign: 1 | -1) {
    const n = parseInt(deltaInput);
    if (!n || isNaN(n)) return;
    const newHp = Math.max(0, t.hp + sign * n);
    onTrackingChange("hp", newHp);
    setDeltaInput("");
  }

  function DiceResult({ id, accent }: { id: string; accent?: string }) {
    const r = rollResults[id];
    if (!r) return null;
    const bg = accent ?? "rgba(212,168,58,0.08)";
    const border = accent ? "rgba(239,68,68,0.3)" : "rgba(212,168,58,0.3)";
    const textColor = accent ? "#f87171" : "var(--text-gold)";
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded mt-1"
        style={{ background: bg, border: `1px solid ${border}` }}>
        <span className="text-xs text-faint font-mono">{r.formula}</span>
        <span className="font-bold text-base font-display" style={{ color: textColor }}>{r.total}</span>
        <div className="flex gap-1 flex-wrap">
          {r.dice.map((d, i) => (
            <span key={i} className={`text-xs font-mono px-1 py-0.5 rounded
              ${d.value === d.sides ? "text-yellow-300 bg-yellow-900/40 font-bold" :
                d.value === 1       ? "text-red-400 bg-red-900/30" :
                                      "text-stone-400 bg-stone-800"}`}>
              {d.value}
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={rowRef} className={`rounded-xl border transition-all duration-200
      ${isDead ? "border-red-900/60 opacity-60" :
        entry.isCurrent ? "border-yellow-600/60 shadow-lg" : "border-stone-800"}`}
      style={{ background: isDead ? "rgba(80,0,0,0.15)" : entry.isCurrent ? "rgba(212,168,58,0.05)" : "var(--bg-raised)" }}>

      {/* â”€â”€ Header row â”€â”€ */}
      <div className="p-3 flex items-center gap-3">

        {/* Portrait (monsters only) */}
        {!isPlayer && monster?.imageUrl && (
          <img src={monster.imageUrl} alt={entry.label}
            className="w-10 h-10 rounded-full object-cover flex-shrink-0 border-2"
            style={{ borderColor: entry.isCurrent ? "var(--text-gold)" : "var(--border)" }} />
        )}

        {/* Initiative circle */}
        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0
          font-mono font-bold text-sm transition-colors flex-shrink-0
          ${isDead ? "bg-red-900/40 text-red-400" :
            entry.isCurrent ? "bg-yellow-500 text-black" : "bg-stone-800 text-faint"}`}>
          {isDead ? "â˜ " : entry.initiative}
        </div>

        {/* Name + badges + HP controls */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {entry.isCurrent && !isDead && <span className="text-yellow-400 text-xs">â–¶</span>}
            <span className={`font-display text-sm ${isDead ? "line-through text-faint" : ""}`}
              style={{ color: isDead ? undefined : entry.isCurrent ? "var(--text-primary)" : "var(--text-muted)" }}>
              {entry.label}
            </span>
            <span className={`text-xs px-1.5 py-0.5 rounded border ${isPlayer
              ? "text-blue-400 border-blue-900/60"
              : "text-orange-400 border-orange-900/60"}`}>
              {isPlayer ? "Player" : "NPC"}
            </span>
            {isDead && <span className="text-xs text-red-500 font-mono">DEFEATED</span>}
          </div>

          {/* NPC HP/AC/DC row */}
          {!isPlayer && (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              {/* HP display + delta buttons */}
              <div className="flex items-center gap-1">
                <span className="text-xs text-faint">HP</span>
                {isEditingHp ? (
                  <div className="flex items-center gap-1">
                    <input type="number" autoFocus
                      className="field-input w-14 text-xs py-0.5 text-center font-mono"
                      value={hpEditVal} onChange={e => onHpEditChange(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") onHpEditConfirm(); if (e.key === "Escape") onHpEditCancel(); }} />
                    <span className="text-faint text-xs">/</span>
                    <input type="number" className="field-input w-14 text-xs py-0.5 text-center font-mono"
                      value={t.maxHp || ""} placeholder="max"
                      onChange={e => onTrackingChange("maxHp", parseInt(e.target.value) || 0)} />
                    <button onClick={onHpEditConfirm} className="p-0.5 text-green-400"><Check size={11} /></button>
                  </div>
                ) : (
                  <button onClick={onHpEditStart}
                    className={`font-mono text-xs px-1.5 py-0.5 rounded hover:bg-stone-700
                      ${isDead ? "text-red-500" : t.hp === 0 && t.maxHp > 0 ? "text-red-400" : "text-faint"}`}>
                    {t.maxHp > 0 ? `${t.hp}/${t.maxHp}` : "Set HP"}
                  </button>
                )}
              </div>
              {/* Delta HP buttons */}
              <div className="flex items-center gap-0.5">
                <button onClick={() => applyDelta(-1)} title="Deal damage"
                  className="w-6 h-6 rounded flex items-center justify-center text-xs font-bold
                    bg-red-900/30 text-red-400 hover:bg-red-900/60 transition-colors">âˆ’</button>
                <input type="number" min="0" className="field-input w-12 text-xs py-0.5 text-center font-mono"
                  value={deltaInput} onChange={e => setDeltaInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") applyDelta(-1); }}
                  placeholder="Î”" title="Amount to add/subtract" />
                <button onClick={() => applyDelta(1)} title="Heal"
                  className="w-6 h-6 rounded flex items-center justify-center text-xs font-bold
                    bg-green-900/30 text-green-400 hover:bg-green-900/60 transition-colors">+</button>
              </div>
              {t.maxHp > 0 && (
                <div className="resource-bar-track w-16" style={{ height: 4 }}>
                  <div className="resource-bar-fill" style={{ width: `${hpPct}%`, height: 4, background: hpColor }} />
                </div>
              )}
              <div className="flex items-center gap-1">
                <Shield size={10} className="text-faint" />
                <input type="text" className="field-input w-12 text-xs py-0.5 text-center font-mono"
                  value={t.ac} onChange={e => onTrackingChange("ac", e.target.value)} placeholder="AC" />
              </div>
              <div className="flex items-center gap-1">
                <Target size={10} className="text-faint" />
                <input type="text" className="field-input w-12 text-xs py-0.5 text-center font-mono"
                  value={t.dc} onChange={e => onTrackingChange("dc", e.target.value)} placeholder="DC" />
              </div>
            </div>
          )}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isDead && (
            <button onClick={onRemove} title="Remove from initiative"
              className="text-xs px-2 py-1 rounded border border-red-900/60 text-red-400 hover:bg-red-900/20 transition-colors">
              Remove
            </button>
          )}
          {(!isPlayer || hasActions) && (
            <button onClick={() => setExpanded(o => !o)}
              className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border transition-colors
                ${expanded
                  ? "border-yellow-600/70 text-yellow-400 bg-yellow-900/10"
                  : "border-stone-700 text-faint hover:border-stone-500 hover:text-stone-300"}`}>
              <Swords size={11} />
              {expanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
            </button>
          )}
        </div>
      </div>

      {/* â”€â”€ Expanded panel â”€â”€ */}
      {expanded && (
        <div className="border-t border-stone-800 px-3 pb-4 pt-3 space-y-4">

          {/* MONSTER STAT BLOCK */}
          {!isPlayer && monster && (
            <>
              {/* 6-stat grid */}
              {STAT_KEYS.some(k => stats[k] !== undefined) && (
                <div className="grid grid-cols-6 gap-1 text-center">
                  {STAT_KEYS.map(k => (
                    <div key={k} className="rounded-lg py-2 px-1"
                      style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                      <div className="text-[10px] text-faint font-mono uppercase tracking-widest">{k}</div>
                      <div className="font-bold text-sm mt-0.5" style={{ color: "var(--text-primary)" }}>{stats[k] ?? "â€”"}</div>
                      <div className="text-xs font-mono" style={{ color: "var(--text-gold)" }}>
                        {stats[k] !== undefined ? statMod(stats[k]) : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Resistances / Immunities / Vulnerabilities */}
              {(monster.resistances?.length > 0 || monster.immunities?.length > 0 || monster.vulnerabilities?.length > 0) && (
                <div className="space-y-1.5 py-1">
                  <ResistanceChips label="Immune"       items={monster.immunities ?? []}      color="#4ade80" />
                  <ResistanceChips label="Resistant"    items={monster.resistances ?? []}     color="#60a5fa" />
                  <ResistanceChips label="Vulnerable"   items={monster.vulnerabilities ?? []} color="#f87171" />
                </div>
              )}

              {/* Notes */}
              {monster.notes && (
                <p className="text-xs text-muted italic leading-relaxed border-l-2 border-stone-700 pl-2">
                  {monster.notes}
                </p>
              )}

              {/* Actions */}
              {mActions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-faint font-mono uppercase tracking-widest">Actions</p>
                  {mActions.map(action => {
                    const hitId = `${entry.id}-${action.id}-hit`;
                    const dmgId = `${entry.id}-${action.id}-dmg`;
                    const isAoE = !action.rollFormula && !action.damageFormula;
                    const dcVal = action.description?.match(/DC\s*(\d+)/i)?.[1];
                    return (
                      <div key={action.id} className="rounded-lg p-3 space-y-2"
                        style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-sm" style={{ color: "var(--text-gold)" }}>{action.name}</span>
                          {action.damageType && <span className="tag text-xs" style={{ color: tagColor(action.damageType) }}>{action.damageType}</span>}
                          {action.range && <span className="text-xs text-faint font-mono">{action.range}</span>}
                          {dcVal && <span className="text-xs px-1.5 py-0.5 rounded border border-purple-800/60 text-purple-400 font-mono">DC {dcVal}</span>}
                        </div>
                        {action.description && <p className="text-xs text-muted italic leading-relaxed">{action.description}</p>}
                        <div className="flex gap-2 flex-wrap">
                          {action.rollFormula && (
                            <button disabled={rollingId === hitId} onClick={() => fireRoll(hitId, action.rollFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-yellow-700/60 text-yellow-300 hover:bg-yellow-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === hitId ? "Rollingâ€¦" : `Attack  ${action.rollFormula}`}
                            </button>
                          )}
                          {action.damageFormula && (
                            <button disabled={rollingId === dmgId} onClick={() => fireRoll(dmgId, action.damageFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-red-800/60 text-red-300 hover:bg-red-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === dmgId ? "Rollingâ€¦" : `Damage  ${action.damageFormula}`}
                            </button>
                          )}
                          {isAoE && <span className="text-xs text-purple-400 italic self-center">{dcVal ? `AoE â€” DC ${dcVal} save` : "See description"}</span>}
                        </div>
                        <DiceResult id={hitId} />
                        <DiceResult id={dmgId} accent="rgba(239,68,68,0.08)" />
                      </div>
                    );
                  })}
                </div>
              )}
              {mActions.length === 0 && (
                <p className="text-xs text-faint italic text-center py-1">No actions â€” add them in the Bestiary.</p>
              )}
            </>
          )}

          {/* PLAYER CHARACTER ACTIONS */}
          {isPlayer && (
            <>
              {/* Player resistance chips */}
              {characterCard && (characterCard.immunities?.length > 0 || characterCard.resistances?.length > 0 || characterCard.vulnerabilities?.length > 0) && (
                <div className="space-y-1.5">
                  <ResistanceChips label="Immune"     items={characterCard.immunities ?? []}      color="#4ade80" />
                  <ResistanceChips label="Resistant"  items={characterCard.resistances ?? []}     color="#60a5fa" />
                  <ResistanceChips label="Vulnerable" items={characterCard.vulnerabilities ?? []} color="#f87171" />
                </div>
              )}
              {charStandalone.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-faint font-mono uppercase tracking-widest">Abilities</p>
                  {charStandalone.map(a => {
                    const hitId = `char-${entry.id}-${a.id}-hit`;
                    const dmgId = `char-${entry.id}-${a.id}-dmg`;
                    return (
                      <div key={a.id} className="rounded-lg p-2.5 space-y-1.5"
                        style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-sm" style={{ color: "var(--text-gold)" }}>{a.name}</span>
                          {a.damageType && <span className="tag text-xs" style={{ color: tagColor(a.damageType) }}>{a.damageType}</span>}
                          {a.range && <span className="text-xs text-faint font-mono">{a.range}</span>}
                          {a.resourceCost && <span className="text-xs px-1.5 py-0.5 rounded border border-blue-900/60 text-blue-400">{a.resourceCost}</span>}
                        </div>
                        {a.description && <p className="text-xs text-muted italic">{a.description}</p>}
                        <div className="flex gap-2 flex-wrap">
                          {a.rollFormula && (
                            <button disabled={rollingId === hitId} onClick={() => fireRoll(hitId, a.rollFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-yellow-700/60 text-yellow-300 hover:bg-yellow-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === hitId ? "Rollingâ€¦" : `Attack  ${a.rollFormula}`}
                            </button>
                          )}
                          {a.damageFormula && (
                            <button disabled={rollingId === dmgId} onClick={() => fireRoll(dmgId, a.damageFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-red-800/60 text-red-300 hover:bg-red-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === dmgId ? "Rollingâ€¦" : `Damage  ${a.damageFormula}`}
                            </button>
                          )}
                        </div>
                        <DiceResult id={hitId} />
                        <DiceResult id={dmgId} accent="rgba(239,68,68,0.08)" />
                      </div>
                    );
                  })}
                </div>
              )}
              {charEquipped.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs text-faint font-mono uppercase tracking-widest">Equipped</p>
                  {charEquipped.map(a => {
                    const hitId = `eq-${entry.id}-${a.id}-hit`;
                    const dmgId = `eq-${entry.id}-${a.id}-dmg`;
                    return (
                      <div key={a.id} className="rounded-lg p-2.5 space-y-1.5"
                        style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-sm" style={{ color: "var(--text-gold)" }}>{a.name}</span>
                          <span className="text-xs text-stone-500 italic">{a._itemName}</span>
                          {a.damageType && <span className="tag text-xs" style={{ color: tagColor(a.damageType) }}>{a.damageType}</span>}
                          {a.range && <span className="text-xs text-faint font-mono">{a.range}</span>}
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          {a.rollFormula && (
                            <button disabled={rollingId === hitId} onClick={() => fireRoll(hitId, a.rollFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-yellow-700/60 text-yellow-300 hover:bg-yellow-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === hitId ? "Rollingâ€¦" : `Attack  ${a.rollFormula}`}
                            </button>
                          )}
                          {a.damageFormula && (
                            <button disabled={rollingId === dmgId} onClick={() => fireRoll(dmgId, a.damageFormula!)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold
                                transition-all hover:scale-105 active:scale-95 border-red-800/60 text-red-300 hover:bg-red-900/20 disabled:opacity-40">
                              <Zap size={11} /> {rollingId === dmgId ? "Rollingâ€¦" : `Damage  ${a.damageFormula}`}
                            </button>
                          )}
                        </div>
                        <DiceResult id={hitId} />
                        <DiceResult id={dmgId} accent="rgba(239,68,68,0.08)" />
                      </div>
                    );
                  })}
                </div>
              )}
              {allCharActions.length === 0 && <p className="text-xs text-faint italic text-center py-2">No actions on this character yet.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// â”€â”€â”€ GM Dice Panel (Builder Style) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const DICE_TYPES = [
  { label: "d4",   sides: 4   },
  { label: "d6",   sides: 6   },
  { label: "d8",   sides: 8   },
  { label: "d10",  sides: 10  },
  { label: "d12",  sides: 12  },
  { label: "d20",  sides: 20  },
  { label: "d100", sides: 100 },
];

function buildFormula(counts: Record<number, number>, modifier: number): string {
  const parts = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([sides, n]) => `${n}d${sides}`);
  if (modifier !== 0) parts.push(String(modifier));
  return parts.join("+").replace("+-", "-") || "1d20";
}

function GMDicePanel({ campaignId }: { campaignId: string }) {
  const [actorLabel, setActorLabel] = useState("GM");
  const [builderCounts, setBuilderCounts] = useState<Record<number, number>>({});
  const [builderMod, setBuilderMod] = useState(0);
  const [customFormula, setCustomFormula] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [rolls, setRolls] = useState<{
    formula: string; total: number; actor: string;
    rolls: { value: number; sides: number; dropped?: boolean }[];
    timestamp: Date;
  }[]>([]);
  const [error, setError] = useState("");

  const builderFormula = buildFormula(builderCounts, builderMod);
  const builderHasDice = Object.values(builderCounts).some(n => n > 0);
  const activeFormula = useCustom ? customFormula : (builderHasDice ? builderFormula : "");

  function adjustDie(sides: number, delta: number) {
    setBuilderCounts(prev => ({ ...prev, [sides]: Math.max(0, (prev[sides] ?? 0) + delta) }));
  }

  function clearBuilder() { setBuilderCounts({}); setBuilderMod(0); }

  async function roll(formulaOverride?: string) {
    const f = formulaOverride ?? activeFormula;
    if (!f.trim()) return;
    setRolling(true); setError("");
    const res = await fetch("/api/dice/roll", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula: f, campaignId, actorLabel }),
    });
    const d = await res.json();
    setRolling(false);
    if (!res.ok) { setError(d.error ?? "Roll failed"); return; }
    const r = d.data.roll;
    setRolls(prev => [{ formula: r.formula, total: r.total, actor: actorLabel, rolls: r.rolls, timestamp: new Date() }, ...prev.slice(0, 11)]);
  }

  async function copyFormula() {
    await navigator.clipboard.writeText(builderFormula);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  const EXAMPLES = ["1d20+5", "2d6+3", "adv(1d20)", "dis(1d20)", "8d6", "explode(1d6)"];
  const latest = rolls[0];

  return (
    <div>
      <h3 className="font-display tracking-wider text-sm mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
        <Zap size={13} className="text-gold" /> GM Dice
      </h3>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: builder */}
        <div className="space-y-4">
          <div>
            <label className="field-label">Rolling as</label>
            <input className="field-input text-sm" value={actorLabel}
              onChange={e => setActorLabel(e.target.value)} placeholder="GM / Goblin King..." />
          </div>

          {/* Toggle: builder vs formula */}
          <div className="flex gap-1 p-1 rounded" style={{ background: "var(--bg-raised)" }}>
            <button onClick={() => setUseCustom(false)}
              className={`flex-1 text-xs py-1.5 rounded transition-colors ${!useCustom ? "bg-stone-700 text-stone-200" : "text-faint hover:text-stone-300"}`}>
              Dice Builder
            </button>
            <button onClick={() => setUseCustom(true)}
              className={`flex-1 text-xs py-1.5 rounded transition-colors ${useCustom ? "bg-stone-700 text-stone-200" : "text-faint hover:text-stone-300"}`}>
              Custom Formula
            </button>
          </div>

          {!useCustom ? (
            <div className="space-y-3">
              {/* Dice counters */}
              <div className="space-y-1.5">
                {DICE_TYPES.map(d => {
                  const count = builderCounts[d.sides] ?? 0;
                  return (
                    <div key={d.sides} className="flex items-center gap-2">
                      <span className={`font-mono text-sm w-10 text-center rounded border py-0.5 ${count > 0 ? "border-yellow-600 text-gold" : "border-stone-700 text-faint"}`}>
                        {d.label}
                      </span>
                      <button onClick={() => adjustDie(d.sides, -1)} disabled={count === 0}
                        className="w-7 h-7 rounded border border-stone-700 text-muted hover:text-stone-200 hover:border-stone-500 flex items-center justify-center transition-colors disabled:opacity-30">
                        <Minus size={12} />
                      </button>
                      <span className={`font-mono text-sm w-5 text-center ${count > 0 ? "text-gold" : "text-faint"}`}>{count}</span>
                      <button onClick={() => adjustDie(d.sides, 1)}
                        className="w-7 h-7 rounded border border-stone-700 text-muted hover:text-stone-200 hover:border-stone-500 flex items-center justify-center transition-colors">
                        <Plus size={12} />
                      </button>
                      {count > 0 && <span className="text-xs text-faint font-mono">{count}d{d.sides}</span>}
                    </div>
                  );
                })}
              </div>
              {/* Modifier */}
              <div className="flex items-center gap-2 border-t border-stone-800 pt-3">
                <span className="text-sm text-muted w-10">Mod</span>
                <button onClick={() => setBuilderMod(m => m - 1)}
                  className="w-7 h-7 rounded border border-stone-700 text-muted hover:text-stone-200 hover:border-stone-500 flex items-center justify-center transition-colors">
                  <Minus size={12} />
                </button>
                <span className={`font-mono text-sm w-8 text-center ${builderMod !== 0 ? "text-gold" : "text-faint"}`}>
                  {builderMod >= 0 ? `+${builderMod}` : builderMod}
                </span>
                <button onClick={() => setBuilderMod(m => m + 1)}
                  className="w-7 h-7 rounded border border-stone-700 text-muted hover:text-stone-200 hover:border-stone-500 flex items-center justify-center transition-colors">
                  <Plus size={12} />
                </button>
                {builderHasDice && (
                  <button onClick={clearBuilder} className="ml-auto text-xs text-faint hover:text-red-400 flex items-center gap-1">
                    <RotateCcw size={10} /> Clear
                  </button>
                )}
              </div>
              {/* Formula preview */}
              {builderHasDice && (
                <div className="flex items-center gap-2 px-3 py-2 rounded" style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                  <span className="font-mono text-sm text-gold flex-1">{builderFormula}</span>
                  <button onClick={copyFormula} className="text-xs text-faint hover:text-stone-300 flex items-center gap-1">
                    {copied ? <><Check size={10} className="text-green-400" /> Copied</> : <><Copy size={10} /> Copy</>}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <label className="field-label">Formula</label>
                <div className="flex gap-1">
                  <input className="field-input font-mono flex-1 text-sm" value={customFormula}
                    onChange={e => setCustomFormula(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && roll()}
                    placeholder="1d20+5, adv(1d20), 8d6..." />
                  <button onClick={() => setCustomFormula("")} className="btn-ghost px-2"><RotateCcw size={12} /></button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map(ex => (
                  <button key={ex} onClick={() => setCustomFormula(ex)}
                    className="tag text-xs hover:border-stone-500 cursor-pointer">{ex}</button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-red-400 text-xs">{error}</p>}

          <button onClick={() => roll()} disabled={rolling || !activeFormula}
            className="btn-roll w-full">
            <Zap size={15} /> {rolling ? "Rolling..." : "Roll Dice"}
          </button>
        </div>

        {/* Right: result + history */}
        <div className="space-y-3">
          {latest ? (
            <div className="roll-result text-center py-4">
              <p className="text-xs font-display text-muted tracking-wider mb-1">{latest.actor}</p>
              <div className="roll-total">{latest.total}</div>
              <p className="font-mono text-xs text-muted mt-1">{latest.formula}</p>
              <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                {latest.rolls.map((die, i) => (
                  <span key={i} className={
                    die.dropped ? "die-badge opacity-30" :
                    die.value === die.sides ? "die-badge die-badge-max" :
                    die.value === 1 ? "die-badge die-badge-min" : "die-badge"
                  }>{die.value}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="roll-result flex items-center justify-center h-36">
              <p className="text-muted italic text-sm">Roll to see results</p>
            </div>
          )}

          {rolls.length > 1 && (
            <div className="card">
              <div className="card-header"><p className="font-display text-xs tracking-wider text-muted">Recent</p></div>
              <div className="divide-y divide-stone-800 max-h-48 overflow-y-auto">
                {rolls.slice(1).map((r, i) => (
                  <div key={i} className="px-4 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-faint truncate">{r.actor}</span>
                    <span className="font-mono text-xs text-muted">{r.formula}</span>
                    <span className="font-display text-gold text-sm flex-shrink-0">{r.total}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// â”€â”€â”€ Characters Tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CharactersTab({ campaignId, campaign, onChanged }: {
  campaignId: string;
  campaign: Campaign;
  onChanged: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "", archetype: "", background: "",
    ownerId: campaign.members.find(m => m.role === "PLAYER")?.userId ?? campaign.members[0]?.userId ?? "",
  });
  const [deleting, setDeleting] = useState<string | null>(null);
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [reassignTo, setReassignTo] = useState("");

  async function createCharacter(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/characters", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId,
        name: createForm.name,
        archetype: createForm.archetype || undefined,
        background: createForm.background || undefined,
        ownerId: createForm.ownerId || undefined,
        attributes: [
          { name: "Strength",     value: 10, sortOrder: 0 },
          { name: "Dexterity",    value: 10, sortOrder: 1 },
          { name: "Constitution", value: 10, sortOrder: 2 },
          { name: "Intelligence", value: 10, sortOrder: 3 },
          { name: "Wisdom",       value: 10, sortOrder: 4 },
          { name: "Charisma",     value: 10, sortOrder: 5 },
        ],
        resources: [{ name: "Hit Points", currentValue: 10, maxValue: 10, sortOrder: 0 }],
      }),
    });
    setShowCreate(false);
    setCreateForm({ name: "", archetype: "", background: "", ownerId: createForm.ownerId });
    onChanged();
  }

  async function deleteCharacter(charId: string) {
    if (!confirm("Delete this character? This cannot be undone.")) return;
    setDeleting(charId);
    await fetch(`/api/characters/${charId}`, { method: "DELETE" });
    setDeleting(null);
    onChanged();
  }

  async function reassignCharacter(charId: string) {
    if (!reassignTo) return;
    await fetch(`/api/characters/${charId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerId: reassignTo }),
    });
    setReassigning(null);
    setReassignTo("");
    onChanged();
  }

  const playerMembers = campaign.members.filter(m => m.role === "PLAYER");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted italic">{campaign.characters.length} character{campaign.characters.length !== 1 ? "s" : ""} in campaign</p>
        <button onClick={() => setShowCreate(true)} className="btn-primary text-sm">
          <Plus size={13} /> Create Character
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="card">
          <div className="card-header flex justify-between items-center">
            <h3 className="font-display tracking-wider text-sm">New Character</h3>
            <button onClick={() => setShowCreate(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
          </div>
          <div className="card-body">
            <form onSubmit={createCharacter} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="field-label">Character Name</label>
                  <input className="field-input" value={createForm.name}
                    onChange={e => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="Thalindra Swiftarrow" required autoFocus />
                </div>
                <div>
                  <label className="field-label">Class / Archetype</label>
                  <input className="field-input" value={createForm.archetype}
                    onChange={e => setCreateForm({ ...createForm, archetype: e.target.value })}
                    placeholder="Ranger" />
                </div>
                <div>
                  <label className="field-label">Background</label>
                  <input className="field-input" value={createForm.background}
                    onChange={e => setCreateForm({ ...createForm, background: e.target.value })}
                    placeholder="Outlander" />
                </div>
                <div className="col-span-2">
                  <label className="field-label">Assign to Player</label>
                  <select className="field-input" value={createForm.ownerId}
                    onChange={e => setCreateForm({ ...createForm, ownerId: e.target.value })}>
                    {campaign.members.map(m => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.name ?? m.user.email} {m.role === "GM" ? "(GM)" : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-faint mt-1 italic">Character will appear in this player's character list.</p>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" className="btn-primary text-sm"><Check size={13} /> Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Character list */}
      {campaign.characters.length === 0 ? (
        <div className="card text-center py-12 border-dashed">
          <Users size={32} className="mx-auto text-faint mb-3" />
          <p className="text-muted italic">No characters in this campaign yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {campaign.characters.map(char => (
            <div key={char.id} className="card">
              <div className="card-body py-3">
                <div className="flex items-center gap-3">
                  {/* Portrait */}
                  <div className="w-10 h-10 rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center"
                    style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                    {char.portraitUrl
                      ? <img src={char.portraitUrl} alt={char.name} className="w-full h-full object-cover" />
                      : <span className="font-display text-base text-gold">{char.name[0]}</span>
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a href={`/dashboard/characters/${char.id}`}
                        className="font-display text-gold hover:underline">{char.name}</a>
                      {char.archetype && <span className="text-xs text-muted italic">{char.archetype}</span>}
                    </div>
                    {reassigning === char.id ? (
                      <div className="flex items-center gap-2 mt-1.5">
                        <select className="field-input text-xs py-0.5 flex-1"
                          value={reassignTo}
                          onChange={e => setReassignTo(e.target.value)}>
                          <option value="">Select player...</option>
                          {campaign.members.map(m => (
                            <option key={m.userId} value={m.userId}>
                              {m.user.name ?? m.user.email}
                            </option>
                          ))}
                        </select>
                        <button onClick={() => reassignCharacter(char.id)} disabled={!reassignTo}
                          className="btn-primary text-xs px-2 py-0.5"><Check size={11} /></button>
                        <button onClick={() => { setReassigning(null); setReassignTo(""); }}
                          className="btn-ghost text-xs px-2 py-0.5"><X size={11} /></button>
                      </div>
                    ) : (
                      <p className="text-xs text-faint mt-0.5">
                        Owned by {char.owner.name ?? char.owner.email}
                        <button onClick={() => { setReassigning(char.id); setReassignTo(char.owner.id); }}
                          className="ml-2 text-gold hover:underline text-xs">reassign</button>
                      </p>
                    )}
                  </div>

                  <div className="flex gap-1.5 flex-shrink-0">
                    <a href={`/dashboard/characters/${char.id}`} className="btn-ghost text-xs px-2 py-1">Edit</a>
                    <button onClick={() => deleteCharacter(char.id)} disabled={deleting === char.id}
                      className="p-1.5 text-faint hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

