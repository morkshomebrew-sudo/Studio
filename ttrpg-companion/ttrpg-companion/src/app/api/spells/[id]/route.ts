// src/app/api/spells/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  spellLevel: z.number().int().min(0).max(9).optional(),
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
  concentration: z.boolean().optional(),
  ritual: z.boolean().optional(),
  aoe: z.boolean().optional(),
  aoeShape: z.string().max(50).optional().nullable(),
  verbal: z.boolean().optional(),
  somatic: z.boolean().optional(),
  material: z.boolean().optional(),
  materialDesc: z.string().max(200).optional().nullable(),
});

async function verifySpellAccess(spellId: string, userId: string) {
  const spell = await prisma.spell.findUnique({
    where: { id: spellId },
    include: { character: true },
  });
  if (!spell) return { spell: null, allowed: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: spell.character.campaignId, userId } },
  });
  return { spell, allowed: spell.character.ownerId === userId || m?.role === "GM" };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { spell, allowed } = await verifySpellAccess(params.id, session.user.id);
  if (!spell) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  const updated = await prisma.spell.update({ where: { id: params.id }, data: parsed.data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { spell, allowed } = await verifySpellAccess(params.id, session.user.id);
  if (!spell) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.spell.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
