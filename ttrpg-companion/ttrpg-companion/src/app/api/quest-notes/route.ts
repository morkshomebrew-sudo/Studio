import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { questId, content } = body;
  if (!questId || !content?.trim()) return NextResponse.json({ error: "questId and content required" }, { status: 400 });

  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) return NextResponse.json({ error: "Quest not found" }, { status: 404 });

  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: quest.campaignId, userId: session.user.id } },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!m) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const authorName = m.user.name ?? m.user.email.split("@")[0];
  const note = await prisma.questNote.create({
    data: { questId, content: content.trim(), authorName },
  });
  return NextResponse.json({ data: note }, { status: 201 });
}
