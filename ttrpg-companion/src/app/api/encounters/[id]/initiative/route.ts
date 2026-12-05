// src/app/api/encounters/[id]/initiative/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const entrySchema = z.object({
  label: z.string().min(1).max(100),
  initiative: z.number().int(),
  characterId: z.string().optional().nullable(),
  monsterId: z.string().optional().nullable(),
  participantId: z.string().optional().nullable(),
});

const setSchema = z.object({
  entries: z.array(entrySchema),
});

async function requireGMForEncounter(encounterId: string, userId: string) {
  const enc = await prisma.encounter.findUnique({ where: { id: encounterId } });
  if (!enc) return { enc: null, isGM: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: enc.campaignId, userId } },
  });
  return { enc, isGM: m?.role === "GM" };
}

// POST: replace all initiative entries (set/reset initiative)
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { enc, isGM } = await requireGMForEncounter(params.id, session.user.id);
  if (!enc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = setSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Sort by initiative desc, assign sortOrder
  const sorted = [...parsed.data.entries].sort((a, b) => b.initiative - a.initiative);

  await prisma.$transaction([
    prisma.initiativeEntry.deleteMany({ where: { encounterId: params.id } }),
    prisma.initiativeEntry.createMany({
      data: sorted.map((e, i) => ({
        encounterId: params.id,
        label: e.label,
        initiative: e.initiative,
        characterId: e.characterId ?? null,
        monsterId: e.monsterId ?? null,
        participantId: e.participantId ?? null,
        isCurrent: i === 0,
        sortOrder: i,
      })),
    }),
    // Reset round to 1
    prisma.encounter.update({ where: { id: params.id }, data: { round: 1 } }),
  ]);

  const INIT_INCLUDE = {
    monster: { include: { actions: { orderBy: { sortOrder: "asc" as const } } } },
    participant: true,
  } as const;

  const entries = await prisma.initiativeEntry.findMany({
    where: { encounterId: params.id },
    orderBy: { sortOrder: "asc" },
    include: INIT_INCLUDE,
  });
  return NextResponse.json({ data: entries });
}

// PATCH: reorder / manually update a single entry's initiative value
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { enc, isGM } = await requireGMForEncounter(params.id, session.user.id);
  if (!enc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();

  if (Array.isArray(body.reorder)) {
    await prisma.$transaction(
      body.reorder.map((entry: { id: string; sortOrder: number }) =>
        prisma.initiativeEntry.update({ where: { id: entry.id }, data: { sortOrder: entry.sortOrder } })
      )
    );
  }

  const INIT_INCLUDE = {
    monster: { include: { actions: { orderBy: { sortOrder: "asc" as const } } } },
    participant: true,
  } as const;

  const entries = await prisma.initiativeEntry.findMany({
    where: { encounterId: params.id },
    orderBy: { sortOrder: "asc" },
    include: INIT_INCLUDE,
  });
  return NextResponse.json({ data: entries });
}
