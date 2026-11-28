import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  sessionId: z.string(),
  body: z.string().min(1).max(50000),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { sessionId, body: noteBody } = parsed.data;

  // Get the session and verify membership + open status
  const sessionRecap = await prisma.sessionRecap.findUnique({
    where: { id: sessionId },
    select: { campaignId: true, status: true },
  });
  if (!sessionRecap) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (sessionRecap.status === "CLOSED")
    return NextResponse.json({ error: "Session is closed" }, { status: 403 });

  const member = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId: sessionRecap.campaignId, userId: session.user.id } },
    include: { user: { select: { name: true, email: true } } },
  });
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // Use primary character for name/portrait
  const character = await prisma.character.findFirst({
    where: { campaignId: sessionRecap.campaignId, ownerId: session.user.id, isActive: true },
    select: { name: true, portraitUrl: true },
    orderBy: { createdAt: "asc" },
  });

  const authorName = character?.name ?? member.user.name ?? member.user.email.split("@")[0];
  const authorPortraitUrl = character?.portraitUrl ?? null;

  try {
    const note = await prisma.sessionNote.create({
      data: { sessionId, body: noteBody, authorId: session.user.id, authorName, authorPortraitUrl },
    });
    return NextResponse.json({ data: note }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
