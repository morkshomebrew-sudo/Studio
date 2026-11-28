import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function verifyMember(campaignId: string, userId: string) {
  const m = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId } } });
  return { member: m, isGM: m?.role === "GM" };
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const campaignId = req.nextUrl.searchParams.get("campaignId");
  if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
  const { member, isGM } = await verifyMember(campaignId, session.user.id);
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const figures = await prisma.campaignFigure.findMany({
    where: { campaignId, ...(isGM ? {} : { isPublished: true }) },
    include: { notes: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ data: figures });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  console.log("[POST /api/figures] session:", session?.user?.id ?? "none");
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  console.log("[POST /api/figures] body:", JSON.stringify(body));
  const { campaignId, name, imageUrl, status, category, isPublished } = body;
  if (!campaignId || !name) return NextResponse.json({ error: "campaignId and name required" }, { status: 400 });
  const { member } = await verifyMember(campaignId, session.user.id);
  console.log("[POST /api/figures] member:", member?.role ?? "none");
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const figure = await prisma.campaignFigure.create({
      data: {
        campaignId,
        name,
        imageUrl: imageUrl || null,
        status: status || "UNKNOWN",
        category: category || "NPC",
        isPublished: isPublished ?? false,
      },
      include: { notes: true },
    });
    console.log("[POST /api/figures] created:", figure.id);
    return NextResponse.json({ data: figure }, { status: 201 });
  } catch (e) {
    console.error("[POST /api/figures] prisma error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
