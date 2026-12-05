import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function verifyItemAccess(itemId: string, userId: string) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id: itemId },
    include: { character: { select: { campaignId: true, ownerId: true } } },
  });
  if (!item) return { allowed: false, item: null };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: item.character.campaignId, userId } },
  });
  const allowed = item.character.ownerId === userId || m?.role === "GM";
  return { allowed, item };
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { inventoryItemId, name, description, damageFormula, damageType, saveType, saveAttribute, chargesRequired, usesPerDay } = body;
  if (!inventoryItemId || !name) return NextResponse.json({ error: "inventoryItemId and name required" }, { status: 400 });

  const { allowed } = await verifyItemAccess(inventoryItemId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const spell = await prisma.itemSpell.create({
    data: {
      inventoryItemId,
      name,
      description: description || null,
      damageFormula: damageFormula || null,
      damageType: damageType || null,
      saveType: saveType || null,
      saveAttribute: saveAttribute || null,
      chargesRequired: chargesRequired ?? 1,
      usesPerDay: usesPerDay ?? null,
      usesUsed: 0,
    },
  });
  return NextResponse.json({ data: spell }, { status: 201 });
}
