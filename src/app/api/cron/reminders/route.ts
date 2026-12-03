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
    const startOfDay = new Date(now.setHours(0, 0, 0, 0));
    const endOfDay = new Date(now.setHours(23, 59, 59, 999));
    const todaysInterviews = await prisma.job.findMany({
      where: {
        status: "INTERVIEW",
        interviewDate: {
          gte: startOfDay, 
          lte: endOfDay,   
        },
      },
      include: {
        user: { select: { email: true } }, 
      },
    });

    if (todaysInterviews.length === 0) {
      return NextResponse.json({ success: true, message: "No interviews today." });
    }
    const emailPromises = todaysInterviews.map((job) => {
      if (job.user.email) {
        return sendInterviewReminder(
          job.user.email,
          job.title,
          job.company,
          job.interviewDate!
        );
      }
      return null;
    });

    await Promise.all(emailPromises.filter(Boolean));

    return NextResponse.json({ 
      success: true, 
      message: `Sent ${todaysInterviews.length} reminders successfully.` 
    });

  } catch (error) {
    console.error("[CRON_REMINDER_ERROR]", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" }, 
      { status: 500 }
    );
  }
}