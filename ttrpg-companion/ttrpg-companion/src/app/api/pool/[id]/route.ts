// src/app/api/pool/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional().nullable(),
  quantity: z.number().int().min(0).optional(),
  weight: z.number().optional().nullable(),
  published: z.boolean().optional(),
});

async function getItemAndCheckGM(itemId: string, userId: string) {
  const item = await prisma.campaignPoolItem.findUnique({
    where: { id: itemId },
    include: { actions: true },
  });
  if (!item) return { item: null, isGM: false };
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: item.campaignId, userId } },
  });
  return { item, isGM: membership?.role === "GM" };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { item, isGM } = await getItemAndCheckGM(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Only GMs can edit pool items" }, { status: 403 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const updated = await prisma.campaignPoolItem.update({
    where: { id: params.id },
    data: parsed.data,
    include: { actions: true },
  });

  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { item, isGM } = await getItemAndCheckGM(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Only GMs can delete pool items" }, { status: 403 });

  await prisma.campaignPoolItem.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
