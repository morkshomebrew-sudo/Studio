// src/app/api/pool/[id]/claim/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const claimSchema = z.object({
  characterId: z.string(), // which character is claiming
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Load pool item
  const poolItem = await prisma.campaignPoolItem.findUnique({
    where: { id: params.id },
    include: { actions: true },
  });
  if (!poolItem) return NextResponse.json({ error: "Item not found" }, { status: 404 });
  if (!poolItem.published) return NextResponse.json({ error: "Item is not published" }, { status: 400 });
  if (poolItem.claimedBy) return NextResponse.json({ error: "Item already claimed" }, { status: 409 });

  // Verify the character belongs to this campaign and the user can claim for it
  const character = await prisma.character.findUnique({
    where: { id: parsed.data.characterId },
    include: { inventoryItems: true },
  });
  if (!character) return NextResponse.json({ error: "Character not found" }, { status: 404 });
  if (character.campaignId !== poolItem.campaignId) return NextResponse.json({ error: "Character not in this campaign" }, { status: 400 });

  // Check user is either the character owner or a GM
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: poolItem.campaignId, userId: session.user.id } },
  });
  const canClaim = character.ownerId === session.user.id || membership?.role === "GM";
  if (!canClaim) return NextResponse.json({ error: "You cannot claim for this character" }, { status: 403 });

  // Transactionally: mark pool item as claimed + create inventory item + copy actions
  const result = await prisma.$transaction(async (tx) => {
    // Mark pool item claimed
    await tx.campaignPoolItem.update({
      where: { id: params.id },
      data: { claimedBy: parsed.data.characterId },
    });

    const sortBase = character.inventoryItems.length;

    // Create inventory item
    const invItem = await tx.inventoryItem.create({
      data: {
        characterId: parsed.data.characterId,
        name: poolItem.name,
        description: poolItem.description,
        quantity: poolItem.quantity,
        weight: poolItem.weight,
        equipped: false,
        sortOrder: sortBase,
      },
    });

    // Copy actions from pool item to the character's action list, linked to inventory item
    if (poolItem.actions.length > 0) {
      await tx.action.createMany({
        data: poolItem.actions.map(a => ({
          characterId: parsed.data.characterId,
          inventoryItemId: invItem.id,
          name: a.name,
          description: a.description,
          rollFormula: a.rollFormula,
          damageFormula: a.damageFormula,
          damageType: a.damageType,
          range: a.range,
          tags: [...a.tags, "item"],
          sortOrder: 0,
        })),
      });
    }

    return invItem;
  });

  return NextResponse.json({ data: result });
}
