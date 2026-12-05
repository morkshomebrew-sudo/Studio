// src/app/dashboard/campaigns/[id]/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { Plus, Trash2, Check, X, Package, ArrowRightLeft, Users, Eye, EyeOff, ChevronDown, ChevronUp, ImagePlus, Sword, Upload, Link, ScrollText, Map, BookOpen, Skull, UserCircle, Building2, Zap, RotateCcw, Pencil, Flame, Image, Film, FileText, ExternalLink, GalleryHorizontal, BookMarked } from "lucide-react";
import ReactMarkdown from "react-markdown";

function calcMod(score: number) { return Math.floor((score - 10) / 2); }
function fmtMod(n: number) { return n >= 0 ? `+${n}` : `${n}`; }
function profBonus(level: number) { return Math.ceil(level / 4) + 1; }
function getAttrMod(attrs: Attribute[] | undefined | null, name: string): number | null {
  if (!attrs || attrs.length === 0) return null;
  const lc = name.toLowerCase();
  const a = attrs.find(a => a.name.toLowerCase() === lc || a.name.toLowerCase().startsWith(lc.slice(0,3)));
  if (!a) return null;
  if (a.modifierOverride && a.modifier !== null) return a.modifier;
  return calcMod(a.value);
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Resource   { id: string; name: string; currentValue: number; maxValue: number; }
interface Attribute { id: string; name: string; value: number; modifier: number | null; modifierOverride: boolean; }
interface CharacterCard {
  id: string; name: string; archetype: string | null; portraitUrl: string | null;
  level: number;
  proficiencyBonus: number | null;
  spellcastingAbility: string | null;
  spellAttackBonus: number | null;
  spellSaveDC: number | null;
  owner: { id: string; name: string | null; email: string };
  resources: Resource[];
  attributes: Attribute[];
}
interface PoolAction {
  id: string; name: string; rollFormula: string | null; damageFormula: string | null;
  damageType: string | null; range: string | null;
}
interface PoolItem {
  id: string; name: string; description: string | null; quantity: number;
  weight: number | null; published: boolean; claimedBy: string | null;
  claimedByChar: { id: string; name: string } | null;
  actions: PoolAction[];
}
interface QuestItemHolder { id: string; name: string; portraitUrl: string | null; }
interface QuestItem {
  id: string; name: string; description: string | null; imageUrl: string | null;
  heldBy: string | null; heldByChar: QuestItemHolder | null;
}
interface QuestNote { id: string; authorName: string; content: string; createdAt: string; }
interface QuestInventoryItem { id: string; name: string; quantity: number; character: { id: string; name: string; portraitUrl: string | null } }
interface Quest {
  id: string; name: string; description: string | null;
  status: string; items: QuestItem[]; notes: QuestNote[];
  inventoryItems: QuestInventoryItem[];
}
interface FigureNote { id: string; authorName: string; content: string; createdAt: string; }
interface CampaignFigure {
  id: string; name: string; imageUrl: string | null;
  status: string; category: string; isPublished: boolean;
  notes: FigureNote[];
}
interface InventoryItem {
  id: string; name: string; description: string | null; quantity: number;
  weight: number | null; equipped: boolean; questId: string | null;
}
interface CampaignNote {
  id: string; body: string; authorId: string; authorName: string; authorPortraitUrl: string | null;
  linkedEntityType: string; linkedEntityId: string | null; linkedEntityName: string | null;
  createdAt: string;
}
interface CampaignMedia { id: string; title: string; description: string | null; url: string; mediaType: string; sortOrder: number; createdAt: string; }
interface SessionNote {
  id: string; body: string; authorId: string; authorName: string; authorPortraitUrl: string | null; createdAt: string;
}
interface SessionRecap {
  id: string; title: string; body: string | null; sessionNum: number | null; sessionDate: string | null;
  status: string; closedAt: string | null; createdAt: string; notes?: SessionNote[];
}
interface Campaign {
  id: string; name: string; description: string | null; inviteCode: string;
  role: "GM" | "PLAYER";
  ownerId: string;
  characters: CharacterCard[];
  poolItems: PoolItem[];
  quests: Quest[];
  figures: CampaignFigure[];
  media: CampaignMedia[];
  recaps: SessionRecap[];
  notes: CampaignNote[];
  members: { userId: string; role: string; user: { id: string; name: string | null; email: string } }[];
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CampaignLandingPage() {
  const { id } = useParams<{ id: string }>();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [myChars, setMyChars] = useState<CharacterCard[]>([]);
  const [myInventory, setMyInventory] = useState<{ char: CharacterCard; items: InventoryItem[] }[]>([]);
  const [allInventory, setAllInventory] = useState<{ char: CharacterCard; items: InventoryItem[] }[]>([]);
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);

  const fetchCampaign = useCallback(async () => {
    const [campRes, sessionRes] = await Promise.all([
      fetch(`/api/campaigns/${id}`),
      fetch("/api/auth/session"),
    ]);
    const campData = await campRes.json();
    const sessionData = await sessionRes.json();

    if (!campRes.ok) {
      console.error("[fetchCampaign] campaign API error:", campData);
      setLoading(false);
      return;
    }

    const camp: Campaign = campData.data;
    setCampaign(camp);
    const userId = sessionData?.user?.id ?? null;
    setSessionUserId(userId);

    const mine = camp.characters.filter(c => c.owner.id === userId);
    setMyChars(mine);

    if (camp.characters.length > 0) {
      const inventories = await Promise.all(camp.characters.map(async (c) => {
        const res = await fetch(`/api/characters/${c.id}`);
        const data = await res.json();
        return { char: c, items: (data.data?.inventoryItems ?? []) as InventoryItem[] };
      }));
      setAllInventory(inventories);
      setMyInventory(inventories.filter(i => i.char.owner.id === userId));
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchCampaign(); }, [fetchCampaign]);

  if (loading) return <div className="text-muted text-center py-16 italic">Loading campaign...</div>;
  if (!campaign) return <div className="text-red-400 text-center py-16">Campaign not found.</div>;

  const isGM = campaign.role === "GM";

  return (
    <div className="max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-4xl font-display text-gold tracking-wider">{campaign.name}</h1>
          {campaign.description && <p className="text-muted italic mt-1">{campaign.description}</p>}
          <div className="flex items-center gap-3 mt-2 text-xs font-mono text-faint">
            <span className="flex items-center gap-1"><Users size={10} /> {campaign.members.length} members</span>
            <span>{campaign.characters.length} characters</span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isGM && (
            <button
              onClick={() => {
                const url = `${window.location.origin}/dashboard/campaigns/join?code=${campaign.inviteCode}`;
                navigator.clipboard.writeText(url);
                setInviteCopied(true);
                setTimeout(() => setInviteCopied(false), 2500);
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono transition-all ${
                inviteCopied
                  ? "border-green-700/60 text-green-400 bg-green-900/20"
                  : "border-stone-600 text-faint hover:border-stone-400 hover:text-stone-300"
              }`}
              title="Copy invite link to clipboard"
            >
              {inviteCopied ? <><Check size={11} /> Copied!</> : <><Link size={11} /> Copy Invite Link</>}
            </button>
          )}
          {isGM && <a href={`/dashboard/gm/${campaign.id}`} className="btn-primary text-xs flex items-center gap-1.5"><Sword size={13}/> GM Tools</a>}
          {isGM && <span className="tag border-yellow-600 text-yellow-500 text-xs">Game Master</span>}
        </div>
      </div>

      {/* Notices */}
      {/* Party characters */}
      <PartySection characters={campaign.characters} sessionUserId={sessionUserId} />

      {/* Quests */}
      <QuestsSection campaign={campaign} isGM={isGM} sessionUserId={sessionUserId} allInventory={allInventory} onSaved={fetchCampaign} />

      {/* Dossier */}
      <DossierSection campaign={campaign} isGM={isGM} onSaved={fetchCampaign} />

      {/* Party Notes */}
      <NotesBoardSection campaign={campaign} sessionUserId={sessionUserId} isGM={isGM} onSaved={fetchCampaign} />

      {/* Media */}
      <MediaSection campaign={campaign} isGM={isGM} onSaved={fetchCampaign} />

      {/* Recaps */}
      <RecapsSection campaign={campaign} isGM={isGM} sessionUserId={sessionUserId} onSaved={fetchCampaign} />

      {/* Loot pool */}
      <LootPoolSection
        campaign={campaign}
        isGM={isGM}
        myChars={myChars}
        myInventory={myInventory}
        onSaved={fetchCampaign}
      />
    </div>
  );
}

// ─── Party Section ────────────────────────────────────────────────────────────

function PartySection({ characters, sessionUserId }: { characters: CharacterCard[]; sessionUserId: string | null }) {
  if (characters.length === 0) return null;

  return (
    <div>
      <h2 className="font-display tracking-wider text-lg mb-3" style={{ color: "var(--text-primary)" }}>
        <Users size={14} className="inline mr-2 text-gold" />The Party
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {characters.map(char => (
          <div key={char.id}><CharacterCard char={char} isOwn={char.owner.id === sessionUserId} /></div>
        ))}
      </div>
    </div>
  );
}

function CharacterCard({ char, isOwn }: { char: CharacterCard; isOwn: boolean }) {
  const [editingPortrait, setEditingPortrait] = useState(false);
  const [portraitUrl, setPortraitUrl] = useState(char.portraitUrl ?? "");
  const [imgError, setImgError] = useState(false);
  const [saving, setSaving] = useState(false);

  async function savePortrait() {
    setSaving(true);
    await fetch(`/api/characters/${char.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ portraitUrl: portraitUrl || null }),
    });
    setSaving(false);
    setEditingPortrait(false);
    // Update display immediately
    char.portraitUrl = portraitUrl || null;
    setImgError(false);
  }

  const resources = char.resources ?? [];
  const hp = resources.find(r => r.name.toLowerCase().includes("hit point") || r.name.toLowerCase() === "hp");
  const otherResources = resources.filter(r => r !== hp);
  const displayUrl = char.portraitUrl;
  const pb = char.proficiencyBonus ?? profBonus(char.level ?? 1);
  const spellAbilityMod = char.spellcastingAbility ? getAttrMod(char.attributes ?? [], char.spellcastingAbility) : null;
  const spellAtk = char.spellAttackBonus ?? (spellAbilityMod !== null ? pb + spellAbilityMod : null);
  const spellDC  = char.spellSaveDC ?? (spellAbilityMod !== null ? 8 + pb + spellAbilityMod : null);

  return (
    <div className={`card hover:border-stone-500 transition-colors`}
      style={isOwn ? { borderColor: "rgba(212,168,58,0.35)" } : {}}>
      <div className="card-body">
        {/* Portrait + name */}
        <div className="flex items-center gap-3 mb-3">
          <div className="relative flex-shrink-0 group/portrait">
            <div className="w-16 h-16 rounded-lg overflow-hidden flex items-center justify-center"
              style={{ background: "var(--bg-deep)", border: "2px solid var(--border)" }}>
              {displayUrl && !imgError
                ? <img src={displayUrl} alt={char.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
                : <span className="font-display text-2xl text-gold">{char.name[0]}</span>
              }
            </div>
            {isOwn && (
              <button onClick={() => setEditingPortrait(true)}
                className="absolute inset-0 rounded-lg bg-black/60 opacity-0 group-hover/portrait:opacity-100 transition-opacity flex items-center justify-center"
                title="Set portrait URL">
                <ImagePlus size={14} className="text-white" />
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <a href={`/dashboard/characters/${char.id}`} className="font-display text-gold hover:underline truncate block text-base">
              {char.name}
            </a>
            <div className="flex items-center gap-2 flex-wrap mt-0.5">
              {char.archetype && <p className="text-xs text-muted italic truncate">{char.archetype}</p>}
              <span className="text-xs font-mono text-faint">Lv {char.level}</span>
              {isOwn && <span className="text-xs text-faint">(you)</span>}
            </div>
            {/* Spell stats */}
            {(spellAtk !== null || spellDC !== null) && (
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {spellAtk !== null && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-purple-800 text-purple-300">
                    Spell Atk {fmtMod(spellAtk)}
                  </span>
                )}
                {spellDC !== null && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-indigo-800 text-indigo-300">
                    Save DC {spellDC}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* HP bar */}
        {hp && (
          <div className="mb-2">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-faint">{hp.name}</span>
              <span className="font-mono" style={{ color: "var(--accent-gold)" }}>{hp.maxValue > 0 ? `${hp.currentValue}/${hp.maxValue}` : `${hp.currentValue}`}</span>
            </div>
            <div className="resource-bar-track">
              <div className="resource-bar-fill" style={{
                width: hp.maxValue > 0 ? `${Math.min(100, (hp.currentValue / hp.maxValue) * 100)}%` : "0%",
                background: hp.currentValue / hp.maxValue < 0.25 ? "var(--accent-crimson)" : hp.currentValue / hp.maxValue < 0.5 ? "#d97706" : undefined
              }} />
            </div>
          </div>
        )}

        {/* Other resource pips */}
        {otherResources.slice(0, 2).map(res => (
          <div key={res.id} className="mb-1.5">
            <div className="flex justify-between text-xs mb-0.5">
              <span className="text-faint truncate">{res.name}</span>
              <span className="font-mono text-faint">{res.maxValue > 0 ? `${res.currentValue}/${res.maxValue}` : `${res.currentValue}`}</span>
            </div>
            <div className="resource-bar-track" style={{ height: "4px" }}>
              <div className="resource-bar-fill" style={{
                width: res.maxValue > 0 ? `${Math.min(100, (res.currentValue / res.maxValue) * 100)}%` : "0%",
                height: "4px"
              }} />
            </div>
          </div>
        ))}

        {/* Portrait URL edit modal */}
        {editingPortrait && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <div className="card w-full max-w-sm">
              <div className="card-header"><h3 className="font-display tracking-wider text-sm">Portrait Image — {char.name}</h3></div>
              <div className="card-body space-y-4">
                {portraitUrl && (
                  <div className="flex justify-center">
                    <div className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center"
                      style={{ border: "2px solid var(--border)", background: "var(--bg-deep)" }}>
                      <img src={portraitUrl} alt="Preview" className="w-full h-full object-cover"
                        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    </div>
                  </div>
                )}
                <div>
                  <label className="field-label">Image URL</label>
                  <input className="field-input font-mono text-sm" value={portraitUrl}
                    onChange={e => setPortraitUrl(e.target.value)}
                    placeholder="https://example.com/portrait.jpg" />
                  <p className="text-xs text-faint mt-1 italic">Paste any direct image URL. Leave blank to remove.</p>
                </div>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setEditingPortrait(false)} className="btn-ghost text-sm">Cancel</button>
                  <button onClick={savePortrait} disabled={saving} className="btn-primary text-sm">
                    <Check size={13} /> {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Notes Board Section ──────────────────────────────────────────────────────

const ENTITY_TYPE_STYLES: Record<string, { label: string; color: string }> = {
  QUEST:     { label: "Quest",     color: "text-green-400 border-green-800" },
  FIGURE:    { label: "Figure",    color: "text-red-400 border-red-800" },
  CHARACTER: { label: "Character", color: "text-blue-400 border-blue-800" },
};

function NotesBoardSection({ campaign, sessionUserId, isGM, onSaved }: {
  campaign: Campaign; sessionUserId: string | null; isGM: boolean; onSaved: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [body, setBody] = useState("");
  const [linkedEntityType, setLinkedEntityType] = useState("NONE");
  const [linkedEntityId, setLinkedEntityId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const notes = campaign.notes ?? [];

  // Build entity options for the link picker
  const entityOptions: { type: string; id: string; name: string }[] = [
    ...((campaign.quests ?? []).map(q => ({ type: "QUEST", id: q.id, name: q.name }))),
    ...((campaign.figures ?? []).map(f => ({ type: "FIGURE", id: f.id, name: f.name }))),
    ...((campaign.characters ?? []).map(c => ({ type: "CHARACTER", id: c.id, name: c.name }))),
  ];

  const selectedEntity = entityOptions.find(e => e.id === linkedEntityId) ?? null;

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSaving(true); setError(null);
    try {
      const res = await fetch("/api/campaign-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: campaign.id,
          body: body.trim(),
          linkedEntityType: selectedEntity ? selectedEntity.type : "NONE",
          linkedEntityId: selectedEntity?.id ?? null,
          linkedEntityName: selectedEntity?.name ?? null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Failed to post note"); return; }
      setBody(""); setLinkedEntityType("NONE"); setLinkedEntityId("");
      onSaved();
    } catch (err) { setError(String(err)); }
    finally { setSaving(false); }
  }

  async function deleteNote(id: string) {
    await fetch(`/api/campaign-notes/${id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCollapsed(c => !c)}>
          <h2 className="text-xl font-display text-gold tracking-wider flex items-center gap-2">
            <ScrollText size={18} /> Party Notes
          </h2>
          <span className="text-faint">{collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
          {collapsed && notes.length > 0 && <span className="text-xs text-faint font-mono">{notes.length}</span>}
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-3">
          {/* Compose */}
          <div className="card">
            <div className="card-body">
              <form onSubmit={submitNote} className="space-y-2">
                <textarea
                  className="field-input w-full resize-none text-sm"
                  rows={3}
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  placeholder="Add a note visible to the whole party..."
                />
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Entity link picker */}
                  <select
                    className="field-input text-xs py-1 flex-1 min-w-0"
                    value={linkedEntityId}
                    onChange={e => {
                      const opt = entityOptions.find(o => o.id === e.target.value);
                      setLinkedEntityId(e.target.value);
                      setLinkedEntityType(opt?.type ?? "NONE");
                    }}
                  >
                    <option value="">— link to entity (optional) —</option>
                    {(campaign.quests ?? []).length > 0 && (
                      <optgroup label="Quests">
                        {(campaign.quests ?? []).map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
                      </optgroup>
                    )}
                    {(campaign.figures ?? []).length > 0 && (
                      <optgroup label="Dossier">
                        {(campaign.figures ?? []).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </optgroup>
                    )}
                    {(campaign.characters ?? []).length > 0 && (
                      <optgroup label="Characters">
                        {(campaign.characters ?? []).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </optgroup>
                    )}
                  </select>
                  <button type="submit" disabled={saving || !body.trim()}
                    className="btn-primary text-sm flex-shrink-0 disabled:opacity-50">
                    {saving ? "Posting..." : <><Plus size={13} /> Post</>}
                  </button>
                </div>
                {error && <p className="text-xs text-red-400 font-mono">{error}</p>}
              </form>
            </div>
          </div>

          {notes.length === 0 && (
            <div className="card text-center py-8 text-muted italic text-sm border-dashed">
              <ScrollText size={24} className="mx-auto text-faint mb-2" />
              No notes yet. Share observations, theories, and reminders with the party.
            </div>
          )}

          {/* Note feed */}
          <div className="space-y-2">
            {notes.map(note => {
              const entityStyle = ENTITY_TYPE_STYLES[note.linkedEntityType];
              const isOwn = note.authorId === sessionUserId;
              const canDelete = isOwn || isGM;
              return (
                <div key={note.id} className="card group/note">
                  <div className="card-body py-3">
                    <div className="flex items-start gap-3">
                      {/* Author portrait */}
                      <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-stone-700"
                        style={{ background: "var(--bg-deep)" }}>
                        {note.authorPortraitUrl
                          ? <img src={note.authorPortraitUrl} alt={note.authorName} className="w-full h-full object-cover"
                              onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          : <span className="w-full h-full flex items-center justify-center text-xs font-display text-gold">
                              {note.authorName[0]}
                            </span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        {/* Header */}
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs font-mono text-gold">{note.authorName}</span>
                          <span className="text-[10px] text-faint">{new Date(note.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                          {entityStyle && note.linkedEntityName && (
                            <span className={`tag text-[10px] ${entityStyle.color} flex items-center gap-1`}>
                              <Link size={8} /> {entityStyle.label}: {note.linkedEntityName}
                            </span>
                          )}
                          {canDelete && (
                            <button onClick={() => deleteNote(note.id)}
                              className="ml-auto text-faint hover:text-red-400 opacity-0 group-hover/note:opacity-100 transition-opacity">
                              <Trash2 size={11} />
                            </button>
                          )}
                        </div>
                        {/* Body */}
                        <p className="text-sm text-muted whitespace-pre-wrap">{note.body}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Media Section ─────────────────────────────────────────────────────────────

const MEDIA_TYPE_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  IMAGE: { label: "Image",  icon: <Image size={13} />,       color: "text-blue-400 border-blue-800" },
  PDF:   { label: "PDF",    icon: <FileText size={13} />,    color: "text-red-400 border-red-800" },
  VIDEO: { label: "Video",  icon: <Film size={13} />,        color: "text-purple-400 border-purple-800" },
  LINK:  { label: "Link",   icon: <ExternalLink size={13} />, color: "text-amber-400 border-amber-800" },
};

function MediaSection({ campaign, isGM, onSaved }: { campaign: Campaign; isGM: boolean; onSaved: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lightbox, setLightbox] = useState<CampaignMedia | null>(null);
  const [newMedia, setNewMedia] = useState({ title: "", url: "", description: "", mediaType: "IMAGE" });

  const media = campaign.media ?? [];

  async function addMedia(e: React.FormEvent) {
    e.preventDefault();
    if (!newMedia.title.trim() || !newMedia.url.trim()) return;
    setSaving(true); setStatusMsg(null);
    try {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: campaign.id, ...newMedia, title: newMedia.title.trim(), description: newMedia.description || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setStatusMsg({ ok: false, text: data.error ?? "Error" }); }
      else { setNewMedia({ title: "", url: "", description: "", mediaType: "IMAGE" }); setShowAdd(false); onSaved(); }
    } catch (err) { setStatusMsg({ ok: false, text: String(err) }); }
    finally { setSaving(false); }
  }

  async function deleteMedia(id: string) {
    if (!confirm("Remove this media?")) return;
    await fetch(`/api/media/${id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCollapsed(c => !c)}>
          <h2 className="text-xl font-display text-gold tracking-wider flex items-center gap-2">
            <GalleryHorizontal size={18} /> Media
          </h2>
          <span className="text-faint">{collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
          {collapsed && media.length > 0 && <span className="text-xs text-faint font-mono">{media.length} item{media.length !== 1 ? "s" : ""}</span>}
        </div>
        {!collapsed && !showAdd && (
          <button onClick={e => { e.stopPropagation(); setShowAdd(true); }} className="btn-ghost text-sm"><Plus size={13} /> Add Media</button>
        )}
      </div>

      {!collapsed && showAdd && (
        <div className="card mb-4">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-display text-sm tracking-wider">New Media</h3>
            <button onClick={() => setShowAdd(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
          </div>
          <div className="card-body">
            <form onSubmit={addMedia} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="field-label">Title</label>
                  <input className="field-input" value={newMedia.title} onChange={e => setNewMedia({ ...newMedia, title: e.target.value })} placeholder="World Map" required />
                </div>
                <div className="col-span-2">
                  <label className="field-label">Type</label>
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(MEDIA_TYPE_META).map(([val, meta]) => (
                      <button key={val} type="button"
                        onClick={() => setNewMedia({ ...newMedia, mediaType: val })}
                        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border transition-colors ${newMedia.mediaType === val ? "bg-stone-700 border-stone-500 text-stone-200" : "border-stone-700 text-faint hover:text-stone-300"}`}>
                        {meta.icon} {meta.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="field-label">URL</label>
                  <input className="field-input font-mono text-sm" value={newMedia.url} onChange={e => setNewMedia({ ...newMedia, url: e.target.value })} placeholder="https://example.com/map.jpg" required />
                </div>
                <div className="col-span-2">
                  <label className="field-label">Description (optional)</label>
                  <input className="field-input text-sm" value={newMedia.description} onChange={e => setNewMedia({ ...newMedia, description: e.target.value })} placeholder="The known world as of Session 4" />
                </div>
              </div>
              {statusMsg && <p className={`text-xs font-mono px-2 py-1 rounded ${statusMsg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>{statusMsg.text}</p>}
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">{saving ? "Adding..." : <><Check size={13} /> Add</>}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!collapsed && media.length === 0 && !showAdd && (
        <div className="card text-center py-8 text-muted italic text-sm border-dashed">
          <GalleryHorizontal size={24} className="mx-auto text-faint mb-2" />
          No media yet. Share maps, handouts, and reference images.
        </div>
      )}

      {!collapsed && media.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {media.map(item => {
            const meta = MEDIA_TYPE_META[item.mediaType] ?? MEDIA_TYPE_META.LINK;
            const isImage = item.mediaType === "IMAGE";
            return (
              <div key={item.id} className="card group cursor-pointer hover:border-stone-500 transition-colors"
                onClick={() => isImage ? setLightbox(item) : window.open(item.url, "_blank")}>
                {isImage ? (
                  <div className="w-full h-32 overflow-hidden rounded-t-lg bg-stone-900">
                    <img src={item.url} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={e => { (e.target as HTMLImageElement).parentElement!.innerHTML = `<div class="w-full h-full flex items-center justify-center text-stone-600"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg></div>`; }} />
                  </div>
                ) : (
                  <div className={`w-full h-20 flex items-center justify-center rounded-t-lg`} style={{ background: "var(--bg-deep)" }}>
                    <span className={`${meta.color.split(" ")[0]} opacity-40`} style={{ fontSize: 40 }}>{meta.icon}</span>
                  </div>
                )}
                <div className="p-2">
                  <div className="flex items-start justify-between gap-1">
                    <p className="font-display text-sm text-stone-200 truncate flex-1">{item.title}</p>
                    {isGM && (
                      <button onClick={ev => { ev.stopPropagation(); deleteMedia(item.id); }}
                        className="text-faint hover:text-red-400 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`tag text-[10px] ${meta.color}`}>{meta.icon} {meta.label}</span>
                    {item.description && <span className="text-[10px] text-faint truncate">{item.description}</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4" onClick={() => setLightbox(null)}>
          <div className="relative max-w-5xl w-full" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-2">
              <p className="font-display text-gold text-lg">{lightbox.title}</p>
              <div className="flex items-center gap-2">
                <a href={lightbox.url} target="_blank" rel="noreferrer" className="btn-ghost text-xs flex items-center gap-1"><ExternalLink size={12} /> Open full</a>
                <button onClick={() => setLightbox(null)} className="text-faint hover:text-stone-200"><X size={18} /></button>
              </div>
            </div>
            <img src={lightbox.url} alt={lightbox.title} className="w-full max-h-[80vh] object-contain rounded-lg" />
            {lightbox.description && <p className="text-sm text-muted mt-2 italic">{lightbox.description}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Recaps Section ────────────────────────────────────────────────────────────

function RecapsSection({ campaign, isGM, sessionUserId, onSaved }: {
  campaign: Campaign; isGM: boolean; sessionUserId: string | null; onSaved: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newSession, setNewSession] = useState({ title: "", sessionNum: "", sessionDate: "" });
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [postingNote, setPostingNote] = useState<Record<string, boolean>>({});

  const recaps = campaign.recaps ?? [];
  const openSession = recaps.find(r => r.status === "OPEN") ?? null;
  const closedSessions = recaps.filter(r => r.status === "CLOSED");

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newSession.title.trim()) return;
    setSaving(true); setStatusMsg(null);
    try {
      const res = await fetch("/api/recaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: campaign.id,
          title: newSession.title.trim(),
          sessionNum: newSession.sessionNum ? parseInt(newSession.sessionNum) : null,
          sessionDate: newSession.sessionDate || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setStatusMsg({ ok: false, text: data.error ?? "Error" }); }
      else { setNewSession({ title: "", sessionNum: "", sessionDate: "" }); setShowAdd(false); onSaved(); }
    } catch (err) { setStatusMsg({ ok: false, text: String(err) }); }
    finally { setSaving(false); }
  }

  async function closeSession(sessionId: string) {
    if (!confirm("Close this session? Players will no longer be able to add notes.")) return;
    await fetch(`/api/recaps/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CLOSED" }),
    });
    onSaved();
  }

  async function reopenSession(sessionId: string) {
    await fetch(`/api/recaps/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "OPEN" }),
    });
    onSaved();
  }

  async function deleteSession(sessionId: string) {
    if (!confirm("Delete this session and all its notes?")) return;
    await fetch(`/api/recaps/${sessionId}`, { method: "DELETE" });
    onSaved();
  }

  async function postNote(sessionId: string) {
    const body = noteInputs[sessionId]?.trim();
    if (!body) return;
    setPostingNote(p => ({ ...p, [sessionId]: true }));
    const res = await fetch("/api/session-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, body }),
    });
    if (res.ok) {
      setNoteInputs(n => ({ ...n, [sessionId]: "" }));
      onSaved();
    }
    setPostingNote(p => ({ ...p, [sessionId]: false }));
  }

  async function deleteNote(noteId: string) {
    await fetch(`/api/session-notes/${noteId}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCollapsed(c => !c)}>
          <h2 className="text-xl font-display text-gold tracking-wider flex items-center gap-2">
            <BookMarked size={18} /> Sessions
          </h2>
          <span className="text-faint">{collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
          {collapsed && recaps.length > 0 && (
            <span className="text-xs text-faint font-mono">
              {openSession ? <span className="text-green-400">1 open</span> : null}
              {openSession && closedSessions.length > 0 ? " · " : null}
              {closedSessions.length > 0 ? `${closedSessions.length} archived` : null}
            </span>
          )}
        </div>
        {!collapsed && isGM && !openSession && !showAdd && (
          <button onClick={e => { e.stopPropagation(); setShowAdd(true); }} className="btn-ghost text-sm">
            <Plus size={13} /> Open Session
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="space-y-4">

          {/* GM: Create new session */}
          {isGM && showAdd && (
            <div className="card">
              <div className="card-header flex items-center justify-between">
                <h3 className="font-display text-sm tracking-wider">Open New Session</h3>
                <button onClick={() => setShowAdd(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
              </div>
              <div className="card-body">
                <form onSubmit={createSession} className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="field-label">Session Title</label>
                    <input className="field-input" value={newSession.title}
                      onChange={e => setNewSession({ ...newSession, title: e.target.value })}
                      placeholder="The Descent into Ironhold" required />
                  </div>
                  <div>
                    <label className="field-label">Session # (optional)</label>
                    <input type="number" min={1} className="field-input" value={newSession.sessionNum}
                      onChange={e => setNewSession({ ...newSession, sessionNum: e.target.value })}
                      placeholder="17" />
                  </div>
                  <div>
                    <label className="field-label">Date (optional)</label>
                    <input type="date" className="field-input" value={newSession.sessionDate}
                      onChange={e => setNewSession({ ...newSession, sessionDate: e.target.value })} />
                  </div>
                  {statusMsg && (
                    <p className={`col-span-2 text-xs font-mono px-2 py-1 rounded ${statusMsg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
                      {statusMsg.text}
                    </p>
                  )}
                  <div className="col-span-2 flex gap-2 justify-end">
                    <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost text-sm">Cancel</button>
                    <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
                      {saving ? "Opening..." : <><Check size={13} /> Open Session</>}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Active session */}
          {openSession && (() => {
            const session = openSession;
            const notes = (session as typeof session & { notes: SessionNote[] }).notes ?? [];
            return (
              <div className="card" style={{ borderColor: "rgba(34,197,94,0.3)" }}>
                <div className="card-header">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {session.sessionNum !== null && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-green-800 text-green-400">S{session.sessionNum}</span>
                        )}
                        <span className="font-display text-sm text-stone-200">{session.title}</span>
                        <span className="text-[10px] text-green-400 font-mono">● Live</span>
                      </div>
                      {session.sessionDate && (
                        <p className="text-[10px] text-faint mt-0.5">{new Date(session.sessionDate).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</p>
                      )}
                    </div>
                    {isGM && (
                      <button onClick={() => closeSession(session.id)}
                        className="btn-ghost text-xs text-amber-400 border-amber-800 hover:bg-amber-900/20 flex-shrink-0">
                        Close Session
                      </button>
                    )}
                  </div>
                </div>
                <div className="card-body space-y-3">
                  {/* Note feed */}
                  {notes.length === 0 && (
                    <p className="text-xs text-faint italic">No notes yet. Be the first to add one.</p>
                  )}
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {notes.map(note => {
                      const canDelete = note.authorId === sessionUserId || isGM;
                      return (
                        <div key={note.id} className="flex items-start gap-2.5 group/note">
                          <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 border border-stone-700 mt-0.5"
                            style={{ background: "var(--bg-deep)" }}>
                            {note.authorPortraitUrl
                              ? <img src={note.authorPortraitUrl} alt={note.authorName} className="w-full h-full object-cover"
                                  onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                              : <span className="w-full h-full flex items-center justify-center text-[10px] font-display text-gold">{note.authorName[0]}</span>}
                          </div>
                          <div className="flex-1 min-w-0 rounded px-2.5 py-2" style={{ background: "var(--bg-raised)" }}>
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-[10px] font-mono text-gold">{note.authorName}</span>
                              <span className="text-[10px] text-faint">{new Date(note.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                              {canDelete && (
                                <button onClick={() => deleteNote(note.id)}
                                  className="ml-auto text-faint hover:text-red-400 opacity-0 group-hover/note:opacity-100 transition-opacity">
                                  <Trash2 size={10} />
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-muted whitespace-pre-wrap">{note.body}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Add note input */}
                  <div className="flex gap-2">
                    <textarea
                      className="field-input flex-1 text-sm resize-none"
                      rows={2}
                      value={noteInputs[session.id] ?? ""}
                      onChange={e => setNoteInputs(n => ({ ...n, [session.id]: e.target.value }))}
                      onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); postNote(session.id); } }}
                      placeholder="Add a note... (Enter to post, Shift+Enter for new line)"
                    />
                    <button
                      onClick={() => postNote(session.id)}
                      disabled={postingNote[session.id] || !noteInputs[session.id]?.trim()}
                      className="btn-primary px-3 self-end disabled:opacity-40">
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* No sessions yet */}
          {recaps.length === 0 && !showAdd && (
            <div className="card text-center py-8 text-muted italic text-sm border-dashed">
              <BookMarked size={24} className="mx-auto text-faint mb-2" />
              {isGM ? "Open a session to start collecting notes from the party." : "No sessions yet."}
            </div>
          )}

          {/* Archived sessions */}
          {closedSessions.length > 0 && (
            <div>
              <p className="field-label text-xs mb-2 flex items-center gap-1.5"><BookOpen size={11} /> Historical Sessions</p>
              <div className="space-y-2">
                {closedSessions.map(session => {
                  const notes = (session as typeof session & { notes: SessionNote[] }).notes ?? [];
                  return (
                    <ArchivedSessionCard key={session.id} session={session} notes={notes}
                      isGM={isGM} sessionUserId={sessionUserId}
                      onReopen={() => reopenSession(session.id)}
                      onDelete={() => deleteSession(session.id)}
                      onDeleteNote={deleteNote}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ArchivedSessionCard({ session, notes, isGM, sessionUserId, onReopen, onDelete, onDeleteNote }: {
  session: SessionRecap; notes: SessionNote[]; isGM: boolean; sessionUserId: string | null;
  onReopen: () => void; onDelete: () => void; onDeleteNote: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="card opacity-80 hover:opacity-100 transition-opacity">
      <div className="card-header cursor-pointer select-none" onClick={() => setExpanded(e => !e)}>
        <div className="flex items-center gap-3">
          <span className="text-faint flex-shrink-0">{expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}</span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {session.sessionNum !== null && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-stone-700 text-stone-400">S{session.sessionNum}</span>
              )}
              <span className="font-display text-sm text-stone-300">{session.title}</span>
              <span className="text-[10px] text-faint font-mono">{notes.length} note{notes.length !== 1 ? "s" : ""}</span>
            </div>
            {(session.sessionDate || session.closedAt) && (
              <p className="text-[10px] text-faint mt-0.5">
                {session.sessionDate ? new Date(session.sessionDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : ""}
                {session.closedAt ? ` · Closed ${new Date(session.closedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
              </p>
            )}
          </div>
          {isGM && (
            <div className="flex items-center gap-1.5 flex-shrink-0" onClick={e => e.stopPropagation()}>
              <button onClick={onReopen} className="text-[10px] text-faint hover:text-amber-400 font-mono px-1.5 py-0.5 rounded border border-stone-700 hover:border-amber-800 transition-colors">Reopen</button>
              <button onClick={onDelete} className="text-faint hover:text-red-400"><Trash2 size={11} /></button>
            </div>
          )}
        </div>
      </div>
      {expanded && (
        <div className="card-body space-y-2">
          {notes.length === 0 && <p className="text-xs text-faint italic">No notes were recorded for this session.</p>}
          {notes.map(note => {
            const canDelete = note.authorId === sessionUserId || isGM;
            return (
              <div key={note.id} className="flex items-start gap-2.5 group/note">
                <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 border border-stone-700 mt-0.5"
                  style={{ background: "var(--bg-deep)" }}>
                  {note.authorPortraitUrl
                    ? <img src={note.authorPortraitUrl} alt={note.authorName} className="w-full h-full object-cover"
                        onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    : <span className="w-full h-full flex items-center justify-center text-[10px] font-display text-gold">{note.authorName[0]}</span>}
                </div>
                <div className="flex-1 min-w-0 rounded px-2.5 py-2" style={{ background: "var(--bg-raised)" }}>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-mono text-gold">{note.authorName}</span>
                    <span className="text-[10px] text-faint">{new Date(note.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                    {canDelete && (
                      <button onClick={() => onDeleteNote(note.id)}
                        className="ml-auto text-faint hover:text-red-400 opacity-0 group-hover/note:opacity-100 transition-opacity">
                        <Trash2 size={10} />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-muted whitespace-pre-wrap">{note.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


// ─── Loot Pool Section ────────────────────────────────────────────────────────

function LootPoolSection({ campaign, isGM, myChars, myInventory, onSaved }: {
  campaign: Campaign;
  isGM: boolean;
  myChars: CharacterCard[];
  myInventory: { char: CharacterCard; items: InventoryItem[] }[];
  onSaved: () => void;
}) {
  const [showAddItem, setShowAddItem] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [claimedCollapsed, setClaimedCollapsed] = useState(true);
  const [newItem, setNewItem] = useState({
    name: "", description: "", quantity: 1, weight: "",
    actions: [] as { name: string; rollFormula: string; damageFormula: string; damageType: string; range: string }[]
  });
  const [newActionRow, setNewActionRow] = useState({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "" });
  const [addingAction, setAddingAction] = useState(false);

  const publishedItems = campaign.poolItems.filter(i => i.published && !i.claimedBy);
  const draftItems = campaign.poolItems.filter(i => !i.published);
  const claimedItems = campaign.poolItems.filter(i => i.claimedBy);

  async function createItem(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/pool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId: campaign.id,
        name: newItem.name,
        description: newItem.description || null,
        quantity: newItem.quantity,
        weight: newItem.weight ? parseFloat(newItem.weight) : null,
        published: false,
        actions: newItem.actions,
      }),
    });
    setShowAddItem(false);
    setNewItem({ name: "", description: "", quantity: 1, weight: "", actions: [] });
    onSaved();
  }

  async function publishItem(itemId: string, publish: boolean) {
    await fetch(`/api/pool/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: publish }),
    });
    onSaved();
  }

  async function deleteItem(itemId: string) {
    await fetch(`/api/pool/${itemId}`, { method: "DELETE" });
    onSaved();
  }

  function addActionToForm() {
    if (!newActionRow.name) return;
    setNewItem(prev => ({ ...prev, actions: [...prev.actions, { ...newActionRow }] }));
    setNewActionRow({ name: "", rollFormula: "", damageFormula: "", damageType: "", range: "" });
    setAddingAction(false);
  }

  const hasAnything = campaign.poolItems.length > 0 || isGM;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display tracking-wider text-lg" style={{ color: "var(--text-primary)" }}>
          <Package size={14} className="inline mr-2 text-gold" />
          {isGM ? "Loot Pool" : "Available Loot"}
        </h2>
        {isGM && (
          <div className="flex gap-2">
            <button onClick={() => setShowImport(true)} className="btn-ghost text-xs"><Upload size={12} /> Import JSON</button>
            <button onClick={() => setShowAddItem(true)} className="btn-ghost text-xs"><Plus size={12} /> Add Item</button>
          </div>
        )}
      </div>

      {/* Add Item Form (GM only) */}
      {showAddItem && (
        <div className="card mb-4">
          <div className="card-header"><h3 className="font-display tracking-wider text-sm">New Pool Item</h3></div>
          <div className="card-body">
            <form onSubmit={createItem} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="field-label">Item Name</label>
                  <input className="field-input" value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} placeholder="Sword of Dawnbreaking" required />
                </div>
                <div>
                  <label className="field-label">Quantity</label>
                  <input type="number" min={1} className="field-input" value={newItem.quantity} onChange={e => setNewItem({ ...newItem, quantity: parseInt(e.target.value) || 1 })} />
                </div>
                <div>
                  <label className="field-label">Weight (lbs)</label>
                  <input type="number" step="0.1" className="field-input" value={newItem.weight} onChange={e => setNewItem({ ...newItem, weight: e.target.value })} placeholder="3.0" />
                </div>
                <div className="col-span-2">
                  <label className="field-label">Description / Properties</label>
                  <textarea className="field-input h-16 resize-none" value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} placeholder="A legendary sword that glows at dawn..." />
                </div>
              </div>

              {/* Actions for this item */}
              {newItem.actions.length > 0 && (
                <div>
                  <p className="field-label mb-1">Attached Actions</p>
                  <div className="space-y-1">
                    {newItem.actions.map((a, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs font-mono bg-stone-900/50 rounded px-3 py-1.5">
                        <span className="text-gold font-display font-normal">{a.name}</span>
                        {a.damageType && <span className="tag">{a.damageType}</span>}
                        {a.rollFormula && <span className="text-faint">{a.rollFormula}</span>}
                        {a.damageFormula && <span className="text-faint">{a.damageFormula}</span>}
                        <button type="button" onClick={() => setNewItem(prev => ({ ...prev, actions: prev.actions.filter((_, j) => j !== i) }))} className="ml-auto text-faint hover:text-red-400"><X size={10} /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {addingAction ? (
                <div className="grid grid-cols-2 gap-2 p-3 rounded" style={{ background: "var(--bg-raised)" }}>
                  <p className="col-span-2 field-label">New Action</p>
                  <div className="col-span-2"><input className="field-input text-sm py-1" value={newActionRow.name} onChange={e => setNewActionRow({ ...newActionRow, name: e.target.value })} placeholder="Action name (e.g. Slash)" /></div>
                  <input className="field-input text-sm py-1 font-mono" value={newActionRow.rollFormula} onChange={e => setNewActionRow({ ...newActionRow, rollFormula: e.target.value })} placeholder="To hit: 1d20+STR" />
                  <input className="field-input text-sm py-1 font-mono" value={newActionRow.damageFormula} onChange={e => setNewActionRow({ ...newActionRow, damageFormula: e.target.value })} placeholder="Damage: 1d8+STR" />
                  <input className="field-input text-sm py-1" value={newActionRow.damageType} onChange={e => setNewActionRow({ ...newActionRow, damageType: e.target.value })} placeholder="Damage type" />
                  <input className="field-input text-sm py-1" value={newActionRow.range} onChange={e => setNewActionRow({ ...newActionRow, range: e.target.value })} placeholder="Range: 5 ft" />
                  <div className="col-span-2 flex gap-2 justify-end">
                    <button type="button" onClick={() => setAddingAction(false)} className="btn-ghost text-xs px-2 py-1">Cancel</button>
                    <button type="button" onClick={addActionToForm} className="btn-primary text-xs px-2 py-1">Add</button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setAddingAction(true)} className="btn-ghost text-xs w-full">
                  <Plus size={11} /> Attach Action to Item
                </button>
              )}

              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setShowAddItem(false)} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" className="btn-primary text-sm">Save as Draft</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!hasAnything && (
        <div className="card text-center py-10 text-muted italic border-dashed">
          <Package size={28} className="mx-auto text-faint mb-2" />
          No loot available yet.
        </div>
      )}

      {/* Published / available items */}
      {publishedItems.length > 0 && (
        <div className="space-y-2 mb-4">
          {publishedItems.map(item => (
            <div key={item.id}>
              <PoolItemCard
                item={item}
                isGM={isGM}
                myChars={myChars}
                allChars={campaign.characters}
                onPublish={publishItem}
                onDelete={deleteItem}
                onSaved={onSaved}
              />
            </div>
          ))}
        </div>
      )}

      {publishedItems.length === 0 && !isGM && campaign.poolItems.length > 0 && (
        <div className="card text-center py-6 text-muted italic text-sm">No loot available right now.</div>
      )}

      {/* JSON Bulk Import (GM only) */}
      {showImport && (
        <JsonImportPanel
          campaignId={campaign.id}
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); onSaved(); }}
        />
      )}

      {/* GM draft items */}
      {isGM && draftItems.length > 0 && (
        <div className="mt-4">
          <p className="field-label mb-2 text-xs">Drafts (only you can see these)</p>
          <div className="space-y-2">
            {draftItems.map(item => (
              <div key={item.id}>
                <PoolItemCard
                  item={item}
                  isGM={isGM}
                  myChars={myChars}
                  allChars={campaign.characters}
                  onPublish={publishItem}
                  onDelete={deleteItem}
                  onSaved={onSaved}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GM claimed log — starts collapsed */}
      {isGM && claimedItems.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setClaimedCollapsed(c => !c)}
            className="flex items-center gap-2 text-xs text-faint font-mono hover:text-stone-300 transition-colors mb-2"
          >
            {claimedCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
            Claimed ({claimedItems.length})
          </button>
          {!claimedCollapsed && (
            <div className="space-y-1.5">
              {claimedItems.map(item => (
                <div key={item.id} className="flex items-center gap-3 px-3 py-2 rounded text-sm opacity-60" style={{ background: "var(--bg-raised)" }}>
                  <Check size={13} className="text-green-500 flex-shrink-0" />
                  <span className="font-display text-sm">{item.name}</span>
                  <span className="text-faint text-xs ml-auto">→ {item.claimedByChar?.name ?? "Unknown"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Trade section */}
      {myInventory.some(mi => mi.items.length > 0) && (
        <TradeSection myInventory={myInventory} allChars={campaign.characters} onSaved={onSaved} />
      )}
    </div>
  );
}

// ─── Pool Item Card ───────────────────────────────────────────────────────────

function PoolItemCard({ item, isGM, myChars, allChars, onPublish, onDelete, onSaved }: {
  item: PoolItem;
  isGM: boolean;
  myChars: CharacterCard[];
  allChars: CharacterCard[];
  onPublish: (id: string, pub: boolean) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  onSaved: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimCharId, setClaimCharId] = useState(myChars[0]?.id ?? "");

  async function claimItem() {
    if (!claimCharId) return;
    setClaiming(true);
    await fetch(`/api/pool/${item.id}/claim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId: claimCharId }),
    });
    setClaiming(false);
    onSaved();
  }

  // Claimable chars: GM can claim for anyone, players only their own
  const claimableChars = isGM ? allChars : myChars;

  return (
    <div className="card" style={!item.published ? { opacity: 0.75, borderStyle: "dashed" } : {}}>
      <div className="card-body py-3">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-sm" style={{ color: "var(--text-primary)" }}>{item.name}</h3>
              {!item.published && <span className="tag text-xs border-stone-600 text-stone-500">Draft</span>}
              {item.actions.length > 0 && <span className="tag text-xs border-blue-800 text-blue-400">{item.actions.length} action{item.actions.length !== 1 ? "s" : ""}</span>}
              {item.quantity > 1 && <span className="tag text-xs">×{item.quantity}</span>}
              {item.weight && <span className="text-xs text-faint font-mono">{item.weight} lbs</span>}
            </div>
            {item.description && <div className="markdown-body text-xs text-muted mt-0.5"><ReactMarkdown>{item.description}</ReactMarkdown></div>}
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Expand for actions preview */}
            {item.actions.length > 0 && (
              <button onClick={() => setExpanded(!expanded)} className="text-faint hover:text-stone-300 p-1">
                {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            )}

            {/* GM controls */}
            {isGM && (
              <>
                <button onClick={() => onPublish(item.id, !item.published)}
                  title={item.published ? "Unpublish (hide from party)" : "Publish to party"}
                  className={`p-1.5 rounded transition-colors ${item.published ? "text-gold hover:text-yellow-300" : "text-faint hover:text-gold"}`}>
                  {item.published ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
                <button onClick={() => onDelete(item.id)} className="p-1.5 rounded text-faint hover:text-red-400 transition-colors"><Trash2 size={13} /></button>
              </>
            )}

            {/* Claim button */}
            {item.published && claimableChars.length > 0 && (
              <div className="flex items-center gap-1.5">
                {claimableChars.length > 1 && (
                  <select className="field-input py-0.5 text-xs w-32" value={claimCharId} onChange={e => setClaimCharId(e.target.value)}>
                    {claimableChars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
                <button onClick={claimItem} disabled={claiming || !claimCharId}
                  className="btn-primary px-3 py-1 text-xs">
                  {claiming ? "..." : claimableChars.length === 1 ? `Claim for ${claimableChars[0].name}` : "Claim"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Expanded actions */}
        {expanded && item.actions.length > 0 && (
          <div className="mt-2 space-y-1 border-t border-stone-800 pt-2">
            {item.actions.map(action => (
              <div key={action.id} className="flex items-center gap-3 text-xs font-mono px-2 py-1 rounded" style={{ background: "var(--bg-deep)" }}>
                <span className="font-display font-normal" style={{ color: "var(--accent-gold)", fontFamily: "'Cinzel', serif" }}>{action.name}</span>
                {action.damageType && <span className="tag text-xs">{action.damageType}</span>}
                {action.rollFormula && <span className="text-faint">{action.rollFormula}</span>}
                {action.damageFormula && <span className="text-stone-300">{action.damageFormula}</span>}
                {action.range && <span className="text-faint">{action.range}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Trade Section ────────────────────────────────────────────────────────────

function TradeSection({ myInventory, allChars, onSaved }: {
  myInventory: { char: CharacterCard; items: InventoryItem[] }[];
  allChars: CharacterCard[];
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [fromCharId, setFromCharId] = useState(myInventory[0]?.char.id ?? "");
  const [itemId, setItemId] = useState("");
  const [toCharId, setToCharId] = useState("");
  const [trading, setTrading] = useState(false);
  const [done, setDone] = useState(false);

  const fromInventory = myInventory.find(mi => mi.char.id === fromCharId);
  const tradableItems = fromInventory?.items ?? [];
  const targetChars = allChars.filter(c => c.id !== fromCharId);

  async function doTrade(e: React.FormEvent) {
    e.preventDefault();
    if (!itemId || !toCharId) return;
    setTrading(true);
    await fetch(`/api/inventory/${itemId}/trade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toCharacterId: toCharId }),
    });
    setTrading(false);
    setDone(true);
    setTimeout(() => setDone(false), 2500);
    setItemId("");
    setToCharId("");
    onSaved();
  }

  return (
    <div className="mt-6">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 text-sm text-muted hover:text-stone-300 transition-colors">
        <ArrowRightLeft size={13} className="text-gold" />
        <span className="font-display tracking-wider">Trade Items</span>
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>

      {open && (
        <div className="card mt-3 max-w-md">
          <div className="card-body">
            <form onSubmit={doTrade} className="space-y-3">
              {myInventory.length > 1 && (
                <div>
                  <label className="field-label">From character</label>
                  <select className="field-input" value={fromCharId} onChange={e => { setFromCharId(e.target.value); setItemId(""); }}>
                    {myInventory.map(mi => <option key={mi.char.id} value={mi.char.id}>{mi.char.name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="field-label">Item to trade</label>
                <select className="field-input" value={itemId} onChange={e => setItemId(e.target.value)} required>
                  <option value="">Select an item...</option>
                  {tradableItems.map(item => <option key={item.id} value={item.id}>{item.name}{item.quantity > 1 ? ` (×${item.quantity})` : ""}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Give to</label>
                <select className="field-input" value={toCharId} onChange={e => setToCharId(e.target.value)} required>
                  <option value="">Select character...</option>
                  {targetChars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <button type="submit" disabled={trading || !itemId || !toCharId} className="btn-primary w-full text-sm">
                {done ? <><Check size={13} /> Traded!</> : trading ? "Trading..." : <><ArrowRightLeft size={13} /> Send Item</>}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


// ─── JSON Bulk Import Panel ───────────────────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface ParsedItem {
  name: string;
  description: string;
  selected: boolean;
  weight?: number | null;
}

function parseJsonItems(raw: unknown): ParsedItem[] {
  if (!raw) return [];

  // Handle both single object and array
  const items: unknown[] = Array.isArray(raw) ? raw : [raw];
  const results: ParsedItem[] = [];

  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;

    // Try to find name: top-level or entity.name
    const name =
      (typeof obj.name === "string" && obj.name) ||
      (obj.entity && typeof (obj.entity as Record<string, unknown>).name === "string"
        ? (obj.entity as Record<string, unknown>).name as string
        : null);

    if (!name) continue;

    // Try to find description HTML: entity.entry or top-level entry or description
    const rawEntry =
      (obj.entity && typeof (obj.entity as Record<string, unknown>).entry === "string"
        ? (obj.entity as Record<string, unknown>).entry as string
        : null) ||
      (typeof obj.entry === "string" ? obj.entry : null) ||
      (typeof obj.description === "string" ? obj.description : null) ||
      "";

    const description = stripHtml(rawEntry);

    // Weight
    const weight =
      typeof obj.weight === "number" ? obj.weight :
      typeof obj.weight === "string" ? parseFloat(obj.weight) || null :
      null;

    results.push({ name, description, selected: true, weight });
  }

  return results;
}

function JsonImportPanel({ campaignId, onClose, onImported }: {
  campaignId: string;
  onClose: () => void;
  onImported: () => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [items, setItems] = useState<ParsedItem[]>([]);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [publishAll, setPublishAll] = useState(false);
  const [step, setStep] = useState<"drop" | "review">("drop");

  function processFiles(files: FileList | File[]) {
    const arr = Array.from(files).filter(f => f.name.endsWith(".json"));
    if (arr.length === 0) { setError("Please drop .json files."); return; }

    const names: string[] = [];
    const allItems: ParsedItem[] = [];
    let completed = 0;
    let parseError = "";

    arr.forEach(file => {
      names.push(file.name);
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target?.result as string);
          const extracted = parseJsonItems(parsed);
          allItems.push(...extracted);
        } catch {
          parseError = `Could not parse ${file.name}`;
        }
        completed++;
        if (completed === arr.length) {
          if (allItems.length === 0) {
            setError(parseError || "No recognizable items found in these files.");
            return;
          }
          // Deduplicate by name (case-insensitive)
          const seen = new Set<string>();
          const deduped = allItems.filter(item => {
            const key = item.name.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          setError("");
          setFileNames(names);
          setItems(deduped);
          setStep("review");
        }
      };
      reader.readAsText(file);
    });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    processFiles(e.dataTransfer.files);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) processFiles(e.target.files);
  }

  function toggleItem(i: number) {
    setItems(prev => prev.map((item, j) => j === i ? { ...item, selected: !item.selected } : item));
  }

  function selectAll(sel: boolean) {
    setItems(prev => prev.map(item => ({ ...item, selected: sel })));
  }

  async function doImport() {
    const selected = items.filter(i => i.selected);
    if (selected.length === 0) return;
    setImporting(true);
    const res = await fetch("/api/pool/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId,
        items: selected.map(i => ({
          name: i.name,
          description: i.description || null,
          quantity: 1,
          weight: i.weight ?? null,
          published: publishAll,
        })),
      }),
    });
    const d = await res.json();
    setImporting(false);
    if (!res.ok) { setError(d.error ?? "Import failed"); return; }
    onImported();
  }

  const selectedCount = items.filter(i => i.selected).length;

  return (
    <div className="card mb-4" style={{ border: "1px solid rgba(202,138,4,0.3)" }}>
      <div className="card-header flex items-center justify-between">
        <h3 className="font-display tracking-wider text-sm flex items-center gap-2">
          <Upload size={13} className="text-gold" /> Import Items from JSON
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
              <Upload size={28} className="mx-auto mb-3" style={{ color: dragOver ? "var(--accent-gold)" : "var(--text-faint)" }} />
              <p className="text-sm font-display tracking-wider" style={{ color: dragOver ? "var(--accent-gold)" : "var(--text-muted)" }}>
                {dragOver ? "Release to import" : "Drop JSON files here"}
              </p>
              <p className="text-xs text-faint mt-1">
                Drop multiple files at once — all items will be merged &amp; deduplicated
              </p>
              <p className="text-xs text-faint mt-0.5">or click to browse</p>
              <input
                type="file"
                accept=".json"
                multiple
                onChange={handleFile}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            <div className="rounded px-3 py-2 text-xs text-faint space-y-1" style={{ background: "var(--bg-raised)" }}>
              <p className="font-mono text-stone-400">Kanka.io export format supported:</p>
              <p>• Drag the entire <span className="font-mono">items/</span> folder contents at once</p>
              <p>• Each file can be a single item or an array</p>
              <p>• HTML in <span className="font-mono">entry</span> fields is stripped automatically</p>
              <p>• Duplicate names across files are merged to one entry</p>
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}
          </>
        )}

        {step === "review" && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-sm text-muted">
                  <span className="text-gold font-medium">{items.length}</span> item{items.length !== 1 ? "s" : ""} from{" "}
                  <span className="text-gold font-medium">{fileNames.length}</span> file{fileNames.length !== 1 ? "s" : ""} ·{" "}
                  <span className="text-gold font-medium">{selectedCount}</span> selected
                </p>
                {fileNames.length <= 6 && (
                  <p className="text-xs text-faint mt-0.5 font-mono truncate">{fileNames.join(", ")}</p>
                )}
              </div>
              <div className="flex gap-3">
                <button onClick={() => selectAll(true)} className="text-xs text-gold hover:underline">All</button>
                <button onClick={() => selectAll(false)} className="text-xs text-faint hover:text-stone-300">None</button>
              </div>
            </div>

            <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
              {items.map((item, i) => (
                <div
                  key={i}
                  onClick={() => toggleItem(i)}
                  className="flex items-start gap-3 px-3 py-2.5 rounded cursor-pointer transition-colors"
                  style={{
                    background: item.selected ? "rgba(202,138,4,0.07)" : "var(--bg-raised)",
                    border: `1px solid ${item.selected ? "rgba(202,138,4,0.3)" : "var(--border)"}`,
                  }}
                >
                  <div className={`mt-0.5 w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border transition-colors ${item.selected ? "border-yellow-600 bg-yellow-600" : "border-stone-600"}`}>
                    {item.selected && <Check size={10} className="text-black" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-display" style={{ color: "var(--text-primary)" }}>{item.name}</p>
                    {item.description && (
                      <p className="text-xs text-faint mt-0.5 line-clamp-2">{item.description}</p>
                    )}
                    {item.weight && (
                      <p className="text-xs text-faint font-mono mt-0.5">{item.weight} lb</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-1 border-t border-stone-800">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-muted select-none">
                <input
                  type="checkbox"
                  checked={publishAll}
                  onChange={e => setPublishAll(e.target.checked)}
                  className="rounded"
                />
                Publish immediately (visible to players)
              </label>
              <p className="text-xs text-faint ml-auto italic">Unpublished = GM draft only.</p>
            </div>

            {error && <p className="text-red-400 text-sm">{error}</p>}

            <div className="flex gap-2 justify-between">
              <button onClick={() => { setStep("drop"); setItems([]); setFileNames([]); setError(""); }}
                className="btn-ghost text-sm">
                ← Back
              </button>
              <button
                onClick={doImport}
                disabled={importing || selectedCount === 0}
                className="btn-primary text-sm"
              >
                {importing ? "Importing..." : `Import ${selectedCount} Item${selectedCount !== 1 ? "s" : ""}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Quests Section ───────────────────────────────────────────────────────────

const QUEST_STATUS_STYLES: Record<string, { label: string; color: string; border: string }> = {
  ACTIVE:   { label: "Active",   color: "text-green-400", border: "border-green-800" },
  INACTIVE: { label: "Inactive", color: "text-stone-400", border: "border-stone-700" },
};

function QuestCard({ quest, isGM, campaign, allInventory, onSaved }: {
  quest: Quest; isGM: boolean;
  campaign: { id: string; characters: CharacterCard[] };
  allInventory: { char: CharacterCard; items: InventoryItem[] }[];
  onSaved: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [linkingItem, setLinkingItem] = useState(false);
  const [editingStatus, setEditingStatus] = useState(false);
  const [saving, setSaving] = useState(false);

  // Party items not already linked to this quest
  const linkableItems = allInventory.flatMap(({ char, items }) =>
    items.filter(i => i.questId !== quest.id).map(i => ({ ...i, charName: char.name }))
  );

  async function linkInventoryItem(itemId: string) {
    await fetch(`/api/inventory/${itemId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId: quest.id }),
    });
    setLinkingItem(false);
    onSaved();
  }

  async function unlinkInventoryItem(itemId: string) {
    await fetch(`/api/inventory/${itemId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId: null }),
    });
    onSaved();
  }

  const status = QUEST_STATUS_STYLES[quest.status] ?? QUEST_STATUS_STYLES.ACTIVE;

  async function deleteQuestNote(noteId: string) {
    await fetch(`/api/quest-notes/${noteId}`, { method: "DELETE" });
    onSaved();
  }

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await fetch("/api/quest-notes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId: quest.id, content: noteText }),
    });
    setNoteText(""); onSaved();
  }


  async function setStatus(status: string) {
    setSaving(true);
    await fetch(`/api/quests/${quest.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setSaving(false); setEditingStatus(false); onSaved();
  }

  async function deleteQuest() {
    if (!confirm(`Delete quest "${quest.name}"? This cannot be undone.`)) return;
    await fetch(`/api/quests/${quest.id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div className="card transition-colors" style={{ borderColor: quest.status === "ACTIVE" ? "rgba(34,197,94,0.25)" : undefined }}>
      {/* Quest header */}
      <div className="card-body py-3">
        <div className="flex items-start gap-3">
          <ScrollText size={15} className="text-faint mt-0.5 flex-shrink-0" />
          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-stone-200">{quest.name}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${status.color} ${status.border}`}>{status.label}</span>
              <span className="text-xs text-faint font-mono">{quest.items.length} item{quest.items.length !== 1 ? "s" : ""}</span>
              <span className="text-xs text-faint font-mono">{quest.notes.length} note{quest.notes.length !== 1 ? "s" : ""}</span>
            </div>
            {quest.description && !expanded && (
              <p className="text-xs text-muted italic mt-0.5 line-clamp-1">{quest.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isGM && (
              <>
                {editingStatus ? (
                  <div className="flex gap-1">
                    {Object.entries(QUEST_STATUS_STYLES).map(([s, st]) => (
                      <button key={s} onClick={() => setStatus(s)} disabled={saving}
                        className={`text-[10px] px-1.5 py-0.5 rounded border font-mono transition-colors hover:bg-stone-800 ${st.color} ${st.border}`}>
                        {st.label}
                      </button>
                    ))}
                    <button onClick={() => setEditingStatus(false)} className="text-faint ml-1"><X size={12} /></button>
                  </div>
                ) : (
                  <button onClick={() => setEditingStatus(true)} className="text-faint hover:text-stone-300 text-xs"><Pencil size={11} /></button>
                )}
                <button onClick={deleteQuest} className="text-faint hover:text-red-400"><Trash2 size={12} /></button>
              </>
            )}
            <button onClick={() => setExpanded(!expanded)} className="text-faint text-xs px-0.5">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="border-t border-stone-800 px-4 py-4 space-y-5">
          {quest.description && <div className="markdown-body text-sm text-muted"><ReactMarkdown>{quest.description}</ReactMarkdown></div>}

          {/* Quest Items — linked from party inventory */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="field-label text-xs flex items-center gap-1.5"><Package size={11} /> Quest Items</p>
              {!linkingItem && (
                <button onClick={() => setLinkingItem(true)} className="btn-ghost text-xs py-0.5"><Plus size={11} /> Link Item</button>
              )}
            </div>

            {linkingItem && (
              <div className="mb-2 p-2 rounded-lg space-y-1.5" style={{ background: "var(--bg-raised)" }}>
                <p className="text-[10px] text-faint font-mono">Select a party inventory item to mark as a quest item:</p>
                {linkableItems.length === 0 ? (
                  <p className="text-xs text-faint italic">No unlinkable party items found.</p>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {linkableItems.map(item => (
                      <button key={item.id} onClick={() => linkInventoryItem(item.id)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-stone-700 transition-colors text-left">
                        <span className="text-amber-400 flex-shrink-0"><Map size={10} /></span>
                        <span className="text-sm text-stone-200 flex-1 truncate">{item.name}</span>
                        <span className="text-[10px] text-faint flex-shrink-0">{item.charName}</span>
                      </button>
                    ))}
                  </div>
                )}
                <button onClick={() => setLinkingItem(false)} className="btn-ghost text-xs py-0.5 w-full">Cancel</button>
              </div>
            )}

            {(quest.inventoryItems ?? []).length === 0 && !linkingItem && (
              <p className="text-xs text-faint italic">No quest items yet. Link items from party inventory.</p>
            )}

            <div className="space-y-1.5">
              {(quest.inventoryItems ?? []).map(inv => (
                <div key={inv.id} className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--bg-raised)" }}>
                  <span className="text-amber-400 flex-shrink-0"><Map size={11} /></span>
                  <span className="text-sm text-stone-200 flex-1">{inv.name}{inv.quantity > 1 && <span className="text-faint font-mono text-xs ml-1">×{inv.quantity}</span>}</span>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {inv.character.portraitUrl
                      ? <img src={inv.character.portraitUrl} alt="" className="w-4 h-4 rounded-full object-cover" />
                      : <span className="w-4 h-4 rounded-full bg-stone-700 flex items-center justify-center text-[8px] text-gold">{inv.character.name[0]}</span>}
                    <span className="text-xs text-faint">{inv.character.name}</span>
                    <button onClick={() => unlinkInventoryItem(inv.id)} className="text-faint hover:text-red-400 ml-1" title="Unlink item"><X size={11} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes thread */}
          <div>
            <p className="field-label text-xs flex items-center gap-1.5 mb-2"><BookOpen size={11} /> Quest Notes</p>
            {quest.notes.length === 0 && <p className="text-xs text-faint italic mb-2">No notes yet. Add what the party learned.</p>}
            <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
              {quest.notes.map(note => (
                <div key={note.id} className="rounded px-3 py-2 text-sm group/note" style={{ background: "var(--bg-raised)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono text-gold">{note.authorName}</span>
                    <span className="text-[10px] text-faint">{new Date(note.createdAt).toLocaleDateString()}</span>
                    <button onClick={() => deleteQuestNote(note.id)}
                      className="ml-auto text-faint hover:text-red-400 opacity-0 group-hover/note:opacity-100 transition-opacity">
                      <Trash2 size={10} />
                    </button>
                  </div>
                  <p className="text-muted text-xs whitespace-pre-wrap">{note.content}</p>
                </div>
              ))}
            </div>
            <form onSubmit={submitNote} className="flex gap-2">
              <textarea
                className="field-input flex-1 text-sm resize-none"
                rows={2}
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder="Add a session note... (what did the party learn?)"
              />
              <button type="submit" disabled={!noteText.trim()} className="btn-primary px-3 text-sm self-end disabled:opacity-40">
                <Plus size={13} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestsSection({ campaign, isGM, sessionUserId, allInventory, onSaved }: {
  campaign: Campaign; isGM: boolean; sessionUserId: string | null;
  allInventory: { char: CharacterCard; items: InventoryItem[] }[];
  onSaved: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newQuest, setNewQuest] = useState({ name: "", description: "" });
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function addQuest(e: React.FormEvent) {
    e.preventDefault();
    if (!newQuest.name.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/quests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: campaign.id, name: newQuest.name.trim(), description: newQuest.description }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ ok: false, text: `Error ${res.status}: ${data.error ?? "unknown error"}` });
      } else {
        setNewQuest({ name: "", description: "" });
        setShowAdd(false);
        setStatusMsg(null);
        onSaved();
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: `Network error: ${String(err)}` });
    } finally {
      setSaving(false);
    }
  }

  const filtered = (campaign.quests ?? []).filter(q => filterStatus === "ALL" || q.status === filterStatus);

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCollapsed(c => !c)}>
          <h2 className="text-xl font-display text-gold tracking-wider flex items-center gap-2">
            <Map size={18} /> Quests
          </h2>
          <span className="text-faint">{collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
          {collapsed && <span className="text-xs text-faint font-mono">{(campaign.quests ?? []).length} quest{(campaign.quests ?? []).length !== 1 ? "s" : ""}</span>}
        </div>
        {!collapsed && !showAdd && (
          <button onClick={e => { e.stopPropagation(); setShowAdd(true); }} className="btn-ghost text-sm"><Plus size={13} /> New Quest</button>
        )}
      </div>
      {!collapsed && <div className="flex gap-1 mb-4">
        {["ALL", ...Object.keys(QUEST_STATUS_STYLES)].map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            className={`text-[10px] px-2 py-0.5 rounded font-mono transition-colors ${filterStatus === s ? "bg-stone-700 text-stone-200" : "text-faint hover:text-stone-300"}`}>
            {s === "ALL" ? "All" : QUEST_STATUS_STYLES[s]?.label ?? s}
          </button>
        ))}
      </div>}

      {showAdd && (
        <div className="card mb-4">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-display text-sm tracking-wider">New Quest</h3>
            <button onClick={() => setShowAdd(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
          </div>
          <div className="card-body">
            <form onSubmit={addQuest} className="space-y-3">
              <input className="field-input" value={newQuest.name} onChange={e => setNewQuest({ ...newQuest, name: e.target.value })} placeholder="Quest name" required />
              <textarea className="field-input resize-none" rows={2} value={newQuest.description} onChange={e => setNewQuest({ ...newQuest, description: e.target.value })} placeholder="Description (optional)" />
              {statusMsg && (
                <p className={`text-xs font-mono px-2 py-1 rounded ${statusMsg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
                  {statusMsg.text}
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => { setShowAdd(false); setStatusMsg(null); }} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
                  {saving ? "Creating..." : <><Check size={13} /> Create Quest</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!collapsed && filtered.length === 0 && !showAdd && (
        <div className="card text-center py-8 text-muted italic text-sm border-dashed">
          {(campaign.quests ?? []).length === 0 ? "No quests yet. Create one to track quest items and session notes." : "No quests match this filter."}
        </div>
      )}

      <div className="space-y-3">
        {!collapsed && filtered.map(quest => (
          <div key={quest.id}>
            <QuestCard quest={quest} isGM={isGM} campaign={campaign} allInventory={allInventory} onSaved={onSaved} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Dossier Section ──────────────────────────────────────────────────────────

const FIGURE_STATUS_STYLES: Record<string, { label: string; color: string; dot: string }> = {
  UNKNOWN:  { label: "Unknown",  color: "text-stone-400", dot: "#78716c" },
  ACTIVE:   { label: "Active",   color: "text-red-400",   dot: "#f87171" },
  ALLY:     { label: "Ally",     color: "text-green-400", dot: "#4ade80" },
  DECEASED: { label: "Deceased", color: "text-stone-500", dot: "#57534e" },
};
const FIGURE_STATUSES = ["UNKNOWN", "ACTIVE", "ALLY", "DECEASED"];

function FigureCard({ figure, isGM, onSaved }: { figure: CampaignFigure; isGM: boolean; onSaved: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [editing, setEditing] = useState(false);
  const [editState, setEditState] = useState({
    name: figure.name, imageUrl: figure.imageUrl ?? "", status: figure.status,
    category: figure.category, isPublished: figure.isPublished,
  });
  const [imgError, setImgError] = useState(false);

  const status = FIGURE_STATUS_STYLES[figure.status] ?? FIGURE_STATUS_STYLES.UNKNOWN;

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/figures/${figure.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...editState, imageUrl: editState.imageUrl || null }),
    });
    setEditing(false); onSaved();
  }

  async function deleteFigureNote(noteId: string) {
    await fetch(`/api/figure-notes/${noteId}`, { method: "DELETE" });
    onSaved();
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await fetch("/api/figure-notes", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ figureId: figure.id, content: noteText }),
    });
    setNoteText(""); onSaved();
  }

  async function deleteFigure() {
    if (!confirm(`Remove "${figure.name}" from the dossier?`)) return;
    await fetch(`/api/figures/${figure.id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div className={`card transition-all ${figure.status === "DECEASED" ? "opacity-60" : ""}`}
      style={{ borderColor: `${status.dot}40` }}>
      {/* Header row */}
      <div className="card-body py-3">
        <div className="flex items-start gap-3">
          {/* Portrait */}
          <div className="relative flex-shrink-0">
            <div className="w-14 h-14 rounded-lg overflow-hidden flex items-center justify-center"
              style={{ background: "var(--bg-deep)", border: `2px solid ${status.dot}60` }}>
              {figure.imageUrl && !imgError
                ? <img src={figure.imageUrl} alt={figure.name} className="w-full h-full object-cover" onError={() => setImgError(true)} />
                : <span className="font-display text-2xl" style={{ color: status.dot }}>{figure.name[0]}</span>
              }
            </div>
            {/* Status dot */}
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-stone-900"
              style={{ background: status.dot }} title={status.label} />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(!expanded)}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-stone-200">{figure.name}</span>
              <span className={`text-[10px] font-mono ${status.color}`}>{status.label}</span>
              {!figure.isPublished && <span className="text-[10px] font-mono text-faint border border-stone-700 px-1 rounded">Draft</span>}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">

              <span className="text-xs text-faint capitalize">{figure.category.toLowerCase()}</span>
              <span className="text-faint text-xs">·</span>
              <span className="text-xs text-faint">{figure.notes.length} note{figure.notes.length !== 1 ? "s" : ""}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isGM && (
              <>
                <button onClick={() => { setEditing(!editing); setExpanded(true); }} className="text-faint hover:text-stone-300"><Pencil size={11} /></button>
                <button onClick={deleteFigure} className="text-faint hover:text-red-400"><Trash2 size={12} /></button>
              </>
            )}
            <button onClick={() => setExpanded(!expanded)} className="text-faint">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="border-t border-stone-800 px-4 py-4 space-y-4">
          {/* Edit form (GM only) */}
          {editing && isGM && (
            <form onSubmit={saveEdit} className="space-y-3 p-3 rounded-lg mb-2" style={{ background: "var(--bg-raised)" }}>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="field-label text-xs">Name</label>
                  <input className="field-input text-sm" value={editState.name} onChange={e => setEditState({ ...editState, name: e.target.value })} required />
                </div>
                <div>
                  <label className="field-label text-xs">Status</label>
                  <select className="field-input text-sm" value={editState.status} onChange={e => setEditState({ ...editState, status: e.target.value })}>
                    {FIGURE_STATUSES.map(s => <option key={s} value={s}>{FIGURE_STATUS_STYLES[s]?.label ?? s}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="field-label text-xs">Image URL</label>
                  <input className="field-input text-sm font-mono" value={editState.imageUrl} onChange={e => setEditState({ ...editState, imageUrl: e.target.value })} placeholder="https://..." />
                </div>
                <div className="col-span-2 flex items-center gap-2">
                  <input type="checkbox" id={`pub-${figure.id}`} checked={editState.isPublished}
                    onChange={e => setEditState({ ...editState, isPublished: e.target.checked })} className="w-4 h-4 accent-yellow-500" />
                  <label htmlFor={`pub-${figure.id}`} className="text-sm text-muted cursor-pointer">
                    Published <span className="text-faint text-xs">(visible to players)</span>
                  </label>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setEditing(false)} className="btn-ghost text-xs">Cancel</button>
                <button type="submit" className="btn-primary text-xs"><Check size={11} /> Save</button>
              </div>
            </form>
          )}

          {/* Notes thread */}
          <div>
            <p className="field-label text-xs mb-2 flex items-center gap-1.5"><BookOpen size={11} /> Intelligence Notes</p>
            {figure.notes.length === 0 && <p className="text-xs text-faint italic mb-2">No notes yet.</p>}
            <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
              {figure.notes.map(note => (
                <div key={note.id} className="rounded px-3 py-2 text-sm group/note" style={{ background: "var(--bg-raised)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono text-gold">{note.authorName}</span>
                    <span className="text-[10px] text-faint">{new Date(note.createdAt).toLocaleDateString()}</span>
                    <button onClick={() => deleteFigureNote(note.id)}
                      className="ml-auto text-faint hover:text-red-400 opacity-0 group-hover/note:opacity-100 transition-opacity">
                      <Trash2 size={10} />
                    </button>
                  </div>
                  <p className="text-muted text-xs whitespace-pre-wrap">{note.content}</p>
                </div>
              ))}
            </div>
            <form onSubmit={addNote} className="flex gap-2">
              <textarea
                className="field-input flex-1 text-sm resize-none"
                rows={2}
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder="Add intelligence note..."
              />
              <button type="submit" disabled={!noteText.trim()} className="btn-primary px-3 self-end disabled:opacity-40">
                <Plus size={13} />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function DossierSection({ campaign, isGM, onSaved }: { campaign: Campaign; isGM: boolean; onSaved: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [newFigure, setNewFigure] = useState({
    name: "", imageUrl: "", status: "UNKNOWN", isPublished: true,
  });

  async function addFigure(e: React.FormEvent) {
    e.preventDefault();
    if (!newFigure.name.trim()) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/figures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId: campaign.id, category: "NPC", ...newFigure, name: newFigure.name.trim(), imageUrl: newFigure.imageUrl || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ ok: false, text: `Error ${res.status}: ${data.error ?? "unknown error"}` });
      } else {
        setNewFigure({ name: "", imageUrl: "", status: "UNKNOWN", isPublished: true });
        setShowAdd(false);
        setStatusMsg(null);
        onSaved();
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: `Network error: ${String(err)}` });
    } finally {
      setSaving(false);
    }
  }

  const visible = (campaign.figures ?? []).filter(f =>
    filterStatus === "ALL" || f.status === filterStatus
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap cursor-pointer" onClick={() => setCollapsed(c => !c)}>
          <h2 className="text-xl font-display text-gold tracking-wider flex items-center gap-2">
            <Skull size={18} /> Dossier
          </h2>
          <span className="text-faint">{collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</span>
          {collapsed && <span className="text-xs text-faint font-mono">{(campaign.figures ?? []).length}</span>}
        </div>
        {!collapsed && !showAdd && (
          <button onClick={e => { e.stopPropagation(); setShowAdd(true); }} className="btn-ghost text-sm"><Plus size={13} /> Add Figure</button>
        )}
      </div>
      {!collapsed && <div className="flex gap-1 flex-wrap mb-4">
        {["ALL", ...FIGURE_STATUSES].map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            className={`text-[10px] px-2 py-0.5 rounded font-mono transition-colors ${filterStatus === s ? "bg-stone-700 text-stone-200" : "text-faint hover:text-stone-300"}`}>
            {s === "ALL" ? "All" : FIGURE_STATUS_STYLES[s]?.label ?? s}
          </button>
        ))}
      </div>}

      {showAdd && (
        <div className="card mb-4">
          <div className="card-header flex items-center justify-between">
            <h3 className="font-display text-sm tracking-wider">New Dossier Entry</h3>
            <button onClick={() => setShowAdd(false)} className="text-faint hover:text-stone-300"><X size={14} /></button>
          </div>
          <div className="card-body">
            <form onSubmit={addFigure} className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="field-label">Name</label>
                <input className="field-input" value={newFigure.name} onChange={e => setNewFigure({ ...newFigure, name: e.target.value })} placeholder="Malachar the Vile" required />
              </div>
              <div>
                <label className="field-label">Status</label>
                <select className="field-input" value={newFigure.status} onChange={e => setNewFigure({ ...newFigure, status: e.target.value })}>
                  {FIGURE_STATUSES.map(s => <option key={s} value={s}>{FIGURE_STATUS_STYLES[s]?.label ?? s}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="field-label">Image URL</label>
                <input className="field-input font-mono text-sm" value={newFigure.imageUrl} onChange={e => setNewFigure({ ...newFigure, imageUrl: e.target.value })} placeholder="https://..." />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="new-fig-pub" checked={newFigure.isPublished}
                  onChange={e => setNewFigure({ ...newFigure, isPublished: e.target.checked })} className="w-4 h-4 accent-yellow-500" />
                <label htmlFor="new-fig-pub" className="text-sm text-muted cursor-pointer">Published <span className="text-faint text-xs">(visible to players immediately)</span></label>
              </div>
              {statusMsg && (
                <div className={`col-span-2 text-xs font-mono px-2 py-1 rounded ${statusMsg.ok ? "text-green-400 bg-green-900/20" : "text-red-400 bg-red-900/20"}`}>
                  {statusMsg.text}
                </div>
              )}
              <div className="col-span-2 flex gap-2 justify-end">
                <button type="button" onClick={() => { setShowAdd(false); setStatusMsg(null); }} className="btn-ghost text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-50">
                  {saving ? "Adding..." : <><Check size={13} /> Add to Dossier</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {!collapsed && visible.length === 0 && !showAdd && (
        <div className="card text-center py-8 text-muted italic text-sm border-dashed">
          {(campaign.figures ?? []).length === 0
            ? "No figures yet. Add villains, leads, and NPCs to track."
            : "No figures match these filters."}
        </div>
      )}

      {!collapsed && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map(fig => (
            <div key={fig.id}>
              <FigureCard figure={fig} isGM={isGM} onSaved={onSaved} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
