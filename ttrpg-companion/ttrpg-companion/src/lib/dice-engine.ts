// src/lib/dice-engine.ts
// ─────────────────────────────────────────────────────────────────────────────
// TTRPG Dice Engine
// Supports: NdX, +/- modifiers, stat references, adv(), dis(), explode()
// ─────────────────────────────────────────────────────────────────────────────

import type {
  DiceRollResult,
  DieResult,
  ParsedFormula,
  DicePart,
} from "@/types";

// ─── Stat Resolver ────────────────────────────────────────────────────────────

/**
 * Resolves named stat references in a formula.
 * e.g. "1d20+STR" with attrs {STR: 3} → "1d20+3"
 */
export function resolveStats(
  formula: string,
  attributes: Record<string, number>
): string {
  return formula.replace(/\b([A-Z]{2,})\b/g, (match) => {
    if (attributes[match] !== undefined) {
      const val = attributes[match];
      return val >= 0 ? `${val}` : `(${val})`;
    }
    return match; // leave unresolved for now
  });
}

// ─── Formula Parser ───────────────────────────────────────────────────────────

/**
 * Parse a dice formula string into structured parts.
 * Handles: adv(expr), dis(expr), explode(expr), NdX, +N, -N
 */
export function parseFormula(raw: string): ParsedFormula {
  let formula = raw.trim();
  let advantage = false;
  let disadvantage = false;
  let exploding = false;

  // Check for advantage wrapper: adv(...)
  const advMatch = formula.match(/^adv\((.+)\)$/i);
  if (advMatch) {
    advantage = true;
    formula = advMatch[1];
  }

  // Check for disadvantage wrapper: dis(...)
  const disMatch = formula.match(/^dis\((.+)\)$/i);
  if (disMatch) {
    disadvantage = true;
    formula = disMatch[1];
  }

  // Check for exploding wrapper: explode(...)
  const explodeMatch = formula.match(/^explode\((.+)\)$/i);
  if (explodeMatch) {
    exploding = true;
    formula = explodeMatch[1];
  }

  const dice: DicePart[] = [];
  let modifier = 0;

  // Tokenize: split on + and - while keeping sign
  // e.g. "2d6+1d4+3-1" → ["2d6", "+1d4", "+3", "-1"]
  const tokens = formula.match(/[+-]?(?:\d+d\d+|\d+)/gi) || [];

  for (const token of tokens) {
    const sign = token.startsWith("-") ? -1 : 1;
    const clean = token.replace(/^[+-]/, "");

    if (clean.toLowerCase().includes("d")) {
      const [countStr, sidesStr] = clean.toLowerCase().split("d");
      const count = parseInt(countStr || "1", 10) * sign;
      const sides = parseInt(sidesStr, 10);
      if (!isNaN(sides) && sides > 0) {
        dice.push({ count: Math.abs(count), sides });
        // negative dice count is unusual but we handle it by treating as 0 modifier
      }
    } else {
      modifier += parseInt(clean, 10) * sign;
    }
  }

  return { dice, modifier, advantage, disadvantage, exploding };
}

// ─── Die Roller ───────────────────────────────────────────────────────────────

function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

function rollDieWithExplode(sides: number, limit = 20): DieResult[] {
  const results: DieResult[] = [];
  let val = rollDie(sides);
  results.push({ sides, value: val });

  let safetyCounter = 0;
  while (val === sides && safetyCounter < limit) {
    val = rollDie(sides);
    results.push({ sides, value: val, exploded: true });
    safetyCounter++;
  }
  return results;
}

// ─── Main Roll Function ───────────────────────────────────────────────────────

export function rollFormula(
  formula: string,
  attributes: Record<string, number> = {},
  actorLabel = "Unknown",
  actionName?: string,
  damageType?: string
): DiceRollResult {
  // Resolve any stat references first
  const resolved = resolveStats(formula, attributes);
  const parsed = parseFormula(resolved);

  let allRolls: DieResult[] = [];

  for (const part of parsed.dice) {
    for (let i = 0; i < part.count; i++) {
      if (parsed.exploding) {
        allRolls.push(...rollDieWithExplode(part.sides));
      } else {
        allRolls.push({ sides: part.sides, value: rollDie(part.sides) });
      }
    }
  }

  // Advantage / Disadvantage: only applies to d20 rolls
  // Roll twice, keep highest (adv) or lowest (dis)
  if ((parsed.advantage || parsed.disadvantage) && parsed.dice.length > 0) {
    const d20Parts = parsed.dice.filter((d) => d.sides === 20);
    if (d20Parts.length > 0) {
      // Roll a second set for d20s only
      const secondD20Rolls: DieResult[] = d20Parts.flatMap((part) =>
        Array.from({ length: part.count }, () => ({
          sides: 20,
          value: rollDie(20),
        }))
      );

      const firstD20s = allRolls.filter((r) => r.sides === 20);
      const nonD20s = allRolls.filter((r) => r.sides !== 20);

      const firstSum = firstD20s.reduce((s, r) => s + r.value, 0);
      const secondSum = secondD20Rolls.reduce((s, r) => s + r.value, 0);

      let keepFirst: boolean;
      if (parsed.advantage) {
        keepFirst = firstSum >= secondSum;
      } else {
        keepFirst = firstSum <= secondSum;
      }

      if (keepFirst) {
        const dropped = secondD20Rolls.map((r) => ({ ...r, dropped: true }));
        allRolls = [...nonD20s, ...firstD20s, ...dropped];
      } else {
        const dropped = firstD20s.map((r) => ({ ...r, dropped: true }));
        allRolls = [...nonD20s, ...dropped, ...secondD20Rolls];
      }
    }
  }

  // Sum only non-dropped rolls
  const diceTotal = allRolls
    .filter((r) => !r.dropped)
    .reduce((sum, r) => sum + r.value, 0);

  const total = diceTotal + parsed.modifier;

  return {
    formula,
    rolls: allRolls,
    modifier: parsed.modifier,
    total,
    damageType,
    actorLabel,
    actionName,
  };
}

// ─── Quick Roll Helpers ───────────────────────────────────────────────────────

export function rollDice(sides: number, count = 1): DiceRollResult {
  return rollFormula(`${count}d${sides}`);
}

export function rollD20(advantage = false, disadvantage = false): DiceRollResult {
  if (advantage) return rollFormula("adv(1d20)");
  if (disadvantage) return rollFormula("dis(1d20)");
  return rollFormula("1d20");
}

// ─── Attribute Builder ───────────────────────────────────────────────────────

/**
 * Builds a stat lookup map from a character's attribute list.
 * Resolves both full names and common abbreviations.
 * e.g. "Strength" → {STR: 3, STRENGTH: 3}
 */
export function buildAttributeMap(
  attributes: { name: string; value: number; modifier?: number | null; modifierOverride?: boolean | null }[]
): Record<string, number> {
  const map: Record<string, number> = {};

  const abbreviations: Record<string, string[]> = {
    strength: ["STR"],
    dexterity: ["DEX"],
    constitution: ["CON"],
    intelligence: ["INT"],
    wisdom: ["WIS"],
    charisma: ["CHA"],
  };

  for (const attr of attributes) {
    // If modifierOverride is set and a manual modifier exists, use it directly.
    // Otherwise derive the modifier from the raw score: floor((score - 10) / 2).
    const val = (attr.modifierOverride && attr.modifier != null)
      ? attr.modifier
      : Math.floor((attr.value - 10) / 2);

    const upper = attr.name.toUpperCase();
    map[upper] = val;

    // Register standard D&D abbreviations (STR, DEX, etc.)
    const aliases = abbreviations[attr.name.toLowerCase()];
    if (aliases) {
      for (const alias of aliases) {
        map[alias] = val;
      }
    }

    // Also register first-3-letter abbreviation for custom stats (e.g. "Sanity" → "SAN")
    const short = attr.name.slice(0, 3).toUpperCase();
    if (!map[short]) map[short] = val;
  }

  return map;
}

// ─── Formula Validator ────────────────────────────────────────────────────────

export function validateFormula(formula: string): {
  valid: boolean;
  error?: string;
} {
  if (!formula || formula.trim() === "") {
    return { valid: false, error: "Formula cannot be empty" };
  }

  // Basic sanity check after stripping wrappers
  let check = formula
    .replace(/^adv\(/i, "")
    .replace(/^dis\(/i, "")
    .replace(/^explode\(/i, "")
    .replace(/\)$/, "")
    .replace(/\b[A-Z]{2,}\b/g, "0"); // replace stat refs with 0

  // Should only contain digits, d, +, -, spaces
  if (!/^[\d\sd+\-()]+$/i.test(check)) {
    return { valid: false, error: "Formula contains invalid characters" };
  }

  return { valid: true };
}
