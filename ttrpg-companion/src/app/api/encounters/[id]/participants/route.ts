// src/app/api/encounters/[id]/participants/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const addSchema = z.object({
  monsterId: z.string().optional(),
  label: z.string().min(1).max(100),
  maxHp: z.number().int().min(0),
  currentHp: z.number().int().min(0).optional(),
});

async function requireGMForEncounter(encounterId: string, userId: string) {
  const enc = await prisma.encounter.findUnique({ where: { id: encounterId } });
  if (!enc) return { enc: null, isGM: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: enc.campaignId, userId } },
  });
  return { enc, isGM: m?.role === "GM" };
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { enc, isGM } = await requireGMForEncounter(params.id, session.user.id);
  if (!enc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = addSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const count = await prisma.encounterParticipant.count({ where: { encounterId: params.id } });

  const participant = await prisma.encounterParticipant.create({
    data: {
      encounterId: params.id,
      monsterId: parsed.data.monsterId ?? null,
      label: parsed.data.label,
      maxHp: parsed.data.maxHp,
      currentHp: parsed.data.currentHp ?? parsed.data.maxHp,
      sortOrder: count,
    },
    include: { monster: { include: { actions: true } } },
  });

  return NextResponse.json({ data: participant }, { status: 201 });
}
