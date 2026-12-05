// src/app/api/abilities/[id]/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const ability = await prisma.classAbility.findFirst({
    where: { id: params.id, character: { campaign: { members: { some: { userId: session.user.id } } } } },
  });
  if (!ability) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const updated = await prisma.classAbility.update({
    where: { id: params.id },
    data: {
      name: body.name ?? ability.name,
      description: body.description !== undefined ? body.description : ability.description,
      uses: body.uses !== undefined ? body.uses : ability.uses,
      maxUses: body.maxUses !== undefined ? body.maxUses : ability.maxUses,
      recharge: body.recharge !== undefined ? body.recharge : ability.recharge,
    },
  });
  return NextResponse.json({ data: updated });
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ability = await prisma.classAbility.findFirst({
    where: { id: params.id, character: { campaign: { members: { some: { userId: session.user.id } } } } },
  });
  if (!ability) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.classAbility.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
