import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function verifyGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return m?.role === "GM";
}

async function verifyCampaignMember(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return !!m;
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  if (!(await verifyCampaignMember(campaignId, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const quests = await prisma.quest.findMany({
    where: { campaignId },
    include: {
      items: { include: { heldByChar: { select: { id: true, name: true, portraitUrl: true } } }, orderBy: { sortOrder: "asc" } },
      notes: { orderBy: { createdAt: "asc" } },
    },
    orderBy: [{ status: "asc" }, { sortOrder: "asc" }],
  });
  return NextResponse.json({ data: quests });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { campaignId, name, description, status } = body;
  if (!campaignId || !name) return NextResponse.json({ error: "campaignId and name required" }, { status: 400 });
  if (!(await verifyCampaignMember(campaignId, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const quest = await prisma.quest.create({
    data: { campaignId, name, description: description || null, status: status || "ACTIVE" },
    include: { items: true, notes: true },
  });
  return NextResponse.json({ data: quest }, { status: 201 });
}
