// src/app/api/monsters/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  campaignId: z.string(),
  name: z.string().min(1).max(100),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
  maxHp: z.number().int().min(1).default(10),
  stats: z.record(z.any()).optional().default({}),
  resistances:     z.array(z.string()).optional().default([]),
  immunities:      z.array(z.string()).optional().default([]),
  vulnerabilities: z.array(z.string()).optional().default([]),
  actions: z.array(z.object({
    name: z.string().min(1),
    description: z.string().optional().nullable(),
    rollFormula: z.string().optional().nullable(),
    damageFormula: z.string().optional().nullable(),
    damageType: z.string().optional().nullable(),
    range: z.string().optional().nullable(),
    tags: z.array(z.string()).default([]),
  })).optional().default([]),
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

  const monsters = await prisma.monster.findMany({
    where: { campaignId },
    include: { actions: { orderBy: { sortOrder: "asc" } } },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ data: monsters });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const isGM = await requireGM(parsed.data.campaignId, session.user.id);
  if (!isGM) return NextResponse.json({ error: "Only GMs can create monsters" }, { status: 403 });

  const { actions, ...monsterData } = parsed.data;

  const monster = await prisma.monster.create({
    data: {
      ...monsterData,
      actions: actions.length > 0 ? {
        create: actions.map((a, i) => ({ ...a, sortOrder: i })),
      } : undefined,
    },
    include: { actions: true },
  });

  return NextResponse.json({ data: monster }, { status: 201 });
}
