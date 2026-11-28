// src/app/api/spells/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const spellSchema = z.object({
  characterId: z.string(),
  name: z.string().min(1).max(100),
  spellLevel: z.number().int().min(0).max(9).default(0),
  school: z.string().max(50).optional().nullable(),
  castingTime: z.string().max(50).optional().nullable(),
  duration: z.string().max(50).optional().nullable(),
  range: z.string().max(50).optional().nullable(),
  description: z.string().max(3000).optional().nullable(),
  damageFormula: z.string().max(100).optional().nullable(),
  damageType: z.string().max(50).optional().nullable(),
  upcastFormula: z.string().max(100).optional().nullable(),
  saveType: z.enum(["DC", "ATTACK"]).optional().nullable(),
  saveAttribute: z.string().max(20).optional().nullable(),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  aoe: z.boolean().default(false),
  aoeShape: z.string().max(50).optional().nullable(),
  verbal: z.boolean().default(true),
  somatic: z.boolean().default(true),
  material: z.boolean().default(false),
  materialDesc: z.string().max(200).optional().nullable(),
});

async function verifyCharacterAccess(characterId: string, userId: string) {
  const char = await prisma.character.findUnique({ where: { id: characterId } });
  if (!char) return { char: null, allowed: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: char.campaignId, userId } },
  });
  return { char, allowed: char.ownerId === userId || m?.role === "GM" };
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = spellSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  const { allowed } = await verifyCharacterAccess(parsed.data.characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const spell = await prisma.spell.create({ data: parsed.data });
  return NextResponse.json({ data: spell }, { status: 201 });
}
