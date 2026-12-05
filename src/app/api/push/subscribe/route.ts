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

function getDateStringInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - 36 * 60 * 60 * 1000);
    const windowEnd = new Date(now.getTime() + 36 * 60 * 60 * 1000);

    const candidateJobs = await prisma.job.findMany({
      where: {
        status: "INTERVIEW",
        reminderSentAt: null,
        interviewDate: {
          gte: windowStart,
          lte: windowEnd,
        },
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
      const todayInUserTz = getDateStringInTimezone(now, userTz);
      const interviewDayInUserTz = getDateStringInTimezone(job.interviewDate, userTz);

      if (todayInUserTz !== interviewDayInUserTz) continue;
      const claimed = await prisma.job.updateMany({
        where: {
          id: job.id,
          reminderSentAt: null,
        },
        data: {
          reminderSentAt: now,
        },
      });

      if (claimed.count === 0) continue;

      try {
        await sendInterviewReminder(
          job.user.email,
          job.title,
          job.company,
          job.interviewDate
        );
        emailsSent++;

        await prisma.notification.create({
          data: {
            userId: job.userId,
            title: "Upcoming Interview Reminder 🚨",
            message: `Your interview for ${job.title} at ${job.company} is today. Get prepared!`,
          },
        });

        const subscriptions = job.user.pushSubscription;
        if (subscriptions.length > 0) {
          const expiredIds: string[] = [];

          await Promise.allSettled(
            subscriptions.map(async (sub) => {
              const pushRes = await sendWebPush(
                sub,
                "Interview Reminder 🚨",
                `Your interview for ${job.title} at ${job.company} is today!`
              );

              if (pushRes.expired) {
                expiredIds.push(sub.id);
              } else if (pushRes.success) {
                pushSent++;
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
        console.error(`[CRON_JOB_FAILED] Job ${job.id}:`, jobError);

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
    console.error("[CRON_REMINDER_FATAL]", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}