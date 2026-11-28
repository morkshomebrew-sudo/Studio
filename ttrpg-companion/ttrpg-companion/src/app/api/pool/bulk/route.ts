// src/app/api/pool/bulk/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const itemSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  quantity: z.number().int().min(1).default(1),
  weight: z.number().optional().nullable(),
  published: z.boolean().optional().default(false),
});

const bulkSchema = z.object({
  campaignId: z.string(),
  items: z.array(itemSchema).min(1).max(200),
});

async function requireGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return m?.role === "GM";
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const isGM = await requireGM(parsed.data.campaignId, session.user.id);
  if (!isGM) return NextResponse.json({ error: "Only GMs can bulk-import items" }, { status: 403 });

  const created = await prisma.campaignPoolItem.createMany({
    data: parsed.data.items.map((item, i) => ({
      campaignId: parsed.data.campaignId,
      name: item.name,
      description: item.description ?? null,
      quantity: item.quantity,
      weight: item.weight ?? null,
      published: item.published ?? false,
      sortOrder: i,
    })),
  });

  return NextResponse.json({ data: { count: created.count } }, { status: 201 });
}
