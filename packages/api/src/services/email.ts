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
