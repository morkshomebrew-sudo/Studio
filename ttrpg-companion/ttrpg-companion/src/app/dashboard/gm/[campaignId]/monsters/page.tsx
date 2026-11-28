// src/app/dashboard/gm/[campaignId]/monsters/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { Plus, Trash2, Check, X, Skull, ChevronDown, ChevronUp, Copy, Upload, Zap } from "lucide-react";

const STAT_FIELDS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];
const STAT_FULL: Record<string, string> = {
  STR: "Strength", DEX: "Dexterity", CON: "Constitution",
  INT: "Intelligence", WIS: "Wisdom", CHA: "Charisma",
};

function calcMod(v: number) { return Math.floor((v - 10) / 2); }
function fmt(n: number) { return n >= 0 ? `+${n}` : `${n}`; }

interface MonsterAction {
  id: string; name: string; description: string | null;
  rollFormula: string | null; damageFormula: string | null;
  damageType: string | null; range: string | null; tags: string[];
}
interface Monster {
  id: string; name: string; imageUrl: string | null; notes: string | null;
  maxHp: number; stats: Record<string, number>;
  resistances: string[]; immunities: string[]; vulnerabilities: string[];
  actions: MonsterAction[];
}

const blankForm = () => ({
  name: "", imageUrl: "", notes: "", maxHp: 10,
  stats: { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 } as Record<string, number>,
  resistances: "", immunities: "", vulnerabilities: "",
  actions: [] as { name: string; rollFormula: string; damageFormula: string; damageType: string; range: string; description: string }[],
});

export default function MonstersPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [loading, setLoading] = useState(true);
  const [campaignName, setCampaignName] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(blankForm());
  const [actionRow, setActionRow] = useState({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "", description: "" });
  const [addingAction, setAddingAction] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    const [monRes, campRes] = await Promise.all([
      fetch(`/api/monsters?campaignId=${campaignId}`),
      fetch(`/api/campaigns/${campaignId}`),
    ]);
    // Redirect if not GM
    if (!campRes.ok) { window.location.href = "/dashboard/campaigns"; return; }
    const [monData, campData] = await Promise.all([monRes.json(), campRes.json()]);
    if (campData.data?.role !== "GM") { window.location.href = "/dashboard/campaigns"; return; }
    setMonsters(monData.data ?? []);
    setCampaignName(campData.data?.name ?? "");
    setLoading(false);
  }, [campaignId]);

  useEffect(() => { load(); }, [load]);

  async function createMonster(e: React.FormEvent) {
    e.preventDefault();
    const splitTags = (s: string) => s.split(",").map(t => t.trim()).filter(Boolean);
    await fetch("/api/monsters", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId, ...form,
        imageUrl: form.imageUrl || null,
        resistances: splitTags(form.resistances),
        immunities: splitTags(form.immunities),
        vulnerabilities: splitTags(form.vulnerabilities),
      }),
    });
    setShowCreate(false);
    setForm(blankForm());
    setAddingAction(false);
    load();
  }

  async function deleteMonster(id: string) {
    if (!confirm("Delete this monster?")) return;
    await fetch(`/api/monsters/${id}`, { method: "DELETE" });
    load();
  }

  async function cloneMonster(id: string) {
    await fetch(`/api/monsters/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clone: true }),
    });
    load();
  }

  function pushAction() {
    if (!actionRow.name.trim()) return;
    setForm(prev => ({ ...prev, actions: [...prev.actions, { ...actionRow }] }));
    setActionRow({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "", description: "" });
    setAddingAction(false);
  }

  if (loading) return <div className="text-muted text-center py-16 italic">Loading bestiary...</div>;

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between mb-8 gap-4">
        <div>
          <div className="mb-1">
            <a href={`/dashboard/gm/${campaignId}`} className="text-faint hover:text-stone-300 text-xs font-mono">
              ← GM Tools
            </a>
          </div>
          <h1 className="text-3xl font-display text-gold tracking-wider flex items-center gap-3">
            <Skull size={24} /> Bestiary
          </h1>
          <p className="text-muted italic mt-1 text-sm">{campaignName} · {monsters.length} monster{monsters.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowImport(true)} className="btn-ghost">
            <Upload size={14} /> Import .txt
          </button>
          <button onClick={() => { setShowCreate(true); setForm(blankForm()); }} className="btn-primary">
            <Plus size={14} /> New Monster
          </button>
        </div>
      </div>

      {/* Worldsmith Text Import */}
      {showImport && (
        <MonsterTextImportPanel
          campaignId={campaignId}
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); load(); }}
        />
      )}

      {/* Create / Edit Form */}
      {showCreate && (
        <div className="card mb-6">
          <div className="card-header flex justify-between items-center">
            <h2 className="font-display tracking-wider">{editingId ? "Edit Monster" : "New Monster"}</h2>
            <button onClick={() => { setShowCreate(false); setEditingId(null); }} className="text-faint hover:text-stone-300">
              <X size={16} />
            </button>
          </div>
          <div className="card-body">
            <form onSubmit={createMonster} className="space-y-5">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="field-label">Name</label>
                  <input className="field-input" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="Goblin Shaman" required autoFocus />
                </div>
                <div>
                  <label className="field-label">Max HP</label>
                  <input type="number" min={1} className="field-input" value={form.maxHp}
                    onChange={e => setForm({ ...form, maxHp: parseInt(e.target.value) || 1 })} />
                </div>
                <div className="col-span-2">
                  <label className="field-label">Image URL (optional)</label>
                  <input className="field-input font-mono text-sm" value={form.imageUrl}
                    onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://..." />
                  {form.imageUrl && (
                    <div className="mt-2 w-16 h-16 rounded overflow-hidden border border-stone-700">
                      <img src={form.imageUrl} alt="Preview" className="w-full h-full object-cover"
                        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    </div>
                  )}
                </div>
              </div>

              {/* Ability scores */}
              <div>
                <label className="field-label mb-2 block">Ability Scores</label>
                <div className="grid grid-cols-6 gap-2">
                  {STAT_FIELDS.map(s => (
                    <div key={s} className="text-center">
                      <div className="text-xs text-faint mb-1" title={STAT_FULL[s]}>{s}</div>
                      <input type="number" min={1} max={30}
                        className="field-input text-center text-sm px-1 py-1.5 font-mono"
                        value={form.stats[s] ?? 10}
                        onChange={e => setForm({ ...form, stats: { ...form.stats, [s]: parseInt(e.target.value) || 10 } })} />
                      <div className="text-xs text-gold mt-1 font-mono font-medium">{fmt(calcMod(form.stats[s] ?? 10))}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div>
                <label className="field-label mb-2 block">Actions</label>
                {form.actions.length > 0 && (
                  <div className="space-y-1 mb-2">
                    {form.actions.map((a, i) => (
                      <div key={i} className="flex items-start gap-2 px-3 py-2 rounded" style={{ background: "var(--bg-deep)" }}>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-display text-gold">{a.name}</span>
                          <div className="flex flex-wrap gap-2 mt-0.5 font-mono text-xs">
                            {a.damageType && <span className="tag">{a.damageType}</span>}
                            {a.rollFormula && <span className="text-faint">{a.rollFormula}</span>}
                            {a.damageFormula && <span className="text-stone-300">{a.damageFormula}</span>}
                            {a.range && <span className="text-faint">{a.range}</span>}
                          </div>
                          {a.description && <p className="text-xs text-muted italic mt-0.5">{a.description}</p>}
                        </div>
                        <button type="button"
                          onClick={() => setForm(f => ({ ...f, actions: f.actions.filter((_, j) => j !== i) }))}
                          className="text-faint hover:text-red-400 flex-shrink-0 mt-0.5">
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {addingAction ? (
                  <div className="p-3 rounded space-y-2" style={{ background: "var(--bg-raised)", border: "1px solid var(--border)" }}>
                    <p className="field-label text-xs">New Action</p>
                    <input className="field-input text-sm" value={actionRow.name}
                      onChange={e => setActionRow({ ...actionRow, name: e.target.value })}
                      placeholder="Action name (e.g. Bite, Fireball, Multiattack)" autoFocus />
                    <textarea className="field-input text-sm h-12 resize-none" value={actionRow.description}
                      onChange={e => setActionRow({ ...actionRow, description: e.target.value })}
                      placeholder="Description (optional)" />
                    <div className="grid grid-cols-2 gap-2">
                      <input className="field-input text-sm font-mono" value={actionRow.rollFormula}
                        onChange={e => setActionRow({ ...actionRow, rollFormula: e.target.value })}
                        placeholder="To Hit: 1d20+4" />
                      <input className="field-input text-sm font-mono" value={actionRow.damageFormula}
                        onChange={e => setActionRow({ ...actionRow, damageFormula: e.target.value })}
                        placeholder="Damage: 2d6+3" />
                      <input className="field-input text-sm" value={actionRow.damageType}
                        onChange={e => setActionRow({ ...actionRow, damageType: e.target.value })}
                        placeholder="Damage type (Fire, Piercing...)" />
                      <input className="field-input text-sm" value={actionRow.range}
                        onChange={e => setActionRow({ ...actionRow, range: e.target.value })}
                        placeholder="Range (5ft, 30/120ft...)" />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button type="button" onClick={() => setAddingAction(false)} className="btn-ghost text-sm">Cancel</button>
                      <button type="button" onClick={pushAction} className="btn-primary text-sm">
                        <Check size={12} /> Add Action
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setAddingAction(true)}
                    className="btn-ghost text-sm w-full">
                    <Plus size={12} /> Add Action
                  </button>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="field-label">Notes / Traits</label>
                <textarea className="field-input h-20 resize-none" value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="CR 1/4 · Darkvision 60ft · Nimble Escape: can Disengage as bonus action..." />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="field-label">Immunities</label>
                  <input className="field-input text-sm" value={form.immunities}
                    onChange={e => setForm({ ...form, immunities: e.target.value })}
                    placeholder="Fire, Poison, Charm..." />
                  <p className="text-xs text-faint mt-1">Comma-separated</p>
                </div>
                <div>
                  <label className="field-label">Resistances</label>
                  <input className="field-input text-sm" value={form.resistances}
                    onChange={e => setForm({ ...form, resistances: e.target.value })}
                    placeholder="Bludgeoning, Slashing..." />
                </div>
                <div>
                  <label className="field-label">Vulnerabilities</label>
                  <input className="field-input text-sm" value={form.vulnerabilities}
                    onChange={e => setForm({ ...form, vulnerabilities: e.target.value })}
                    placeholder="Fire, Cold..." />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-1">
                <button type="button" onClick={() => { setShowCreate(false); setEditingId(null); }} className="btn-ghost">Cancel</button>
                <button type="submit" className="btn-primary"><Check size={14} /> Create Monster</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Monster list */}
      {monsters.length === 0 && !showCreate ? (
        <div className="card text-center py-16 border-dashed">
          <Skull size={40} className="mx-auto text-faint mb-4" />
          <p className="text-muted italic mb-4">Your bestiary is empty. Unleash your first monster.</p>
          <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus size={14} /> New Monster</button>
        </div>
      ) : (
        <div className="space-y-3">
          {monsters.map(m => {
            const isExpanded = expanded === m.id;
            return (
              <div key={m.id} className="card hover:border-stone-600 transition-colors">
                <div className="card-body py-4">
                  <div className="flex items-start gap-4">
                    {/* Portrait */}
                    <div className="w-14 h-14 rounded-lg flex-shrink-0 overflow-hidden flex items-center justify-center"
                      style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                      {m.imageUrl && !imgErrors[m.id]
                        ? <img src={m.imageUrl} alt={m.name} className="w-full h-full object-cover"
                            onError={() => setImgErrors(prev => ({ ...prev, [m.id]: true }))} />
                        : <Skull size={20} className="text-faint" />
                      }
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Name + HP */}
                      <div className="flex items-center gap-3 flex-wrap mb-2">
                        <h2 className="font-display text-lg" style={{ color: "var(--text-primary)" }}>{m.name}</h2>
                        <span className="font-mono text-sm text-red-400 font-medium">{m.maxHp} HP</span>
                        {m.actions.length > 0 && (
                          <span className="tag text-xs border-orange-800 text-orange-400">
                            {m.actions.length} action{m.actions.length !== 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      {/* Resistance chips */}
                      {(m.immunities?.length > 0 || m.resistances?.length > 0 || m.vulnerabilities?.length > 0) && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                          {m.immunities?.map(t => <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full border" style={{ color: "#4ade80", borderColor: "#4ade8050", background: "#4ade8015" }}>✦ {t}</span>)}
                          {m.resistances?.map(t => <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full border" style={{ color: "#60a5fa", borderColor: "#60a5fa50", background: "#60a5fa15" }}>◈ {t}</span>)}
                          {m.vulnerabilities?.map(t => <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full border" style={{ color: "#f87171", borderColor: "#f8717150", background: "#f8717115" }}>⚡ {t}</span>)}
                        </div>
                      )}

                      {/* Ability scores */}
                      <div className="flex gap-4 flex-wrap">
                        {STAT_FIELDS.map(s => (
                          <div key={s} className="text-center min-w-8">
                            <div className="text-xs text-faint leading-none">{s}</div>
                            <div className="font-mono text-xs font-medium mt-0.5" style={{ color: "var(--accent-gold)" }}>
                              {fmt(calcMod(m.stats[s] ?? 10))}
                            </div>
                            <div className="font-mono text-xs text-stone-500">{m.stats[s] ?? 10}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button onClick={() => setExpanded(isExpanded ? null : m.id)}
                        className="p-1.5 text-faint hover:text-stone-300 transition-colors">
                        {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                      <button onClick={() => cloneMonster(m.id)} title="Duplicate"
                        className="p-1.5 text-faint hover:text-stone-300 transition-colors">
                        <Copy size={15} />
                      </button>
                      <button onClick={() => deleteMonster(m.id)}
                        className="p-1.5 text-faint hover:text-red-400 transition-colors">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded section */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-stone-800 space-y-3">
                      {m.notes && (
                        <p className="text-sm text-muted italic">{m.notes}</p>
                      )}
                      {(m.immunities?.length > 0 || m.resistances?.length > 0 || m.vulnerabilities?.length > 0) && (
                        <div className="space-y-1.5">
                          <MonsterResistanceChips label="Immune"     items={m.immunities ?? []}      color="#4ade80" />
                          <MonsterResistanceChips label="Resistant"  items={m.resistances ?? []}     color="#60a5fa" />
                          <MonsterResistanceChips label="Vulnerable" items={m.vulnerabilities ?? []} color="#f87171" />
                        </div>
                      )}
                      {/* Action manager */}
                      <MonsterActionManager
                        monster={m}
                        onChanged={load}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Resistance Chips ─────────────────────────────────────────────────────────

function MonsterResistanceChips({ label, items, color }: { label: string; items: string[]; color: string }) {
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

// ─── Monster Action Manager ───────────────────────────────────────────────────

const blankActionRow = () => ({
  name: "", description: "", rollFormula: "", damageFormula: "", damageType: "", range: "",
});

function MonsterActionManager({ monster, onChanged }: {
  monster: Monster;
  onChanged: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [row, setRow] = useState(blankActionRow());
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function saveAction(e: React.FormEvent) {
    e.preventDefault();
    if (!row.name.trim()) return;
    setSaving(true);
    await fetch(`/api/monsters/${monster.id}/actions`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: row.name,
        description: row.description || null,
        rollFormula: row.rollFormula || null,
        damageFormula: row.damageFormula || null,
        damageType: row.damageType || null,
        range: row.range || null,
        tags: [],
      }),
    });
    setSaving(false);
    setRow(blankActionRow());
    setAdding(false);
    onChanged();
  }

  async function deleteAction(actionId: string) {
    setDeletingId(actionId);
    await fetch(`/api/actions/${actionId}`, { method: "DELETE" });
    setDeletingId(null);
    onChanged();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="field-label text-xs">Actions</p>
        {!adding && (
          <button onClick={() => setAdding(true)} className="text-xs text-gold hover:underline flex items-center gap-1">
            <Plus size={11} /> Add Action
          </button>
        )}
      </div>

      {/* Existing actions */}
      {monster.actions.length > 0 && (
        <div className="space-y-1.5 mb-2">
          {monster.actions.map(a => (
            <div key={a.id} className="px-3 py-2 rounded group" style={{ background: "var(--bg-deep)" }}>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-sm text-gold">{a.name}</span>
                    {a.damageType && <span className="tag text-xs">{a.damageType}</span>}
                    {a.rollFormula && (
                      <span className="font-mono text-xs text-faint flex items-center gap-0.5">
                        <Zap size={9} className="text-yellow-600" />{a.rollFormula}
                      </span>
                    )}
                    {a.damageFormula && (
                      <span className="font-mono text-xs text-red-400">{a.damageFormula}</span>
                    )}
                    {a.range && <span className="font-mono text-xs text-faint ml-auto">{a.range}</span>}
                  </div>
                  {a.description && (
                    <p className="text-xs text-muted italic mt-1 line-clamp-2">{a.description}</p>
                  )}
                </div>
                <button
                  onClick={() => deleteAction(a.id)}
                  disabled={deletingId === a.id}
                  className="p-1 text-faint hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 mt-0.5">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {monster.actions.length === 0 && !adding && (
        <p className="text-xs text-faint italic mb-2">No actions yet. Add one to use in initiative.</p>
      )}

      {/* Add action form */}
      {adding && (
        <form onSubmit={saveAction}
          className="p-3 rounded space-y-2 mt-1"
          style={{ background: "var(--bg-raised)", border: "1px solid var(--border)" }}>
          <p className="field-label text-xs">New Action</p>
          <input className="field-input text-sm" value={row.name}
            onChange={e => setRow({ ...row, name: e.target.value })}
            placeholder="Action name (Bite, Fireball, Frightful Presence...)" required autoFocus />
          <textarea className="field-input text-sm h-14 resize-none" value={row.description}
            onChange={e => setRow({ ...row, description: e.target.value })}
            placeholder="Description — include DC if this is a save (e.g. DC 17 Con save)..." />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="field-label text-xs">To Hit / Roll Formula</label>
              <input className="field-input text-sm font-mono" value={row.rollFormula}
                onChange={e => setRow({ ...row, rollFormula: e.target.value })}
                placeholder="1d20+7" />
            </div>
            <div>
              <label className="field-label text-xs">Damage Formula</label>
              <input className="field-input text-sm font-mono" value={row.damageFormula}
                onChange={e => setRow({ ...row, damageFormula: e.target.value })}
                placeholder="2d6+4" />
            </div>
            <div>
              <label className="field-label text-xs">Damage Type</label>
              <input className="field-input text-sm" value={row.damageType}
                onChange={e => setRow({ ...row, damageType: e.target.value })}
                placeholder="Fire, Piercing, Bludgeoning..." />
            </div>
            <div>
              <label className="field-label text-xs">Range</label>
              <input className="field-input text-sm" value={row.range}
                onChange={e => setRow({ ...row, range: e.target.value })}
                placeholder="5 ft., 30/120 ft., Self (20ft cone)..." />
            </div>
          </div>
          <p className="text-xs text-faint italic">
            Leave To Hit blank for AoE / save-only actions. DC is read from the description automatically in initiative.
          </p>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => { setAdding(false); setRow(blankActionRow()); }}
              className="btn-ghost text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              <Check size={12} /> {saving ? "Saving..." : "Add Action"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ─── Worldsmith Text Parser ───────────────────────────────────────────────────

interface ParsedAction {
  name: string; description: string;
  rollFormula: string | null; damageFormula: string | null;
  damageType: string | null; range: string | null;
  isAction: boolean;
}

interface ParsedMonster {
  name: string; maxHp: number; ac: number;
  stats: Record<string, number>;
  notes: string;
  resistances: string[]; immunities: string[]; vulnerabilities: string[];
  actions: ParsedAction[];
  selected: boolean;
  sourceFile: string;
}

function parseWorldsmithMonster(text: string, sourceFile: string): ParsedMonster | null {
  const lines = text.split("\n").map(l => l.trimEnd());
  if (!lines.length) return null;

  // Line 1: "Name — Size, Type"
  const headerMatch = lines[0].match(/^(.+?)\s+[—–-]+\s+(.+)$/);
  const name = headerMatch ? headerMatch[1].trim() : lines[0].trim();
  if (!name) return null;

  // Token used in {{Name_With_Underscores}}
  const token = name.replace(/\s+/g, "_");

  const STAT_ABBRS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];
  const META_KEYS = new Set([
    "Hit Points", "Armor Class", "Speed", "Saving Throws", "Skills",
    "Damage Resistances", "Damage Immunities", "Condition Immunities",
    "Damage Vulnerabilities", "Senses", "Languages", "Challenge Rating",
    "Experience Points", "Origin", "Alignment",
  ]);
  const ATTACK_SIGNALS = ["Melee Weapon Attack", "Ranged Weapon Attack", "Melee or Ranged"];

  const stats: Record<string, number> = { STR: 10, DEX: 10, CON: 10, INT: 10, WIS: 10, CHA: 10 };
  const kv: Record<string, string> = {};
  const abilities: ParsedAction[] = [];

  let i = 1;
  while (i < lines.length) {
    const line = lines[i];

    // Inline stat line: "DEX: 16 — Dexterity"
    const statMatch = line.match(/^(STR|DEX|CON|INT|WIS|CHA):\s*(\d+)/);
    if (statMatch) {
      stats[statMatch[1]] = parseInt(statMatch[2]);
      i++; continue;
    }

    // Key label line (ends with ":")
    const keyMatch = line.match(/^([A-Za-z][A-Za-z ,'\/()\-]+?):\s*$/);
    if (keyMatch) {
      const key = keyMatch[1].trim();

      // Collect subsequent value lines until next key
      const valLines: string[] = [];
      let j = i + 1;
      while (j < lines.length) {
        const peek = lines[j];
        if (peek.match(/^([A-Za-z][A-Za-z ,'\/()\-]+?):\s*$/)) break;
        if (peek.match(/^(STR|DEX|CON|INT|WIS|CHA):\s*\d+/)) break;
        valLines.push(peek);
        j++;
      }

      // Collapse, replace tokens
      let val = valLines.map(l => l.trim()).filter(Boolean).join(" ");
      val = val.replace(new RegExp("\\{\\{" + token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\}\\}", "g"), name);
      val = val.replace(/\{\{[^}]+\}\}/g, name).trim();

      if (META_KEYS.has(key)) {
        kv[key] = val;
      } else {
        const isAttack = ATTACK_SIGNALS.some(s => val.includes(s));
        let rollFormula: string | null = null;
        let damageFormula: string | null = null;
        let damageType: string | null = null;
        let rangeStr: string | null = null;

        if (isAttack) {
          const hitMatch = val.match(/([+-]\d+)\s+to hit/);
          if (hitMatch) rollFormula = `1d20${hitMatch[1]}`;

          const reachMatch = val.match(/reach\s+([\d/]+ ft\.)/i);
          const rangeMatch = val.match(/range\s+([\d/]+ ft\.)/i);
          if (reachMatch) rangeStr = `reach ${reachMatch[1]}`;
          else if (rangeMatch) rangeStr = `range ${rangeMatch[1]}`;

          const dmgMatch = val.match(/Hit:.*?(\d+)\s*\(([^)]+)\)\s+(\w+)\s+damage/);
          if (dmgMatch) {
            damageFormula = dmgMatch[2].replace(/\s+/g, "");
            damageType = dmgMatch[3].charAt(0).toUpperCase() + dmgMatch[3].slice(1).toLowerCase();
          }
        }

        abilities.push({
          name: key, description: val, isAction: isAttack,
          rollFormula, damageFormula, damageType, range: rangeStr,
        });
      }

      i = j; continue;
    }

    i++;
  }

  const hpRaw = kv["Hit Points"] ?? "0";
  const maxHp = parseInt(hpRaw.match(/\d+/)?.[0] ?? "0") || 1;

  const acRaw = kv["Armor Class"] ?? "10";
  const ac = parseInt(acRaw.match(/\d+/)?.[0] ?? "10") || 10;

  // Parse damage traits into arrays
  const splitDmgTags = (s: string) =>
    s.split(/[;,]/).map(t => t.trim()).filter(Boolean)
      .map(t => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());

  const immunities     = splitDmgTags(kv["Damage Immunities"] ?? "");
  const resistances    = splitDmgTags(kv["Damage Resistances"] ?? "");
  const vulnerabilities = splitDmgTags(kv["Damage Vulnerabilities"] ?? "");

  // Build notes from remaining meta + traits (excluding what we parsed into arrays)
  const notesParts: string[] = [];
  for (const k of ["Speed", "Saving Throws", "Skills",
    "Condition Immunities", "Senses", "Languages", "Challenge Rating", "Origin", "Alignment"]) {
    if (kv[k]) notesParts.push(`${k}: ${kv[k]}`);
  }
  const traits = abilities.filter(a => !a.isAction);
  traits.forEach(t => notesParts.push(`\n${t.name}: ${t.description}`));
  const notes = notesParts.join("\n");

  return {
    name, maxHp, ac, stats, notes,
    resistances, immunities, vulnerabilities,
    actions: abilities.filter(a => a.isAction),
    selected: true,
    sourceFile,
  };
}

// ─── Monster Text Import Panel ────────────────────────────────────────────────

function MonsterTextImportPanel({ campaignId, onClose, onImported }: {
  campaignId: string;
  onClose: () => void;
  onImported: () => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [monsters, setMonsters] = useState<ParsedMonster[]>([]);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [step, setStep] = useState<"drop" | "review">("drop");

  function processFiles(files: FileList | File[]) {
    const arr = Array.from(files).filter(f => f.name.endsWith(".txt") || f.name.endsWith(".md"));
    if (arr.length === 0) { setErrors(["Please drop .txt files exported from Worldsmith."]); return; }

    const names: string[] = [];
    const results: ParsedMonster[] = [];
    const errs: string[] = [];
    let completed = 0;

    arr.forEach(file => {
      names.push(file.name);
      const reader = new FileReader();
      reader.onload = e => {
        const text = (e.target?.result as string) ?? "";
        // Support both single monster per file and multiple separated by blank lines or "---"
        const chunks = text.split(/\n---+\n|\n\n(?=[A-Z][^\n]+[—–-])/).map(c => c.trim()).filter(Boolean);
        chunks.forEach(chunk => {
          const m = parseWorldsmithMonster(chunk, file.name);
          if (m) results.push(m);
          else errs.push(`Could not parse a block in ${file.name}`);
        });

        completed++;
        if (completed === arr.length) {
          if (results.length === 0) {
            setErrors(errs.length ? errs : ["No monsters recognised. Check the file format."]);
            return;
          }
          setErrors(errs);
          setFileNames(names);
          setMonsters(results);
          setStep("review");
        }
      };
      reader.readAsText(file);
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false);
    processFiles(e.dataTransfer.files);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) processFiles(e.target.files);
  }

  function toggleMonster(i: number) {
    setMonsters(prev => prev.map((m, j) => j === i ? { ...m, selected: !m.selected } : m));
  }

  function selectAll(sel: boolean) {
    setMonsters(prev => prev.map(m => ({ ...m, selected: sel })));
  }

  async function doImport() {
    const selected = monsters.filter(m => m.selected);
    if (!selected.length) return;
    setImporting(true);
    const res = await fetch("/api/monsters/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId,
        monsters: selected.map(m => ({
          name: m.name,
          maxHp: m.maxHp,
          notes: m.notes || null,
          stats: m.stats,
          resistances: m.resistances ?? [],
          immunities: m.immunities ?? [],
          vulnerabilities: m.vulnerabilities ?? [],
          actions: m.actions.map(({ isAction: _, ...a }) => a),
        })),
      }),
    });
    const d = await res.json();
    setImporting(false);
    if (!res.ok) { setErrors([d.error ?? "Import failed"]); return; }
    onImported();
  }

  const selectedCount = monsters.filter(m => m.selected).length;

  return (
    <div className="card mb-6" style={{ border: "1px solid rgba(202,138,4,0.3)" }}>
      <div className="card-header flex items-center justify-between">
        <h3 className="font-display tracking-wider text-sm flex items-center gap-2">
          <Upload size={13} className="text-gold" /> Import Monsters from Worldsmith (.txt)
        </h3>
        <button onClick={onClose} className="text-faint hover:text-stone-300"><X size={14} /></button>
      </div>

      <div className="card-body space-y-4">
        {step === "drop" && (
          <>
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className="relative rounded-lg border-2 border-dashed transition-colors text-center py-10 px-6 cursor-pointer"
              style={{
                borderColor: dragOver ? "var(--accent-gold)" : "var(--border)",
                background: dragOver ? "rgba(202,138,4,0.05)" : "var(--bg-deep)",
              }}
            >
              <Upload size={28} className="mx-auto mb-3"
                style={{ color: dragOver ? "var(--accent-gold)" : "var(--text-faint)" }} />
              <p className="text-sm font-display tracking-wider"
                style={{ color: dragOver ? "var(--accent-gold)" : "var(--text-muted)" }}>
                {dragOver ? "Release to parse" : "Drop Worldsmith .txt files here"}
              </p>
              <p className="text-xs text-faint mt-1">
                Drop multiple files at once — each file = one monster
              </p>
              <p className="text-xs text-faint mt-0.5">or click to browse</p>
              <input type="file" accept=".txt,.md" multiple onChange={handleFile}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
            </div>

            {/* Format reference */}
            <div className="rounded px-3 py-2.5 text-xs text-faint space-y-1.5" style={{ background: "var(--bg-raised)" }}>
              <p className="font-mono text-stone-400 mb-1">Expected Worldsmith format:</p>
              <p className="font-mono text-stone-500">Monster Name — Size, Type</p>
              <p className="font-mono text-stone-500">Hit Points:</p>
              <p className="font-mono text-stone-500">149</p>
              <p className="font-mono text-stone-500">STR: 22 — Strength</p>
              <p className="font-mono text-stone-500">Bite:</p>
              <p className="font-mono text-stone-500">Melee Weapon Attack: +10 to hit...</p>
              <p className="mt-2 italic">HP, AC, all 6 stats, attack formulas, and damage types are parsed automatically. Traits go into Notes.</p>
            </div>

            {errors.length > 0 && (
              <div className="space-y-1">
                {errors.map((e, i) => <p key={i} className="text-red-400 text-sm">{e}</p>)}
              </div>
            )}
          </>
        )}

        {step === "review" && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-sm text-muted">
                  <span className="text-gold font-medium">{monsters.length}</span> monster{monsters.length !== 1 ? "s" : ""} from{" "}
                  <span className="text-gold font-medium">{fileNames.length}</span> file{fileNames.length !== 1 ? "s" : ""} ·{" "}
                  <span className="text-gold font-medium">{selectedCount}</span> selected
                </p>
                {fileNames.length <= 6 && (
                  <p className="text-xs text-faint mt-0.5 font-mono">{fileNames.join(", ")}</p>
                )}
              </div>
              <div className="flex gap-3">
                <button onClick={() => selectAll(true)} className="text-xs text-gold hover:underline">All</button>
                <button onClick={() => selectAll(false)} className="text-xs text-faint hover:text-stone-300">None</button>
              </div>
            </div>

            {errors.length > 0 && (
              <div className="space-y-0.5">
                {errors.map((e, i) => (
                  <p key={i} className="text-yellow-500 text-xs flex items-center gap-1">
                    ⚠ {e}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
              {monsters.map((m, i) => (
                <div key={i} onClick={() => toggleMonster(i)} className="flex items-start gap-3 px-3 py-2.5 rounded cursor-pointer transition-colors"
                  style={{
                    background: m.selected ? "rgba(202,138,4,0.07)" : "var(--bg-raised)",
                    border: `1px solid ${m.selected ? "rgba(202,138,4,0.3)" : "var(--border)"}`,
                  }}>
                  {/* Checkbox */}
                  <div className={`mt-0.5 w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border transition-colors ${m.selected ? "border-yellow-600 bg-yellow-600" : "border-stone-600"}`}>
                    {m.selected && <Check size={10} className="text-black" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-sm" style={{ color: "var(--text-primary)" }}>{m.name}</span>
                      <span className="text-red-400 font-mono text-xs">{m.maxHp} HP</span>
                      <span className="text-faint font-mono text-xs">AC {m.ac}</span>
                      {m.actions.length > 0 && (
                        <span className="tag text-xs border-orange-800 text-orange-400">
                          {m.actions.length} action{m.actions.length !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {/* Stat line preview */}
                    <div className="flex gap-2 mt-1 flex-wrap">
                      {["STR","DEX","CON","INT","WIS","CHA"].map(s => {
                        const v = m.stats[s] ?? 10;
                        const mod = Math.floor((v - 10) / 2);
                        return (
                          <span key={s} className="font-mono text-xs text-faint">
                            {s} {v}<span className="text-stone-500">({mod >= 0 ? `+${mod}` : mod})</span>
                          </span>
                        );
                      })}
                    </div>
                    {/* Attack previews */}
                    {m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {m.actions.map((a, j) => (
                          <span key={j} className="font-mono text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--bg-deep)", color: "var(--accent-gold)" }}>
                            {a.name}{a.damageFormula ? ` · ${a.damageFormula}` : ""}{a.damageType ? ` ${a.damageType}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-faint font-mono mt-0.5">{m.sourceFile}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 justify-between pt-1 border-t border-stone-800">
              <button onClick={() => { setStep("drop"); setMonsters([]); setFileNames([]); setErrors([]); }}
                className="btn-ghost text-sm">
                ← Back
              </button>
              <button onClick={doImport} disabled={importing || selectedCount === 0}
                className="btn-primary text-sm">
                {importing ? "Importing..." : `Add ${selectedCount} Monster${selectedCount !== 1 ? "s" : ""} to Bestiary`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
