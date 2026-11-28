// src/app/api/monsters/bulk/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const actionSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  rollFormula: z.string().optional().nullable(),
  damageFormula: z.string().optional().nullable(),
  damageType: z.string().optional().nullable(),
  range: z.string().optional().nullable(),
});

const monsterSchema = z.object({
  name: z.string().min(1).max(200),
  maxHp: z.number().int().min(1).default(10),
  notes: z.string().optional().nullable(),
  stats: z.record(z.number().int()).optional().default({}),
  resistances:     z.array(z.string()).optional().default([]),
  immunities:      z.array(z.string()).optional().default([]),
  vulnerabilities: z.array(z.string()).optional().default([]),
  actions: z.array(actionSchema).optional().default([]),
});

const bulkSchema = z.object({
  campaignId: z.string(),
  monsters: z.array(monsterSchema).min(1).max(100),
});

async function requireGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return m?.role === "GM";
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const isGM = await requireGM(parsed.data.campaignId, session.user.id);
  if (!isGM)
    return NextResponse.json({ error: "Only GMs can import monsters" }, { status: 403 });

  // Create each monster with its actions in a transaction
  const created = await prisma.$transaction(
    parsed.data.monsters.map(m =>
      prisma.monster.create({
        data: {
          campaignId: parsed.data.campaignId,
          name: m.name,
          maxHp: m.maxHp,
          notes: m.notes ?? null,
          stats: m.stats as Record<string, number>,
          resistances: m.resistances,
          immunities: m.immunities,
          vulnerabilities: m.vulnerabilities,
          actions: {
            create: m.actions.map(a => ({
              name: a.name,
              description: a.description ?? null,
              rollFormula: a.rollFormula ?? null,
              damageFormula: a.damageFormula ?? null,
              damageType: a.damageType ?? null,
              range: a.range ?? null,
              tags: [],
            })),
          },
        },
      })
    )
  );

  return NextResponse.json({ data: { count: created.length } }, { status: 201 });
}
