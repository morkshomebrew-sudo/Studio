// src/types/index.ts

export interface DiceRollResult {
  formula: string;
  rolls: DieResult[];
  modifier: number;
  total: number;
  damageType?: string;
  actorLabel?: string;
  actionName?: string;
}

export interface DieResult {
  sides: number;
  value: number;
  exploded?: boolean;
  dropped?: boolean; // for disadvantage
}

export interface ParsedFormula {
  dice: DicePart[];
  modifier: number;
  advantage: boolean;
  disadvantage: boolean;
  exploding: boolean;
}

export interface DicePart {
  count: number;
  sides: number;
}

export type DiceSides = 4 | 6 | 8 | 10 | 12 | 20 | 100 | 1000;

// ─── Campaign ─────────────────────────────────────────────────────────────────

export interface CampaignSummary {
  id: string;
  name: string;
  description?: string | null;
  inviteCode: string;
  role: "GM" | "PLAYER";
  memberCount: number;
  characterCount: number;
  createdAt: Date;
}

// ─── Character ────────────────────────────────────────────────────────────────

export interface CharacterWithDetails {
  id: string;
  name: string;
  archetype?: string | null;
  background?: string | null;
  portraitUrl?: string | null;
  notes?: string | null;
  campaignId: string;
  ownerId: string;
  attributes: AttributeEntry[];
  resources: ResourceEntry[];
  actions: ActionEntry[];
}

export interface AttributeEntry {
  id: string;
  name: string;
  value: number;
  modifier?: number | null;
  sortOrder: number;
}

export interface ResourceEntry {
  id: string;
  name: string;
  currentValue: number;
  maxValue: number;
  sortOrder: number;
}

export interface ActionEntry {
  id: string;
  name: string;
  description?: string | null;
  rollFormula?: string | null;
  damageFormula?: string | null;
  damageType?: string | null;
  range?: string | null;
  resourceCost?: string | null;
  tags: string[];
  sortOrder: number;
}

// ─── Monsters ─────────────────────────────────────────────────────────────────

export interface MonsterWithActions {
  id: string;
  name: string;
  imageUrl?: string | null;
  notes?: string | null;
  stats: Record<string, number>;
  maxHp: number;
  actions: ActionEntry[];
}

// ─── Roll Log ─────────────────────────────────────────────────────────────────

export interface RollLogEntry {
  id: string;
  actorLabel: string;
  formula: string;
  diceResults: DieResult[];
  total: number;
  damageType?: string | null;
  notes?: string | null;
  rolledAt: Date;
  actionName?: string;
}

// ─── API Responses ────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data?: T;
  error?: string;
}
