import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

async function verifyGM(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return m?.role === "GM";
}

async function verifyCampaignMember(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return !!m;
}

const createSchema = z.object({
  campaignId: z.string(),
  title: z.string().min(1).max(200),
  body: z.string().max(200000).optional().nullable(),
  sessionDate: z.string().optional().nullable(),
  sessionNum: z.number().int().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  if (!(await verifyCampaignMember(campaignId, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const recaps = await prisma.sessionRecap.findMany({
    where: { campaignId },
    include: { notes: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ sessionNum: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ data: recaps });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { campaignId, title, body: recapBody, sessionDate, sessionNum } = parsed.data;

  if (!(await verifyGM(campaignId, session.user.id)))
    return NextResponse.json({ error: "GM only" }, { status: 403 });

  try {
    const recap = await prisma.sessionRecap.create({
      data: {
        campaignId, title, body: recapBody ?? null,
        sessionDate: sessionDate ? new Date(sessionDate) : null,
        sessionNum: sessionNum ?? null,
        status: "OPEN",
      },
      include: { notes: true },
    });
    return NextResponse.json({ data: recap }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
