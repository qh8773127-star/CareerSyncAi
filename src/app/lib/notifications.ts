import { Resend } from "resend";
import * as webpush from "web-push";
import { z } from "zod";

const envSchema = z.object({
  RESEND_API_KEY: z.string().min(1, "RESEND_API_KEY is missing"),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1, "VAPID public key is missing"),
  VAPID_PRIVATE_KEY: z.string().min(1, "VAPID private key is missing"),
  VAPID_SUBJECT: z.string().default("mailto:support@careersync.com"),
});

let resendClient: Resend | null = null;
let vapidConfigured = false;

function getResendClient(): Resend {
  if (!resendClient) {
    const env = envSchema.parse(process.env);
    resendClient = new Resend(env.RESEND_API_KEY);
  }
  return resendClient;
}

function ensureVapidConfigured(): void {
  if (!vapidConfigured) {
    const env = envSchema.parse(process.env);
    webpush.setVapidDetails(
      env.VAPID_SUBJECT,
      env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY
    );
    vapidConfigured = true;
  }
}

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function sanitizeHeaderText(text: string): string {
  return text.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
}

function formatDateInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  }
}

export interface NotificationResult {
  success: boolean;
  expired?: boolean;
  error?: string;
}

export async function sendInterviewReminder(
  email: string,
  jobTitle: string,
  company: string,
  interviewDate: Date,
  timeZone: string = "UTC"
): Promise<NotificationResult> {
  try {
    const resend = getResendClient();

    const safeSubjectTitle = sanitizeHeaderText(jobTitle);
    const safeSubjectCompany = sanitizeHeaderText(company);
    const safeHtmlTitle = escapeHtml(jobTitle);
    const safeHtmlCompany = escapeHtml(company);
    const formattedDate = escapeHtml(formatDateInTimezone(interviewDate, timeZone));

    const { error } = await resend.emails.send({
      from: "CareerSync Reminders <onboarding@resend.dev>",
      to: email,
      subject: `Interview Reminder: ${safeSubjectTitle} at ${safeSubjectCompany}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; padding: 20px; color: #0f172a;">
          <h2 style="color: #4f46e5; margin-bottom: 12px;">Upcoming Interview Reminder</h2>
          <p style="font-size: 14px; line-height: 1.5;">You have an upcoming interview scheduled:</p>
          
          <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0; font-size: 14px;">
            <p style="margin: 6px 0;"><strong>Role:</strong> ${safeHtmlTitle}</p>
            <p style="margin: 6px 0;"><strong>Company:</strong> ${safeHtmlCompany}</p>
            <p style="margin: 6px 0;"><strong>Time:</strong> ${formattedDate}</p>
          </div>
          
          <p style="font-size: 14px;">Review your notes and prepare well. Good luck!</p>
          <p style="font-size: 13px; color: #64748b; margin-top: 24px;">Best regards,<br/>CareerSync AI</p>
        </div>
      `,
    });

    if (error) {
      console.error("[RESEND_API_ERROR]", error.message);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error: unknown) {
    console.error("[SEND_EMAIL_EXCEPTION]", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Email dispatch failed",
    };
  }
}

export async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  title: string,
  body: string
): Promise<NotificationResult> {
  if (!subscription.endpoint.startsWith("https://")) {
    return { success: false, expired: true, error: "Insecure push endpoint" };
  }

  try {
    ensureVapidConfigured();

    const payload = JSON.stringify({
      title: title.slice(0, 100),
      body: body.slice(0, 250),
      url: "/dashboard",
    });

    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      payload,
      { TTL: 86400 }
    );

    return { success: true };
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      (error.statusCode === 410 || error.statusCode === 404)
    ) {
      return { success: false, expired: true };
    }

    console.error("[WEB_PUSH_ERROR]", error);
    return { success: false, expired: false };
  }
}