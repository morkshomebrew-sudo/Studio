// src/app/api/abilities/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { characterId, name, description, uses, maxUses, recharge } = body;
  const char = await prisma.character.findFirst({ where: { id: characterId, campaign: { members: { some: { userId: session.user.id } } } } });
  if (!char) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ability = await prisma.classAbility.create({
    data: { characterId, name, description: description || null, uses: uses ?? null, maxUses: maxUses ?? null, recharge: recharge || null },
  });
  return NextResponse.json({ data: ability });
}
