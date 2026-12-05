// src/app/api/notices/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  campaignId: z.string(),
  title: z.string().min(1).max(200),
  body: z.string().min(1),
  pinned: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: parsed.data.campaignId, userId: session.user.id } },
  });
  if (membership?.role !== "GM") return NextResponse.json({ error: "Only GMs can post notices" }, { status: 403 });

  const notice = await prisma.campaignNotice.create({ data: parsed.data });
  return NextResponse.json({ data: notice }, { status: 201 });
}
