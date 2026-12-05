// src/app/api/campaigns/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memberships = await prisma.campaignMember.findMany({
    where: { userId: session.user.id },
    include: {
      campaign: {
        include: {
          _count: { select: { members: true, characters: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  const data = memberships.map((m) => ({
    id: m.campaign.id,
    name: m.campaign.name,
    description: m.campaign.description,
    inviteCode: m.campaign.inviteCode,
    role: m.role,
    memberCount: m.campaign._count.members,
    characterCount: m.campaign._count.characters,
    createdAt: m.campaign.createdAt,
  }));

  return NextResponse.json({ data });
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

  const campaign = await prisma.campaign.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      ownerId: session.user.id,
      members: {
        create: { userId: session.user.id, role: "GM" },
      },
    },
  });

  return NextResponse.json({ data: campaign }, { status: 201 });
}
