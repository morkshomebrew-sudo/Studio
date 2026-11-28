// prisma/seed.ts
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create demo GM account
  const gmPassword = await bcrypt.hash("demo1234", 12);
  const gm = await prisma.user.upsert({
    where: { email: "gm@demo.com" },
    update: {},
    create: {
      email: "gm@demo.com",
      name: "Demo GM",
      passwordHash: gmPassword,
    },
  });

  // Create demo player account
  const playerPassword = await bcrypt.hash("demo1234", 12);
  const player = await prisma.user.upsert({
    where: { email: "player@demo.com" },
    update: {},
    create: {
      email: "player@demo.com",
      name: "Demo Player",
      passwordHash: playerPassword,
    },
  });

  // Create a demo campaign
  const campaign = await prisma.campaign.upsert({
    where: { inviteCode: "DEMO-INVITE-001" },
    update: {},
    create: {
      name: "The Lost Mines of Morkusporkus",
      description: "A demonstration campaign for the TTRPG Companion Platform.",
      inviteCode: "DEMO-INVITE-001",
      ownerId: gm.id,
    },
  });

  // Add GM as GM member
  await prisma.campaignMember.upsert({
    where: { campaignId_userId: { campaignId: campaign.id, userId: gm.id } },
    update: {},
    create: { campaignId: campaign.id, userId: gm.id, role: "GM" },
  });

  // Add player as member
  await prisma.campaignMember.upsert({
    where: { campaignId_userId: { campaignId: campaign.id, userId: player.id } },
    update: {},
    create: { campaignId: campaign.id, userId: player.id, role: "PLAYER" },
  });

  // Create a demo character
  const existing = await prisma.character.findFirst({
    where: { ownerId: player.id, campaignId: campaign.id },
  });

  if (!existing) {
    const character = await prisma.character.create({
      data: {
        name: "Thalindra Swiftarrow",
        archetype: "Ranger",
        background: "Outlander",
        ownerId: player.id,
        campaignId: campaign.id,
        attributes: {
          create: [
            { name: "Strength", value: 14, modifier: 2, sortOrder: 0 },
            { name: "Dexterity", value: 18, modifier: 4, sortOrder: 1 },
            { name: "Constitution", value: 14, modifier: 2, sortOrder: 2 },
            { name: "Intelligence", value: 12, modifier: 1, sortOrder: 3 },
            { name: "Wisdom", value: 16, modifier: 3, sortOrder: 4 },
            { name: "Charisma", value: 10, modifier: 0, sortOrder: 5 },
          ],
        },
        resources: {
          create: [
            { name: "Hit Points", currentValue: 28, maxValue: 28, sortOrder: 0 },
            { name: "Spell Slots (1st)", currentValue: 2, maxValue: 2, sortOrder: 1 },
            { name: "Spell Slots (2nd)", currentValue: 1, maxValue: 1, sortOrder: 2 },
          ],
        },
        actions: {
          create: [
            {
              name: "Longbow Attack",
              description: "Attack with a longbow. Add Dexterity modifier to hit and damage.",
              rollFormula: "1d20+DEX",
              damageFormula: "1d8+DEX",
              damageType: "Piercing",
              range: "150/600 ft",
              tags: ["attack", "ranged", "weapon"],
              sortOrder: 0,
            },
            {
              name: "Shortsword",
              description: "Melee weapon attack.",
              rollFormula: "1d20+DEX",
              damageFormula: "1d6+DEX",
              damageType: "Piercing",
              range: "5 ft",
              tags: ["attack", "melee", "weapon", "finesse"],
              sortOrder: 1,
            },
            {
              name: "Hunter's Mark",
              description: "Mark a creature. Deal an extra 1d6 damage when you hit it.",
              rollFormula: "1d6",
              damageFormula: "1d6",
              damageType: "Bonus",
              resourceCost: "1 Spell Slot (1st)",
              range: "90 ft",
              tags: ["spell", "concentration", "bonus damage"],
              sortOrder: 2,
            },
            {
              name: "Cure Wounds",
              description: "Heal a creature you touch.",
              rollFormula: "1d8+WIS",
              damageFormula: "1d8+WIS",
              damageType: "Healing",
              resourceCost: "1 Spell Slot (1st)",
              range: "Touch",
              tags: ["spell", "healing"],
              sortOrder: 3,
            },
          ],
        },
      },
    });
    console.log(`Created character: ${character.name}`);
  }

  console.log("✅ Seed complete!");
  console.log("  GM login:     gm@demo.com / demo1234");
  console.log("  Player login: player@demo.com / demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
