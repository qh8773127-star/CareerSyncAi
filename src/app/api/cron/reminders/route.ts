import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendInterviewReminder } from "@/app/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const upcomingInterviews = await prisma.job.findMany({
      where: {
        status: "INTERVIEW",
        interviewDate: {
          gte: yesterday,
          lte: tomorrow,
        },
      },
      include: {
        user: { select: { email: true, timezone: true } },
      },
    });

    const emailsSent = [];
    for (const job of upcomingInterviews) {
      if (!job.user.email) continue;

      const userTimezone = job.user.timezone || "UTC";
      const pktDateString = now.toLocaleString("en-US", {
        timeZone: userTimezone,
      });
      const localNow = new Date(pktDateString);

      const startOfDayLocal = new Date(localNow);
      startOfDayLocal.setHours(0, 0, 0, 0);

      const endOfDayLocal = new Date(localNow);
      endOfDayLocal.setHours(23, 59, 59, 999);
      const startOfDayUTC = new Date(startOfDayLocal.toISOString());
      const endOfDayUTC = new Date(endOfDayLocal.toISOString());

      const interviewTime = new Date(job.interviewDate!);

      if (interviewTime >= startOfDayUTC && interviewTime <= endOfDayUTC) {
        await sendInterviewReminder(
          job.user.email,
          job.title,
          job.company,
          interviewTime,
        );
        emailsSent.push(job.id);
        await prisma.notification.create({
          data: {
            userId: job.userId,
            title: "Upcoming Interview Reminder 🚨",
            message: `Your interview for ${job.title} at ${job.company} is today. Get prepared!`,
          },
        });

        emailsSent.push(job.id);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Sent ${emailsSent.length} reminders.`,
    });
  } catch (error) {
    console.error("[CRON_REMINDER_ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal Error" },
      { status: 500 },
    );
  }
}
