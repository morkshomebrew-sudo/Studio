// src/app/api/characters/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(100),
  archetype: z.string().max(100).optional(),
  background: z.string().max(100).optional(),
  campaignId: z.string(),
  ownerId: z.string().optional(), // GM can assign to a specific player; defaults to creator
  attributes: z
    .array(
      z.object({
        name: z.string(),
        value: z.number().int(),
        modifier: z.number().int().optional(),
        sortOrder: z.number().int().optional(),
      })
    )
    .optional()
    .default([]),
  resources: z
    .array(
      z.object({
        name: z.string(),
        currentValue: z.number().int(),
        maxValue: z.number().int(),
        sortOrder: z.number().int().optional(),
      })
    )
    .optional()
    .default([]),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const campaignId = searchParams.get("campaignId");

  const where: Record<string, unknown> = {};

  if (campaignId) {
    // Verify membership
    const membership = await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId, userId: session.user.id } },
    });
    if (!membership) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    where.campaignId = campaignId;
    // GMs see all, players see only their own
    if (membership.role === "PLAYER") {
      where.ownerId = session.user.id;
    }
  } else {
    where.ownerId = session.user.id;
  }

  const characters = await prisma.character.findMany({
    where,
    include: {
      attributes: { orderBy: { sortOrder: "asc" } },
      resources: { orderBy: { sortOrder: "asc" } },
      actions: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: characters });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  const { name, archetype, background, campaignId, ownerId, attributes, resources } =
    parsed.data;

  // Verify campaign membership
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a campaign member" }, { status: 403 });
  }

  // GMs can assign character to any member; players always own their own
  let resolvedOwnerId = session.user.id;
  if (ownerId && membership.role === "GM") {
    // Verify target user is actually in the campaign
    const targetMembership = await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId, userId: ownerId } },
    });
    if (!targetMembership) {
      return NextResponse.json({ error: "Target user is not in this campaign" }, { status: 400 });
    }
    resolvedOwnerId = ownerId;
  }

  const character = await prisma.character.create({
    data: {
      name,
      archetype,
      background,
      campaignId,
      ownerId: resolvedOwnerId,
      attributes: { create: attributes },
      resources: { create: resources },
    },
    include: {
      attributes: true,
      resources: true,
      actions: true,
    },
  });

  return NextResponse.json({ data: character }, { status: 201 });
}
