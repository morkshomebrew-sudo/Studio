// src/lib/dnd-skills.ts

export interface SkillDef {
  name: string;
  stat: string; // "Strength", "Dexterity", etc.
  abbr: string; // "STR", "DEX", etc.
}

export const DND_SKILLS: SkillDef[] = [
  // Strength
  { name: "Athletics", stat: "Strength", abbr: "STR" },
  // Dexterity
  { name: "Acrobatics", stat: "Dexterity", abbr: "DEX" },
  { name: "Sleight of Hand", stat: "Dexterity", abbr: "DEX" },
  { name: "Stealth", stat: "Dexterity", abbr: "DEX" },
  // Intelligence
  { name: "Arcana", stat: "Intelligence", abbr: "INT" },
  { name: "History", stat: "Intelligence", abbr: "INT" },
  { name: "Investigation", stat: "Intelligence", abbr: "INT" },
  { name: "Nature", stat: "Intelligence", abbr: "INT" },
  { name: "Religion", stat: "Intelligence", abbr: "INT" },
  // Wisdom
  { name: "Animal Handling", stat: "Wisdom", abbr: "WIS" },
  { name: "Insight", stat: "Wisdom", abbr: "WIS" },
  { name: "Medicine", stat: "Wisdom", abbr: "WIS" },
  { name: "Perception", stat: "Wisdom", abbr: "WIS" },
  { name: "Survival", stat: "Wisdom", abbr: "WIS" },
  // Charisma
  { name: "Deception", stat: "Charisma", abbr: "CHA" },
  { name: "Intimidation", stat: "Charisma", abbr: "CHA" },
  { name: "Performance", stat: "Charisma", abbr: "CHA" },
  { name: "Persuasion", stat: "Charisma", abbr: "CHA" },
];

export const SKILLS_BY_STAT: Record<string, SkillDef[]> = DND_SKILLS.reduce(
  (acc, skill) => {
    if (!acc[skill.stat]) acc[skill.stat] = [];
    acc[skill.stat].push(skill);
    return acc;
  },
  {} as Record<string, SkillDef[]>
);

// D&D 5e proficiency bonus by level
export function getProficiencyBonus(level: number): number {
  return Math.ceil(level / 4) + 1;
}

// D&D 5e ability modifier formula
export function calcModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

// Format modifier as +X or -X
export function fmtMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

// Calculate skill bonus
export function calcSkillBonus(
  attrModifier: number,
  proficiency: "NONE" | "PROFICIENT" | "EXPERTISE",
  profBonus: number
): number {
  if (proficiency === "EXPERTISE") return attrModifier + profBonus * 2;
  if (proficiency === "PROFICIENT") return attrModifier + profBonus;
  return attrModifier;
}

export const STAT_NAMES = [
  "Strength",
  "Dexterity",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma",
];

export const STAT_ABBR: Record<string, string> = {
  Strength: "STR",
  Dexterity: "DEX",
  Constitution: "CON",
  Intelligence: "INT",
  Wisdom: "WIS",
  Charisma: "CHA",
};

// Derived stat labels for the header block
export const STAT_DERIVED_INFO: Record<string, string[]> = {
  Strength: [
    "Athletics",
    "Attack Rolls & Damage (melee)",
    "Lifting, Carrying & Encumbrance",
  ],
  Dexterity: [
    "Acrobatics, Sleight of Hand, Stealth",
    "Attack Rolls & Damage (ranged/finesse)",
    "Armor Class",
    "Initiative",
  ],
  Constitution: ["Hit Points", "Concentration Saves"],
  Intelligence: [
    "Arcana, History, Investigation, Nature, Religion",
    "Spellcasting Ability (Wizard)",
  ],
  Wisdom: [
    "Animal Handling, Insight, Medicine, Perception, Survival",
    "Spellcasting Ability (Cleric, Druid, Ranger)",
  ],
  Charisma: [
    "Deception, Intimidation, Performance, Persuasion",
    "Spellcasting Ability (Bard, Paladin, Sorcerer, Warlock)",
  ],
};

export const SPELL_SLOT_LABELS: Record<number, string> = {
  1: "1st",
  2: "2nd",
  3: "3rd",
  4: "4th",
  5: "5th",
  6: "6th",
  7: "7th",
  8: "8th",
  9: "9th",
};
