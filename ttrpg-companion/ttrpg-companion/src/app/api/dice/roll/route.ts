// src/app/api/dice/roll/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rollFormula, buildAttributeMap, validateFormula } from "@/lib/dice-engine";
import { z } from "zod";

const rollSchema = z.object({
  formula: z.string().min(1).max(200),
  characterId: z.string().min(1).optional(),
  actionId: z.string().min(1).optional(),
  campaignId: z.string(),
  damageType: z.string().optional(),
  notes: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = rollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  const { formula, characterId, actionId, campaignId, damageType, notes } =
    parsed.data;

  // Validate formula
  const validation = validateFormula(formula);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  // Verify campaign membership
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Not a campaign member" }, { status: 403 });
  }

  // Load character attributes for stat resolution
  let attributes: Record<string, number> = {};
  let actorLabel = session.user.name ?? "Unknown";

  if (characterId) {
    const character = await prisma.character.findUnique({
      where: { id: characterId },
      include: { attributes: true },
    });
    if (character) {
      actorLabel = character.name;
      attributes = buildAttributeMap(character.attributes);
    }
  }

  // Load action name if provided
  let actionName: string | undefined;
  let resolvedDamageType = damageType;
  if (actionId) {
    const action = await prisma.action.findUnique({ where: { id: actionId } });
    if (action) {
      actionName = action.name;
      resolvedDamageType = resolvedDamageType ?? action.damageType ?? undefined;
    }
  }

  // Perform the roll
  const result = rollFormula(
    formula,
    attributes,
    actorLabel,
    actionName,
    resolvedDamageType
  );

  // Persist the log — non-fatal if it fails
  let logId: string | undefined;
  try {
    const log = await prisma.rollLog.create({
      data: {
        campaignId,
        characterId: characterId ?? undefined,
        actionId: actionId ?? undefined,
        actorLabel,
        formula,
        diceResults: result.rolls as object[],
        total: result.total,
        damageType: resolvedDamageType,
        notes,
      },
    });
    logId = log.id;
  } catch (e) {
    console.error("[dice/roll] rollLog.create failed:", e);
  }

  return NextResponse.json({
    data: {
      roll: result,
      logId,
    },
  });
}
