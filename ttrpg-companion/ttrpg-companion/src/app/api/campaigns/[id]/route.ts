// src/app/api/campaigns/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getMembershipAndCampaign(campaignId: string, userId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
      characters: {
        where: { isActive: true },
        include: {
          resources: { orderBy: { sortOrder: "asc" } },
          attributes: true,
          owner: { select: { id: true, name: true, email: true } },
          actions: { orderBy: { sortOrder: "asc" } },
          inventoryItems: {
            orderBy: { sortOrder: "asc" },
            include: { actions: { orderBy: { sortOrder: "asc" } } },
          },
        },
        orderBy: { name: "asc" },
      },
      poolItems: {
        include: { actions: true, claimedByChar: { select: { id: true, name: true } } },
        orderBy: { sortOrder: "asc" },
      },
      notices: { orderBy: [{ pinned: "desc" }, { createdAt: "desc" }] },
      quests: {
        include: {
          items: { include: { heldByChar: { select: { id: true, name: true, portraitUrl: true } } }, orderBy: { sortOrder: "asc" } },
          notes: { orderBy: { createdAt: "asc" } },
          inventoryItems: { include: { character: { select: { id: true, name: true, portraitUrl: true } } } },
        },
        orderBy: [{ status: "asc" }, { sortOrder: "asc" }],
      },
      figures: {
        include: { notes: { orderBy: { createdAt: "asc" } } },
        orderBy: [{ category: "asc" }, { sortOrder: "asc" }],
      },
      media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] },
      recaps: {
        include: { notes: { orderBy: { createdAt: "asc" } } },
        orderBy: [{ sessionNum: "desc" }, { createdAt: "desc" }],
      },
      notes: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!campaign) return { campaign: null, membership: null };

  const membership = campaign.members.find(m => m.userId === userId);
  return { campaign, membership: membership ?? null };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { campaign, membership } = await getMembershipAndCampaign(params.id, session.user.id);
    if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const isGM = membership.role === "GM";

    const poolItems = isGM
      ? campaign.poolItems
      : campaign.poolItems.filter(item => item.published && !item.claimedBy);

    return NextResponse.json({
      data: {
        ...campaign,
        poolItems,
        role: membership.role,
      },
    });
  } catch (e) {
    console.error("[GET /api/campaigns/:id] error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
