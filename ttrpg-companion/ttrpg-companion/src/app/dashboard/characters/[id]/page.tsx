// src/app/dashboard/characters/[id]/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { Zap, Plus, Trash2, Check, X, Dices, Package, BookOpen, Shield, Swords, ImagePlus, Pencil, Star, Flame, RotateCcw, Map as MapIcon, Wind, Sparkles } from "lucide-react";
import {
  calcModifier, fmtMod, getProficiencyBonus,
  calcSkillBonus, SKILLS_BY_STAT, STAT_NAMES,
  STAT_ABBR, SPELL_SLOT_LABELS, STAT_DERIVED_INFO
} from "@/lib/dnd-skills";
import type { DiceRollResult } from "@/types";
import ReactMarkdown from "react-markdown";

interface Attribute { id: string; name: string; value: number; modifier: number | null; modifierOverride: boolean; sortOrder: number; }
interface Resource { id: string; name: string; currentValue: number; maxValue: number; sortOrder: number; }
interface SpellSlot { id: string; level: number; total: number; used: number; }
interface SkillProf { id: string; skillName: string; proficiency: "NONE" | "PROFICIENT" | "EXPERTISE"; }
interface ItemSpell { id: string; name: string; description: string | null; damageFormula: string | null; damageType: string | null; saveType: string | null; saveAttribute: string | null; chargesRequired: number; usesPerDay: number | null; usesUsed: number; sortOrder: number; }
interface StatBonus { stat: string; bonus: number; }
interface InventoryItem { id: string; name: string; description: string | null; quantity: number; weight: number | null; equipped: boolean; imageUrl: string | null; tier: string | null; charges: number | null; maxCharges: number | null; rechargeRule: string | null; statBonuses: StatBonus[] | null; questId: string | null; quest: { id: string; name: string } | null; sortOrder: number; actions: Action[]; itemSpells: ItemSpell[]; }
interface Action { id: string; name: string; description: string | null; rollFormula: string | null; damageFormula: string | null; damageType: string | null; range: string | null; resourceCost: string | null; tags: string[]; sortOrder: number; inventoryItemId: string | null; spellSlotLevel: number | null; proficiency: "NONE" | "PROFICIENT"; actionType: "ACTION" | "BONUS_ACTION" | "REACTION"; }
interface ClassAbility { id: string; name: string; description: string | null; uses: number | null; maxUses: number | null; recharge: string | null; sortOrder: number; }
interface Spell {
  id: string; name: string; spellLevel: number; school: string | null;
  castingTime: string | null; duration: string | null; range: string | null;
  description: string | null; damageFormula: string | null; damageType: string | null;
  upcastFormula: string | null; saveType: string | null; saveAttribute: string | null;
  concentration: boolean; ritual: boolean; aoe: boolean; aoeShape: string | null;
  verbal: boolean; somatic: boolean; material: boolean; materialDesc: string | null;
  sortOrder: number;
}
interface Character {
  id: string; name: string; archetype: string | null; background: string | null; notes: string | null;
  portraitUrl: string | null;
  level: number; proficiencyBonus: number | null; spellcastingAbility: string | null;
  spellAttackBonus: number | null; spellSaveDC: number | null; campaignId: string;
  baseSpeed: number | null; inspiration: boolean;
  resistances: string[]; immunities: string[]; vulnerabilities: string[];
  attributes: Attribute[]; resources: Resource[]; spellSlots: SpellSlot[];
  actions: Action[]; skillProfs: SkillProf[]; inventoryItems: InventoryItem[]; classAbilities: ClassAbility[]; spells: Spell[];
}

function getAttrMod(attrs: Attribute[], name: string): number {
  const nameLower = name.toLowerCase();
  const abbr = STAT_ABBR[name]?.toLowerCase();
  const a = attrs.find(x =>
    x.name.toLowerCase() === nameLower ||
    (abbr !== undefined && x.name.toLowerCase() === abbr)
  );
  if (!a) return 0;
  if (a.modifierOverride && a.modifier !== null) return a.modifier;
  return calcModifier(a.value);
}

/** Build a token→modifier map from character attributes for display use */
function buildDisplayAttrMap(attrs: Attribute[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of attrs) {
    const mod = (a.modifierOverride && a.modifier !== null) ? a.modifier : calcModifier(a.value);
    const upper = a.name.toUpperCase();
    map[upper] = mod;
    const abbr = STAT_ABBR[a.name];
    if (abbr) map[abbr] = mod;
    // Also store first 3 letters as fallback
    if (a.name.length >= 3) map[a.name.slice(0, 3).toUpperCase()] = mod;
  }
  return map;
}

/** Substitute stat tokens in a formula for display: "1d8+STR" → "1d8+3" */
function resolveForDisplay(formula: string, attrMap: Record<string, number>): string {
  if (!formula) return formula;
  return formula.replace(/([A-Z]{2,})/g, (match) => {
    if (attrMap[match] !== undefined) {
      const v = attrMap[match];
      return v >= 0 ? String(v) : `(${v})`;
    }
    return match;
  });
}

type TabId = "stats" | "abilities" | "spells" | "actions" | "inventory" | "notes";

export default function CharacterPage() {
  const { id } = useParams<{ id: string }>();
  const [character, setCharacter] = useState<Character | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("stats");
  const [lastRoll, setLastRoll] = useState<{ result: DiceRollResult; label: string } | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const [campaignQuests, setCampaignQuests] = useState<{ id: string; name: string }[]>([]);

  const fetchCharacter = useCallback(async () => {
    const res = await fetch(`/api/characters/${id}`);
    const data = await res.json();
    if (res.ok) {
      const char = data.data;
      char.skillProfs     = char.skillProfs     ?? [];
      char.spellSlots     = char.spellSlots     ?? [];
      char.inventoryItems = char.inventoryItems ?? [];
      char.actions        = char.actions        ?? [];
      char.resources      = char.resources      ?? [];
      char.attributes     = char.attributes     ?? [];
      setCharacter(char);
      // Fetch campaign quests for quest linking
      if (char.campaignId) {
        fetch(`/api/quests?campaignId=${char.campaignId}`)
          .then(r => r.json())
          .then(d => setCampaignQuests((d.data ?? []).map((q: { id: string; name: string }) => ({ id: q.id, name: q.name }))));
      }
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchCharacter(); }, [fetchCharacter]);

  async function rollAction(action: Action, formula: string) {
    if (!formula || !character) return;
    setRolling(action.id || action.name);
    const res = await fetch("/api/dice/roll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        formula,
        characterId: id,
        ...(action.id ? { actionId: action.id } : {}),
        campaignId: character.campaignId,
        damageType: action.damageType,
      }),
    });
    setRolling(null);
    if (res.ok) {
      const data = await res.json();
      setLastRoll({ result: data.data.roll, label: action.name });
    }
  }

  if (loading) return <div className="text-muted text-center py-16 italic">Loading character...</div>;
  if (!character) return <div className="text-red-400 text-center py-16">Character not found.</div>;

  const profBonus = character.proficiencyBonus ?? getProficiencyBonus(character.level);
  const spellAbilityMod = character.spellcastingAbility
    ? getAttrMod(character.attributes, character.spellcastingAbility === "INT" ? "Intelligence" : character.spellcastingAbility === "WIS" ? "Wisdom" : "Charisma")
    : null;
  const spellAttack = character.spellAttackBonus ?? (spellAbilityMod !== null ? profBonus + spellAbilityMod : null);
  const spellSave = character.spellSaveDC ?? (spellAbilityMod !== null ? 8 + profBonus + spellAbilityMod : null);

  // Compute stat bonuses from equipped items
  const equippedBonuses: Record<string, { total: number; sources: { item: string; bonus: number }[] }> = {};
  for (const item of character.inventoryItems) {
    if (!item.equipped || !item.statBonuses) continue;
    for (const sb of item.statBonuses) {
      const key = sb.stat;
      if (!equippedBonuses[key]) equippedBonuses[key] = { total: 0, sources: [] };
      equippedBonuses[key].total += sb.bonus;
      equippedBonuses[key].sources.push({ item: item.name, bonus: sb.bonus });
    }
  }
  const getEquippedBonus = (stat: string) => equippedBonuses[stat] ?? null;
  const baseSpeed = character.baseSpeed ?? 30;
  const speedBonus = getEquippedBonus("Speed");
  const totalSpeed = baseSpeed + (speedBonus?.total ?? 0);
  const spellSaveDCBonus = getEquippedBonus("Spell Save DC");
  const effectiveSpellSave = spellSave !== null ? spellSave + (spellSaveDCBonus?.total ?? 0) : null;
  const spellAttackBonus = getEquippedBonus("Spell Attack");
  const effectiveSpellAttack = spellAttack !== null ? spellAttack + (spellAttackBonus?.total ?? 0) : null;

  const tabs = [
    { id: "stats" as TabId,      label: "Stats & Skills", icon: <Shield size={13} /> },
    { id: "abilities" as TabId,  label: "Abilities",  icon: <Star size={13} /> },
    { id: "spells" as TabId,     label: "Spells",     icon: <span className="text-xs">✦</span> },
    { id: "actions" as TabId,    label: "Actions",    icon: <Swords size={13} /> },
    { id: "inventory" as TabId,  label: "Inventory",  icon: <Package size={13} /> },
    { id: "notes" as TabId,      label: "Notes",      icon: <BookOpen size={13} /> },
  ];

  return (
    <div className="max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-5 gap-4">
        <div className="flex items-center gap-4">
          <PortraitEditor character={character} onSaved={fetchCharacter} />
          <div>
            <h1 className="text-2xl sm:text-4xl font-display text-gold tracking-wider">{character.name}</h1>
            <p className="text-muted italic mt-1">
              {[character.archetype, character.background].filter(Boolean).join(" · ")}
              <span className="ml-2 text-faint font-mono text-xs">Level {character.level}</span>
            </p>
          </div>
        </div>
        {lastRoll && (
          <div className="roll-result text-center min-w-28 animate-fade-up">
            <p className="text-xs font-display text-muted tracking-wider mb-1 truncate">{lastRoll.label}</p>
            <div className="roll-total text-3xl">{lastRoll.result.total}</div>
            <div className="flex flex-wrap justify-center gap-1 mt-1">
              {lastRoll.result.rolls.map((die, i) => (
                <span key={i} className={die.dropped ? "die-badge opacity-30" : die.value === die.sides ? "die-badge die-badge-max" : die.value === 1 ? "die-badge die-badge-min" : "die-badge"}>{die.value}</span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Derived stats bar */}
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <div className="card px-4 py-2 flex items-center gap-2">
          <span className="field-label mb-0">Prof Bonus</span>
          <span className="font-display text-gold text-lg">{fmtMod(profBonus)}</span>
        </div>

        {/* Speed */}
        <div className="card px-4 py-2 flex items-center gap-2 relative group/speed">
          <Wind size={13} className="text-blue-400" />
          <span className="field-label mb-0">Speed</span>
          <span className="font-display text-gold text-lg">{totalSpeed} ft</span>
          {speedBonus && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/speed:block z-20 min-w-max">
              <div className="card px-3 py-2 text-xs space-y-1 shadow-xl">
                <p className="text-faint font-mono">Base: {baseSpeed} ft</p>
                {speedBonus.sources.map((s, i) => (
                  <p key={i} className="text-green-400 font-mono">{s.item}: +{s.bonus} ft</p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Inspiration toggle */}
        <button
          onClick={async () => {
            await fetch(`/api/characters/${character.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ inspiration: !character.inspiration }),
            });
            fetchCharacter();
          }}
          className={`card px-4 py-2 flex items-center gap-2 transition-colors ${character.inspiration ? "border-yellow-500/60" : "opacity-60 hover:opacity-100"}`}
          title={character.inspiration ? "Inspired! Click to remove" : "Click to grant inspiration"}
        >
          <Sparkles size={13} className={character.inspiration ? "text-yellow-400" : "text-faint"} />
          <span className="field-label mb-0">Inspiration</span>
          <span className={`font-display text-lg ${character.inspiration ? "text-yellow-400" : "text-faint"}`}>
            {character.inspiration ? "✦" : "—"}
          </span>
        </button>

        {effectiveSpellAttack !== null && (
          <div className="card px-4 py-2 flex items-center gap-2 relative group/satk">
            <span className="field-label mb-0">Spell Attack</span>
            <span className="font-display text-gold text-lg">{fmtMod(effectiveSpellAttack)}</span>
            {spellAttackBonus && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/satk:block z-20 min-w-max">
                <div className="card px-3 py-2 text-xs space-y-1 shadow-xl">
                  <p className="text-faint font-mono">Base: {fmtMod(spellAttack!)}</p>
                  {spellAttackBonus.sources.map((s, i) => (
                    <p key={i} className="text-green-400 font-mono">{s.item}: +{s.bonus}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {effectiveSpellSave !== null && (
          <div className="card px-4 py-2 flex items-center gap-2 relative group/sdc">
            <span className="field-label mb-0">Spell Save DC</span>
            <span className="font-display text-gold text-lg">{effectiveSpellSave}</span>
            {spellSaveDCBonus && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/sdc:block z-20 min-w-max">
                <div className="card px-3 py-2 text-xs space-y-1 shadow-xl">
                  <p className="text-faint font-mono">Base: {spellSave}</p>
                  {spellSaveDCBonus.sources.map((s, i) => (
                    <p key={i} className="text-green-400 font-mono">{s.item}: +{s.bonus}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <DerivedStatsEditor character={character} onSaved={fetchCharacter} />
      </div>

      <ResourcesPanel character={character} onSaved={fetchCharacter} />

      <DamageTraitsPanel character={character} onSaved={fetchCharacter} />

      <div className="flex gap-0.5 mb-5 border-b border-stone-800 overflow-x-auto">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-display tracking-wider whitespace-nowrap transition-colors border-b-2 -mb-px ${activeTab === tab.id ? "border-gold text-gold" : "border-transparent text-muted hover:text-stone-300"}`}>
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {activeTab === "stats"     && <StatsTab character={character} profBonus={profBonus} onSaved={fetchCharacter} />}
      {activeTab === "abilities"  && <AbilitiesTab character={character} onSaved={fetchCharacter} />}
      {activeTab === "spells"    && <SpellsTab character={character} spellAttack={effectiveSpellAttack} spellSave={effectiveSpellSave} profBonus={profBonus} onRoll={rollAction} rolling={rolling} onSaved={fetchCharacter} />}
      {activeTab === "actions"   && <ActionsTab character={character} rolling={rolling} onRoll={rollAction} profBonus={profBonus} onSaved={fetchCharacter} attrMap={buildDisplayAttrMap(character.attributes)} />}
      {activeTab === "inventory" && <InventoryTab character={character} quests={campaignQuests} onRoll={rollAction} onSaved={fetchCharacter} />}
      {activeTab === "notes"     && <NotesTab character={character} onSaved={fetchCharacter} />}
    </div>
  );
}

function PortraitEditor({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(character.portraitUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [imgError, setImgError] = useState(false);

  async function save() {
    setSaving(true);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portraitUrl: url || null }),
    });
    setSaving(false);
    setEditing(false);
    onSaved();
  }

  return (
    <div className="relative flex-shrink-0 group">
      {/* Portrait circle */}
      <div className="w-16 h-16 rounded-full overflow-hidden flex items-center justify-center cursor-pointer"
        style={{ background: "var(--bg-deep)", border: "2px solid var(--border)" }}
        onClick={() => setEditing(true)}
        title="Set portrait image URL">
        {character.portraitUrl && !imgError
          ? <img src={character.portraitUrl} alt={character.name} className="w-full h-full object-cover"
              onError={() => setImgError(true)} />
          : <span className="font-display text-2xl text-gold select-none">{character.name[0]}</span>
        }
        {/* Hover overlay */}
        <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <ImagePlus size={16} className="text-white" />
        </div>
      </div>

      {/* URL edit modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm">
            <div className="card-header"><h3 className="font-display tracking-wider text-sm">Portrait Image</h3></div>
            <div className="card-body space-y-4">
              {/* Preview */}
              {url && (
                <div className="flex justify-center">
                  <div className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center"
                    style={{ border: "2px solid var(--border)", background: "var(--bg-deep)" }}>
                    <img src={url} alt="Preview" className="w-full h-full object-cover"
                      onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  </div>
                </div>
              )}
              <div>
                <label className="field-label">Image URL</label>
                <input className="field-input font-mono text-sm" value={url}
                  onChange={e => { setUrl(e.target.value); setImgError(false); }}
                  placeholder="https://example.com/portrait.jpg" />
                <p className="text-xs text-faint mt-1 italic">Paste any direct image URL. Leave blank to remove.</p>
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setEditing(false)} className="btn-ghost text-sm">Cancel</button>
                <button onClick={save} disabled={saving} className="btn-primary text-sm">
                  <Check size={13} /> {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DerivedStatsEditor({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    level: character.level,
    spellcastingAbility: character.spellcastingAbility ?? "",
    proficiencyBonus: character.proficiencyBonus?.toString() ?? "",
    spellAttackBonus: character.spellAttackBonus?.toString() ?? "",
    spellSaveDC: character.spellSaveDC?.toString() ?? "",
    baseSpeed: character.baseSpeed?.toString() ?? "30",
  });

  async function save() {
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: form.level,
        spellcastingAbility: form.spellcastingAbility || null,
        proficiencyBonus: form.proficiencyBonus !== "" ? Number(form.proficiencyBonus) : null,
        spellAttackBonus: form.spellAttackBonus !== "" ? Number(form.spellAttackBonus) : null,
        spellSaveDC: form.spellSaveDC !== "" ? Number(form.spellSaveDC) : null,
        baseSpeed: form.baseSpeed !== "" ? Number(form.baseSpeed) : 30,
      }),
    });
    setOpen(false);
    onSaved();
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-ghost px-3 py-1.5 text-xs">⚙ Edit Derived</button>
      {open && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm">
            <div className="card-header"><h3 className="font-display tracking-wider">Derived Stats</h3></div>
            <div className="card-body space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="field-label">Level</label>
                  <input type="number" min={1} max={20} className="field-input" value={form.level} onChange={e => setForm({ ...form, level: parseInt(e.target.value) || 1 })} />
                </div>
                <div>
                  <label className="field-label">Prof Bonus (blank=auto)</label>
                  <input type="number" className="field-input" value={form.proficiencyBonus} onChange={e => setForm({ ...form, proficiencyBonus: e.target.value })} placeholder="Auto" />
                </div>
              </div>
              <div>
                <label className="field-label">Spellcasting Ability</label>
                <select className="field-input" value={form.spellcastingAbility} onChange={e => setForm({ ...form, spellcastingAbility: e.target.value })}>
                  <option value="">None</option>
                  <option value="INT">Intelligence</option>
                  <option value="WIS">Wisdom</option>
                  <option value="CHA">Charisma</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="field-label">Spell Attack (blank=auto)</label>
                  <input type="number" className="field-input" value={form.spellAttackBonus} onChange={e => setForm({ ...form, spellAttackBonus: e.target.value })} placeholder="Auto" />
                </div>
                <div>
                  <label className="field-label">Save DC (blank=auto)</label>
                  <input type="number" className="field-input" value={form.spellSaveDC} onChange={e => setForm({ ...form, spellSaveDC: e.target.value })} placeholder="Auto" />
                </div>
                <div>
                  <label className="field-label">Base Speed (ft)</label>
                  <input type="number" min={0} step={5} className="field-input" value={form.baseSpeed} onChange={e => setForm({ ...form, baseSpeed: e.target.value })} placeholder="30" />
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button onClick={() => setOpen(false)} className="btn-ghost text-sm">Cancel</button>
                <button onClick={save} className="btn-primary text-sm"><Check size={13} /> Save</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Damage Traits Panel ──────────────────────────────────────────────────────

const TRAIT_TYPES = [
  { key: "immunities",      label: "Immune",      color: "#4ade80", symbol: "✦" },
  { key: "resistances",     label: "Resistant",   color: "#60a5fa", symbol: "◈" },
  { key: "vulnerabilities", label: "Vulnerable",  color: "#f87171", symbol: "⚡" },
] as const;
type TraitKey = typeof TRAIT_TYPES[number]["key"];

function DamageTraitsPanel({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [traits, setTraits] = useState<Record<TraitKey, string[]>>({
    immunities:      character.immunities ?? [],
    resistances:     character.resistances ?? [],
    vulnerabilities: character.vulnerabilities ?? [],
  });
  const [inputs, setInputs] = useState<Record<TraitKey, string>>({ immunities: "", resistances: "", vulnerabilities: "" });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasAny = TRAIT_TYPES.some(t => traits[t.key].length > 0);

  async function save(next: Record<TraitKey, string[]>) {
    setSaving(true);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    setSaving(false);
    onSaved();
  }

  function addTag(key: TraitKey) {
    const val = inputs[key].trim();
    if (!val || traits[key].map(t => t.toLowerCase()).includes(val.toLowerCase())) {
      setInputs(prev => ({ ...prev, [key]: "" }));
      return;
    }
    const next = { ...traits, [key]: [...traits[key], val] };
    setTraits(next);
    setInputs(prev => ({ ...prev, [key]: "" }));
    save(next);
  }

  function removeTag(key: TraitKey, tag: string) {
    const next = { ...traits, [key]: traits[key].filter(t => t !== tag) };
    setTraits(next);
    save(next);
  }

  return (
    <div className="mb-5 rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
      {/* ── Summary row (always visible) ── */}
      <div className="flex items-center gap-3 px-4 py-2.5 flex-wrap" style={{ background: "var(--bg-raised)" }}>
        <span className="text-xs font-mono uppercase tracking-widest text-faint flex-shrink-0">Damage Traits</span>

        {/* Chips summary */}
        <div className="flex flex-wrap gap-1.5 flex-1">
          {!hasAny && <span className="text-[11px] text-faint italic">None set</span>}
          {TRAIT_TYPES.map(({ key, color, symbol }) =>
            traits[key].map(tag => (
              <span key={`${key}-${tag}`} className="text-[11px] px-2 py-0.5 rounded-full font-medium border"
                style={{ color, borderColor: color + "50", background: color + "15" }}>
                {symbol} {tag}
              </span>
            ))
          )}
        </div>

        {/* Toggle */}
        <button onClick={() => setOpen(o => !o)}
          className="flex items-center gap-1 text-xs px-2.5 py-1 rounded border transition-colors flex-shrink-0"
          style={open
            ? { color: "var(--text-gold)", borderColor: "rgba(212,168,58,0.4)", background: "rgba(212,168,58,0.08)" }
            : { color: "var(--text-faint)", borderColor: "var(--border)" }}>
          {open ? <><X size={11} /> Close</> : <><Plus size={11} /> Edit</>}
        </button>
      </div>

      {/* ── Edit panel (collapsible) ── */}
      {open && (
        <div className="px-4 py-4 border-t grid grid-cols-1 sm:grid-cols-3 gap-4" style={{ borderColor: "var(--border)", background: "var(--bg-deep)" }}>
          {saving && <div className="col-span-3 text-[10px] text-faint italic -mb-2">Saving…</div>}
          {TRAIT_TYPES.map(({ key, label, color, symbol }) => (
            <div key={key}>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="text-[11px] font-mono uppercase tracking-widest font-semibold" style={{ color }}>{symbol} {label}</span>
              </div>
              {/* Existing tags with remove */}
              <div className="flex flex-wrap gap-1.5 mb-2 min-h-5">
                {traits[key].map(tag => (
                  <span key={tag} className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium border"
                    style={{ color, borderColor: color + "50", background: color + "15" }}>
                    {tag}
                    <button onClick={() => removeTag(key, tag)} className="hover:opacity-60 transition-opacity leading-none ml-0.5">×</button>
                  </span>
                ))}
                {traits[key].length === 0 && <span className="text-[11px] text-faint italic">None</span>}
              </div>
              {/* Add input */}
              <div className="flex gap-1">
                <input className="field-input text-xs py-1 flex-1 min-w-0"
                  placeholder={`Add ${label.toLowerCase()}…`}
                  value={inputs[key]}
                  onChange={e => setInputs(prev => ({ ...prev, [key]: e.target.value }))}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addTag(key); } }} />
                <button onClick={() => addTag(key)}
                  className="px-2.5 py-1 rounded text-xs font-bold transition-colors"
                  style={{ background: color + "20", color, border: `1px solid ${color}40` }}>+</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Resources Panel ──────────────────────────────────────────────────────────

function ResourcesPanel({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [editing, setEditing] = useState<Record<string, { current: number; max: number }>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [newRes, setNewRes] = useState({ name: "", current: 0, max: 0 });

  async function saveResource(r: Resource) {
    const vals = editing[r.id] ?? { current: r.currentValue, max: r.maxValue };
    const updated = character.resources.map(res => ({
      name: res.name,
      currentValue: res.id === r.id ? vals.current : res.currentValue,
      maxValue: res.id === r.id ? vals.max : res.maxValue,
      sortOrder: res.sortOrder,
    }));
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resources: updated }),
    });
    setEditing(prev => { const n = { ...prev }; delete n[r.id]; return n; });
    onSaved();
  }

  async function addResource(e: React.FormEvent) {
    e.preventDefault();
    const updated = [
      ...character.resources.map(r => ({ name: r.name, currentValue: r.currentValue, maxValue: r.maxValue, sortOrder: r.sortOrder })),
      { name: newRes.name, currentValue: newRes.current, maxValue: newRes.max, sortOrder: character.resources.length },
    ];
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resources: updated }),
    });
    setShowAdd(false);
    setNewRes({ name: "", current: 0, max: 0 });
    onSaved();
  }

  return (
    <div className="flex flex-wrap gap-3 mb-5">
      {character.resources.map(r => {
        const isEditing = r.id in editing;
        const vals = editing[r.id] ?? { current: r.currentValue, max: r.maxValue };
        const hasMax = vals.max > 0;
        const pct = hasMax ? Math.min(100, (vals.current / vals.max) * 100) : 0;
        return (
          <div key={r.id} className="card px-4 py-3 min-w-36">
            <p className="field-label mb-1">{r.name}</p>
            <div className="flex items-center gap-1.5">
              {isEditing ? (
                <>
                  <input type="number" className="field-input w-14 py-0.5 text-center font-mono text-sm" value={vals.current}
                    onChange={e => setEditing(prev => ({ ...prev, [r.id]: { ...prev[r.id], current: parseInt(e.target.value) || 0 } }))} />
                  <span className="text-muted">/</span>
                  <input type="number" className="field-input w-14 py-0.5 text-center font-mono text-sm" value={vals.max}
                    onChange={e => setEditing(prev => ({ ...prev, [r.id]: { ...prev[r.id], max: parseInt(e.target.value) || 0 } }))} />
                  <button onClick={() => saveResource(r)} className="text-green-400 hover:text-green-300 ml-1"><Check size={13} /></button>
                  <button onClick={() => setEditing(prev => { const n = { ...prev }; delete n[r.id]; return n; })} className="text-muted hover:text-red-400"><X size={13} /></button>
                </>
              ) : (
                <button onClick={() => setEditing(prev => ({ ...prev, [r.id]: { current: r.currentValue, max: r.maxValue } }))} className="flex items-center gap-1 hover:opacity-80">
                  <span className="font-display text-2xl text-gold">{r.currentValue}</span>
                  {hasMax && <span className="text-muted text-sm">/{r.maxValue}</span>}
                </button>
              )}
            </div>
            {hasMax && (
              <div className="resource-bar-track mt-2">
                <div className="resource-bar-fill" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        );
      })}
      {showAdd ? (
        <form onSubmit={addResource} className="card px-4 py-3 flex items-end gap-2 flex-wrap">
          <div>
            <label className="field-label">Name</label>
            <input className="field-input w-28 text-sm py-1" value={newRes.name} onChange={e => setNewRes({ ...newRes, name: e.target.value })} placeholder="Rage" required />
          </div>
          <div>
            <label className="field-label">Cur / Max</label>
            <div className="flex gap-1 items-center">
              <input type="number" className="field-input w-12 text-sm py-1 text-center" value={newRes.current} onChange={e => setNewRes({ ...newRes, current: parseInt(e.target.value) || 0 })} />
              <span className="text-muted self-center">/</span>
              <input type="number" className="field-input w-12 text-sm py-1 text-center" value={newRes.max} onChange={e => setNewRes({ ...newRes, max: parseInt(e.target.value) || 0 })} placeholder="0 = no max" />
            </div>
            <p className="text-[10px] text-faint mt-0.5">Leave max at 0 to hide it</p>
          </div>
          <button type="submit" className="btn-primary px-2 py-1 text-xs mb-0.5"><Check size={12} /></button>
          <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost px-2 py-1 text-xs mb-0.5"><X size={12} /></button>
        </form>
      ) : (
        <button onClick={() => setShowAdd(true)} className="card px-4 py-3 border-dashed hover:border-stone-500 flex items-center gap-2 text-muted hover:text-stone-300 text-sm transition-colors">
          <Plus size={14} /> Add Resource
        </button>
      )}
    </div>
  );
}

function StatsTab({ character, profBonus, onSaved }: { character: Character; profBonus: number; onSaved: () => void }) {
  // ── Attribute edits (value + modifier override) ─────────────────────────────
  const [attrEdits, setAttrEdits] = useState<Record<string, { value: number; modifier: number | null; modifierOverride: boolean }>>({});
  const [saving, setSaving] = useState(false);
  const [savingSkill, setSavingSkill] = useState<string | null>(null);

  // ── Saving throw overrides (stored locally, saved per-change like skills) ──
  // Format: "Save: Strength" as skillName in skillProfs
  const SAVE_KEY = (statName: string) => `Save: ${statName}`;

  function getSaveProf(statName: string): "NONE" | "PROFICIENT" {
    const p = character.skillProfs.find(s => s.skillName === SAVE_KEY(statName))?.proficiency;
    return (p === "PROFICIENT" || p === "EXPERTISE") ? "PROFICIENT" : "NONE";
  }

  // Per-stat saving throw override (manual number, stored in a local map)
  const [saveOverrides, setSaveOverrides] = useState<Record<string, { value: number; active: boolean }>>({});

  function getSaveBonus(statName: string, attrMod: number): number {
    const ov = saveOverrides[statName];
    if (ov?.active) return ov.value;
    const prof = getSaveProf(statName);
    return attrMod + (prof === "PROFICIENT" ? profBonus : 0);
  }

  async function cycleSaveProf(statName: string) {
    const current = getSaveProf(statName);
    const next = current === "NONE" ? "PROFICIENT" : "NONE";
    setSavingSkill(SAVE_KEY(statName));
    await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, skillName: SAVE_KEY(statName), proficiency: next }),
    });
    setSavingSkill(null);
    onSaved();
  }

  // ── Skill profs ──────────────────────────────────────────────────────────────
  function getSkillProf(skillName: string): "NONE" | "PROFICIENT" | "EXPERTISE" {
    return character.skillProfs.find(s => s.skillName === skillName)?.proficiency ?? "NONE";
  }

  async function cycleSkillProf(skillName: string) {
    const current = getSkillProf(skillName);
    const next: Record<string, "NONE" | "PROFICIENT" | "EXPERTISE"> = { NONE: "PROFICIENT", PROFICIENT: "EXPERTISE", EXPERTISE: "NONE" };
    setSavingSkill(skillName);
    await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, skillName, proficiency: next[current] }),
    });
    setSavingSkill(null);
    onSaved();
  }

  // ── Attribute helpers ────────────────────────────────────────────────────────
  function getVal(attr: Attribute) {
    return attrEdits[attr.id] ?? { value: attr.value, modifier: attr.modifier, modifierOverride: attr.modifierOverride };
  }

  function getDisplayMod(attr: Attribute): number {
    const e = getVal(attr);
    if (e.modifierOverride && e.modifier !== null) return e.modifier;
    return calcModifier(e.value);
  }

  function onValueChange(attr: Attribute, newValue: number) {
    setAttrEdits(prev => ({ ...prev, [attr.id]: { value: newValue, modifier: getVal(attr).modifier, modifierOverride: getVal(attr).modifierOverride } }));
  }

  function onModifierChange(attr: Attribute, newMod: number) {
    setAttrEdits(prev => ({ ...prev, [attr.id]: { ...getVal(attr), modifier: newMod, modifierOverride: true } }));
  }

  function resetModifier(attr: Attribute) {
    setAttrEdits(prev => ({ ...prev, [attr.id]: { ...getVal(attr), modifier: null, modifierOverride: false } }));
  }

  async function saveStats() {
    setSaving(true);
    const updated = character.attributes.map(a => {
      const e = attrEdits[a.id];
      return { name: a.name, value: e?.value ?? a.value, modifier: e?.modifier ?? a.modifier, modifierOverride: e?.modifierOverride ?? a.modifierOverride, sortOrder: a.sortOrder };
    });
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attributes: updated }),
    });
    setSaving(false);
    setAttrEdits({});
    onSaved();
  }

  const hasEdits = Object.keys(attrEdits).length > 0;

  // ── Render ───────────────────────────────────────────────────────────────────
  // Use D&D stat order; fall back to whatever attributes exist
  const dndOrder = ["Strength", "Dexterity", "Constitution", "Intelligence", "Wisdom", "Charisma"];
  const sortedAttrs = [...character.attributes].sort((a, b) => {
    const ai = dndOrder.indexOf(a.name);
    const bi = dndOrder.indexOf(b.name);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.sortOrder - b.sortOrder;
  });

  return (
    <div className="max-w-4xl">
      {/* ── Ability Score Cards ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-6">
        {sortedAttrs.map(attr => {
          const displayMod = getDisplayMod(attr);
          const isOverride = getVal(attr).modifierOverride;
          const abbr = (STAT_ABBR[attr.name] ?? attr.name.slice(0, 3)).toUpperCase();

          return (
            <div key={attr.id} className="flex flex-col items-center rounded-lg p-3 text-center"
              style={{ background: "var(--bg-raised)", border: "1px solid var(--border)" }}>
              {/* Abbr */}
              <span className="stat-name text-xs font-mono tracking-widest text-faint mb-1">{abbr}</span>
              {/* Score */}
              <input
                type="number"
                className="w-14 text-center bg-transparent border-0 focus:outline-none focus:ring-1 focus:ring-yellow-500/60 rounded font-display text-3xl font-bold text-stone-100 leading-none"
                value={getVal(attr).value}
                onChange={e => onValueChange(attr, parseInt(e.target.value) || 0)}
              />
              {/* Divider */}
              <div className="w-8 border-t border-stone-600 my-1.5" />
              {/* Modifier */}
              <div className="flex items-center gap-1">
                {isOverride ? (
                  <>
                    <input
                      type="number"
                      className="w-10 text-center bg-transparent border-b border-yellow-600 focus:outline-none text-sm font-mono font-bold"
                      style={{ color: "var(--accent-gold)" }}
                      value={getVal(attr).modifier ?? displayMod}
                      onChange={e => onModifierChange(attr, parseInt(e.target.value) || 0)}
                    />
                    <button onClick={() => resetModifier(attr)} title="Reset to auto" className="text-faint hover:text-red-400 text-xs leading-none">↺</button>
                  </>
                ) : (
                  <button
                    onClick={() => onModifierChange(attr, displayMod)}
                    className="text-base font-mono font-bold hover:text-amber-400 transition-colors"
                    style={{ color: "var(--accent-gold)" }}
                    title="Click to override modifier"
                  >
                    {fmtMod(displayMod)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hasEdits && (
        <div className="flex justify-end gap-2 mb-5">
          <button onClick={() => setAttrEdits({})} className="btn-ghost text-sm">Discard</button>
          <button onClick={saveStats} disabled={saving} className="btn-primary text-sm">
            <Check size={13} /> {saving ? "Saving..." : "Save Stats"}
          </button>
        </div>
      )}

      {/* ── Per-stat: Saving Throw + Skills ─────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sortedAttrs.map(attr => {
          const abbr = (STAT_ABBR[attr.name] ?? attr.name.slice(0, 3)).toUpperCase();
          const attrMod = getDisplayMod(attr);
          const skills = SKILLS_BY_STAT[attr.name] ?? [];
          const saveProf = getSaveProf(attr.name);
          const saveBonus = getSaveBonus(attr.name, attrMod);
          const saveOv = saveOverrides[attr.name];

          return (
            <div key={attr.id} className="card overflow-hidden">
              {/* Header: stat name + modifier */}
              <div className="card-header flex items-center justify-between py-2.5">
                <h3 className="font-display tracking-wider text-sm text-gold">
                  {attr.name} <span className="text-faint font-mono text-xs">({abbr})</span>
                </h3>
                <span className="font-mono text-sm font-bold" style={{ color: "var(--accent-gold)" }}>
                  {fmtMod(attrMod)}
                </span>
              </div>

              <div className="divide-y divide-stone-800">
                {/* ── Saving Throw row ─────────────────────────────────────────── */}
                <div className="px-4 py-2.5 flex items-center justify-between"
                  style={{ background: "rgba(212,168,58,0.04)" }}>
                  <div className="flex items-center gap-2.5">
                    {/* Prof pip (only None/Proficient for saves) */}
                    <button
                      onClick={() => cycleSaveProf(attr.name)}
                      disabled={savingSkill === SAVE_KEY(attr.name)}
                      title="Toggle saving throw proficiency"
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${saveProf === "PROFICIENT" ? "border-yellow-500" : "border-stone-600 hover:border-stone-400"}`}
                    >
                      {saveProf === "PROFICIENT" && <span className="w-2 h-2 rounded-full bg-yellow-500 block" />}
                    </button>
                    <span className="text-sm font-medium text-stone-300">Saving Throw</span>
                    {saveProf === "PROFICIENT" && (
                      <span className="tag text-[10px] border-yellow-800 text-yellow-700">Prof</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {saveOv?.active ? (
                      <>
                        <input
                          type="number"
                          className="w-12 text-center bg-transparent border-b border-yellow-600 focus:outline-none text-sm font-mono font-bold"
                          style={{ color: "var(--accent-gold)" }}
                          value={saveOv.value}
                          onChange={e => setSaveOverrides(prev => ({ ...prev, [attr.name]: { value: parseInt(e.target.value) || 0, active: true } }))}
                        />
                        <button
                          onClick={() => setSaveOverrides(prev => ({ ...prev, [attr.name]: { value: 0, active: false } }))}
                          title="Reset to auto"
                          className="text-faint hover:text-red-400 text-xs leading-none"
                        >↺</button>
                      </>
                    ) : (
                      <button
                        onClick={() => setSaveOverrides(prev => ({ ...prev, [attr.name]: { value: saveBonus, active: true } }))}
                        className="font-mono font-bold text-sm hover:text-amber-400 transition-colors"
                        style={{ color: saveBonus >= 0 ? "var(--accent-gold)" : "var(--accent-crimson)" }}
                        title="Click to override"
                      >
                        {fmtMod(saveBonus)}
                      </button>
                    )}
                  </div>
                </div>

                {/* ── Skills for this stat ─────────────────────────────────────── */}
                {skills.map(skill => {
                  const prof = getSkillProf(skill.name);
                  const bonus = calcSkillBonus(attrMod, prof, profBonus);
                  return (
                    <div key={skill.name} className="px-4 py-2 flex items-center justify-between hover:bg-stone-800/30 transition-colors">
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={() => cycleSkillProf(skill.name)}
                          disabled={savingSkill === skill.name}
                          title="None → Proficient → Expertise"
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${prof === "EXPERTISE" ? "bg-yellow-500 border-yellow-500" : prof === "PROFICIENT" ? "border-yellow-500" : "border-stone-600 hover:border-stone-400"}`}
                        >
                          {prof === "EXPERTISE" && <span className="text-stone-900 text-[10px] font-bold leading-none">E</span>}
                          {prof === "PROFICIENT" && <span className="w-2 h-2 rounded-full bg-yellow-500 block" />}
                        </button>
                        <span className="text-sm text-muted">{skill.name}</span>
                      </div>
                      <span className="font-mono font-bold text-sm" style={{ color: bonus >= 0 ? "var(--accent-gold)" : "var(--accent-crimson)" }}>
                        {fmtMod(bonus)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-faint italic mt-4">
        Modifier numbers: click to override manually · ↺ to reset to auto · Pip = proficient · E = expertise
      </p>
    </div>
  );
}

// ─── Spells Tab ──────────────────────────────────────────────────────────────
const BLANK_SPELL = {
  name:"", spellLevel:"0", school:"", castingTime:"1 Action", duration:"Instantaneous",
  range:"", description:"", damageFormula:"", damageType:"", upcastFormula:"",
  saveType:"", saveAttribute:"", concentration:false, ritual:false,
  aoe:false, aoeShape:"", verbal:true, somatic:true, material:false, materialDesc:"",
};
type SpellFormState = typeof BLANK_SPELL;



const SPELL_SCHOOLS = ["Abjuration","Conjuration","Divination","Enchantment","Evocation","Illusion","Necromancy","Transmutation"];
const SCHOOL_COLOR: Record<string, string> = {
  Abjuration:"#60a5fa", Conjuration:"#a78bfa", Divination:"#fbbf24",
  Enchantment:"#f472b6", Evocation:"#f87171", Illusion:"#818cf8",
  Necromancy:"#34d399", Transmutation:"#fb923c",
};
const SAVE_ATTRS = ["STR","DEX","CON","INT","WIS","CHA"];
const COMPONENTS_LABEL = (s: Spell) => [s.verbal?"V":null,s.somatic?"S":null,s.material?"M":null].filter(Boolean).join(", ");

type CastMode = { spell: Spell; slotLevel: number } | null;

function spellPayload(f: SpellFormState) {
  return {
    name: f.name,
    spellLevel: parseInt(f.spellLevel) || 0,
    school: f.school || null,
    castingTime: f.castingTime || null,
    duration: f.duration || null,
    range: f.range || null,
    description: f.description || null,
    damageFormula: f.damageFormula || null,
    damageType: f.damageType || null,
    upcastFormula: f.upcastFormula || null,
    saveType: f.saveType || null,
    saveAttribute: f.saveAttribute || null,
    concentration: f.concentration,
    ritual: f.ritual,
    aoe: f.aoe,
    aoeShape: f.aoeShape || null,
    verbal: f.verbal,
    somatic: f.somatic,
    material: f.material,
    materialDesc: f.materialDesc || null,
  };
}

function SpellForm({ state, setState, onSubmit, onCancel, submitLabel }: {
  state: SpellFormState;
  setState: (s: SpellFormState) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  submitLabel: string;
}) {
  const f = state;
  const set = (k: keyof SpellFormState, v: string | boolean) => setState({ ...f, [k]: v });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {/* Row 1: name + level */}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <label className="field-label">Spell Name</label>
          <input className="field-input" value={f.name} onChange={e => set("name", e.target.value)} placeholder="Fireball" required />
        </div>
        <div>
          <label className="field-label">Level</label>
          <select className="field-input" value={f.spellLevel} onChange={e => set("spellLevel", e.target.value)}>
            <option value="0">Cantrip</option>
            {[1,2,3,4,5,6,7,8,9].map(l => <option key={l} value={l}>{SPELL_SLOT_LABELS[l]} Level</option>)}
          </select>
        </div>
      </div>
      {/* Row 2: school + casting time + duration + range */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="field-label">School</label>
          <select className="field-input" value={f.school} onChange={e => set("school", e.target.value)}>
            <option value="">—</option>
            {SPELL_SCHOOLS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label">Casting Time</label>
          <input className="field-input" value={f.castingTime} onChange={e => set("castingTime", e.target.value)} placeholder="1 Action" />
        </div>
        <div>
          <label className="field-label">Duration</label>
          <input className="field-input" value={f.duration} onChange={e => set("duration", e.target.value)} placeholder="Instantaneous" />
        </div>
        <div>
          <label className="field-label">Range</label>
          <input className="field-input" value={f.range} onChange={e => set("range", e.target.value)} placeholder="150 ft" />
        </div>
      </div>
      {/* Row 3: damage formula + type */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label">Damage Formula</label>
          <input className="field-input font-mono" value={f.damageFormula} onChange={e => set("damageFormula", e.target.value)} placeholder="8d6" />
        </div>
        <div>
          <label className="field-label">Damage Type</label>
          <select className="field-input" value={f.damageType} onChange={e => set("damageType", e.target.value)}>
            <option value="">— none —</option>
            {["Acid","Bludgeoning","Cold","Fire","Force","Lightning","Necrotic","Piercing","Poison","Psychic","Radiant","Slashing","Thunder","Healing"].map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      {/* Row 4: upcast formula + save */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label">Upcast Bonus <span className="text-faint font-normal">(per level)</span></label>
          <input className="field-input font-mono" value={f.upcastFormula} onChange={e => set("upcastFormula", e.target.value)} placeholder="1d6  ← added per slot level above base" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="field-label">Effect Type</label>
            <select className="field-input" value={f.saveType} onChange={e => set("saveType", e.target.value)}>
              <option value="">—</option>
              <option value="ATTACK">Attack Roll</option>
              <option value="DC">Save DC</option>
            </select>
          </div>
          {f.saveType === "DC" && (
            <div>
              <label className="field-label">Save Stat</label>
              <select className="field-input" value={f.saveAttribute} onChange={e => set("saveAttribute", e.target.value)}>
                <option value="">—</option>
                {SAVE_ATTRS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>
      {/* Flags */}
      <div className="flex flex-wrap gap-4">
        {([
          ["concentration","C"],["ritual","R"],["aoe","AoE"],
          ["verbal","V"],["somatic","S"],["material","M"],
        ] as [keyof SpellFormState, string][]).map(([key, lbl]) => (
          <label key={key} className="flex items-center gap-1.5 cursor-pointer select-none">
            <input type="checkbox" className="w-4 h-4 accent-yellow-500" checked={!!f[key]} onChange={e => set(key, e.target.checked)} />
            <span className="text-sm text-muted">{lbl}</span>
          </label>
        ))}
        {f.material && (
          <input className="field-input text-sm flex-1 min-w-40" value={f.materialDesc} onChange={e => set("materialDesc", e.target.value)} placeholder="Material component description" />
        )}
        {f.aoe && (
          <input className="field-input text-sm w-32" value={f.aoeShape} onChange={e => set("aoeShape", e.target.value)} placeholder="e.g. 20 ft cone" />
        )}
      </div>
      {/* Description */}
      <div>
        <label className="field-label">Description <span className="text-faint font-normal">(supports **bold**, *italic*, - lists, &gt; quotes)</span></label>
        <textarea className="field-input h-28 resize-y" value={f.description} onChange={e => set("description", e.target.value)} />
      </div>
      <div className="flex gap-2 justify-end pt-1">
        <button type="button" onClick={onCancel} className="btn-ghost text-sm">Cancel</button>
        <button type="submit" className="btn-primary text-sm">{submitLabel}</button>
      </div>
    </form>
  );
}

// ── Spell sub-component prop types ──────────────────────────────────────────

interface SpellCardProps {
  spell: Spell;
  slots: SpellSlot[];
  spellSave: number | null;
  spellAttack: number | null;
  editingId: string | null;
  editSpell: SpellFormState;
  setEditingId: (id: string | null) => void;
  setEditSpell: (s: SpellFormState) => void;
  confirmCast: (spell: Spell, slotLevel: number) => void;
  setCastModal: (m: CastMode) => void;
  deleteSpell: (id: string) => void;
  saveEdit: (e: React.FormEvent<HTMLFormElement>) => void;
  onSaved: () => void;
}

function SpellCard({ spell, slots, spellSave, spellAttack, editingId, editSpell,
  setEditingId, setEditSpell, confirmCast, setCastModal, deleteSpell, saveEdit }: SpellCardProps) {
  const [expanded, setExpanded] = useState(false);
  const isCantrip = spell.spellLevel === 0;
  const linkedSlots = isCantrip ? [] : slots.filter(s => s.level >= spell.spellLevel);
  const lowestAvailable = linkedSlots.find(s => s.used < s.total);
  const upcastSlots = linkedSlots.filter(s => s.level > spell.spellLevel && s.used < s.total);

  function startCast() {
    if (isCantrip) { confirmCast(spell, 0); return; }
    if (!lowestAvailable) return;
    if (upcastSlots.length > 0 || spell.upcastFormula) {
      setCastModal({ spell, slotLevel: lowestAvailable.level });
    } else {
      confirmCast(spell, lowestAvailable.level);
    }
  }

  const castable = isCantrip || !!lowestAvailable;
  const schoolColor = spell.school ? (SCHOOL_COLOR[spell.school] ?? "#a8a29e") : "#a8a29e";

  return (
    <div className="rounded-lg border transition-colors" style={{ borderColor: expanded ? "rgba(212,168,58,0.3)" : "var(--border)", background: "var(--bg-surface)" }}>
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: schoolColor }} title={spell.school ?? ""} />
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-display text-sm text-stone-200">{spell.name}</span>
            {spell.concentration && <span className="text-[10px] font-mono px-1 rounded border border-blue-800 text-blue-400">C</span>}
            {spell.ritual && <span className="text-[10px] font-mono px-1 rounded border border-stone-600 text-faint">R</span>}
            {spell.aoe && <span className="text-[10px] font-mono px-1 rounded border border-orange-800 text-orange-400">AoE</span>}
            {spell.damageType && <span className="tag text-[10px]">{spell.damageType}</span>}
            {spell.saveType === "DC" && <span className="text-[10px] font-mono px-1 rounded border border-purple-800 text-purple-300">DC {spellSave ?? "?"} {spell.saveAttribute}</span>}
            {spell.saveType === "ATTACK" && <span className="text-[10px] font-mono px-1 rounded border border-yellow-800 text-yellow-400">+{spellAttack ?? "?"} atk</span>}
            {spell.upcastFormula && <span className="text-[10px] font-mono px-1 rounded border border-green-800 text-green-400">↑</span>}
          </div>
          {!expanded && spell.castingTime && <p className="text-[11px] text-faint font-mono">{spell.castingTime} · {spell.range}</p>}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {spell.damageFormula && (
            <button onClick={startCast} disabled={!castable}
              title={castable ? (isCantrip ? "Roll cantrip" : `Cast (${lowestAvailable ? SPELL_SLOT_LABELS[lowestAvailable.level] + " slot" : ""})`) : "No slots available"}
              className={`px-2.5 py-1.5 rounded text-xs font-display tracking-wider border transition-colors flex items-center gap-1 ${castable ? "border-purple-700 text-purple-300 hover:bg-purple-900/30" : "border-stone-700 text-faint opacity-40 cursor-not-allowed"}`}>
              <Zap size={11} />{isCantrip ? "Roll" : "Cast"}
            </button>
          )}
          {!spell.damageFormula && castable && !isCantrip && (
            <button onClick={() => confirmCast(spell, lowestAvailable!.level)}
              className="px-2.5 py-1.5 rounded text-xs font-display tracking-wider border border-stone-600 text-faint hover:text-stone-300 hover:border-stone-400 transition-colors">
              ✦ Use
            </button>
          )}
          <button onClick={() => setExpanded(!expanded)} className="text-faint hover:text-stone-300 px-1 text-xs">{expanded ? "▲" : "▼"}</button>
          <button onClick={() => {
            setExpanded(true);
            setEditingId(spell.id);
            setEditSpell({ name: spell.name, spellLevel: spell.spellLevel.toString(), school: spell.school ?? "", castingTime: spell.castingTime ?? "", duration: spell.duration ?? "", range: spell.range ?? "", description: spell.description ?? "", damageFormula: spell.damageFormula ?? "", damageType: spell.damageType ?? "", upcastFormula: spell.upcastFormula ?? "", saveType: spell.saveType ?? "", saveAttribute: spell.saveAttribute ?? "", concentration: spell.concentration, ritual: spell.ritual, aoe: spell.aoe, aoeShape: spell.aoeShape ?? "", verbal: spell.verbal, somatic: spell.somatic, material: spell.material, materialDesc: spell.materialDesc ?? "" });
          }} className="text-faint hover:text-stone-300 px-1"><Pencil size={12} /></button>
          <button onClick={() => deleteSpell(spell.id)} className="text-faint hover:text-red-400 px-1"><Trash2 size={12} /></button>
        </div>
      </div>
      {expanded && (
        <div className="border-t border-stone-800 px-4 py-3 space-y-2">
          {editingId === spell.id ? (
            <SpellForm state={editSpell} setState={setEditSpell}
              onSubmit={saveEdit} onCancel={() => setEditingId(null)} submitLabel="Save Spell" />
          ) : (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-faint">
                {spell.castingTime && <span>⏱ {spell.castingTime}</span>}
                {spell.duration && <span>⏳ {spell.duration}</span>}
                {spell.range && <span>📏 {spell.range}</span>}
                {spell.school && <span style={{ color: schoolColor }}>{spell.school}</span>}
                {COMPONENTS_LABEL(spell) && <span>Components: {COMPONENTS_LABEL(spell)}{spell.materialDesc ? ` (${spell.materialDesc})` : ""}</span>}
                {spell.aoe && spell.aoeShape && <span>AoE: {spell.aoeShape}</span>}
                {spell.damageFormula && <span className="text-stone-300">Damage: {spell.damageFormula}</span>}
                {spell.upcastFormula && <span className="text-green-400">Upcast +{spell.upcastFormula}/level</span>}
              </div>
              {spell.description && (
                <div className="markdown-body text-sm text-muted mt-2">
                  <ReactMarkdown>{spell.description}</ReactMarkdown>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── CastModal ────────────────────────────────────────────────────────────────

interface CastModalProps {
  castModal: CastMode;
  slots: SpellSlot[];
  spellSave: number | null;
  spellAttack: number | null;
  confirmCast: (spell: Spell, slotLevel: number) => void;
  setCastModal: (m: CastMode) => void;
}

function CastModal({ castModal, slots, spellSave, spellAttack, confirmCast, setCastModal }: CastModalProps) {
  const [chosenLevel, setChosenLevel] = useState<number>(castModal?.slotLevel ?? 1);

  useEffect(() => {
    if (castModal) setChosenLevel(castModal.slotLevel);
  }, [castModal?.spell.id, castModal?.slotLevel]);

  if (!castModal) return null;
  const { spell } = castModal;
  const available = slots.filter(s => s.level >= spell.spellLevel && s.used < s.total);
  const upcasting = chosenLevel > spell.spellLevel;
  const levelsAbove = chosenLevel - spell.spellLevel;
  const finalFormula = (() => {
    if (!spell.damageFormula || !upcasting || !spell.upcastFormula) return spell.damageFormula;
    const match = spell.upcastFormula.trim().match(/^(\d+)(d\d+)$/i);
    if (match) {
      const count = parseInt(match[1]) * levelsAbove;
      return `${spell.damageFormula}+${count}${match[2]}`;
    }
    let f = spell.damageFormula;
    for (let i = 0; i < levelsAbove; i++) f += `+${spell.upcastFormula}`;
    return f;
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}>
      <div className="card max-w-sm w-full" style={{ background: "var(--bg-surface)" }}>
        <div className="card-header flex items-center justify-between">
          <h3 className="font-display tracking-wider text-gold">Cast {spell.name}</h3>
          <button onClick={() => setCastModal(null)} className="text-faint hover:text-stone-300"><X size={16} /></button>
        </div>
        <div className="card-body space-y-4">
          <div>
            <label className="field-label mb-2">Choose Spell Slot</label>
            <div className="flex flex-wrap gap-2">
              {available.map(slot => (
                <button key={slot.level} onClick={() => setChosenLevel(slot.level)}
                  className={`px-3 py-2 rounded border text-sm font-display tracking-wider transition-colors ${chosenLevel === slot.level ? "border-gold text-gold bg-yellow-900/20" : "border-stone-600 text-muted hover:border-stone-400"}`}>
                  {SPELL_SLOT_LABELS[slot.level]}
                  <span className="block text-[10px] font-mono text-faint">{slot.total - slot.used} left</span>
                </button>
              ))}
              {available.length === 0 && <p className="text-red-400 text-sm italic">No slots available.</p>}
            </div>
          </div>
          {upcasting && (
            <div className="rounded px-3 py-2 text-sm" style={{ background: "var(--bg-raised)" }}>
              <p className="text-green-400 font-mono text-xs mb-1">↑ Upcasting to {SPELL_SLOT_LABELS[chosenLevel]}</p>
              {spell.upcastFormula
                ? <p className="text-stone-300">Formula: <span className="font-mono">{finalFormula}</span></p>
                : <p className="text-faint italic text-xs">No upcast bonus defined.</p>}
            </div>
          )}
          {spell.saveType === "DC" && (
            <div className="text-sm text-muted">
              Opponents must make a <span className="text-stone-300 font-mono">{spell.saveAttribute} save DC {spellSave ?? "?"}</span> or take damage.
            </div>
          )}
          {spell.saveType === "ATTACK" && (
            <div className="text-sm text-muted">
              Roll <span className="text-stone-300 font-mono">+{spellAttack ?? "?"}</span> to hit.
            </div>
          )}
          {COMPONENTS_LABEL(spell) && (
            <p className="text-xs text-faint font-mono">Components: {COMPONENTS_LABEL(spell)}{spell.materialDesc ? ` — ${spell.materialDesc}` : ""}</p>
          )}
          <div className="flex gap-2 justify-end pt-1">
            <button onClick={() => setCastModal(null)} className="btn-ghost text-sm">Cancel</button>
            <button onClick={() => confirmCast(spell, chosenLevel)} disabled={available.length === 0}
              className="btn-primary text-sm disabled:opacity-40 disabled:cursor-not-allowed">
              <Zap size={13} /> {spell.damageFormula ? "Cast & Roll" : "Cast"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SlotTracker ──────────────────────────────────────────────────────────────

interface SlotTrackerProps {
  slots: SpellSlot[];
  availableSlotLevels: number[];
  addingSlotLevel: number | null;
  newSlotTotal: number;
  editingSlotLevel: number | null;
  editSlotTotal: number;
  setAddingSlotLevel: (l: number | null) => void;
  setNewSlotTotal: (n: number) => void;
  setEditingSlotLevel: (l: number | null) => void;
  setEditSlotTotal: (n: number) => void;
  togglePip: (slot: SpellSlot, pipIndex: number) => void;
  addSlotLevel: () => void;
  saveEditSlot: (slot: SpellSlot) => void;
  deleteSlotLevel: (level: number) => void;
  restoreAllSlots: () => void;
}

function SlotTracker({ slots, availableSlotLevels, addingSlotLevel, newSlotTotal,
  editingSlotLevel, editSlotTotal, setAddingSlotLevel, setNewSlotTotal,
  setEditingSlotLevel, setEditSlotTotal, togglePip, addSlotLevel,
  saveEditSlot, deleteSlotLevel, restoreAllSlots }: SlotTrackerProps) {
  return (
    <div className="card mb-5">
      <div className="card-body py-3">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h3 className="font-display text-xs tracking-widest text-faint uppercase">Spell Slots</h3>
          <div className="flex gap-2">
            {slots.length > 0 && (
              <button onClick={restoreAllSlots} className="btn-ghost text-xs py-1">↺ Restore All</button>
            )}
            {availableSlotLevels.length > 0 && (
              addingSlotLevel !== null ? (
                <div className="flex items-center gap-1.5">
                  <select className="field-input py-1 text-xs" value={addingSlotLevel} onChange={e => setAddingSlotLevel(parseInt(e.target.value))}>
                    {availableSlotLevels.map(l => <option key={l} value={l}>{SPELL_SLOT_LABELS[l]}</option>)}
                  </select>
                  <input type="number" min={1} max={20} className="field-input w-12 py-1 text-xs text-center"
                    value={newSlotTotal} onChange={e => setNewSlotTotal(parseInt(e.target.value) || 1)} />
                  <button onClick={addSlotLevel} className="text-gold"><Check size={13} /></button>
                  <button onClick={() => setAddingSlotLevel(null)} className="text-faint"><X size={13} /></button>
                </div>
              ) : (
                <button onClick={() => { setAddingSlotLevel(availableSlotLevels[0]); setNewSlotTotal(1); }} className="btn-ghost text-xs py-1">
                  <Plus size={11} /> Slot Level
                </button>
              )
            )}
          </div>
        </div>
        {slots.length === 0 && (
          <p className="text-faint italic text-xs text-center py-2">No spell slots. Add a slot level above.</p>
        )}
        <div className="space-y-2">
          {slots.map(slot => (
            <div key={slot.level} className="flex items-center gap-3">
              <div className="w-8 text-right flex-shrink-0">
                {editingSlotLevel === slot.level ? (
                  <div className="flex items-center gap-0.5">
                    <input type="number" min={1} max={20} autoFocus
                      className="field-input w-10 py-0.5 text-xs text-center"
                      value={editSlotTotal}
                      onChange={e => setEditSlotTotal(parseInt(e.target.value) || 1)}
                      onKeyDown={e => { if (e.key === "Enter") saveEditSlot(slot); if (e.key === "Escape") setEditingSlotLevel(null); }} />
                    <button onClick={() => saveEditSlot(slot)} className="text-gold"><Check size={11} /></button>
                  </div>
                ) : (
                  <button onClick={() => { setEditingSlotLevel(slot.level); setEditSlotTotal(slot.total); }}
                    className="font-mono text-xs text-faint hover:text-stone-300 group flex items-center gap-0.5" title="Click to edit count">
                    {slot.total - slot.used}/{slot.total}
                    <Pencil size={9} className="opacity-0 group-hover:opacity-50 transition-opacity" />
                  </button>
                )}
              </div>
              <span className="text-xs font-display text-muted w-8 flex-shrink-0">{SPELL_SLOT_LABELS[slot.level]}</span>
              <div className="flex flex-wrap gap-1.5 flex-1">
                {Array.from({ length: slot.total }).map((_, i) => {
                  const isUsed = i < slot.used;
                  return (
                    <button key={i} onClick={() => togglePip(slot, i)} title={isUsed ? "Restore" : "Expend"}
                      className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${isUsed ? "bg-stone-800 border-stone-600 opacity-40" : "border-yellow-500 hover:bg-yellow-900/30"}`}>
                      {!isUsed && <span className="w-2 h-2 rounded-full bg-yellow-500 block" />}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => deleteSlotLevel(slot.level)} className="text-faint hover:text-red-400 flex-shrink-0"><Trash2 size={12} /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── LevelSection ─────────────────────────────────────────────────────────────

interface LevelSectionProps {
  level: number;
  sectionSpells: Spell[];
  slots: SpellSlot[];
  expanded: boolean;
  onToggle: () => void;
  spellCardProps: Omit<SpellCardProps, "spell">;
}

function LevelSection({ level, sectionSpells, slots, expanded, onToggle, spellCardProps }: LevelSectionProps) {
  const isCantrip = level === 0;
  const slot = isCantrip ? null : slots.find(s => s.level === level);
  const slotsLeft = slot ? slot.total - slot.used : null;

  return (
    <div className="mb-2">
      <button onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg mb-1 transition-colors hover:bg-stone-800/50"
        style={{ background: "var(--bg-raised)" }}>
        <div className="flex items-center gap-2">
          <span className="font-display text-sm tracking-wider text-stone-200">
            {isCantrip ? "Cantrips" : `${SPELL_SLOT_LABELS[level]} Level`}
          </span>
          <span className="text-xs text-faint font-mono">{sectionSpells.length} spell{sectionSpells.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="flex items-center gap-2">
          {slot && (
            <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${slotsLeft! > 0 ? "border-yellow-700 text-yellow-400" : "border-stone-700 text-faint opacity-50"}`}>
              {slotsLeft}/{slot.total} slots
            </span>
          )}
          <span className="text-faint text-xs">{expanded ? "▲" : "▼"}</span>
        </div>
      </button>
      {expanded && (
        <div className="space-y-1.5 pl-1">
          {sectionSpells.map(spell => (
            <div key={spell.id}>
              <SpellCard spell={spell} {...spellCardProps} />
            </div>
          ))}
          {sectionSpells.length === 0 && (
            <p className="text-faint italic text-xs px-3 py-2">
              No {isCantrip ? "cantrips" : `${SPELL_SLOT_LABELS[level]}-level spells`} yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ── SpellsTab ────────────────────────────────────────────────────────────────

function SpellsTab({ character, spellAttack, spellSave, profBonus, onRoll, rolling, onSaved }: {
  character: Character;
  spellAttack: number | null;
  spellSave: number | null;
  profBonus: number;
  onRoll: (action: Action, formula: string) => void;
  rolling: string | null;
  onSaved: () => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedLevels, setExpandedLevels] = useState<Set<number>>(new Set([0,1,2,3,4,5,6,7,8,9]));
  const [castModal, setCastModal] = useState<CastMode>(null);
  const [addingSlotLevel, setAddingSlotLevel] = useState<number | null>(null);
  const [newSlotTotal, setNewSlotTotal] = useState(1);
  const [editingSlotLevel, setEditingSlotLevel] = useState<number | null>(null);
  const [editSlotTotal, setEditSlotTotal] = useState(1);
  const [newSpell, setNewSpell] = useState<SpellFormState>({ ...BLANK_SPELL });
  const [editSpell, setEditSpell] = useState<SpellFormState>({ ...BLANK_SPELL });

  const slots = [...character.spellSlots].sort((a, b) => a.level - b.level);
  const existingSlotLevels = new Set(slots.map(s => s.level));
  const availableSlotLevels = [1,2,3,4,5,6,7,8,9].filter(l => !existingSlotLevels.has(l));
  const cantrips = character.spells.filter(s => s.spellLevel === 0);
  const leveled  = character.spells.filter(s => s.spellLevel > 0);

  function toggleLevel(lvl: number) {
    setExpandedLevels(prev => {
      const n = new Set(prev);
      n.has(lvl) ? n.delete(lvl) : n.add(lvl);
      return n;
    });
  }

  async function togglePip(slot: SpellSlot, pipIndex: number) {
    const newUsed = pipIndex < slot.used ? pipIndex : pipIndex + 1;
    await fetch("/api/spellslots", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, level: slot.level, used: Math.min(newUsed, slot.total) }),
    });
    onSaved();
  }

  async function addSlotLevel() {
    if (addingSlotLevel === null) return;
    await fetch("/api/spellslots", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, level: addingSlotLevel, total: newSlotTotal, used: 0 }),
    });
    setAddingSlotLevel(null); setNewSlotTotal(1); onSaved();
  }

  async function saveEditSlot(slot: SpellSlot) {
    const clamped = Math.max(1, editSlotTotal);
    await fetch("/api/spellslots", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, level: slot.level, total: clamped, used: Math.min(slot.used, clamped) }),
    });
    setEditingSlotLevel(null); onSaved();
  }

  async function deleteSlotLevel(level: number) {
    await fetch(`/api/spellslots?characterId=${character.id}&level=${level}`, { method: "DELETE" });
    onSaved();
  }

  async function restoreAllSlots() {
    await Promise.all(slots.map(slot =>
      fetch("/api/spellslots", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: character.id, level: slot.level, used: 0 }),
      })
    ));
    onSaved();
  }

  async function addSpell(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await fetch("/api/spells", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, ...spellPayload(newSpell) }),
    });
    setShowAdd(false); setNewSpell({ ...BLANK_SPELL }); onSaved();
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingId) return;
    await fetch(`/api/spells/${editingId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(spellPayload(editSpell)),
    });
    setEditingId(null); onSaved();
  }

  async function deleteSpell(id: string) {
    await fetch(`/api/spells/${id}`, { method: "DELETE" });
    onSaved();
  }

  async function confirmCast(spell: Spell, slotLevel: number) {
    if (slotLevel > 0) {
      const slot = character.spellSlots.find(s => s.level === slotLevel);
      if (slot && slot.used < slot.total) {
        await fetch("/api/spellslots", {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ characterId: character.id, level: slotLevel, used: slot.used + 1 }),
        });
      }
    }
    if (spell.damageFormula) {
      const levels = slotLevel - spell.spellLevel;
      let formula = spell.damageFormula;
      if (levels > 0 && spell.upcastFormula) {
        // Simplify: consolidate repeated upcast dice e.g. +1d6 × 3 → +3d6
        const match = spell.upcastFormula.trim().match(/^(\d+)(d\d+)$/i);
        if (match) {
          const count = parseInt(match[1]) * levels;
          formula = `${spell.damageFormula}+${count}${match[2]}`;
        } else {
          // fallback: repeat the formula for non-standard upcast expressions
          for (let i = 0; i < levels; i++) formula += `+${spell.upcastFormula}`;
        }
      }
      const slotLabel = slotLevel === 0 ? "" : ` (${SPELL_SLOT_LABELS[slotLevel]})`;
      const upcasting = levels > 0 && spell.upcastFormula;
      const rollLabel = `${spell.name}${slotLabel}${upcasting ? " ↑" : ""}`;
      // Use empty id so the dice API doesn't try to look it up as an Action record
      const fakeAction: Action = {
        id: "", name: rollLabel, description: spell.description,
        rollFormula: formula, damageFormula: formula, damageType: spell.damageType,
        range: spell.range, resourceCost: null, tags: [], sortOrder: 0,
        inventoryItemId: null, spellSlotLevel: slotLevel, proficiency: "NONE",
        actionType: "ACTION",
      };
      onRoll(fakeAction, formula);
    }
    setCastModal(null); onSaved();
  }

  const levelsInUse = new Set([
    ...character.spells.map(s => s.spellLevel),
    ...slots.map(s => s.level),
  ]);
  const sortedLevels = [1,2,3,4,5,6,7,8,9].filter(l => levelsInUse.has(l));

  const sharedCardProps: Omit<SpellCardProps, "spell"> = {
    slots, spellSave, spellAttack, editingId, editSpell,
    setEditingId, setEditSpell, confirmCast, setCastModal,
    deleteSpell, saveEdit, onSaved,
  };

  return (
    <div className="max-w-2xl">
      <CastModal castModal={castModal} slots={slots} spellSave={spellSave}
        spellAttack={spellAttack} confirmCast={confirmCast} setCastModal={setCastModal} />

      <SlotTracker
        slots={slots} availableSlotLevels={availableSlotLevels}
        addingSlotLevel={addingSlotLevel} newSlotTotal={newSlotTotal}
        editingSlotLevel={editingSlotLevel} editSlotTotal={editSlotTotal}
        setAddingSlotLevel={setAddingSlotLevel} setNewSlotTotal={setNewSlotTotal}
        setEditingSlotLevel={setEditingSlotLevel} setEditSlotTotal={setEditSlotTotal}
        togglePip={togglePip} addSlotLevel={addSlotLevel}
        saveEditSlot={saveEditSlot} deleteSlotLevel={deleteSlotLevel}
        restoreAllSlots={restoreAllSlots}
      />

      <div className="flex justify-end mb-3">
        <button onClick={() => setShowAdd(!showAdd)} className="btn-ghost text-sm"><Plus size={13} /> Add Spell</button>
      </div>

      {showAdd && (
        <div className="card mb-4">
          <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Spell</h3></div>
          <div className="card-body">
            <SpellForm state={newSpell} setState={setNewSpell} onSubmit={addSpell} onCancel={() => setShowAdd(false)} submitLabel="Add Spell" />
          </div>
        </div>
      )}

      {character.spells.length === 0 && slots.length === 0 && !showAdd && (
        <div className="card text-center py-12 text-muted italic">
          <p className="text-2xl mb-2">✦</p>
          No spells or spell slots. Add a slot level above, then add your spells.
        </div>
      )}

      {cantrips.length > 0 && (
        <div key={0}>
          <LevelSection level={0} sectionSpells={cantrips} slots={slots}
            expanded={expandedLevels.has(0)} onToggle={() => toggleLevel(0)}
            spellCardProps={sharedCardProps} />
        </div>
      )}

      {sortedLevels.map(level => (
        <div key={level}>
          <LevelSection level={level} sectionSpells={leveled.filter(s => s.spellLevel === level)}
            slots={slots} expanded={expandedLevels.has(level)} onToggle={() => toggleLevel(level)}
            spellCardProps={sharedCardProps} />
        </div>
      ))}

      {/* Item spells from inventory */}
      {character.inventoryItems.some(i => (i.itemSpells ?? []).length > 0) && (
        <div className="card">
          <div className="card-header">
            <h3 className="font-display tracking-wider text-sm flex items-center gap-2">
              <Package size={13} className="text-purple-400" /> Item Spells
            </h3>
          </div>
          <div className="card-body space-y-2">
            {character.inventoryItems.filter(i => (i.itemSpells ?? []).length > 0).map(item => (
              <div key={item.id}>
                <p className="text-xs text-faint font-mono mb-1">{item.name}
                  {item.maxCharges !== null && (
                    <span className="ml-2 text-cyan-400">{item.charges ?? item.maxCharges}/{item.maxCharges} charges</span>
                  )}
                </p>
                {(item.itemSpells ?? []).map(spell => (
                  <div key={spell.id} className="rounded px-3 py-2 flex items-start gap-3 mb-1.5" style={{ background: "var(--bg-raised)" }}>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-sm text-stone-200">{spell.name}</p>
                      {spell.description && <p className="text-xs text-muted italic mt-0.5">{spell.description}</p>}
                      <div className="flex flex-wrap gap-2 mt-1">
                        {spell.damageFormula && <span className="tag text-xs border-red-800 text-red-300 font-mono">{spell.damageFormula}{spell.damageType ? ` ${spell.damageType}` : ""}</span>}
                        {spell.saveType && <span className="tag text-xs border-indigo-800 text-indigo-300">DC {spell.saveType} {spell.saveAttribute}</span>}
                        {spell.chargesRequired > 0 && <span className="tag text-xs border-cyan-800 text-cyan-400">{spell.chargesRequired} charge{spell.chargesRequired !== 1 ? "s" : ""}</span>}
                        {spell.usesPerDay !== null && <span className="tag text-xs border-amber-800 text-amber-300">{spell.usesUsed}/{spell.usesPerDay} used</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const DAMAGE_TYPES = ["Acid","Bludgeoning","Cold","Fire","Force","Lightning","Necrotic","Piercing","Poison","Psychic","Radiant","Slashing","Thunder","Healing","Bonus"];
const PROF_COLORS: Record<string, string> = { NONE: "text-faint border-stone-700", PROFICIENT: "text-gold border-yellow-700", EXPERTISE: "text-yellow-300 border-yellow-400" };

type NewActionState = {
  name: string; rollFormula: string; damageFormula: string; damageType: string;
  range: string; resourceCost: string; description: string; tags: string;
  spellSlotLevel: string; proficiency: "NONE"|"PROFICIENT"; actionType: "ACTION"|"BONUS_ACTION"|"REACTION";
};

function ActionsTab({ character, rolling, onRoll, profBonus, onSaved, attrMap }: { character: Character; rolling: string | null; onRoll: (action: Action, formula: string) => void; profBonus: number; onSaved: () => void; attrMap: Record<string, number>; }) {
  const [showAdd, setShowAdd] = useState(false);
  const [activeActionTab, setActiveActionTab] = useState<"ACTION"|"BONUS_ACTION"|"REACTION">("ACTION");
  const blank: NewActionState = { name: "", rollFormula: "", damageFormula: "", damageType: "", range: "", resourceCost: "", description: "", tags: "", spellSlotLevel: "", proficiency: "NONE" as "NONE"|"PROFICIENT", actionType: "ACTION" };
  const [newAction, setNewAction] = useState<NewActionState>(blank);

  const standaloneActions = character.actions.filter(a => !a.inventoryItemId);
  const tabActions = standaloneActions.filter(a => (a.actionType ?? "ACTION") === activeActionTab);
  const itemActions = character.actions.filter(a => a.inventoryItemId);
  const itemActionsMap: Record<string, { item: InventoryItem; actions: Action[] }> = {};
  for (const action of itemActions) {
    if (!action.inventoryItemId) continue;
    const item = character.inventoryItems.find(i => i.id === action.inventoryItemId);
    if (!item) continue;
    if (!itemActionsMap[item.id]) itemActionsMap[item.id] = { item, actions: [] };
    itemActionsMap[item.id].actions.push(action);
  }

  async function addAction(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: character.id,
        name: newAction.name,
        rollFormula: newAction.rollFormula || null,
        damageFormula: newAction.damageFormula || null,
        damageType: newAction.damageType || null,
        range: newAction.range || null,
        resourceCost: newAction.resourceCost || null,
        description: newAction.description || null,
        tags: newAction.tags ? newAction.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
        spellSlotLevel: newAction.spellSlotLevel ? parseInt(newAction.spellSlotLevel) : null,
        proficiency: newAction.proficiency,
        actionType: newAction.actionType,
      }),
    });
    setShowAdd(false);
    setNewAction(blank);
    onSaved();
  }

  async function deleteAction(actionId: string) {
    await fetch(`/api/actions/${actionId}`, { method: "DELETE" });
    onSaved();
  }

  async function castSpell(action: Action) {
    if (!action.spellSlotLevel) return;
    const slot = character.spellSlots.find(s => s.level === action.spellSlotLevel);
    if (!slot || slot.used >= slot.total) return;
    await fetch("/api/spellslots", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: character.id, level: slot.level, used: slot.used + 1 }),
    });
    onSaved();
  }

  const ACTION_TABS: { key: "ACTION"|"BONUS_ACTION"|"REACTION"; label: string; color: string }[] = [
    { key: "ACTION",       label: "Actions",        color: "text-blue-400" },
    { key: "BONUS_ACTION", label: "Bonus Actions",  color: "text-green-400" },
    { key: "REACTION",     label: "Reactions",      color: "text-amber-400" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1">
          {ACTION_TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveActionTab(tab.key)}
              className={`text-xs px-3 py-1 rounded font-mono border transition-colors ${activeActionTab === tab.key ? `bg-stone-800 border-stone-600 ${tab.color}` : "border-transparent text-faint hover:text-stone-300"}`}>
              {tab.label}
              <span className="ml-1.5 text-[10px] opacity-60">
                {standaloneActions.filter(a => (a.actionType ?? "ACTION") === tab.key).length}
              </span>
            </button>
          ))}
        </div>
        <button onClick={() => { setShowAdd(true); setNewAction({...blank, actionType: activeActionTab}); }} className="btn-ghost text-sm"><Plus size={13} /> Add Action</button>
      </div>
      {showAdd && (
        <div className="card">
          <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Action</h3></div>
          <div className="card-body">
            <form onSubmit={addAction} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="field-label">Name</label>
                <input className="field-input" value={newAction.name} onChange={e => setNewAction({ ...newAction, name: e.target.value })} placeholder="Fireball" required />
              </div>
              <div className="col-span-2">
                <label className="field-label">Action Type</label>
                <div className="flex gap-2">
                  {([["ACTION","Action"],["BONUS_ACTION","Bonus Action"],["REACTION","Reaction"]] as [string,string][]).map(([val, lbl]) => (
                    <button key={val} type="button"
                      onClick={() => setNewAction({...newAction, actionType: val as "ACTION"|"BONUS_ACTION"|"REACTION"})}
                      className={`text-xs px-3 py-1.5 rounded border transition-colors ${newAction.actionType === val ? "bg-stone-700 border-stone-500 text-stone-200" : "border-stone-700 text-faint hover:text-stone-300"}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">Roll Formula (to hit)</label>
                <input className="field-input font-mono" value={newAction.rollFormula} onChange={e => setNewAction({ ...newAction, rollFormula: e.target.value })} placeholder="1d20+DEX" />
              </div>
              <div>
                <label className="field-label">Damage Formula</label>
                <input className="field-input font-mono" value={newAction.damageFormula} onChange={e => setNewAction({ ...newAction, damageFormula: e.target.value })} placeholder="8d6" />
              </div>
              <div>
                <label className="field-label">Damage Type</label>
                <select className="field-input" value={newAction.damageType} onChange={e => setNewAction({ ...newAction, damageType: e.target.value })}>
                  <option value="">— none —</option>
                  {DAMAGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Range</label>
                <input className="field-input" value={newAction.range} onChange={e => setNewAction({ ...newAction, range: e.target.value })} placeholder="150 ft" />
              </div>
              <div>
                <label className="field-label">Linked Spell Slot</label>
                <select className="field-input" value={newAction.spellSlotLevel} onChange={e => setNewAction({ ...newAction, spellSlotLevel: e.target.value })}>
                  <option value="">— none —</option>
                  {character.spellSlots.sort((a,b) => a.level - b.level).map(s => (
                    <option key={s.level} value={s.level}>{SPELL_SLOT_LABELS[s.level]} ({s.total - s.used}/{s.total} left)</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 pt-5">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input type="checkbox" className="w-4 h-4 accent-yellow-500"
                    checked={newAction.proficiency === "PROFICIENT"}
                    onChange={e => setNewAction({ ...newAction, proficiency: e.target.checked ? "PROFICIENT" : "NONE" })} />
                  <span className="text-sm text-muted">Proficient <span className="text-faint font-mono text-xs">(+Prof to hit &amp; dmg)</span></span>
                </label>
              </div>
              <div className="col-span-2">
                <label className="field-label">Resource Cost (display only)</label>
                <input className="field-input" value={newAction.resourceCost} onChange={e => setNewAction({ ...newAction, resourceCost: e.target.value })} placeholder="1 Spell Slot (3rd)" />
              </div>
              <div>
                <label className="field-label">Tags (comma-separated)</label>
                <input className="field-input" value={newAction.tags} onChange={e => setNewAction({ ...newAction, tags: e.target.value })} placeholder="spell, aoe, concentration" />
              </div>
              <div className="col-span-2">
                <label className="field-label">Description</label>
                <textarea className="field-input h-20 resize-none" value={newAction.description} onChange={e => setNewAction({ ...newAction, description: e.target.value })} placeholder="Supports **bold**, *italic*, - lists, > quotes..." />
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" className="btn-primary text-sm">Add Action</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tabActions.length === 0 && (activeActionTab !== "ACTION" || Object.keys(itemActionsMap).length === 0) && !showAdd && (
        <div className="text-center py-8 text-muted italic">No {ACTION_TABS.find(t=>t.key===activeActionTab)?.label.toLowerCase()} yet.</div>
      )}

      {tabActions.map(action => (
        <div key={action.id}>
          <ActionCard action={action} rolling={rolling} onRoll={onRoll} onDelete={deleteAction}
            onCast={() => castSpell(action)} spellSlots={character.spellSlots} profBonus={profBonus} onSaved={onSaved} attrMap={attrMap} />
        </div>
      ))}

      {activeActionTab === "ACTION" && (
        <ItemActionGroups itemActionsMap={Object.values(itemActionsMap)} rolling={rolling} onRoll={onRoll}
          deleteAction={deleteAction} castSpell={castSpell} spellSlots={character.spellSlots}
          profBonus={profBonus} onSaved={onSaved} attrMap={attrMap} />
      )}
    </div>
  );
}

function ActionCard({ action, rolling, onRoll, onDelete, onCast, spellSlots, profBonus, onSaved, attrMap }: {
  action: Action; rolling: string | null;
  onRoll: (action: Action, formula: string) => void;
  onDelete: (id: string) => void | Promise<void>;
  onCast: () => void | Promise<void>;
  spellSlots: SpellSlot[];
  profBonus: number;
  onSaved: () => void;
  attrMap: Record<string, number>;
}) {
  const prof = action.proficiency === "PROFICIENT" ? profBonus : 0;
  /** Returns the formula with stat tokens resolved + prof appended, for display and rolling */
  function withProfResolved(formula: string | null | undefined): string {
    if (!formula) return "";
    const withP = prof === 0 ? formula : `${formula}+${prof}`;
    return resolveForDisplay(withP, attrMap);
  }
  const [editing, setEditing] = useState(false);
  const [editState, setEditState] = useState({
    name: action.name,
    rollFormula: action.rollFormula ?? "",
    damageFormula: action.damageFormula ?? "",
    damageType: action.damageType ?? "",
    range: action.range ?? "",
    resourceCost: action.resourceCost ?? "",
    description: action.description ?? "",
    tags: action.tags.join(", "),
    spellSlotLevel: action.spellSlotLevel?.toString() ?? "",
    proficiency: action.proficiency as "NONE"|"PROFICIENT",
    actionType: (action.actionType ?? "ACTION") as "ACTION"|"BONUS_ACTION"|"REACTION",
  });

  const linkedSlot = action.spellSlotLevel ? spellSlots.find(s => s.level === action.spellSlotLevel) : null;
  const slotsLeft = linkedSlot ? linkedSlot.total - linkedSlot.used : 0;
  const canCast = linkedSlot ? slotsLeft > 0 : false;

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await fetch(`/api/actions/${action.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editState.name,
        rollFormula: editState.rollFormula || null,
        damageFormula: editState.damageFormula || null,
        damageType: editState.damageType || null,
        range: editState.range || null,
        resourceCost: editState.resourceCost || null,
        description: editState.description || null,
        tags: editState.tags ? editState.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
        spellSlotLevel: editState.spellSlotLevel ? parseInt(editState.spellSlotLevel) : null,
        proficiency: editState.proficiency,
        actionType: editState.actionType,
      }),
    });
    setEditing(false);
    onSaved();
  }

  if (editing) {
    return (
      <div className="card border-gold/30">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-display tracking-wider text-sm text-gold">Edit Action</h3>
          <button onClick={() => setEditing(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
        </div>
        <div className="card-body">
          <form onSubmit={saveEdit} className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="field-label">Name</label>
              <input className="field-input" value={editState.name} onChange={e => setEditState({...editState, name: e.target.value})} required />
            </div>
            <div>
              <label className="field-label">Roll Formula</label>
              <input className="field-input font-mono" value={editState.rollFormula} onChange={e => setEditState({...editState, rollFormula: e.target.value})} placeholder="1d20+DEX" />
            </div>
            <div>
              <label className="field-label">Damage Formula</label>
              <input className="field-input font-mono" value={editState.damageFormula} onChange={e => setEditState({...editState, damageFormula: e.target.value})} placeholder="8d6" />
            </div>
            <div>
              <label className="field-label">Damage Type</label>
              <select className="field-input" value={editState.damageType} onChange={e => setEditState({...editState, damageType: e.target.value})}>
                <option value="">— none —</option>
                {DAMAGE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label">Range</label>
              <input className="field-input" value={editState.range} onChange={e => setEditState({...editState, range: e.target.value})} placeholder="150 ft" />
            </div>
            <div>
              <label className="field-label">Linked Spell Slot</label>
              <select className="field-input" value={editState.spellSlotLevel} onChange={e => setEditState({...editState, spellSlotLevel: e.target.value})}>
                <option value="">— none —</option>
                {spellSlots.sort((a,b) => a.level - b.level).map(s => (
                  <option key={s.level} value={s.level}>{SPELL_SLOT_LABELS[s.level]} ({s.total - s.used}/{s.total} left)</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3 pt-5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" className="w-4 h-4 accent-yellow-500"
                  checked={editState.proficiency === "PROFICIENT"}
                  onChange={e => setEditState({...editState, proficiency: e.target.checked ? "PROFICIENT" : "NONE"})} />
                <span className="text-sm text-muted">Proficient <span className="text-faint font-mono text-xs">(+Prof to hit &amp; dmg)</span></span>
              </label>
            </div>
            <div className="col-span-2">
              <label className="field-label">Resource Cost (display)</label>
              <input className="field-input" value={editState.resourceCost} onChange={e => setEditState({...editState, resourceCost: e.target.value})} />
            </div>
            <div>
              <label className="field-label">Tags</label>
              <input className="field-input" value={editState.tags} onChange={e => setEditState({...editState, tags: e.target.value})} placeholder="spell, aoe" />
            </div>
            <div className="col-span-2">
              <label className="field-label">Description</label>
              <textarea className="field-input h-20 resize-none" value={editState.description} onChange={e => setEditState({...editState, description: e.target.value})} placeholder="Supports **bold**, *italic*, - lists..." />
            </div>
            <div className="col-span-2 flex gap-2 justify-end">
              <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-sm">Cancel</button>
              <button type="submit" className="btn-primary text-sm"><Check size={12} /> Save</button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="card hover:border-stone-600 transition-colors">
      <div className="card-body">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-gold">{action.name}</h3>
              {action.proficiency === "PROFICIENT" && (
                <span className="text-[10px] px-1.5 py-0.5 rounded border font-mono text-gold border-yellow-700">
                  Prof
                </span>
              )}
              {action.damageType && <span className="tag">{action.damageType}</span>}
              {action.tags.map(t => <span key={t} className="tag">{t}</span>)}
              {linkedSlot && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${slotsLeft > 0 ? "text-purple-300 border-purple-700" : "text-faint border-stone-700 opacity-50"}`}>
                  {SPELL_SLOT_LABELS[linkedSlot.level]} · {slotsLeft}/{linkedSlot.total}
                </span>
              )}
            </div>
            {action.description && (
              <div className="markdown-body text-sm text-muted mt-1">
                <ReactMarkdown>{action.description ?? ""}</ReactMarkdown>
              </div>
            )}
            <div className="flex flex-wrap gap-4 mt-2 text-xs font-mono text-faint">
              {action.rollFormula && <span>To Hit: <span className="text-stone-300">{withProfResolved(action.rollFormula)}</span></span>}
              {action.damageFormula && <span>Damage: <span className="text-stone-300">{withProfResolved(action.damageFormula)}</span></span>}
              {action.range && <span>Range: <span className="text-stone-300">{action.range}</span></span>}
              {action.resourceCost && <span>Cost: <span className="text-yellow-600">{action.resourceCost}</span></span>}
            </div>
          </div>
          <div className="flex flex-col gap-1.5 flex-shrink-0 items-end">
            <div className="flex gap-1.5">
              {action.rollFormula && (
                <button onClick={() => onRoll(action, withProfResolved(action.rollFormula))} disabled={rolling === action.id}
                  className="btn-primary px-3 py-1.5 text-xs">
                  <Zap size={12} />{rolling === action.id ? "..." : "Roll"}
                </button>
              )}
              {action.damageFormula && action.damageFormula !== action.rollFormula && (
                <button onClick={() => onRoll(action, withProfResolved(action.damageFormula))} disabled={rolling === action.id}
                  className="btn-ghost px-3 py-1.5 text-xs">
                  <Dices size={12} />Dmg
                </button>
              )}
              {linkedSlot && (
                <button onClick={onCast} disabled={!canCast} title={canCast ? `Expend 1 ${SPELL_SLOT_LABELS[linkedSlot.level]} slot` : "No slots remaining"}
                  className={`px-3 py-1.5 text-xs rounded border font-display tracking-wider transition-colors ${canCast ? "border-purple-700 text-purple-300 hover:bg-purple-900/30" : "border-stone-700 text-faint opacity-40 cursor-not-allowed"}`}>
                  ✦ Cast
                </button>
              )}
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => setEditing(true)} className="btn-ghost px-2 py-1 text-xs"><Pencil size={11} /></button>
              <button onClick={() => onDelete(action.id)} className="btn-ghost px-2 py-1 text-xs hover:text-red-400"><Trash2 size={11} /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


const ITEM_TIERS: Record<string, { label: string; border: string; glow: string }> = {
  Common:    { label: "Common",    border: "#6b7280", glow: "rgba(107,114,128,0.15)" },
  Uncommon:  { label: "Uncommon",  border: "#22c55e", glow: "rgba(34,197,94,0.12)" },
  Rare:      { label: "Rare",      border: "#3b82f6", glow: "rgba(59,130,246,0.15)" },
  "Very Rare": { label: "Very Rare", border: "#a855f7", glow: "rgba(168,85,247,0.15)" },
  Legendary: { label: "Legendary", border: "#f59e0b", glow: "rgba(245,158,11,0.2)" },
  Mythic:    { label: "Mythic",    border: "#ef4444", glow: "rgba(239,68,68,0.18)" },
  Relic:     { label: "Relic",     border: "#e879f9", glow: "rgba(232,121,249,0.15)" },
  Artifact:  { label: "Artifact",  border: "#f97316", glow: "rgba(249,115,22,0.2)" },
  Primordial:{ label: "Primordial",border: "#06b6d4", glow: "rgba(6,182,212,0.18)" },
  Divine:    { label: "Divine",    border: "#fde68a", glow: "rgba(253,230,138,0.2)" },
  Celestial: { label: "Celestial", border: "#c7d2fe", glow: "rgba(199,210,254,0.2)" },
};
const TIER_NAMES = Object.keys(ITEM_TIERS);

function ItemActionGroups({ itemActionsMap, rolling, onRoll, deleteAction, castSpell, spellSlots, profBonus, onSaved, attrMap }: {
  itemActionsMap: { item: InventoryItem; actions: Action[] }[];
  rolling: string | null;
  onRoll: (action: Action, formula: string) => void;
  deleteAction: (id: string) => Promise<void>;
  castSpell: (action: Action) => Promise<void>;
  spellSlots: SpellSlot[];
  profBonus: number;
  onSaved: () => void;
  attrMap: Record<string, number>;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  function toggle(id: string) {
    setCollapsed(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  return (
    <>
      {itemActionsMap.map(({ item, actions }) => {
        const isCollapsed = collapsed.has(item.id);
        const tier = item.tier ? ITEM_TIERS[item.tier] : null;
        return (
          <div key={item.id} className="mt-3">
            <button onClick={() => toggle(item.id)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg mb-1 text-left transition-colors hover:bg-stone-800/50"
              style={{ background: "var(--bg-raised)", borderLeft: tier ? `3px solid ${tier.border}` : "3px solid var(--border)" }}>
              <Package size={13} className="text-faint flex-shrink-0" />
              {item.imageUrl && (
                <img src={item.imageUrl} alt="" className="w-5 h-5 rounded object-cover flex-shrink-0"
                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
              )}
              <span className="font-display text-sm text-stone-200 flex-1 truncate">{item.name}</span>
              {tier && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border flex-shrink-0" style={{ borderColor: tier.border, color: tier.border }}>{tier.label}</span>}
              {item.equipped && <span className="tag text-xs border-yellow-800 text-yellow-600 flex-shrink-0">Equipped</span>}
              <span className="text-xs font-mono text-faint flex-shrink-0">{actions.length} action{actions.length !== 1 ? "s" : ""}</span>
              <span className="text-faint text-xs flex-shrink-0">{isCollapsed ? "▼" : "▲"}</span>
            </button>
            {!isCollapsed && (
              <div className="space-y-1.5 pl-1">
                {actions.map(action => (
                  <div key={action.id}>
                    <ActionCard action={action} rolling={rolling} onRoll={onRoll} onDelete={deleteAction}
                      onCast={() => castSpell(action)} spellSlots={spellSlots} profBonus={profBonus} onSaved={onSaved} attrMap={attrMap} />
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function InventoryTab({ character, quests, onRoll, onSaved }: { character: Character; quests: { id: string; name: string }[]; onRoll: (action: Action, formula: string) => void; onSaved: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [newItem, setNewItem] = useState({ name: "", description: "", quantity: 1, weight: "", equipped: false });

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: character.id,
        name: newItem.name,
        description: newItem.description || null,
        quantity: newItem.quantity,
        weight: newItem.weight ? parseFloat(newItem.weight) : null,
        equipped: newItem.equipped,
      }),
    });
    setShowAdd(false);
    setNewItem({ name: "", description: "", quantity: 1, weight: "", equipped: false });
    onSaved();
  }

  async function toggleEquipped(item: InventoryItem) {
    await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ equipped: !item.equipped }),
    });
    onSaved();
  }

  async function updateQuantity(item: InventoryItem, qty: number) {
    await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: Math.max(0, qty) }),
    });
    onSaved();
  }

  async function deleteItem(id: string) {
    await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    onSaved();
  }

  const sorted = [...character.inventoryItems].sort((a, b) => a.name.localeCompare(b.name));
  const filtered = search.trim()
    ? sorted.filter(i => i.name.toLowerCase().includes(search.toLowerCase()) || (i.description ?? "").toLowerCase().includes(search.toLowerCase()))
    : sorted;
  const equipped = filtered.filter(i => i.equipped);
  const unequipped = filtered.filter(i => !i.equipped);
  const totalWeight = character.inventoryItems.reduce((sum, i) => sum + (i.weight ?? 0) * i.quantity, 0);

  function renderItem(item: InventoryItem, isEquipped: boolean) {
    return (
      <div key={item.id}>
      <InventoryItemRow
        item={item}
        isEquipped={isEquipped}
        characterId={character.id}
        quests={quests}
        onRoll={onRoll}
        onToggle={() => toggleEquipped(item)}
        onQty={(qty) => updateQuantity(item, qty)}
        onDelete={() => deleteItem(item.id)}
        onSaved={onSaved}
      />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center gap-2">
        <input
          className="field-input flex-1 text-sm"
          placeholder="Search items..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button onClick={() => setShowAdd(true)} className="btn-ghost text-sm flex-shrink-0"><Plus size={13} /> Add Item</button>
      </div>
      <p className="text-xs text-faint font-mono -mt-2">
        {filtered.length}{search ? ` of ${character.inventoryItems.length}` : ""} items{totalWeight > 0 && ` · ${totalWeight.toFixed(1)} lbs total`}
      </p>
      {showAdd && (
        <div className="card">
          <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Item</h3></div>
          <div className="card-body">
            <form onSubmit={addItem} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="field-label">Item Name</label>
                <input className="field-input" value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} placeholder="Longsword +1" required />
              </div>
              <div>
                <label className="field-label">Quantity</label>
                <input type="number" min={0} className="field-input" value={newItem.quantity} onChange={e => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 1 })} />
              </div>
              <div>
                <label className="field-label">Weight (lbs)</label>
                <input type="number" step="0.1" className="field-input" value={newItem.weight} onChange={e => setNewItem({ ...newItem, weight: e.target.value })} placeholder="3.0" />
              </div>
              <div className="col-span-2">
                <label className="field-label">Description / Properties</label>
                <textarea className="field-input h-16 resize-none" value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} placeholder="A magical longsword. +1 to attack and damage rolls." />
              </div>
              <div className="col-span-2 flex items-center gap-3">
                <input type="checkbox" id="newEquipped" checked={newItem.equipped} onChange={e => setNewItem({ ...newItem, equipped: e.target.checked })} className="w-4 h-4 accent-yellow-500" />
                <label htmlFor="newEquipped" className="text-sm text-muted cursor-pointer">Currently equipped</label>
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" className="btn-primary text-sm">Add Item</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {character.inventoryItems.length === 0 && !showAdd && (
        <div className="card text-center py-10 text-muted italic">
          <Package size={32} className="mx-auto text-faint mb-3" />
          No items yet. Add weapons, armor, and loot.
        </div>
      )}
      {equipped.length > 0 && (
        <div>
          <h3 className="field-label mb-2">Equipped</h3>
          <div className="space-y-2">{equipped.map(item => renderItem(item, true))}</div>
        </div>
      )}
      {unequipped.length > 0 && (
        <div>
          {equipped.length > 0 && <h3 className="field-label mb-2 mt-2">Carried</h3>}
          <div className="space-y-2">{unequipped.map(item => renderItem(item, false))}</div>
        </div>
      )}
    </div>
  );
}

function InventoryItemRow({ item, isEquipped, characterId, quests, onRoll, onToggle, onQty, onDelete, onSaved }: {
  item: InventoryItem;
  isEquipped: boolean;
  characterId: string;
  quests: { id: string; name: string }[];
  onRoll: (action: Action, formula: string) => void;
  onToggle: () => void | Promise<void>;
  onQty: (qty: number) => void | Promise<void>;
  onDelete: () => void | Promise<void>;
  onSaved: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editState, setEditState] = useState({ name: item.name, description: item.description ?? "", weight: item.weight?.toString() ?? "", imageUrl: item.imageUrl ?? "", tier: item.tier ?? "", maxCharges: item.maxCharges?.toString() ?? "", rechargeRule: item.rechargeRule ?? "" });
  const [statBonuses, setStatBonuses] = useState<{stat: string; bonus: number}[]>(item.statBonuses ?? []);
  const [showAddAction, setShowAddAction] = useState(false);
  const [newAction, setNewAction] = useState({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "", description: "" });
  const [showAddSpell, setShowAddSpell] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [newSpell, setNewSpell] = useState({ name: "", description: "", damageFormula: "", damageType: "", saveType: "", saveAttribute: "", chargesRequired: "1", usesPerDay: "" });
  const itemActions = item.actions ?? [];
  const itemSpells = item.itemSpells ?? [];

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveError(null);
    const res = await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editState.name,
        description: editState.description || null,
        weight: editState.weight ? parseFloat(editState.weight) : null,
        imageUrl: editState.imageUrl || null,
        tier: editState.tier || null,
        maxCharges: editState.maxCharges ? parseInt(editState.maxCharges) : null,
        rechargeRule: editState.rechargeRule || null,
        statBonuses: statBonuses.length > 0 ? statBonuses : null,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setSaveError(data.error ? JSON.stringify(data.error) : `Save failed (${res.status})`);
      return;
    }
    setEditing(false);
    onSaved();
  }

  async function useCharge(count: number) {
    const newCharges = Math.max(0, (item.charges ?? item.maxCharges ?? 0) - count);
    await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ charges: newCharges }),
    });
    onSaved();
  }

  async function restoreCharges() {
    await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ charges: item.maxCharges }),
    });
    onSaved();
  }

  async function linkQuest(questId: string | null) {
    await fetch(`/api/inventory/${item.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId }),
    });
    onSaved();
  }

  async function useItemSpell(spell: ItemSpell) {
    // Decrement charges if charge-based
    if (item.maxCharges !== null) {
      await useCharge(spell.chargesRequired);
    } else if (spell.usesPerDay !== null) {
      await fetch(`/api/item-spells/${spell.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usesUsed: spell.usesUsed + 1 }),
      });
      onSaved();
    }
    // Roll damage if formula exists
    if (spell.damageFormula) {
      const fakeAction: Action = {
        id: "", name: `${spell.name} (${item.name})`, description: spell.description,
        rollFormula: spell.damageFormula, damageFormula: spell.damageFormula,
        damageType: spell.damageType, range: null, resourceCost: null, tags: [],
        sortOrder: 0, inventoryItemId: item.id, spellSlotLevel: null,
        proficiency: "NONE", actionType: "ACTION",
      };
      onRoll(fakeAction, spell.damageFormula);
    } else {
      onSaved();
    }
  }

  async function resetSpellUses(spell: ItemSpell) {
    await fetch(`/api/item-spells/${spell.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usesUsed: 0 }),
    });
    onSaved();
  }

  async function addItemSpell(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/item-spells", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inventoryItemId: item.id,
        name: newSpell.name,
        description: newSpell.description || null,
        damageFormula: newSpell.damageFormula || null,
        damageType: newSpell.damageType || null,
        saveType: newSpell.saveType || null,
        saveAttribute: newSpell.saveAttribute || null,
        chargesRequired: parseInt(newSpell.chargesRequired) || 1,
        usesPerDay: newSpell.usesPerDay ? parseInt(newSpell.usesPerDay) : null,
      }),
    });
    setNewSpell({ name: "", description: "", damageFormula: "", damageType: "", saveType: "", saveAttribute: "", chargesRequired: "1", usesPerDay: "" });
    setShowAddSpell(false); onSaved();
  }

  async function deleteItemSpell(spellId: string) {
    await fetch(`/api/item-spells/${spellId}`, { method: "DELETE" });
    onSaved();
  }

  async function addItemAction(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId,
        inventoryItemId: item.id,
        name: newAction.name,
        rollFormula: newAction.rollFormula || null,
        damageFormula: newAction.damageFormula || null,
        damageType: newAction.damageType || null,
        range: newAction.range || null,
        description: newAction.description || null,
        tags: ["item"],
      }),
    });
    setShowAddAction(false);
    setNewAction({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "", description: "" });
    onSaved();
  }

  async function deleteAction(actionId: string) {
    await fetch(`/api/actions/${actionId}`, { method: "DELETE" });
    onSaved();
  }

  const tierStyle = item.tier ? ITEM_TIERS[item.tier] : null;
  const cardStyle = tierStyle
    ? { borderColor: tierStyle.border, boxShadow: `0 0 8px ${tierStyle.glow}` }
    : isEquipped ? { borderColor: "rgba(212,168,58,0.3)" } : {};
  return (
    <div className="card transition-colors" style={cardStyle}>
      {/* Main row */}
      <div className="card-body py-3 flex items-start gap-3">
        <button onClick={onToggle} title={isEquipped ? "Unequip" : "Equip"}
          className={`w-5 h-5 rounded border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-colors ${isEquipped ? "border-yellow-500" : "border-stone-600 hover:border-stone-400"}`}
          style={isEquipped ? { background: "rgba(212,168,58,0.2)" } : {}}>
          {isEquipped && <Check size={11} className="text-yellow-500" />}
        </button>
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
          <div className="flex items-center gap-2 flex-wrap">
            {item.imageUrl && (
              <img src={item.imageUrl} alt="" className="w-7 h-7 rounded object-cover flex-shrink-0 border border-stone-700"
                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
            )}
            <p className="font-display text-sm text-stone-200">{item.name}</p>
            {tierStyle && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: tierStyle.border, color: tierStyle.border }}>
                {item.tier}
              </span>
            )}
            {item.maxCharges !== null && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-cyan-800 text-cyan-400">
                {item.charges ?? item.maxCharges}/{item.maxCharges} charges
              </span>
            )}
            {itemActions.length > 0 && (
              <span className="tag text-xs border-blue-800 text-blue-400">{itemActions.length} action{itemActions.length !== 1 ? "s" : ""}</span>
            )}
            {itemSpells.length > 0 && (
              <span className="tag text-xs border-purple-800 text-purple-400">{itemSpells.length} spell{itemSpells.length !== 1 ? "s" : ""}</span>
            )}
            {item.quest && (
              <span className="tag text-xs border-amber-700 text-amber-400 flex items-center gap-1" title={`Quest: ${item.quest.name}`}>
                <MapIcon size={9} /> {item.quest.name}
              </span>
            )}
          </div>
          {item.description && (
            <div className="text-xs text-muted italic mt-0.5 line-clamp-1">
              {item.description}
            </div>
          )}
          {item.weight && <p className="text-xs text-faint font-mono mt-0.5">{item.weight} lbs</p>}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={() => onQty(item.quantity - 1)} className="w-6 h-6 rounded border border-stone-700 text-muted hover:text-stone-200 flex items-center justify-center">−</button>
          <span className="font-mono text-sm w-6 text-center">{item.quantity}</span>
          <button onClick={() => onQty(item.quantity + 1)} className="w-6 h-6 rounded border border-stone-700 text-muted hover:text-stone-200 flex items-center justify-center">+</button>
          <button onClick={() => { setEditing(true); setExpanded(true); }} className="text-faint hover:text-stone-300 ml-0.5" title="Edit item"><Pencil size={12} /></button>
          <button onClick={() => setExpanded(!expanded)} className="text-faint hover:text-stone-300 text-xs px-0.5">{expanded ? "▲" : "▼"}</button>
          <button onClick={onDelete} className="text-faint hover:text-red-400"><Trash2 size={13} /></button>
        </div>
      </div>

      {/* Expanded panel */}
      {expanded && (
        <div className="border-t border-stone-800 px-4 pb-3 pt-2 space-y-3">

          {/* Quest link — inline, always visible */}
          {quests.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-amber-400 flex-shrink-0"><MapIcon size={11} /></span>
              <select
                className="field-input text-xs py-0.5 flex-1"
                value={item.questId ?? ""}
                onChange={e => linkQuest(e.target.value || null)}
              >
                <option value="">— not a quest item —</option>
                {quests.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
              </select>
            </div>
          )}

          {/* Edit form */}
          {editing ? (
            <form onSubmit={saveEdit} className="space-y-2">
              <p className="field-label text-xs">Edit Item</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                  <input className="field-input text-sm" value={editState.name} onChange={e => setEditState({...editState, name: e.target.value})} placeholder="Item name" required />
                </div>
                <div>
                  <label className="field-label text-xs">Tier</label>
                  <select className="field-input text-sm" value={editState.tier} onChange={e => setEditState({...editState, tier: e.target.value})}>
                    <option value="">— none —</option>
                    {TIER_NAMES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label text-xs">Weight (lbs)</label>
                  <input type="number" step="0.1" className="field-input text-sm" value={editState.weight} onChange={e => setEditState({...editState, weight: e.target.value})} placeholder="0.0" />
                </div>
                <div className="col-span-2">
                  <label className="field-label text-xs">Image URL</label>
                  <input className="field-input text-sm font-mono" value={editState.imageUrl} onChange={e => setEditState({...editState, imageUrl: e.target.value})} placeholder="https://example.com/sword.png" />
                </div>
                <div>
                  <label className="field-label text-xs">Max Charges</label>
                  <input type="number" min={0} className="field-input text-sm" value={editState.maxCharges} onChange={e => setEditState({...editState, maxCharges: e.target.value})} placeholder="e.g. 10" />
                </div>
                <div>
                  <label className="field-label text-xs">Recharge Rule</label>
                  <input className="field-input text-sm" value={editState.rechargeRule} onChange={e => setEditState({...editState, rechargeRule: e.target.value})} placeholder="At dawn, 1d6 at dawn..." />
                </div>
                <div className="col-span-2">
                  <label className="field-label text-xs">Stat Bonuses (when equipped)</label>
                  <div className="space-y-1.5">
                    {statBonuses.map((sb, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input className="field-input text-sm flex-1" value={sb.stat}
                          onChange={e => setStatBonuses(prev => prev.map((s, j) => j === i ? {...s, stat: e.target.value} : s))}
                          placeholder="Spell Save DC, AC, Speed..." />
                        <input type="number" className="field-input text-sm w-20" value={sb.bonus}
                          onChange={e => setStatBonuses(prev => prev.map((s, j) => j === i ? {...s, bonus: parseInt(e.target.value) || 0} : s))}
                          placeholder="+1" />
                        <button type="button" onClick={() => setStatBonuses(prev => prev.filter((_, j) => j !== i))} className="text-faint hover:text-red-400 flex-shrink-0"><X size={12} /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setStatBonuses(prev => [...prev, {stat: "", bonus: 0}])}
                      className="btn-ghost text-xs py-0.5 w-full"><Plus size={10} /> Add Stat Bonus</button>
                  </div>
                </div>
                <div className="col-span-2">
                  <textarea className="field-input text-sm h-24 resize-none" value={editState.description}
                    onChange={e => setEditState({...editState, description: e.target.value})}
                    placeholder="Supports **bold**, *italic*, - bullet lists, > blockquotes..." />
                </div>
              </div>
              {saveError && (
                <p className="text-xs text-red-400 bg-red-900/20 font-mono px-2 py-1 rounded">{saveError}</p>
              )}
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => { setEditing(false); setSaveError(null); }} className="btn-ghost text-xs px-2 py-1">Cancel</button>
                <button type="submit" className="btn-primary text-xs px-2 py-1"><Check size={11} /> Save</button>
              </div>
            </form>
          ) : (
            item.description && (
              <div className="markdown-body text-sm text-muted">
                <ReactMarkdown>{item.description ?? ""}</ReactMarkdown>
              </div>
            )
          )}

          {/* Charge tracker */}
          {item.maxCharges !== null && !editing && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="field-label text-xs flex items-center gap-1.5">
                  <Flame size={11} className="text-cyan-400" /> Charges
                  {item.rechargeRule && <span className="text-faint font-mono text-[10px]">({item.rechargeRule})</span>}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-cyan-400">{item.charges ?? item.maxCharges}/{item.maxCharges}</span>
                  {(item.charges ?? item.maxCharges) < item.maxCharges && (
                    <button onClick={restoreCharges} className="text-faint hover:text-cyan-400 text-xs flex items-center gap-0.5" title="Restore all charges">
                      <RotateCcw size={10} />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: item.maxCharges }).map((_, i) => {
                  const current = item.charges ?? item.maxCharges!;
                  const isUsed = i >= current;
                  return (
                    <button key={i} onClick={() => isUsed ? restoreCharges() : useCharge(1)}
                      title={isUsed ? "Restore charge" : "Use charge"}
                      className={`w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center ${isUsed ? "bg-stone-800 border-stone-600 opacity-40" : "border-cyan-600 hover:bg-cyan-900/30"}`}>
                      {!isUsed && <span className="w-2 h-2 rounded-full bg-cyan-500 block" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Item Spells */}
          {itemSpells.length > 0 && !editing && (
            <div className="space-y-2">
              <p className="field-label text-xs mb-1 flex items-center gap-1.5"><Zap size={11} className="text-purple-400" /> Item Spells</p>
              {itemSpells.map(spell => {
                const usable = item.maxCharges !== null
                  ? (item.charges ?? item.maxCharges!) >= spell.chargesRequired
                  : spell.usesPerDay !== null
                    ? spell.usesUsed < spell.usesPerDay
                    : true;
                const usesLeft = spell.usesPerDay !== null ? spell.usesPerDay - spell.usesUsed : null;
                return (
                  <div key={spell.id} className="flex items-center justify-between rounded px-3 py-2 gap-3" style={{ background: "var(--bg-raised)" }}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-xs text-purple-300">{spell.name}</span>
                        {item.maxCharges !== null && (
                          <span className="text-[10px] font-mono text-cyan-400 border border-cyan-800 px-1 rounded">{spell.chargesRequired} charge{spell.chargesRequired !== 1 ? "s" : ""}</span>
                        )}
                        {spell.usesPerDay !== null && (
                          <span className={`text-[10px] font-mono px-1 rounded border ${usable ? "text-purple-300 border-purple-800" : "text-faint border-stone-700 opacity-50"}`}>
                            {usesLeft}/{spell.usesPerDay}/day
                          </span>
                        )}
                        {spell.damageType && <span className="tag text-[10px]">{spell.damageType}</span>}
                        {spell.saveType === "DC" && <span className="text-[10px] text-purple-300 font-mono">{spell.saveAttribute} save</span>}
                      </div>
                      {spell.damageFormula && <p className="text-xs font-mono text-stone-400 mt-0.5">{spell.damageFormula}</p>}
                      {spell.description && <p className="text-xs text-muted italic mt-0.5 line-clamp-1">{spell.description}</p>}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {spell.usesPerDay !== null && spell.usesUsed > 0 && (
                        <button onClick={() => resetSpellUses(spell)} title="Reset daily uses" className="text-faint hover:text-purple-400"><RotateCcw size={10} /></button>
                      )}
                      <button onClick={() => usable ? useItemSpell(spell) : undefined}
                        disabled={!usable}
                        className={`px-2 py-1 rounded border text-xs font-display tracking-wider transition-colors flex items-center gap-1 ${usable ? "border-purple-700 text-purple-300 hover:bg-purple-900/30" : "border-stone-700 text-faint opacity-40 cursor-not-allowed"}`}>
                        <Zap size={10} /> {spell.damageFormula ? "Use & Roll" : "Use"}
                      </button>
                      <button onClick={() => deleteItemSpell(spell.id)} className="text-faint hover:text-red-400"><Trash2 size={11} /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add item spell button */}
          {!editing && !showAddSpell && (
            <button onClick={() => setShowAddSpell(true)} className="btn-ghost text-xs w-full">
              <Plus size={11} /> Add Item Spell
            </button>
          )}
          {!editing && showAddSpell && (
            <form onSubmit={addItemSpell} className="space-y-2 p-3 rounded-lg" style={{ background: "var(--bg-raised)" }}>
              <p className="field-label text-xs">New Item Spell for {item.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                  <input className="field-input text-sm py-1" value={newSpell.name} onChange={e => setNewSpell({ ...newSpell, name: e.target.value })} placeholder="Spell name" required />
                </div>
                <input className="field-input text-sm py-1 font-mono" value={newSpell.damageFormula} onChange={e => setNewSpell({ ...newSpell, damageFormula: e.target.value })} placeholder="Damage: 3d6" />
                <input className="field-input text-sm py-1" value={newSpell.damageType} onChange={e => setNewSpell({ ...newSpell, damageType: e.target.value })} placeholder="Damage type" />
                <input className="field-input text-sm py-1" value={newSpell.saveType} onChange={e => setNewSpell({ ...newSpell, saveType: e.target.value })} placeholder="Save: DC or ATTACK" />
                <input className="field-input text-sm py-1" value={newSpell.saveAttribute} onChange={e => setNewSpell({ ...newSpell, saveAttribute: e.target.value })} placeholder="Save attr: DEX" />
                <div>
                  <label className="field-label text-xs">Charges Required</label>
                  <input type="number" min={0} className="field-input text-sm py-1" value={newSpell.chargesRequired} onChange={e => setNewSpell({ ...newSpell, chargesRequired: e.target.value })} />
                </div>
                <div>
                  <label className="field-label text-xs">Uses/Day (alt to charges)</label>
                  <input type="number" min={0} className="field-input text-sm py-1" value={newSpell.usesPerDay} onChange={e => setNewSpell({ ...newSpell, usesPerDay: e.target.value })} placeholder="e.g. 1" />
                </div>
                <div className="col-span-2">
                  <input className="field-input text-sm py-1 w-full" value={newSpell.description} onChange={e => setNewSpell({ ...newSpell, description: e.target.value })} placeholder="Description" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAddSpell(false)} className="btn-ghost text-xs px-2 py-1">Cancel</button>
                <button type="submit" className="btn-primary text-xs px-2 py-1">Add Spell</button>
              </div>
            </form>
          )}

          {/* Item actions */}
          {itemActions.length > 0 && !editing && (
            <div className="space-y-1.5">
              <p className="field-label text-xs mb-1">Item Actions</p>
              {itemActions.map(action => (
                <div key={action.id} className="flex items-center justify-between bg-stone-900/50 rounded px-3 py-1.5 gap-3">
                  <div className="flex-1 min-w-0">
                    <span className="font-display text-xs text-gold">{action.name}</span>
                    {action.damageType && <span className="tag text-xs ml-2">{action.damageType}</span>}
                    <div className="font-mono text-xs text-faint mt-0.5 flex gap-3">
                      {action.rollFormula && <span>{action.rollFormula}</span>}
                      {action.damageFormula && <span>{action.damageFormula}</span>}
                      {action.range && <span>{action.range}</span>}
                    </div>
                  </div>
                  <button onClick={() => deleteAction(action.id)} className="text-faint hover:text-red-400 flex-shrink-0"><Trash2 size={11} /></button>
                </div>
              ))}
            </div>
          )}

          {/* Add action form */}
          {!editing && (showAddAction ? (
            <form onSubmit={addItemAction} className="space-y-2 pt-1">
              <p className="field-label text-xs">New Action for {item.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="col-span-2">
                  <input className="field-input text-sm py-1" value={newAction.name} onChange={e => setNewAction({ ...newAction, name: e.target.value })} placeholder="Action name (e.g. Slash)" required />
                </div>
                <input className="field-input text-sm py-1 font-mono" value={newAction.rollFormula} onChange={e => setNewAction({ ...newAction, rollFormula: e.target.value })} placeholder="To hit: 1d20+STR" />
                <input className="field-input text-sm py-1 font-mono" value={newAction.damageFormula} onChange={e => setNewAction({ ...newAction, damageFormula: e.target.value })} placeholder="Damage: 1d8+STR" />
                <input className="field-input text-sm py-1" value={newAction.damageType} onChange={e => setNewAction({ ...newAction, damageType: e.target.value })} placeholder="Damage type" />
                <input className="field-input text-sm py-1" value={newAction.range} onChange={e => setNewAction({ ...newAction, range: e.target.value })} placeholder="Range: 5 ft" />
                <div className="col-span-2">
                  <input className="field-input text-sm py-1 w-full" value={newAction.description} onChange={e => setNewAction({ ...newAction, description: e.target.value })} placeholder="Description" />
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAddAction(false)} className="btn-ghost text-xs px-2 py-1">Cancel</button>
                <button type="submit" className="btn-primary text-xs px-2 py-1">Add Action</button>
              </div>
            </form>
          ) : (
            <button onClick={() => setShowAddAction(true)} className="btn-ghost text-xs w-full mt-1">
              <Plus size={11} /> Add Action to {item.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AbilitiesTab({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [newAbility, setNewAbility] = useState({ name: "", description: "", uses: "", maxUses: "", recharge: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState({ name: "", description: "", uses: "", maxUses: "", recharge: "" });

  async function addAbility(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/abilities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        characterId: character.id,
        name: newAbility.name,
        description: newAbility.description || null,
        uses: newAbility.uses ? parseInt(newAbility.uses) : null,
        maxUses: newAbility.maxUses ? parseInt(newAbility.maxUses) : null,
        recharge: newAbility.recharge || null,
      }),
    });
    setShowAdd(false);
    setNewAbility({ name: "", description: "", uses: "", maxUses: "", recharge: "" });
    onSaved();
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingId) return;
    await fetch(`/api/abilities/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editState.name,
        description: editState.description || null,
        uses: editState.uses ? parseInt(editState.uses) : null,
        maxUses: editState.maxUses ? parseInt(editState.maxUses) : null,
        recharge: editState.recharge || null,
      }),
    });
    setEditingId(null);
    onSaved();
  }

  async function useAbility(ability: ClassAbility) {
    if (ability.uses === null || ability.uses <= 0) return;
    await fetch(`/api/abilities/${ability.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uses: ability.uses - 1 }),
    });
    onSaved();
  }

  async function restoreAbility(ability: ClassAbility) {
    await fetch(`/api/abilities/${ability.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uses: ability.maxUses }),
    });
    onSaved();
  }

  async function deleteAbility(id: string) {
    await fetch(`/api/abilities/${id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div className="space-y-3 max-w-2xl">
      <div className="flex justify-end">
        <button onClick={() => setShowAdd(true)} className="btn-ghost text-sm"><Plus size={13} /> Add Ability</button>
      </div>

      {showAdd && (
        <div className="card">
          <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Class Ability</h3></div>
          <div className="card-body">
            <form onSubmit={addAbility} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="field-label">Ability Name</label>
                <input className="field-input" value={newAbility.name} onChange={e => setNewAbility({...newAbility, name: e.target.value})} placeholder="Second Wind, Bardic Inspiration..." required />
              </div>
              <div>
                <label className="field-label">Uses (current)</label>
                <input type="number" min={0} className="field-input" value={newAbility.uses} onChange={e => setNewAbility({...newAbility, uses: e.target.value})} placeholder="Leave blank if unlimited" />
              </div>
              <div>
                <label className="field-label">Max Uses</label>
                <input type="number" min={1} className="field-input" value={newAbility.maxUses} onChange={e => setNewAbility({...newAbility, maxUses: e.target.value})} placeholder="e.g. 3" />
              </div>
              <div className="col-span-2">
                <label className="field-label">Recharge</label>
                <input className="field-input" value={newAbility.recharge} onChange={e => setNewAbility({...newAbility, recharge: e.target.value})} placeholder="Short Rest, Long Rest, Dawn..." />
              </div>
              <div className="col-span-2">
                <label className="field-label">Description</label>
                <textarea className="field-input h-24 resize-none" value={newAbility.description}
                  onChange={e => setNewAbility({...newAbility, description: e.target.value})}
                  placeholder="Supports **bold**, *italic*, - lists, > quotes..." />
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" className="btn-primary text-sm">Add Ability</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {character.classAbilities.length === 0 && !showAdd && (
        <div className="card text-center py-10 text-muted italic">
          <Star size={28} className="mx-auto text-faint mb-3" />
          No class abilities yet. Add features, traits, and special abilities.
        </div>
      )}

      {character.classAbilities.map(ability => (
        <div key={ability.id} className="card hover:border-stone-600 transition-colors">
          {editingId === ability.id ? (
            <>
              <div className="card-header flex items-center justify-between">
                <h3 className="font-display tracking-wider text-sm text-gold">Edit Ability</h3>
                <button onClick={() => setEditingId(null)} className="text-faint hover:text-stone-300"><X size={14} /></button>
              </div>
              <div className="card-body">
                <form onSubmit={saveEdit} className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="field-label">Name</label>
                    <input className="field-input" value={editState.name} onChange={e => setEditState({...editState, name: e.target.value})} required />
                  </div>
                  <div>
                    <label className="field-label">Uses (current)</label>
                    <input type="number" min={0} className="field-input" value={editState.uses} onChange={e => setEditState({...editState, uses: e.target.value})} />
                  </div>
                  <div>
                    <label className="field-label">Max Uses</label>
                    <input type="number" min={1} className="field-input" value={editState.maxUses} onChange={e => setEditState({...editState, maxUses: e.target.value})} />
                  </div>
                  <div className="col-span-2">
                    <label className="field-label">Recharge</label>
                    <input className="field-input" value={editState.recharge} onChange={e => setEditState({...editState, recharge: e.target.value})} placeholder="Short Rest, Long Rest..." />
                  </div>
                  <div className="col-span-2">
                    <label className="field-label">Description</label>
                    <textarea className="field-input h-24 resize-none" value={editState.description}
                      onChange={e => setEditState({...editState, description: e.target.value})}
                      placeholder="Supports **bold**, *italic*, - lists..." />
                  </div>
                  <div className="col-span-2 flex gap-2 justify-end">
                    <button type="button" onClick={() => setEditingId(null)} className="btn-ghost text-sm">Cancel</button>
                    <button type="submit" className="btn-primary text-sm"><Check size={12} /> Save</button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <div className="card-body">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-gold">{ability.name}</h3>
                    {ability.recharge && (
                      <span className="tag text-xs border-blue-800 text-blue-400">{ability.recharge}</span>
                    )}
                    {ability.maxUses !== null && (
                      <span className="font-mono text-xs text-faint">
                        {ability.uses ?? 0}/{ability.maxUses} uses
                      </span>
                    )}
                  </div>
                  {ability.description && (
                    <div className="markdown-body text-sm text-muted mt-1.5">
                      <ReactMarkdown>{ability.description ?? ""}</ReactMarkdown>
                    </div>
                  )}
                  {/* Use pips if maxUses set */}
                  {ability.maxUses !== null && (
                    <div className="flex gap-1.5 mt-2">
                      {Array.from({ length: ability.maxUses }).map((_, i) => {
                        const used = i >= (ability.uses ?? 0);
                        return (
                          <button key={i} onClick={() => useAbility(ability)}
                            title={used ? "Used" : "Click to use"}
                            className={`w-5 h-5 rounded-full border-2 transition-all flex items-center justify-center ${used ? "bg-stone-800 border-stone-600 opacity-40" : "border-gold hover:bg-yellow-900/30"}`}>
                            {!used && <span className="w-2 h-2 rounded-full bg-gold block" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  {ability.maxUses !== null && (ability.uses ?? 0) < ability.maxUses && (
                    <button onClick={() => restoreAbility(ability)} title="Restore all uses" className="btn-ghost px-2 py-1 text-xs">↺</button>
                  )}
                  <button onClick={() => { setEditingId(ability.id); setEditState({ name: ability.name, description: ability.description ?? "", uses: ability.uses?.toString() ?? "", maxUses: ability.maxUses?.toString() ?? "", recharge: ability.recharge ?? "" }); }}
                    className="btn-ghost px-2 py-1 text-xs"><Pencil size={11} /></button>
                  <button onClick={() => deleteAbility(ability.id)} className="btn-ghost px-2 py-1 text-xs hover:text-red-400"><Trash2 size={11} /></button>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function NotesTab({ character, onSaved }: { character: Character; onSaved: () => void }) {
  const [notes, setNotes] = useState(character.notes ?? "");
  const [resistances, setResistances] = useState((character.resistances ?? []).join(", "));
  const [immunities, setImmunities] = useState((character.immunities ?? []).join(", "));
  const [vulnerabilities, setVulnerabilities] = useState((character.vulnerabilities ?? []).join(", "));
  const [saving, setSaving] = useState(false);

  const splitTags = (s: string) => s.split(",").map(t => t.trim()).filter(Boolean);

  async function save() {
    setSaving(true);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        notes,
        resistances: splitTags(resistances),
        immunities: splitTags(immunities),
        vulnerabilities: splitTags(vulnerabilities),
      }),
    });
    setSaving(false);
    onSaved();
  }

  function TagChips({ value, color }: { value: string; color: string }) {
    const tags = value.split(",").map(t => t.trim()).filter(Boolean);
    if (!tags.length) return null;
    return (
      <div className="flex gap-1.5 flex-wrap mt-1.5">
        {tags.map(t => (
          <span key={t} className="text-[11px] px-2 py-0.5 rounded-full font-medium border"
            style={{ color, borderColor: color + "50", background: color + "18" }}>
            {t}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl">
      {/* Damage traits */}
      <div className="rounded-xl p-4 space-y-4" style={{ background: "var(--bg-raised)", border: "1px solid var(--border)" }}>
        <h3 className="text-xs font-mono uppercase tracking-widest" style={{ color: "var(--text-gold)" }}>Damage Traits</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="field-label flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-400 inline-block" /> Immunities
            </label>
            <input className="field-input text-sm" value={immunities}
              onChange={e => setImmunities(e.target.value)}
              placeholder="Fire, Poison, Charm..." />
            <TagChips value={immunities} color="#4ade80" />
          </div>
          <div>
            <label className="field-label flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-400 inline-block" /> Resistances
            </label>
            <input className="field-input text-sm" value={resistances}
              onChange={e => setResistances(e.target.value)}
              placeholder="Bludgeoning, Slashing..." />
            <TagChips value={resistances} color="#60a5fa" />
          </div>
          <div>
            <label className="field-label flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> Vulnerabilities
            </label>
            <input className="field-input text-sm" value={vulnerabilities}
              onChange={e => setVulnerabilities(e.target.value)}
              placeholder="Fire, Cold..." />
            <TagChips value={vulnerabilities} color="#f87171" />
          </div>
        </div>
        <p className="text-xs text-faint">Comma-separated. These appear in the GM's initiative tracker.</p>
      </div>

      {/* Notes */}
      <div>
        <label className="field-label mb-1.5">Character Notes</label>
        <textarea className="field-input w-full h-64 resize-y" value={notes} onChange={e => setNotes(e.target.value)}
          placeholder="Character backstory, session notes, NPC names, quest details..." />
      </div>

      <div className="flex justify-end">
        <button onClick={save} disabled={saving} className="btn-primary text-sm">
          <Check size={13} /> {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
