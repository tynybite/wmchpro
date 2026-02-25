import nodemailer from 'nodemailer';

const smtpPort = Number(process.env.SMTP_PORT ?? 587);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? 'smtp-relay.brevo.com',
  port: smtpPort,
  secure: smtpPort === 465, // true for 465 (SSL), false for 587 (STARTTLS)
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
  const sender = from ?? process.env.SMTP_FROM ?? 'no-reply@wadeh.in';

  try {
    const info = await transporter.sendMail({
      from: `"Wadeh Medical College & Hospital" <${sender}>`,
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
  const shortId = safeAppId.slice(0, 8).toUpperCase();
  const portalUrl = process.env.PORTAL_URL || 'https://portal.wadeh.in';

  return {
    subject: '✅ Application Received — WMCH Admissions',
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Application Received</title></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <!-- Header Banner -->
        <tr><td style="background:linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%);border-radius:16px 16px 0 0;padding:40px 48px;text-align:center;">
          <p style="margin:0 0 8px;color:#a8d5b5;font-size:12px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">Wadeh Medical College &amp; Hospital</p>
          <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:-0.5px;">Application Received</h1>
          <p style="margin:16px 0 0;color:#d4edda;font-size:15px;">We&apos;ve received your application and it&apos;s under review.</p>
        </td></tr>

        <!-- Success Badge -->
        <tr><td style="background:#ffffff;padding:32px 48px 0;text-align:center;">
          <div style="display:inline-block;background:#ecfdf5;border:2px solid #6ee7b7;border-radius:50px;padding:10px 24px;margin-bottom:8px;">
            <span style="color:#059669;font-weight:700;font-size:14px;">✓ &nbsp;Successfully Submitted</span>
          </div>
          <p style="margin:16px 0 0;color:#374151;font-size:16px;">Dear <strong>${safeName}</strong>,</p>
          <p style="margin:8px 0 24px;color:#6b7280;font-size:14px;line-height:1.6;">
            Thank you for applying to WMCH. Your application has been successfully received and is now in our review queue.
          </p>
        </td></tr>

        <!-- Application ID Card -->
        <tr><td style="background:#ffffff;padding:0 48px;">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px 24px;text-align:center;">
            <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;">Application ID</p>
            <p style="margin:0;color:#1a3a2a;font-size:22px;font-weight:700;font-family:'Courier New',monospace;letter-spacing:2px;">${shortId}</p>
            <p style="margin:6px 0 0;color:#94a3b8;font-size:11px;">Full ID: ${safeAppId}</p>
          </div>
        </td></tr>

        <!-- What happens next -->
        <tr><td style="background:#ffffff;padding:32px 48px 0;">
          <p style="margin:0 0 16px;color:#1a3a2a;font-size:15px;font-weight:700;">What happens next?</p>
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td width="36" valign="top"><div style="width:28px;height:28px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:28px;color:#fff;font-size:13px;font-weight:700;">1</div></td>
              <td style="padding:4px 0 16px 12px;"><p style="margin:0;color:#374151;font-size:14px;font-weight:600;">Document Review</p><p style="margin:2px 0 0;color:#6b7280;font-size:13px;">Our team will verify your submitted documents.</p></td>
            </tr>
            <tr>
              <td width="36" valign="top"><div style="width:28px;height:28px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:28px;color:#fff;font-size:13px;font-weight:700;">2</div></td>
              <td style="padding:4px 0 16px 12px;"><p style="margin:0;color:#374151;font-size:14px;font-weight:600;">Admission Decision</p><p style="margin:2px 0 0;color:#6b7280;font-size:13px;">You&apos;ll receive an email within 24–48 hours with our decision.</p></td>
            </tr>
            <tr>
              <td width="36" valign="top"><div style="width:28px;height:28px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:28px;color:#fff;font-size:13px;font-weight:700;">3</div></td>
              <td style="padding:4px 0 0 12px;"><p style="margin:0;color:#374151;font-size:14px;font-weight:600;">Portal Access</p><p style="margin:2px 0 0;color:#6b7280;font-size:13px;">If approved, you&apos;ll get login credentials to the Student Portal.</p></td>
            </tr>
          </table>
        </td></tr>

        <!-- CTA -->
        <tr><td style="background:#ffffff;padding:28px 48px 32px;text-align:center;">
          <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">Have questions? Reply to this email or contact us at admissions@wadeh.in</p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#1a3a2a;border-radius:0 0 16px 16px;padding:24px 48px;text-align:center;">
          <p style="margin:0 0 4px;color:#a8d5b5;font-size:13px;font-weight:600;">Wadeh Medical College &amp; Hospital</p>
          <p style="margin:0;color:#6b9e7e;font-size:12px;">This is an automated email. Please do not reply directly.</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}

export function admissionApprovalEmail(name: string, rollNumber: string, loginEmail: string, tempPassword: string) {
  const safeName = escapeHtml(name);
  const safeRoll = escapeHtml(rollNumber);
  const safeEmail = escapeHtml(loginEmail);
  const safePass = escapeHtml(tempPassword);
  const portalUrl = process.env.PORTAL_URL || 'https://portal.wadeh.in';

  return {
    subject: 'Admission Approved — Welcome to WMCH!',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #1A4433;">🎉 Congratulations!</h2>
        <p>Dear ${safeName},</p>
        <p>Your application has been <strong>approved</strong>. Welcome to Wadeh Medical College &amp; Hospital!</p>

        <div style="background: #f4f8f5; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #1A4433;">
          <h3 style="margin: 0 0 12px; color: #1A4433;">Your Details</h3>
          <table style="border-collapse: collapse; width: 100%;">
            <tr><td style="padding: 6px 0; color: #666;">Roll Number</td><td style="padding: 6px 0; font-weight: bold;">${safeRoll}</td></tr>
            <tr><td style="padding: 6px 0; color: #666;">Login Email</td><td style="padding: 6px 0; font-weight: bold;">${safeEmail}</td></tr>
            <tr><td style="padding: 6px 0; color: #666;">Temporary Password</td><td style="padding: 6px 0;"><code style="background: #e8e8e8; padding: 4px 8px; border-radius: 4px; font-weight: bold;">${safePass}</code></td></tr>
          </table>
        </div>

        <p>Please login at <a href="${portalUrl}" style="color: #1A4433; font-weight: bold;">${portalUrl}</a> and change your password immediately.</p>
        <br>
        <p>Best regards,<br>Admissions Team, WMCH</p>
      </div>
    `,
  };
}

export function admissionRejectionEmail(name: string) {
  const safeName = escapeHtml(name);

  return {
    subject: 'Application Update — WMCH',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #1A4433;">Application Update</h2>
        <p>Dear ${safeName},</p>
        <p>Thank you for your interest in Wadeh Medical College &amp; Hospital.</p>
        <p>After careful review, we regret to inform you that we are unable to offer you admission at this time.</p>
        <p>We encourage you to apply again in future admission cycles.</p>
        <br>
        <p>Wishing you the very best,<br>Admissions Team, WMCH</p>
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

export function adminWelcomeEmail(name: string, tempPassword: string) {
  const safeName = escapeHtml(name);
  const safePassword = escapeHtml(tempPassword);
  const landingUrl = process.env.LANDING_URL || 'https://wadeh.in';

  return {
    subject: 'Welcome to WMCH Admin Portal — Action Required',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #1A4433;">Account Created</h2>
        <p>Dear ${safeName},</p>
        <p>An administrator account has been created for you at Wadeh Medical College &amp; Hospital.</p>
        <p>Your temporary password is: <strong><code style="background: #f4f4f4; padding: 4px 8px; border-radius: 4px;">${safePassword}</code></strong></p>
        <p>Please login to the admin portal at <a href="${landingUrl}/login" style="color: #1A4433;">${landingUrl}/login</a> to set your new password and enable two-factor authentication.</p>
        <br>
        <p>For your security, this temporary password must be changed immediately upon your first login.</p>
        <p>Best regards,<br>IT Administration, WMCH</p>
      </div>
    `,
  };
}

export function passwordResetEmail(name: string, tempPassword: string) {
  const safeName = escapeHtml(name);
  const safePassword = escapeHtml(tempPassword);
  const landingUrl = process.env.LANDING_URL || 'https://wadeh.in';

  return {
    subject: 'Temporary Password Issued — WMCH Admin Portal',
    html: `
      <div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
        <h2 style="color: #1A4433;">Password Reset</h2>
        <p>Dear ${safeName},</p>
        <p>An administrator has reset your password for the WMCH portal.</p>
        <p>Your new temporary password is: <strong><code style="background: #f4f4f4; padding: 4px 8px; border-radius: 4px;">${safePassword}</code></strong></p>
        <p>Please login immediately at <a href="${landingUrl}/login" style="color: #1A4433;">${landingUrl}/login</a> to set your permanent password.</p>
        <br>
        <p>Best regards,<br>IT Administration, WMCH</p>
      </div>
    `,
  };
}
