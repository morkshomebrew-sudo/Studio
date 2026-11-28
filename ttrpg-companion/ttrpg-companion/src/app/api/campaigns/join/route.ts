// src/app/api/campaigns/join/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const joinSchema = z.object({ inviteCode: z.string().min(1) });

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invite code" }, { status: 400 });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { inviteCode: parsed.data.inviteCode },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  const existing = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: campaign.id, userId: session.user.id } },
  });

  if (existing) {
    return NextResponse.json({ data: campaign });
  }

  await prisma.campaignMember.create({
    data: { campaignId: campaign.id, userId: session.user.id, role: "PLAYER" },
  });

  return NextResponse.json({ data: campaign }, { status: 201 });
}
