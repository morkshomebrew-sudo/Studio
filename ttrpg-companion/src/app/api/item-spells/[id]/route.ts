import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function verifyAccess(spellId: string, userId: string) {
  const spell = await prisma.itemSpell.findUnique({
    where: { id: spellId },
    include: { inventoryItem: { include: { character: { select: { campaignId: true, ownerId: true } } } } },
  });
  if (!spell) return { allowed: false, spell: null };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: spell.inventoryItem.character.campaignId, userId } },
  });
  const allowed = spell.inventoryItem.character.ownerId === userId || m?.role === "GM";
  return { allowed, spell };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { allowed } = await verifyAccess(params.id, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const updated = await prisma.itemSpell.update({
    where: { id: params.id },
    data: {
      name: body.name ?? undefined,
      description: body.description !== undefined ? body.description || null : undefined,
      damageFormula: body.damageFormula !== undefined ? body.damageFormula || null : undefined,
      damageType: body.damageType !== undefined ? body.damageType || null : undefined,
      saveType: body.saveType !== undefined ? body.saveType || null : undefined,
      saveAttribute: body.saveAttribute !== undefined ? body.saveAttribute || null : undefined,
      chargesRequired: body.chargesRequired ?? undefined,
      usesPerDay: body.usesPerDay !== undefined ? body.usesPerDay || null : undefined,
      usesUsed: body.usesUsed ?? undefined,
    },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { allowed } = await verifyAccess(params.id, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.itemSpell.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
