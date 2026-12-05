// src/app/api/inventory/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(50000).optional().nullable(),
  quantity: z.number().int().min(0).optional(),
  weight: z.number().optional().nullable(),
  equipped: z.boolean().optional(),
  imageUrl: z.string().max(500).optional().nullable(),
  tier: z.string().max(50).optional().nullable(),
  charges: z.number().int().min(0).optional().nullable(),
  maxCharges: z.number().int().min(0).optional().nullable(),
  rechargeRule: z.string().max(100).optional().nullable(),
  questId: z.string().optional().nullable(),
  statBonuses: z.array(z.object({ stat: z.string(), bonus: z.number() })).optional().nullable(),
});

async function verifyAccess(itemId: string, userId: string) {
  const item = await prisma.inventoryItem.findUnique({
    where: { id: itemId },
    include: { character: true },
  });
  if (!item) return { item: null, allowed: false };
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: item.character.campaignId, userId } },
  });
  const allowed = item.character.ownerId === userId || membership?.role === "GM";
  return { item, allowed };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { item, allowed } = await verifyAccess(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Use Record<string,any> to avoid Prisma relation/scalar type conflicts with questId and statBonuses
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = { ...parsed.data };

  const updated = await prisma.inventoryItem.update({ where: { id: params.id }, data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { item, allowed } = await verifyAccess(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.inventoryItem.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
