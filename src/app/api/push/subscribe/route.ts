import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAuth } from "@/app/actions/Job";

export async function POST(req: Request) {
  const userId = await requireAuth();
  const body = await req.json();

  try {
    const existing = await prisma.pushSubscription.findFirst({
      where: { userId, endpoint: body.endpoint },
    });

    if (!existing) {
      await prisma.pushSubscription.create({
        data: {
          userId,
          endpoint: body.endpoint,
          p256dh: body.keys.p256dh,
          auth: body.keys.auth,
        },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving subscription:", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}