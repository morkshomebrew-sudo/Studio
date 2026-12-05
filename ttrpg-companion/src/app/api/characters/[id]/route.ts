// src/app/api/characters/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name:               z.string().min(1).max(100).optional(),
  archetype:          z.string().max(100).optional().nullable(),
  background:         z.string().max(100).optional().nullable(),
  notes:              z.string().optional().nullable(),
  portraitUrl:        z.string().url().optional().nullable(),
  level:              z.number().int().min(1).max(20).optional(),
  proficiencyBonus:   z.number().int().optional().nullable(),
  spellcastingAbility: z.string().optional().nullable(),
  spellAttackBonus:   z.number().int().optional().nullable(),
  spellSaveDC:        z.number().int().optional().nullable(),
  baseSpeed:          z.number().int().optional().nullable(),
  inspiration:        z.boolean().optional(),
  resistances:        z.array(z.string()).optional(),
  immunities:         z.array(z.string()).optional(),
  vulnerabilities:    z.array(z.string()).optional(),
  ownerId:            z.string().optional(),
  attributes: z.array(z.object({
    name:             z.string(),
    value:            z.number().int(),
    modifier:         z.number().int().optional().nullable(),
    modifierOverride: z.boolean().optional().default(false),
    sortOrder:        z.number().int().optional(),
  })).optional(),
  resources: z.array(z.object({
    name:         z.string(),
    currentValue: z.number().int(),
    maxValue:     z.number().int(),
    sortOrder:    z.number().int().optional(),
  })).optional(),
});

const CHARACTER_INCLUDE = {
  attributes:     { orderBy: { sortOrder: "asc" as const } },
  resources:      { orderBy: { sortOrder: "asc" as const } },
  spellSlots:     { orderBy: { level: "asc" as const } },
  actions:        { orderBy: { sortOrder: "asc" as const } },
  skillProfs:     true,
  inventoryItems: { orderBy: { sortOrder: "asc" as const }, include: { actions: true, itemSpells: { orderBy: { sortOrder: "asc" as const } }, quest: { select: { id: true, name: true } } } },
  classAbilities: { orderBy: { sortOrder: "asc" as const } },
  spells: { orderBy: [{ spellLevel: "asc" as const }, { sortOrder: "asc" as const }, { name: "asc" as const }] },
};

async function getCharacterAndVerify(characterId: string, userId: string) {
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: CHARACTER_INCLUDE,
  });
  if (!character) return { character: null, role: null };

  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: character.campaignId, userId } },
  });

  return { character, role: membership?.role ?? null };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { character, role } = await getCharacterAndVerify(params.id, session.user.id);
  if (!character) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!role && character.ownerId !== session.user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({ data: character });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { character, role } = await getCharacterAndVerify(params.id, session.user.id);
  if (!character) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (character.ownerId !== session.user.id && role !== "GM") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { attributes, resources, ownerId, inspiration, baseSpeed, ...charFields } = parsed.data;

  // Build update payload — strip undefined values to avoid Prisma type conflicts
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updateData: Record<string, any> = { ...charFields };
  if (ownerId !== undefined && role === "GM") updateData.ownerId = ownerId;
  if (inspiration !== undefined) updateData.inspiration = inspiration;
  if (baseSpeed !== undefined) updateData.baseSpeed = baseSpeed;

  // Update core character fields
  await prisma.character.update({ where: { id: params.id }, data: updateData });

  // Replace attributes wholesale (delete + recreate preserves order changes)
  if (attributes !== undefined) {
    await prisma.characterAttribute.deleteMany({ where: { characterId: params.id } });
    if (attributes.length > 0) {
      await prisma.characterAttribute.createMany({
        data: attributes.map((a, i) => ({
          characterId:      params.id,
          name:             a.name,
          value:            a.value,
          modifier:         a.modifier ?? null,
          modifierOverride: a.modifierOverride ?? false,
          sortOrder:        a.sortOrder ?? i,
        })),
      });
    }
  }

  // Replace resources wholesale
  if (resources !== undefined) {
    await prisma.characterResource.deleteMany({ where: { characterId: params.id } });
    if (resources.length > 0) {
      await prisma.characterResource.createMany({
        data: resources.map((r, i) => ({
          characterId:  params.id,
          name:         r.name,
          currentValue: r.currentValue,
          maxValue:     r.maxValue,
          sortOrder:    r.sortOrder ?? i,
        })),
      });
    }
  }

  const updated = await prisma.character.findUnique({
    where: { id: params.id },
    include: CHARACTER_INCLUDE,
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { character, role } = await getCharacterAndVerify(params.id, session.user.id);
  if (!character) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (character.ownerId !== session.user.id && role !== "GM") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.character.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
