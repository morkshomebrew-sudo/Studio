// src/app/api/inventory/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const itemSchema = z.object({
  characterId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(50000).optional().nullable(),
  quantity: z.number().int().min(0).default(1),
  weight: z.number().optional().nullable(),
  equipped: z.boolean().optional().default(false),
  imageUrl: z.string().max(500).optional().nullable(),
  tier: z.string().max(50).optional().nullable(),
  sortOrder: z.number().int().optional().default(0),
});

async function verifyCharacterAccess(characterId: string, userId: string) {
  const character = await prisma.character.findUnique({ where: { id: characterId } });
  if (!character) return { character: null, allowed: false };
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: character.campaignId, userId } },
  });
  const allowed = character.ownerId === userId || membership?.role === "GM";
  return { character, allowed };
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { allowed } = await verifyCharacterAccess(parsed.data.characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const item = await prisma.inventoryItem.create({ data: parsed.data });
  return NextResponse.json({ data: item }, { status: 201 });
}
