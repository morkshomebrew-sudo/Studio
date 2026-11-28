import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const note = await prisma.campaignNote.findUnique({ where: { id: params.id } });
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only the author or a GM can delete
  const member = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: note.campaignId, userId: session.user.id } },
  });
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const isAuthor = note.authorId === session.user.id;
  const isGM = member.role === "GM";
  if (!isAuthor && !isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.campaignNote.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
