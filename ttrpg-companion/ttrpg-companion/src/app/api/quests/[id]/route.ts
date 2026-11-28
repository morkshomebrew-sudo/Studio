import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function verifyMember(questId: string, userId: string) {
  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) return false;
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: quest.campaignId, userId } },
  });
  return !!m;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await verifyMember(params.id, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const quest = await prisma.quest.update({
    where: { id: params.id },
    data: {
      name: body.name,
      description: body.description ?? undefined,
      status: body.status ?? undefined,
    },
    include: { items: { include: { heldByChar: { select: { id: true, name: true } } } }, notes: true },
  });
  return NextResponse.json({ data: quest });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await verifyMember(params.id, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.quest.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
