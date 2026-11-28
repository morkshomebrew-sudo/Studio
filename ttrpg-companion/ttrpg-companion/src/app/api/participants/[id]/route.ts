// src/app/api/participants/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireGMForParticipant(participantId: string, userId: string) {
  const p = await prisma.encounterParticipant.findUnique({
    where: { id: participantId },
    include: { encounter: true },
  });
  if (!p) return { p: null, isGM: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: p.encounter.campaignId, userId } },
  });
  return { p, isGM: m?.role === "GM" };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { p, isGM } = await requireGMForParticipant(params.id, session.user.id);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const updated = await prisma.encounterParticipant.update({
    where: { id: params.id },
    data: {
      ...(body.currentHp !== undefined && { currentHp: Math.max(0, body.currentHp) }),
      ...(body.maxHp !== undefined && { maxHp: body.maxHp }),
      ...(body.label !== undefined && { label: body.label }),
    },
    include: { monster: { include: { actions: true } } },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { p, isGM } = await requireGMForParticipant(params.id, session.user.id);
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.encounterParticipant.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
