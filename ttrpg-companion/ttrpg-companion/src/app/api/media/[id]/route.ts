import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  url: z.string().url().max(2000).optional(),
  mediaType: z.enum(["IMAGE", "PDF", "LINK", "VIDEO"]).optional(),
  sortOrder: z.number().int().optional(),
});

async function verifyAccess(mediaId: string, userId: string) {
  const item = await prisma.campaignMedia.findUnique({
    where: { id: mediaId },
    include: { campaign: { include: { members: true } } },
  });
  if (!item) return { item: null, allowed: false };
  const member = item.campaign.members.find(m => m.userId === userId);
  return { item, allowed: !!member };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { item, allowed } = await verifyAccess(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const updated = await prisma.campaignMedia.update({ where: { id: params.id }, data: parsed.data });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { item, allowed } = await verifyAccess(params.id, session.user.id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.campaignMedia.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
