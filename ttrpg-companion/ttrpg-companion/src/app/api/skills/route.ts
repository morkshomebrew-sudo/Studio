// src/app/api/skills/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const skillSchema = z.object({
  characterId: z.string(),
  skillName: z.string(),
  proficiency: z.enum(["NONE", "PROFICIENT", "EXPERTISE"]),
});

async function verifyAccess(characterId: string, userId: string) {
  const character = await prisma.character.findUnique({ where: { id: characterId } });
  if (!character) return { allowed: false };
  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: character.campaignId, userId } },
  });
  return { allowed: character.ownerId === userId || membership?.role === "GM" };
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = skillSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const { allowed } = await verifyAccess(parsed.data.characterId, session.user.id);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const skill = await prisma.characterSkillProf.upsert({
    where: { characterId_skillName: { characterId: parsed.data.characterId, skillName: parsed.data.skillName } },
    update: { proficiency: parsed.data.proficiency },
    create: parsed.data,
  });

  return NextResponse.json({ data: skill });
}
