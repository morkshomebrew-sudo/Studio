// src/app/api/encounters/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  campaignId: z.string(),
  name: z.string().min(1).max(100),
});

async function requireGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return m?.role === "GM";
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });

  const isGM = await requireGM(campaignId, session.user.id);
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const encounters = await prisma.encounter.findMany({
    where: { campaignId },
    include: {
      participants: true,
      initiative: {
        orderBy: { sortOrder: "asc" },
        include: {
          monster: { include: { actions: { orderBy: { sortOrder: "asc" } } } },
          participant: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: encounters });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const isGM = await requireGM(parsed.data.campaignId, session.user.id);
  if (!isGM) return NextResponse.json({ error: "Only GMs can create encounters" }, { status: 403 });

  // Deactivate any existing active encounters in this campaign
  await prisma.encounter.updateMany({
    where: { campaignId: parsed.data.campaignId, isActive: true },
    data: { isActive: false },
  });

  const encounter = await prisma.encounter.create({
    data: { ...parsed.data, isActive: true, round: 1 },
    include: { participants: true, initiative: true },
  });

  return NextResponse.json({ data: encounter }, { status: 201 });
}
