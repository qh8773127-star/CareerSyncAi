"use server";

import { prisma } from "@/app/lib/prisma";
import { requireAuth } from "./Job";
import { revalidatePath } from "next/cache";

export async function getMyNotifications() {
  const userId = await requireAuth();
  try {
    return await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 15,
    });
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
  }
}

export async function markNotificationAsRead(id: string) {
  const userId = await requireAuth();
  try {
    await prisma.notification.update({
      where: { id, userId },
      data: { isRead: true },
    });
    revalidatePath("/dashboard");
  } catch (error) {
    console.error("Failed to mark notification as read:", error);
  }
}
