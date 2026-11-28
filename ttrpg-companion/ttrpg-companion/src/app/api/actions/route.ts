// src/app/api/actions/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const actionSchema = z.object({
  characterId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional().nullable(),
  rollFormula: z.string().max(100).optional().nullable(),
  damageFormula: z.string().max(100).optional().nullable(),
  damageType: z.string().max(50).optional().nullable(),
  range: z.string().max(50).optional().nullable(),
  resourceCost: z.string().max(100).optional().nullable(),
  tags: z.array(z.string()).optional().default([]),
  sortOrder: z.number().int().optional().default(0),
  inventoryItemId: z.string().optional().nullable(),
  spellSlotLevel: z.number().int().min(1).max(9).optional().nullable(),
  actionType: z.enum(["ACTION", "BONUS_ACTION", "REACTION"]).optional().default("ACTION"),
  proficiency: z.enum(["NONE", "PROFICIENT", "EXPERTISE"]).optional().default("NONE"),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const character = await prisma.character.findUnique({ where: { id: parsed.data.characterId } });
  if (!character) return NextResponse.json({ error: "Character not found" }, { status: 404 });

  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: character.campaignId, userId: session.user.id } },
  });
  if (character.ownerId !== session.user.id && membership?.role !== "GM") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const action = await prisma.action.create({ data: parsed.data });
  return NextResponse.json({ data: action }, { status: 201 });
}
