// src/app/api/rolls/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const campaignId = searchParams.get("campaignId");
  const characterId = searchParams.get("characterId");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50"), 100);

  if (!campaignId) {
    return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  }

  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const logs = await prisma.rollLog.findMany({
    where: {
      campaignId,
      ...(characterId ? { characterId } : {}),
    },
    include: { action: { select: { name: true } } },
    orderBy: { rolledAt: "desc" },
    take: limit,
  });

  const data = logs.map((l) => ({
    id: l.id,
    actorLabel: l.actorLabel,
    formula: l.formula,
    diceResults: l.diceResults,
    total: l.total,
    damageType: l.damageType,
    notes: l.notes,
    rolledAt: l.rolledAt,
    actionName: l.action?.name,
  }));

  return NextResponse.json({ data });
}
