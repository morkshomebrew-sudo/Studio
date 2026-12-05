// src/app/api/spellslots/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const upsertSchema = z.object({
  characterId: z.string(),
  level: z.number().int().min(1).max(9),
  total: z.number().int().min(0).max(20),
  used: z.number().int().min(0).max(20),
});

const useSchema = z.object({
  characterId: z.string(),
  level: z.number().int().min(1).max(9),
  used: z.number().int().min(0).max(20).optional(),
  total: z.number().int().min(1).max(20).optional(),
});

async function verifyAccess(characterId: string, userId: string) {
  const character = await prisma.character.findUnique({ where: { id: characterId } });
  if (!character) return { character: null, allowed: false };
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: character.campaignId, userId } },
  });
  const allowed = character.ownerId === userId || membership?.role === "GM";
  return { character, allowed };
}

// Upsert a spell slot level (add or update total/used)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { allowed } = await verifyAccess(parsed.data.characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const slot = await prisma.spellSlotLevel.upsert({
    where: { characterId_level: { characterId: parsed.data.characterId, level: parsed.data.level } },
    update: { total: parsed.data.total, used: parsed.data.used },
    create: {
      characterId: parsed.data.characterId,
      level: parsed.data.level,
      total: parsed.data.total,
      used: parsed.data.used,
      sortOrder: parsed.data.level,
    },
  });

  return NextResponse.json({ data: slot });
}

// Update used count only (toggle a pip)
export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = useSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { allowed } = await verifyAccess(parsed.data.characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const updateData: Record<string, number> = {};
  if (parsed.data.used !== undefined) updateData.used = parsed.data.used;
  if (parsed.data.total !== undefined) updateData.total = parsed.data.total;

  const slot = await prisma.spellSlotLevel.update({
    where: { characterId_level: { characterId: parsed.data.characterId, level: parsed.data.level } },
    data: updateData,
  });

  return NextResponse.json({ data: slot });
}

// Delete a spell slot level
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const characterId = searchParams.get("characterId");
  const level = parseInt(searchParams.get("level") ?? "0");

  if (!characterId || !level) return NextResponse.json({ error: "Missing params" }, { status: 400 });

  const { allowed } = await verifyAccess(characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.spellSlotLevel.delete({
    where: { characterId_level: { characterId, level } },
  });

  return NextResponse.json({ data: { deleted: true } });
}
