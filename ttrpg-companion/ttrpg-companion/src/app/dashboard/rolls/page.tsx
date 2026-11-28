// src/app/dashboard/rolls/page.tsx
"use client";
import { useState, useEffect } from "react";
import { BookOpen } from "lucide-react";
import type { CampaignSummary, RollLogEntry } from "@/types";
import type { DieResult } from "@/types";

export default function RollHistoryPage() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [rolls, setRolls] = useState<RollLogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/campaigns").then(r => r.json()).then(d => {
      setCampaigns(d.data ?? []);
      if (d.data?.length > 0) setSelectedCampaign(d.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedCampaign) return;
    setLoading(true);
    fetch(`/api/rolls?campaignId=${selectedCampaign}&limit=50`)
      .then(r => r.json())
      .then(d => { setRolls(d.data ?? []); setLoading(false); });
  }, [selectedCampaign]);

  function getDieClass(die: DieResult) {
    if (die.dropped) return "die-badge opacity-30";
    if (die.value === die.sides) return "die-badge die-badge-max";
    if (die.value === 1) return "die-badge die-badge-min";
    return "die-badge";
  }

  function formatTime(date: Date | string) {
    const d = new Date(date);
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display text-gold tracking-wider flex items-center gap-3">
            <BookOpen size={24} /> Roll History
          </h1>
          <p className="text-muted mt-1 italic">Every die, remembered.</p>
        </div>
        <div>
          <select
            className="field-input min-w-48"
            value={selectedCampaign}
            onChange={e => setSelectedCampaign(e.target.value)}
          >
            {campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-muted text-center py-16 italic">Loading rolls...</div>
      ) : rolls.length === 0 ? (
        <div className="card text-center py-16">
          <BookOpen size={40} className="mx-auto text-faint mb-4" />
          <p className="text-muted italic">No rolls recorded yet for this campaign.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rolls.map(roll => (
            <div key={roll.id} className="card hover:border-stone-600 transition-colors">
              <div className="card-body py-3 flex items-center gap-4">
                {/* Total */}
                <div className="text-3xl font-display text-gold min-w-14 text-center" style={{ textShadow: "0 0 10px rgba(212,168,58,0.3)" }}>
                  {roll.total}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-sm text-stone-200">{roll.actorLabel}</span>
                    {roll.actionName && <span className="text-muted text-xs">·</span>}
                    {roll.actionName && <span className="text-xs text-muted italic">{roll.actionName}</span>}
                    {roll.damageType && <span className="tag text-xs">{roll.damageType}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(roll.diceResults as DieResult[]).map((die, i) => (
                      <span key={i} className={getDieClass(die)}>{die.value}</span>
                    ))}
                  </div>
                </div>

                {/* Formula + time */}
                <div className="text-right flex-shrink-0">
                  <p className="font-mono text-xs text-stone-400">{roll.formula}</p>
                  <p className="text-xs text-faint mt-1">{formatTime(roll.rolledAt)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
