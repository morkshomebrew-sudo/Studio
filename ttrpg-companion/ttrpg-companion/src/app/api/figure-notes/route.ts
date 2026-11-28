import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { figureId, content } = body;
  if (!figureId || !content?.trim()) return NextResponse.json({ error: "figureId and content required" }, { status: 400 });

  const figure = await prisma.campaignFigure.findUnique({ where: { id: figureId } });
  if (!figure) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: figure.campaignId, userId: session.user.id } },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!m) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const authorName = m.user.name ?? m.user.email.split("@")[0];
  const note = await prisma.campaignFigureNote.create({
    data: { figureId, content: content.trim(), authorName },
  });
  return NextResponse.json({ data: note }, { status: 201 });
}
