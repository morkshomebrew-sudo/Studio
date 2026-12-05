import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getContext(itemId: string) {
  const item = await prisma.questItem.findUnique({
    where: { id: itemId },
    include: { quest: { select: { campaignId: true } } },
  });
  return item;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const item = await getContext(params.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const campaignId = item.quest.campaignId;
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();

  // Holder assignment: any member can pick up/drop; GM can assign to anyone
  // For heldBy changes, verify the target character belongs to campaign
  if ("heldBy" in body && body.heldBy !== null) {
    const char = await prisma.character.findUnique({ where: { id: body.heldBy } });
    if (!char || char.campaignId !== campaignId)
      return NextResponse.json({ error: "Invalid character" }, { status: 400 });
  }

  // Only GMs can change name/description/imageUrl
  const isGM = membership.role === "GM";
  const updateData: Record<string, unknown> = { heldBy: body.heldBy };
  if (isGM) {
    if (body.name !== undefined) updateData.name = body.name;
    if (body.description !== undefined) updateData.description = body.description || null;
    if (body.imageUrl !== undefined) updateData.imageUrl = body.imageUrl || null;
  }

  const updated = await prisma.questItem.update({
    where: { id: params.id },
    data: updateData,
    include: { heldByChar: { select: { id: true, name: true, portraitUrl: true } } },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const item = await getContext(params.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: item.quest.campaignId, userId: session.user.id } },
  });
  if (m?.role !== "GM") return NextResponse.json({ error: "GM only" }, { status: 403 });
  await prisma.questItem.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
