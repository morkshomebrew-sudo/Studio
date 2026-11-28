import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getCampaignId(questId: string) {
  const q = await prisma.quest.findUnique({ where: { id: questId }, select: { campaignId: true } });
  return q?.campaignId ?? null;
}

async function verifyMember(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId } } });
  return !!m;
}

async function verifyGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId } } });
  return m?.role === "GM";
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { questId, name, description, imageUrl } = body;
  if (!questId || !name) return NextResponse.json({ error: "questId and name required" }, { status: 400 });
  const campaignId = await getCampaignId(questId);
  if (!campaignId || !(await verifyGM(campaignId, session.user.id)))
    return NextResponse.json({ error: "GM only" }, { status: 403 });
  const item = await prisma.questItem.create({
    data: { questId, name, description: description || null, imageUrl: imageUrl || null },
    include: { heldByChar: { select: { id: true, name: true, portraitUrl: true } } },
  });
  return NextResponse.json({ data: item }, { status: 201 });
}
