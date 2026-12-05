import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

async function verifyCampaignMember(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  return !!m;
}

const createSchema = z.object({
  campaignId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  url: z.string().url().max(2000),
  mediaType: z.enum(["IMAGE", "PDF", "LINK", "VIDEO"]).default("IMAGE"),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  if (!(await verifyCampaignMember(campaignId, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const media = await prisma.campaignMedia.findMany({
    where: { campaignId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ data: media });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { campaignId, title, description, url, mediaType } = parsed.data;
  if (!(await verifyCampaignMember(campaignId, session.user.id)))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const item = await prisma.campaignMedia.create({
      data: { campaignId, title, description: description ?? null, url, mediaType },
    });
    return NextResponse.json({ data: item }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
