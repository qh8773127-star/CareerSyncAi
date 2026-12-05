import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/app/lib/prisma";
import { requireAuth } from "@/app/actions/Job";

const MAX_DEVICES_PER_USER = 5;

const ALLOWED_PUSH_HOSTS = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];

function isTrustedPushHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return ALLOWED_PUSH_HOSTS.some(
      (host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

const subscribeSchema = z.object({
  endpoint: z
    .string()
    .url("Invalid push endpoint URL")
    .max(2048)
    .refine(isTrustedPushHost, {
      message: "Untrusted push notification provider",
    }),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(512),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048),
});

export async function POST(req: Request) {
  let userId: string;
  try {
    userId = await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = subscribeSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { endpoint, keys } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const existingForUser = await tx.pushSubscription.findFirst({
        where: { endpoint, userId },
        select: { id: true },
      });

      if (!existingForUser) {
        const deviceCount = await tx.pushSubscription.count({
          where: { userId },
        });

        if (deviceCount >= MAX_DEVICES_PER_USER) {
          return { limitExceeded: true as const };
        }
      }

      await tx.pushSubscription.upsert({
        where: { endpoint },
        update: {
          userId,
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
        create: {
          userId,
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
        },
      });

      return { limitExceeded: false as const };
    });

    if (result.limitExceeded) {
      return NextResponse.json(
        { error: `Maximum limit of ${MAX_DEVICES_PER_USER} devices reached.` },
        { status: 429 }
      );
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error: unknown) {
    console.error("[PUSH_SUBSCRIBE_POST_ERROR]", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  let userId: string;
  try {
    userId = await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawBody = await req.json().catch(() => null);
    const parsed = unsubscribeSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json({ error: "Valid endpoint required" }, { status: 400 });
    }

    await prisma.pushSubscription.deleteMany({
      where: {
        userId,
        endpoint: parsed.data.endpoint,
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    console.error("[PUSH_SUBSCRIBE_DELETE_ERROR]", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}