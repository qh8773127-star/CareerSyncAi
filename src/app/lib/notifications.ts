import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendInterviewReminder(
  email: string, 
  jobTitle: string, 
  company: string, 
  interviewDate: Date
) {
  try {
    const formattedDate = interviewDate.toLocaleString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

    const data = await resend.emails.send({
      from: "CareerSync Reminders <onboarding@resend.dev>", 
      to: email,
      subject: `🚨 Interview Reminder: ${jobTitle} at ${company}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-w-md; padding: 20px;">
          <h2 style="color: #4f46e5;">Hello!</h2>
          <p>This is a quick reminder that you have an upcoming interview scheduled:</p>
          
          <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; margin: 20px 0;">
            <p style="margin: 4px 0;"><strong>Role:</strong> ${jobTitle}</p>
            <p style="margin: 4px 0;"><strong>Company:</strong> ${company}</p>
            <p style="margin: 4px 0;"><strong>Time:</strong> ${formattedDate}</p>
          </div>
          
          <p>Make sure to prepare well. Good luck! 🚀</p>
          <p>Best regards,<br/>Your CareerSync AI Coach</p>
        </div>
      `,
    });

    return { success: true, data };
  } catch (error) {
    console.error("❌ Failed to send email:", error);
    return { success: false, error };
  }
}