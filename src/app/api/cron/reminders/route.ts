import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendInterviewReminder } from "@/app/lib/notifications";

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();
    const pktDateString = now.toLocaleString("en-US", { timeZone: "Asia/Karachi" });
    const pktNow = new Date(pktDateString);
    const startOfDayPKT = new Date(pktNow.setHours(0, 0, 0, 0));
    const endOfDayPKT = new Date(pktNow.setHours(23, 59, 59, 999));

    const startOfDayUTC = new Date(startOfDayPKT.toISOString());
    const endOfDayUTC = new Date(endOfDayPKT.toISOString());
    const todaysInterviews = await prisma.job.findMany({
      where: {
        status: "INTERVIEW",
        interviewDate: {
          gte: startOfDayUTC, 
          lte: endOfDayUTC,   
        },
      },
      include: {
        user: { select: { email: true } },
      },
    });

    if (todaysInterviews.length === 0) {
      return NextResponse.json({ success: true, message: "No interviews today." });
    }
    for (const job of todaysInterviews) {
      if (job.user.email) {
        await sendInterviewReminder(
          job.user.email,
          job.title,
          job.company,
          job.interviewDate!
        );
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `Sent ${todaysInterviews.length} reminders successfully.` 
    });

  } catch (error) {
    console.error("[CRON_REMINDER_ERROR]", error);
    return NextResponse.json({ success: false, error: "Internal Error" }, { status: 500 });
  }
}