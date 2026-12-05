import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  body: z.string().max(200000).optional().nullable(),
  sessionDate: z.string().optional().nullable(),
  sessionNum: z.number().int().optional().nullable(),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

async function verifyGM(recap: { campaign: { members: { userId: string; role: string }[] } }, userId: string) {
  return recap.campaign.members.some(m => m.userId === userId && m.role === "GM");
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const recap = await prisma.sessionRecap.findUnique({
    where: { id: params.id },
    include: { campaign: { include: { members: true } } },
  });
  if (!recap) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await verifyGM(recap, session.user.id)))
    return NextResponse.json({ error: "GM only" }, { status: 403 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { sessionDate, status, ...rest } = parsed.data;
  const updated = await prisma.sessionRecap.update({
    where: { id: params.id },
    data: {
      ...rest,
      ...(sessionDate !== undefined ? { sessionDate: sessionDate ? new Date(sessionDate) : null } : {}),
      ...(status !== undefined ? {
        status,
        closedAt: status === "CLOSED" ? new Date() : null,
      } : {}),
    },
    include: { notes: { orderBy: { createdAt: "asc" } } },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const recap = await prisma.sessionRecap.findUnique({
    where: { id: params.id },
    include: { campaign: { include: { members: true } } },
  });
  if (!recap) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await verifyGM(recap, session.user.id)))
    return NextResponse.json({ error: "GM only" }, { status: 403 });

  await prisma.sessionRecap.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
