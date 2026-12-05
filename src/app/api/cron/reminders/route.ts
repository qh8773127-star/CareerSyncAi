import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { prisma } from "@/app/lib/prisma";
import { sendInterviewReminder, sendWebPush } from "@/app/lib/notifications";

export const dynamic = "force-dynamic";

function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;

  const authHeader = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;

  if (authHeader.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error occurred";
}
type PushSub = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 5 * 60 * 1000);
    const windowEnd = new Date(now.getTime() + 15 * 60 * 1000);

    const candidateJobs = await prisma.job.findMany({
      where: {
        status: "INTERVIEW",
        reminderSentAt: null,
        interviewDate: { gte: windowStart, lte: windowEnd },
      },
      select: {
        id: true,
        userId: true,
        title: true,
        company: true,
        interviewDate: true,
        user: {
          select: {
            email: true,
            timezone: true,
            pushSubscription: {
              select: { id: true, endpoint: true, p256dh: true, auth: true },
            },
          },
        },
      },
      take: 200,
    });

    let emailsSent = 0;
    let pushSent = 0;
    let failedCount = 0;

    for (const job of candidateJobs) {
      if (!job.interviewDate || !job.user.email) continue;

      const userTz = job.user.timezone || "UTC";
      const interviewTime = new Date(job.interviewDate);
      
      if (isNaN(interviewTime.getTime())) continue;

      const minutesUntil = Math.round(
        (interviewTime.getTime() - now.getTime()) / (1000 * 60)
      );

      if (minutesUntil < -5 || minutesUntil > 15) continue;

      const claimed = await prisma.job.updateMany({
        where: { id: job.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });

      if (claimed.count === 0) continue;

      const timingText = minutesUntil <= 1
          ? "is starting right now"
          : `starts in ${minutesUntil} minutes`;

      try {
        const emailRes = await sendInterviewReminder(
          job.user.email,
          job.title,
          job.company,
          job.interviewDate,
          userTz
        );
        
        if (!emailRes.success) {
          throw new Error(getErrorMessage(emailRes.error) || "Email dispatch failed");
        }
        emailsSent++;

        await prisma.notification.create({
          data: {
            userId: job.userId,
            title: "Interview Starting Soon! 🚨",
            message: `Your interview for ${job.title} at ${job.company} ${timingText}. Best of luck!`,
          },
        });
        const rawSub = job.user.pushSubscription;
        const subscriptions = (
          Array.isArray(rawSub) ? rawSub : rawSub ? [rawSub] : []
        ) as PushSub[];

        if (subscriptions.length > 0) {
          const expiredIds: string[] = [];

          await Promise.allSettled(
            subscriptions.map(async (sub) => {
              try {
                const pushRes = await sendWebPush(
                  sub,
                  "Interview Starting Soon! 🚨",
                  `Your interview for ${job.title} at ${job.company} ${timingText}!`
                );

                if (pushRes.expired) {
                  expiredIds.push(sub.id); 
                } else if (pushRes.success) {
                  pushSent++;
                }
              } catch (pushError) {
                console.error(`[PUSH_FAILED] Sub ${sub.id}:`, getErrorMessage(pushError));
              }
            })
          );

          if (expiredIds.length > 0) {
            await prisma.pushSubscription.deleteMany({
              where: { id: { in: expiredIds } },
            });
          }
        }
      } catch (jobError: unknown) {
        failedCount++;
        console.error(`[CRON_JOB_FAILED] Job ${job.id}:`, getErrorMessage(jobError));

        await prisma.job.update({
          where: { id: job.id },
          data: { reminderSentAt: null },
        });
      }
    }

    return NextResponse.json({
      success: true,
      processed: candidateJobs.length,
      emailsSent,
      pushSent,
      failedCount,
    });
  } catch (error: unknown) {
    console.error("[CRON_REMINDER_FATAL]", getErrorMessage(error));
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}