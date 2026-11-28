// src/app/api/encounters/[id]/initiative/advance/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const enc = await prisma.encounter.findUnique({ where: { id: params.id } });
  if (!enc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: enc.campaignId, userId: session.user.id } },
  });
  if (m?.role !== "GM") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const entries = await prisma.initiativeEntry.findMany({
    where: { encounterId: params.id },
    orderBy: { sortOrder: "asc" },
  });

  if (entries.length === 0) return NextResponse.json({ error: "No initiative entries" }, { status: 400 });

  const currentIdx = entries.findIndex(e => e.isCurrent);
  const nextIdx = (currentIdx + 1) % entries.length;
  const newRound = nextIdx === 0 ? enc.round + 1 : enc.round;

  await prisma.$transaction([
    // Clear all isCurrent
    prisma.initiativeEntry.updateMany({ where: { encounterId: params.id }, data: { isCurrent: false } }),
    // Set next as current
    prisma.initiativeEntry.update({ where: { id: entries[nextIdx].id }, data: { isCurrent: true } }),
    // Advance round if wrapped
    ...(nextIdx === 0
      ? [prisma.encounter.update({ where: { id: params.id }, data: { round: newRound } })]
      : []),
  ]);

  const updated = await prisma.initiativeEntry.findMany({
    where: { encounterId: params.id },
    orderBy: { sortOrder: "asc" },
    include: {
      monster: { include: { actions: { orderBy: { sortOrder: "asc" } } } },
      participant: true,
    },
  });

  return NextResponse.json({ data: { entries: updated, round: newRound } });
}
