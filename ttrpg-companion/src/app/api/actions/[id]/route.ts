// src/app/api/actions/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).optional().nullable(),
  rollFormula: z.string().max(100).optional().nullable(),
  damageFormula: z.string().max(100).optional().nullable(),
  damageType: z.string().max(50).optional().nullable(),
  range: z.string().max(50).optional().nullable(),
  resourceCost: z.string().max(100).optional().nullable(),
  tags: z.array(z.string()).optional(),
  sortOrder: z.number().int().optional(),
  spellSlotLevel: z.number().int().min(1).max(9).optional().nullable(),
  actionType: z.enum(["ACTION", "BONUS_ACTION", "REACTION"]).optional().default("ACTION"),
  proficiency: z.enum(["NONE", "PROFICIENT", "EXPERTISE"]).optional(),
});

async function verifyActionAccess(actionId: string, userId: string) {
  const action = await prisma.action.findUnique({
    where: { id: actionId },
    include: { character: true, monster: true },
  });
  if (!action) return { action: null, allowed: false };

  if (action.characterId && action.character) {
    const membership = await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId: action.character.campaignId, userId } },
    });
    const allowed = action.character.ownerId === userId || membership?.role === "GM";
    return { action, allowed };
  }

  if (action.monsterId && action.monster) {
    const membership = await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId: action.monster.campaignId, userId } },
    });
    return { action, allowed: membership?.role === "GM" };
  }

  return { action, allowed: false };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { action, allowed } = await verifyActionAccess(params.id, session.user.id);
  if (!action) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const updated = await prisma.action.update({ where: { id: params.id }, data: parsed.data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { action, allowed } = await verifyActionAccess(params.id, session.user.id);
  if (!action) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.action.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
