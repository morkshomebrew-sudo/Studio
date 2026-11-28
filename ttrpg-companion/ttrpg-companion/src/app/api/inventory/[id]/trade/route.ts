// src/app/api/inventory/[id]/trade/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const tradeSchema = z.object({
  toCharacterId: z.string(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = tradeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Load the item with character info
  const item = await prisma.inventoryItem.findUnique({
    where: { id: params.id },
    include: {
      character: true,
      actions: true,
    },
  });
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  // Only item owner or GM can trade
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: item.character.campaignId, userId: session.user.id } },
  });
  const canTrade = item.character.ownerId === session.user.id || membership?.role === "GM";
  if (!canTrade) return NextResponse.json({ error: "You don't own this item" }, { status: 403 });

  // Load target character
  const toChar = await prisma.character.findUnique({
    where: { id: parsed.data.toCharacterId },
    include: { inventoryItems: true },
  });
  if (!toChar) return NextResponse.json({ error: "Target character not found" }, { status: 404 });
  if (toChar.campaignId !== item.character.campaignId) return NextResponse.json({ error: "Characters must be in the same campaign" }, { status: 400 });
  if (toChar.id === item.characterId) return NextResponse.json({ error: "Cannot trade to the same character" }, { status: 400 });

  // Transaction: move item + reassign linked actions to new character
  const result = await prisma.$transaction(async (tx) => {
    const sortBase = toChar.inventoryItems.length;

    // Move the inventory item
    const movedItem = await tx.inventoryItem.update({
      where: { id: item.id },
      data: {
        characterId: toChar.id,
        equipped: false, // unequip on transfer
        sortOrder: sortBase,
      },
    });

    // Reassign any linked actions to the new character
    if (item.actions.length > 0) {
      await tx.action.updateMany({
        where: { inventoryItemId: item.id },
        data: { characterId: toChar.id },
      });
    }

    return movedItem;
  });

  return NextResponse.json({ data: result });
}
