"use server";

import { prisma } from "@/app/lib/prisma";
import { requireAuth } from "./Job";

export async function saveUserTimezone(timezone: string) {
  try {
    const userId = await requireAuth();
    
    if (!timezone || typeof timezone !== "string") {
      return { success: false, error: "Invalid timezone" };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { timezone },
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to save timezone:", error);
    return { success: false, error: "Failed to save timezone" };
  }
}