// src/app/api/monsters/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().optional().nullable(),
  maxHp: z.number().int().min(1).optional(),
  stats: z.record(z.any()).optional(),
  resistances:     z.array(z.string()).optional(),
  immunities:      z.array(z.string()).optional(),
  vulnerabilities: z.array(z.string()).optional(),
  clone: z.boolean().optional(),
});

async function getMonsterAndCheckGM(monsterId: string, userId: string) {
  const monster = await prisma.monster.findUnique({
    where: { id: monsterId },
    include: { actions: { orderBy: { sortOrder: "asc" } } },
  });
  if (!monster) return { monster: null, isGM: false };
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: monster.campaignId, userId } },
  });
  return { monster, isGM: m?.role === "GM" };
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { monster, isGM } = await getMonsterAndCheckGM(params.id, session.user.id);
  if (!monster) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ data: monster });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { monster, isGM } = await getMonsterAndCheckGM(params.id, session.user.id);
  if (!monster) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();

  // Clone operation
  if (body.clone) {
    const cloned = await prisma.monster.create({
      data: {
        campaignId: monster.campaignId,
        name: `${monster.name} (copy)`,
        imageUrl: monster.imageUrl,
        notes: monster.notes,
        maxHp: monster.maxHp,
        stats: monster.stats as object,
        actions: {
          create: monster.actions.map(a => ({
            name: a.name, description: a.description, rollFormula: a.rollFormula,
            damageFormula: a.damageFormula, damageType: a.damageType,
            range: a.range, tags: a.tags, sortOrder: a.sortOrder,
          })),
        },
      },
      include: { actions: true },
    });
    return NextResponse.json({ data: cloned }, { status: 201 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { clone: _clone, ...updateData } = parsed.data;
  const updated = await prisma.monster.update({
    where: { id: params.id },
    data: updateData,
    include: { actions: { orderBy: { sortOrder: "asc" } } },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { monster, isGM } = await getMonsterAndCheckGM(params.id, session.user.id);
  if (!monster) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isGM) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await prisma.monster.delete({ where: { id: params.id } });
  return NextResponse.json({ data: { deleted: true } });
}
