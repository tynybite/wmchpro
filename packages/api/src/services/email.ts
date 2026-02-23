import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'smtp.hostinger.com',
  port: Number(process.env.SMTP_PORT ?? 465),
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  from?: string;
}

export async function sendEmail({ to, subject, html, from }: SendEmailOptions) {
  const sender = from ?? process.env.SMTP_USER ?? 'noreply@wadeh.in';

  try {
    const info = await transporter.sendMail({
      from: `"WMCH" <${sender}>`,
      to,
      subject,
      html,
    });
    console.log(`Email sent: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email send failed:', error);
    return { success: false, error: String(error) };
  }
}

// ---- HTML Sanitization ----

/**
 * Escape HTML special characters to prevent XSS in email templates.
 * SECURITY: User input must NEVER be interpolated into HTML without escaping.
 */
function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ---- Email Templates ----

export function applicationConfirmationEmail(name: string, appId: string) {
  const safeName = escapeHtml(name);
  const safeAppId = escapeHtml(appId);

  return {
    subject: 'Application Received — WMCH',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1A4433;">Application Received</h2>
        <p>Dear ${safeName},</p>
        <p>Your application (ID: <strong>${safeAppId}</strong>) has been successfully submitted.</p>
        <p>We will review your application and get back to you shortly.</p>
        <br>
        <p>Best regards,<br>Wadeh Medical College &amp; Hospital</p>
      </div>
    `,
  };
}

export function admissionApprovalEmail(name: string) {
  const safeName = escapeHtml(name);

  return {
    subject: 'Admission Approved — WMCH',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1A4433;">🎉 Congratulations!</h2>
        <p>Dear ${safeName},</p>
        <p>Your application has been <strong>approved</strong>. Welcome to Wadeh Medical College &amp; Hospital!</p>
        <p>Login to your student portal at <a href="https://portal.wadeh.in">portal.wadeh.in</a> for next steps.</p>
        <br>
        <p>Best regards,<br>Admissions Team, WMCH</p>
      </div>
    `,
  };
}

export function resultPublishedEmail(name: string, examName: string) {
  const safeName = escapeHtml(name);
  const safeExamName = escapeHtml(examName);

  return {
    subject: `Exam Results Published: ${safeExamName} — WMCH`,
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1A4433;">📄 Results Published</h2>
        <p>Dear ${safeName},</p>
        <p>Your results for <strong>${safeExamName}</strong> have been published.</p>
        <p>Please login to your student portal at <a href="https://portal.wadeh.in">portal.wadeh.in</a> to view your marks and download your report card.</p>
        <br>
        <p>Best regards,<br>Academic Department, WMCH</p>
      </div>
    `,
  };
}
