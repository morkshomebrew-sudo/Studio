import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getContext(figureId: string, userId: string) {
  const fig = await prisma.campaignFigure.findUnique({ where: { id: figureId } });
  if (!fig) return { fig: null, member: null };
  const member = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: fig.campaignId, userId } },
  });
  return { fig, member };
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { fig, member } = await getContext(params.id, session.user.id);
  if (!fig) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const updated = await prisma.campaignFigure.update({
    where: { id: params.id },
    data: {
      name: body.name ?? undefined,
      imageUrl: body.imageUrl !== undefined ? body.imageUrl || null : undefined,
      status: body.status ?? undefined,
      category: body.category ?? undefined,
      isPublished: body.isPublished ?? undefined,
    },
    include: { notes: { orderBy: { createdAt: "asc" } } },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { fig, member } = await getContext(params.id, session.user.id);
  if (!fig) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.campaignFigure.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
