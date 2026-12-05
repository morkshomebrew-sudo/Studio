// src/app/dashboard/dice/page.tsx
"use client";
import { useState, useEffect } from "react";
import { Dices, Zap, RotateCcw, Copy, Check, Plus, Minus, Wand2, User } from "lucide-react";
import type { DiceRollResult, CampaignSummary } from "@/types";

const DICE_TYPES = [
  { label: "d4",   sides: 4,   color: "border-violet-700 hover:border-violet-500" },
  { label: "d6",   sides: 6,   color: "border-blue-700 hover:border-blue-500" },
  { label: "d8",   sides: 8,   color: "border-cyan-700 hover:border-cyan-500" },
  { label: "d10",  sides: 10,  color: "border-teal-700 hover:border-teal-500" },
  { label: "d12",  sides: 12,  color: "border-green-700 hover:border-green-500" },
  { label: "d20",  sides: 20,  color: "border-yellow-700 hover:border-yellow-500" },
  { label: "d100", sides: 100, color: "border-orange-700 hover:border-orange-500" },
];

// Stat tokens players might want to append
const STAT_TOKENS = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

const FORMULA_EXAMPLES = [
  "1d20", "2d6+3", "adv(1d20)", "dis(1d20)", "4d6", "8d6", "explode(1d6)", "1d20+STR",
];

interface RollDisplay {
  result: DiceRollResult;
  logId?: string;
  timestamp: Date;
}

interface CharacterSummary {
  id: string;
  name: string;
  attributes: { name: string; value: number; modifier: number | null; modifierOverride: boolean }[];
}

function calcMod(score: number) { return Math.floor((score - 10) / 2); }
function fmtMod(n: number) { return n >= 0 ? `+${n}` : `${n}`; }

const STAT_ABBR: Record<string, string> = {
  Strength: "STR", Dexterity: "DEX", Constitution: "CON",
  Intelligence: "INT", Wisdom: "WIS", Charisma: "CHA",
};

function buildModMap(attrs: CharacterSummary["attributes"]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of attrs) {
    const mod = (a.modifierOverride && a.modifier !== null) ? a.modifier : calcMod(a.value);
    const abbr = STAT_ABBR[a.name] ?? a.name.slice(0, 3).toUpperCase();
    map[abbr] = mod;
  }
  return map;
}

// Build a formula string from a dice counts map
function buildFormula(counts: Record<number, number>, modifier: number, statTokens: string[]): string {
  const parts = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([sides, n]) => `${n}d${sides}`);
  if (modifier !== 0) parts.push(modifier > 0 ? `${modifier}` : `${modifier}`);
  for (const tok of statTokens) parts.push(tok);
  return parts.join("+").replace("+-", "-") || "1d20";
}

export default function DiceRollerPage() {
  const [formula, setFormula] = useState("1d20");
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [rolls, setRolls] = useState<RollDisplay[]>([]);
  const [rolling, setRolling] = useState(false);
  const [error, setError] = useState("");

  // Builder state
  const [builderCounts, setBuilderCounts] = useState<Record<number, number>>({});
  const [builderMod, setBuilderMod] = useState(0);
  const [builderStatTokens, setBuilderStatTokens] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  // Character context for stat display
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [selectedCharId, setSelectedCharId] = useState("");

  const selectedChar = characters.find(c => c.id === selectedCharId) ?? null;
  const modMap = selectedChar ? buildModMap(selectedChar.attributes) : {};

  const builderFormula = buildFormula(builderCounts, builderMod, builderStatTokens);
  const builderHasDice = (Object.values(builderCounts) as number[]).some(n => n > 0);

  useEffect(() => {
    fetch("/api/campaigns").then(r => r.json()).then(d => {
      setCampaigns(d.data ?? []);
      if (d.data?.length > 0) setSelectedCampaign(d.data[0].id);
    });
    fetch("/api/characters").then(r => r.json()).then(d => {
      const chars = d.data ?? [];
      setCharacters(chars);
      if (chars.length > 0) setSelectedCharId(chars[0].id);
    });
  }, []);

  async function doRoll(formulaOverride?: string) {
    const f = formulaOverride ?? formula;
    if (!f.trim() || !selectedCampaign) return;
    setRolling(true);
    setError("");
    const body: Record<string, string> = { formula: f, campaignId: selectedCampaign };
    if (selectedCharId) body.characterId = selectedCharId;
    const res = await fetch("/api/dice/roll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setRolling(false);
    if (!res.ok) { setError(data.error ?? "Roll failed."); return; }
    setRolls(prev => [{ result: data.data.roll, logId: data.data.logId, timestamp: new Date() }, ...prev.slice(0, 9)]);
  }

  function adjustDie(sides: number, delta: number) {
    setBuilderCounts(prev => {
      const cur = prev[sides] ?? 0;
      const next = Math.max(0, cur + delta);
      return { ...prev, [sides]: next };
    });
  }

  function toggleStatToken(token: string) {
    setBuilderStatTokens(prev =>
      prev.includes(token) ? prev.filter(t => t !== token) : [...prev, token]
    );
  }

  function clearBuilder() {
    setBuilderCounts({});
    setBuilderMod(0);
    setBuilderStatTokens([]);
  }

  async function copyFormula() {
    await navigator.clipboard.writeText(builderFormula);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function getDieBadgeClass(die: { value: number; sides: number; dropped?: boolean }) {
    if (die.dropped) return "die-badge opacity-30 line-through";
    if (die.value === die.sides) return "die-badge die-badge-max";
    if (die.value === 1) return "die-badge die-badge-min";
    return "die-badge";
  }

  const latest = rolls[0];

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-display text-gold tracking-wider flex items-center gap-3">
          <Dices size={28} /> Dice Roller
        </h1>
        <p className="text-muted mt-1 italic">May fortune favour the bold.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Left column ── */}
        <div className="space-y-5">

          {/* Campaign + Character selectors */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Campaign</label>
              <select className="field-input" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}>
                {campaigns.length === 0 && <option value="">No campaigns</option>}
                {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label flex items-center gap-1.5"><User size={11} /> Character <span className="text-faint">(for stat mods)</span></label>
              <select className="field-input" value={selectedCharId} onChange={e => setSelectedCharId(e.target.value)}>
                <option value="">— none —</option>
                {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          {/* Formula input */}
          <div>
            <label className="field-label">Formula</label>
            <div className="flex gap-2">
              <input className="field-input font-mono flex-1" value={formula} onChange={e => setFormula(e.target.value)}
                onKeyDown={e => e.key === "Enter" && doRoll()} placeholder="1d20+STR, adv(1d20)..." />
              <button onClick={() => setFormula("")} className="btn-ghost px-2" title="Clear"><RotateCcw size={14} /></button>
            </div>
            {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
          </div>

          {/* Examples */}
          <div>
            <label className="field-label">Examples</label>
            <div className="flex flex-wrap gap-2">
              {FORMULA_EXAMPLES.map(ex => (
                <button key={ex} onClick={() => setFormula(ex)} className="tag hover:border-stone-500 hover:text-stone-300 cursor-pointer transition-colors">
                  {ex}
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => doRoll()} disabled={rolling || !selectedCampaign} className="btn-roll">
            <Zap size={16} />{rolling ? "Rolling..." : "Roll Dice"}
          </button>

          {/* ── Dice Builder ── */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h2 className="font-display text-sm tracking-wider flex items-center gap-2">
                <Wand2 size={13} className="text-gold" /> Dice Builder
              </h2>
              {(builderHasDice || builderStatTokens.length > 0 || builderMod !== 0) && (
                <button onClick={clearBuilder} className="text-faint hover:text-red-400 text-xs flex items-center gap-1">
                  <RotateCcw size={11} /> Clear
                </button>
              )}
            </div>
            <div className="card-body space-y-4">
              <p className="text-xs text-muted italic">Pick your dice and modifiers, then roll or copy the formula.</p>

              {/* Dice selectors */}
              <div className="space-y-2">
                {DICE_TYPES.map(d => {
                  const count = builderCounts[d.sides] ?? 0;
                  return (
                    <div key={d.sides} className="flex items-center gap-3">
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
                      {count > 0 && (
                        <span className="text-xs text-faint font-mono">{count}d{d.sides}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Numeric Modifier */}
              <div className="flex items-center gap-3 border-t border-stone-800 pt-3">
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
              </div>

              {/* Stat Token Buttons */}
              <div className="border-t border-stone-800 pt-3">
                <p className="text-xs text-faint mb-2">
                  Stat Modifiers
                  {selectedChar && <span className="ml-1 text-gold">({selectedChar.name})</span>}
                </p>
                <div className="flex flex-wrap gap-2">
                  {STAT_TOKENS.map(tok => {
                    const active = builderStatTokens.includes(tok);
                    const modVal = modMap[tok];
                    const hasChar = selectedChar !== null;
                    return (
                      <button
                        key={tok}
                        onClick={() => toggleStatToken(tok)}
                        className={`flex flex-col items-center px-2.5 py-1.5 rounded border text-xs font-mono transition-colors ${
                          active
                            ? "border-yellow-500 bg-yellow-900/20 text-gold"
                            : "border-stone-700 text-muted hover:border-stone-500 hover:text-stone-200"
                        }`}
                      >
                        <span className="font-display tracking-wider text-xs">{tok}</span>
                        {hasChar && modVal !== undefined && (
                          <span className={`text-[10px] font-mono mt-0.5 ${modVal >= 0 ? "text-green-400" : "text-red-400"}`}>
                            {fmtMod(modVal)}
                          </span>
                        )}
                        {hasChar && modVal === undefined && (
                          <span className="text-[10px] text-stone-600">—</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-stone-600 mt-2 italic">
                  Tokens like +STR are resolved using your character&apos;s actual modifier when rolled.
                </p>
              </div>

              {/* Formula preview + actions */}
              {builderHasDice && (
                <div className="rounded p-3 space-y-3" style={{ background: "var(--bg-deep)", border: "1px solid var(--border)" }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs text-faint">Formula</span>
                    <span className="font-mono text-sm text-gold">{builderFormula}</span>
                    {selectedChar && builderStatTokens.length > 0 && (
                      <span className="text-xs text-faint w-full text-right font-mono">
                        ≈ {builderFormula.replace(/\b(STR|DEX|CON|INT|WIS|CHA)\b/g, tok => {
                          const v = modMap[tok];
                          return v !== undefined ? (v >= 0 ? String(v) : `(${v})`) : tok;
                        })}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={copyFormula} className="btn-ghost flex-1 text-xs py-1.5">
                      {copied ? <><Check size={12} className="text-green-400" /> Copied!</> : <><Copy size={12} /> Copy Formula</>}
                    </button>
                    <button onClick={() => { setFormula(builderFormula); doRoll(builderFormula); }} disabled={rolling || !selectedCampaign}
                      className="btn-primary flex-1 text-xs py-1.5">
                      <Zap size={12} /> Roll Now
                    </button>
                  </div>
                  <p className="text-xs text-faint italic text-center">Paste this formula into any action&apos;s roll or damage field</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Right column: result + history ── */}
        <div className="space-y-4">
          {latest ? (
            <div className="roll-result animate-roll-in">
              <div className="text-center mb-4">
                {latest.result.actionName && (
                  <p className="font-display text-xs tracking-widest text-muted uppercase mb-1">{latest.result.actionName}</p>
                )}
                <div className="roll-total">{latest.result.total}</div>
                <p className="font-mono text-xs text-muted mt-1">{latest.result.formula}</p>
                {latest.result.damageType && <span className="tag mt-2 inline-block">{latest.result.damageType}</span>}
              </div>
              <div className="flex flex-wrap justify-center gap-2 mb-3">
                {latest.result.rolls.map((die, i) => (
                  <div key={i} className={getDieBadgeClass(die)} title={`d${die.sides}`}>{die.value}</div>
                ))}
                {latest.result.modifier !== 0 && (
                  <div className="die-badge border-transparent" style={{ color: "var(--text-muted)" }}>
                    {latest.result.modifier > 0 ? `+${latest.result.modifier}` : latest.result.modifier}
                  </div>
                )}
              </div>
              <p className="text-xs text-center text-faint font-mono">{latest.timestamp.toLocaleTimeString()}</p>
            </div>
          ) : (
            <div className="roll-result flex items-center justify-center h-48">
              <div className="text-center">
                <div className="text-5xl mb-3" style={{ opacity: 0.2 }}>🎲</div>
                <p className="text-muted italic text-sm">Roll to see results</p>
              </div>
            </div>
          )}

          {rolls.length > 1 && (
            <div className="card">
              <div className="card-header">
                <h3 className="font-display text-sm tracking-wider text-muted">Session Rolls</h3>
              </div>
              <div className="divide-y divide-stone-800 max-h-56 overflow-y-auto">
                {rolls.slice(1).map((r, i) => (
                  <div key={i} className="px-4 py-2 flex items-center justify-between">
                    <span className="font-mono text-xs text-muted">{r.result.formula}</span>
                    <span className="font-display text-gold">{r.result.total}</span>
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
