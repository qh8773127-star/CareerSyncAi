import Link from "next/link";
import Navbar from "@/app/components/Navbar";
import TimezoneSync from "../components/TimezoneSync";
import PushNotificationManager from "../components/PushNotificationManager";
import { prisma } from "@/app/lib/prisma";
import { requireAuth } from "@/app/actions/Job";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialSubscribed = false;

  try {
    const userId = await requireAuth();
    const existingSubscription = await prisma.pushSubscription.findFirst({
      where: { userId },
      select: { id: true },
    });
    initialSubscribed = Boolean(existingSubscription);
  } catch {
    initialSubscribed = false;
  }

  return (
    <div className="min-h-screen z-0 bg-slate-50 flex flex-col">
      <TimezoneSync />
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between relative gap-3">
          <Link
            href="/dashboard/jobs"
            className="flex items-center gap-2 text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 shrink-0"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white text-sm">
              C
            </div>
            areerSync
          </Link>

          <div className="flex items-center gap-3">
            <PushNotificationManager initialSubscribed={initialSubscribed} />
            <Navbar />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto sm:px-6 sm:py-8 pb-24 md:pb-8">
        {children}
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 safe-bottom">
        <div className="flex items-center h-16">
          <Link
            href="/dashboard/jobs"
            className="flex-1 flex flex-col items-center justify-center gap-1 h-full text-slate-600"
          >
            <span className="text-xs font-semibold">Jobs</span>
          </Link>
          <Link
            href="/dashboard/coach"
            className="flex-1 flex flex-col items-center justify-center gap-1 h-full text-slate-600"
          >
            <span className="text-xs font-semibold">AI Coach</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}