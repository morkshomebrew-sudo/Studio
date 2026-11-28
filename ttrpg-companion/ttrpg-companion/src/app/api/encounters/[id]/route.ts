// src/app/api/encounters/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getEncounterAndCheckGM(encounterId: string, userId: string) {
  const encounter = await prisma.encounter.findUnique({
    where: { id: encounterId },
    include: {
      participants: {
        include: { monster: { include: { actions: true } } },
        orderBy: { sortOrder: "asc" },
      },
      initiative: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!encounter) return { encounter: null, isGM: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: encounter.campaignId, userId } },
  });
  return { encounter, isGM: m?.role === "GM" };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { encounter, isGM } = await getEncounterAndCheckGM(params.id, session.user.id);
  if (!encounter) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ data: encounter });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { encounter, isGM } = await getEncounterAndCheckGM(params.id, session.user.id);
  if (!encounter) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const updated = await prisma.encounter.update({
    where: { id: params.id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
      ...(body.round !== undefined && { round: body.round }),
    },
    include: {
      participants: {
        include: { monster: { include: { actions: true } } },
        orderBy: { sortOrder: "asc" },
      },
      initiative: { orderBy: { sortOrder: "asc" } },
    },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { encounter, isGM } = await getEncounterAndCheckGM(params.id, session.user.id);
  if (!encounter) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.encounter.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
