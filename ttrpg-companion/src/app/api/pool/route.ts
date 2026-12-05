// src/app/api/pool/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const poolActionSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional().nullable(),
  rollFormula: z.string().max(100).optional().nullable(),
  damageFormula: z.string().max(100).optional().nullable(),
  damageType: z.string().max(50).optional().nullable(),
  range: z.string().max(50).optional().nullable(),
  tags: z.array(z.string()).optional().default([]),
});

const createSchema = z.object({
  campaignId: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().optional().nullable(),
  quantity: z.number().int().min(1).default(1),
  weight: z.number().optional().nullable(),
  published: z.boolean().optional().default(false),
  actions: z.array(poolActionSchema).optional().default([]),
});

async function requireGM(campaignId: string, userId: string) {
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return membership?.role === "GM";
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const isGM = await requireGM(parsed.data.campaignId, session.user.id);
  if (!isGM) return NextResponse.json({ error: "Only GMs can add pool items" }, { status: 403 });

  const { actions, ...itemData } = parsed.data;

  const item = await prisma.campaignPoolItem.create({
    data: {
      ...itemData,
      actions: actions.length > 0 ? { create: actions } : undefined,
    },
    include: { actions: true },
  });

  return NextResponse.json({ data: item }, { status: 201 });
}
