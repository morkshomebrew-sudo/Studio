import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const note = await prisma.sessionNote.findUnique({
    where: { id: params.id },
    include: { session: { select: { campaignId: true, status: true } } },
  });
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const member = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: note.session.campaignId, userId: session.user.id } },
  });
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Author or GM can delete; session must be open
  const isAuthor = note.authorId === session.user.id;
  const isGM = member.role === "GM";
  if (!isAuthor && !isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.sessionNote.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
