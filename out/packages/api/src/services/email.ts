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

// ---- Shared layout helper ------------------------------------------------

function emailShell(headerBg: string, headerContent: string, body: string) {
  return `<!DOCTYPE html><html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:40px 16px;">
<tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
  <tr><td style="background:${headerBg};border-radius:16px 16px 0 0;padding:36px 48px;text-align:center;">${headerContent}</td></tr>
  <tr><td style="background:#ffffff;padding:36px 48px;">${body}</td></tr>
  <tr><td style="background:#1a3a2a;border-radius:0 0 16px 16px;padding:20px 48px;text-align:center;">
    <p style="margin:0 0 2px;color:#a8d5b5;font-size:13px;font-weight:600;">Wadeh Medical College &amp; Hospital</p>
    <p style="margin:0;color:#4d8a65;font-size:11px;">admissions@wadeh.in &nbsp;&middot;&nbsp; wadeh.in</p>
  </td></tr>
</table></td></tr></table>
</body></html>`;
}

function card(content: string, bg = '#f8fafc', border = '#e2e8f0') {
  return `<div style="background:${bg};border:1px solid ${border};border-radius:12px;padding:20px 24px;margin:20px 0;">${content}</div>`;
}

function row(label: string, value: string) {
  return `<tr><td style="padding:8px 0;color:#6b7280;font-size:13px;width:44%;">${label}</td>
          <td style="padding:8px 0;color:#111827;font-size:13px;font-weight:600;">${value}</td></tr>`;
}

function ctaButton(href: string, text: string) {
  return `<div style="text-align:center;margin:28px 0 4px;">
    <a href="${href}" style="display:inline-block;background:linear-gradient(135deg,#1a3a2a,#2d6a4f);color:#ffffff;
      font-size:15px;font-weight:700;padding:14px 36px;border-radius:10px;text-decoration:none;letter-spacing:0.3px;">${text}</a>
  </div>`;
}

// ---- Email Templates -------------------------------------------------------

export function loginOtpEmail(otp: string) {
  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Portal</p>
    <h1 style="margin:0 0 10px;color:#fff;font-size:26px;font-weight:700;">Login Verification</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Two-factor authentication code.</p>`;

  const body = `
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;text-align:center;">
      Use the code below to complete your login to the WMCH Portal.
    </p>
    ${card(`
      <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Your Login Code</p>
      <p style="margin:0;color:#1a3a2a;font-size:40px;font-weight:900;letter-spacing:10px;font-family:monospace;text-align:center;">${escapeHtml(otp)}</p>
    `)}
    <p style="margin:0;font-size:13px;color:#9ca3af;text-align:center;">Expires in <strong>5 minutes</strong>. Do not share this code.</p>
    <p style="margin:20px 0 0;font-size:12px;color:#dc2626;text-align:center;">&#9888; If you did not attempt to log in, secure your account immediately.</p>`;

  return {
    subject: 'Your Login Verification Code — WMCH',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function applicationOtpEmail(otp: string) {
  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Admissions</p>
    <h1 style="margin:0 0 10px;color:#fff;font-size:26px;font-weight:700;">Email Verification</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Verify your email to continue your application.</p>`;

  const body = `
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;text-align:center;">
      Use the code below to verify your email address for the WMCH admission application.
    </p>
    ${card(`
      <p style="margin:0 0 6px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Your Verification Code</p>
      <p style="margin:0;color:#1a3a2a;font-size:40px;font-weight:900;letter-spacing:10px;font-family:monospace;text-align:center;">${escapeHtml(otp)}</p>
    `)}
    <p style="margin:0;font-size:13px;color:#9ca3af;text-align:center;">Expires in <strong>5 minutes</strong>. Do not share this code with anyone.</p>
    <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;text-align:center;">If you did not request this, you can safely ignore this email.</p>`;

  return {
    subject: 'Verify Your Email — WMCH Admissions',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function applicationConfirmationEmail(
  name: string,
  appId: string,
  payment?: { paymentId?: string; feeAmount?: number; method?: string; last4?: string; network?: string; upiId?: string },
) {
  const safeName  = escapeHtml(name);
  const safeAppId = escapeHtml(appId);
  const shortId   = safeAppId.slice(0, 8).toUpperCase();

  // Build method-specific display string
  let methodDisplay = '';
  if (payment?.method === 'card') {
    const net = payment.network ? `${escapeHtml(payment.network)} ` : '';
    const last4 = payment.last4 ? ` ending ••••${escapeHtml(payment.last4)}` : '';
    methodDisplay = `${net}Card${last4}`;
  } else if (payment?.method === 'upi') {
    methodDisplay = payment.upiId ? `UPI &nbsp;(${escapeHtml(payment.upiId)})` : 'UPI';
  } else if (payment?.method === 'netbanking') {
    methodDisplay = 'Net Banking';
  } else if (payment?.method === 'wallet') {
    methodDisplay = 'Wallet';
  } else if (payment?.method) {
    methodDisplay = escapeHtml(payment.method);
  }

  const paymentSection = payment?.paymentId
    ? card(
        `<p style="margin:0 0 12px;color:#1a3a2a;font-size:14px;font-weight:700;">Payment Confirmation</p>
         <table width="100%" cellpadding="0" cellspacing="0">
           ${row('Payment ID', `<code style="font-family:monospace;letter-spacing:0.5px;">${escapeHtml(payment.paymentId)}</code>`)}
           ${payment.feeAmount !== undefined ? row('Amount Paid', `&#8377;${Number(payment.feeAmount).toLocaleString('en-IN')}`) : ''}
           ${methodDisplay ? row('Payment Method', methodDisplay) : ''}
           ${row('Status', '<span style="color:#059669;">&#10003;&nbsp;Successful</span>')}
         </table>`,
        '#f0fdf4', '#6ee7b7'
      )
    : '';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Admissions</p>
    <h1 style="margin:0 0 10px;color:#fff;font-size:26px;font-weight:700;">Application Received</h1>
    <div style="display:inline-block;background:rgba(110,231,183,.2);border:1px solid #6ee7b7;border-radius:50px;padding:6px 18px;">
      <span style="color:#6ee7b7;font-size:13px;font-weight:600;">&#10003;&nbsp;Successfully Submitted</span>
    </div>`;

  const body = `
    <p style="margin:0 0 6px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Thank you for applying. Your application is now in our review queue and you will hear from us within 24–48 hours.
    </p>
    ${card(`
      <p style="margin:0 0 4px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Application ID</p>
      <p style="margin:0;color:#1a3a2a;font-size:20px;font-weight:900;font-family:monospace;letter-spacing:3px;text-align:center;">${shortId}</p>
      <p style="margin:4px 0 0;color:#94a3b8;font-size:11px;text-align:center;">Full ID: ${safeAppId}</p>
    `)}
    ${paymentSection}
    <p style="margin:20px 0 6px;font-size:14px;font-weight:700;color:#1a3a2a;">What happens next?</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td width="32" valign="top"><div style="width:26px;height:26px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:26px;color:#fff;font-size:12px;font-weight:700;">1</div></td>
          <td style="padding:3px 0 14px 10px;"><b style="font-size:13px;color:#374151;">Document Review</b><br><span style="color:#6b7280;font-size:12px;">Our team verifies your uploaded documents.</span></td></tr>
      <tr><td width="32" valign="top"><div style="width:26px;height:26px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:26px;color:#fff;font-size:12px;font-weight:700;">2</div></td>
          <td style="padding:3px 0 14px 10px;"><b style="font-size:13px;color:#374151;">Admission Decision</b><br><span style="color:#6b7280;font-size:12px;">You&apos;ll receive our decision by email.</span></td></tr>
      <tr><td width="32" valign="top"><div style="width:26px;height:26px;background:#2d6a4f;border-radius:50%;text-align:center;line-height:26px;color:#fff;font-size:12px;font-weight:700;">3</div></td>
          <td style="padding:3px 0 0 10px;"><b style="font-size:13px;color:#374151;">Portal Access</b><br><span style="color:#6b7280;font-size:12px;">If approved, login credentials will be emailed.</span></td></tr>
    </table>
    <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;text-align:center;">Questions? Email us at admissions@wadeh.in</p>`;

  return {
    subject: '✓ Application Received — WMCH Admissions',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function admissionApprovalEmail(name: string, rollNumber: string, loginEmail: string, tempPassword: string) {
  const safeName  = escapeHtml(name);
  const safeRoll  = escapeHtml(rollNumber);
  const safeEmail = escapeHtml(loginEmail);
  const safePass  = escapeHtml(tempPassword);
  const loginUrl  = 'https://wadeh.in/login';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Admissions</p>
    <div style="font-size:48px;margin:0 0 10px;">&#127881;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Congratulations!</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Your application has been approved.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      We are thrilled to welcome you to <strong>Wadeh Medical College &amp; Hospital</strong>!
      Below are your login credentials for the Student Portal.
    </p>
    ${card(`
      <p style="margin:0 0 14px;font-size:14px;font-weight:700;color:#1a3a2a;">Your Login Details</p>
      <table width="100%" cellpadding="0" cellspacing="0">
        ${row('Roll Number', safeRoll)}
        ${row('Login Email', safeEmail)}
        ${row('Temporary Password', `<code style="background:#e5e7eb;padding:3px 8px;border-radius:5px;font-family:monospace;font-size:13px;">${safePass}</code>`)}
      </table>
    `)}
    <p style="margin:0;font-size:13px;color:#dc2626;text-align:center;">&#9888;&nbsp; Change your password immediately after first login.</p>
    ${ctaButton(loginUrl, 'Login to Portal &rarr;')}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${loginUrl}" style="color:#2d6a4f;">${loginUrl}</a>
    </p>`;

  return {
    subject: 'Admission Approved — Welcome to WMCH!',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function admissionRejectionEmail(name: string) {
  const safeName = escapeHtml(name);

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Admissions</p>
    <h1 style="margin:0 0 10px;color:#fff;font-size:26px;font-weight:700;">Application Update</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Thank you for your interest in WMCH.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Thank you for applying to Wadeh Medical College &amp; Hospital and for the effort you put into your application.
    </p>
    ${card(`
      <p style="margin:0 0 8px;font-size:14px;color:#374151;line-height:1.7;">
        After a careful review, we regret to inform you that we are <strong>unable to offer you admission</strong>
        in this cycle. This is a highly competitive process and this decision does not diminish your potential.
      </p>
      <p style="margin:0;font-size:13px;color:#6b7280;">
        We encourage you to apply again in a future admission cycle. Applications open every year.
      </p>
    `, '#fffbeb', '#fcd34d')}
    <p style="margin:20px 0 0;font-size:13px;color:#6b7280;">
      If you have any questions about your application or the review process, please write to us at
      <a href="mailto:admissions@wadeh.in" style="color:#2d6a4f;">admissions@wadeh.in</a>.
    </p>
    <p style="margin:24px 0 0;font-size:14px;color:#374151;">Wishing you every success,<br><strong>Admissions Team, WMCH</strong></p>`;

  return {
    subject: 'Application Update — WMCH Admissions',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function resultPublishedEmail(name: string, examName: string) {
  const safeName     = escapeHtml(name);
  const safeExamName = escapeHtml(examName);
  const loginUrl     = 'https://wadeh.in/login';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Academic</p>
    <div style="font-size:44px;margin:0 0 10px;">&#128196;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Results Published</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">${safeExamName}</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Your results for <strong>${safeExamName}</strong> have been published and are now available in your Student Portal.
    </p>
    ${card(`
      <p style="margin:0 0 6px;font-size:13px;color:#374151;">&#128270; <strong>Where to find your results:</strong></p>
      <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6;">
        Login to the portal &rarr; <strong>My Results</strong> section &rarr; select the exam.
        You can also download your mark sheet as a PDF.
      </p>
    `)}
    ${ctaButton(loginUrl, 'View My Results &rarr;')}
    <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${loginUrl}" style="color:#2d6a4f;">${loginUrl}</a>
    </p>
    <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">For result-related queries, contact the Academic Department at academics@wadeh.in</p>`;

  return {
    subject: `Results Published: ${safeExamName} — WMCH`,
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function adminWelcomeEmail(name: string, tempPassword: string) {
  const safeName     = escapeHtml(name);
  const safePassword = escapeHtml(tempPassword);
  const loginUrl     = 'https://wadeh.in/login';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Admin</p>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Account Created</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Your administrator account is ready.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      An administrator account has been created for you at Wadeh Medical College &amp; Hospital.
      Use the credentials below to log in and complete your account setup.
    </p>
    ${card(`
      <p style="margin:0 0 14px;font-size:14px;font-weight:700;color:#1a3a2a;">Login Credentials</p>
      <table width="100%" cellpadding="0" cellspacing="0">
        ${row('Temporary Password', `<code style="background:#e5e7eb;padding:3px 8px;border-radius:5px;font-family:monospace;font-size:13px;">${safePassword}</code>`)}
      </table>
    `)}
    <p style="margin:0;font-size:13px;color:#dc2626;text-align:center;">&#9888;&nbsp; You must change this password and enable 2FA on first login.</p>
    ${ctaButton(loginUrl, 'Login Now &rarr;')}
    <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${loginUrl}" style="color:#2d6a4f;">${loginUrl}</a>
    </p>`;

  return {
    subject: 'Your WMCH Admin Account — Action Required',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function facultyWelcomeEmail(name: string, facultyId: string, email: string, tempPassword: string, department: string) {
  const safeName     = escapeHtml(name);
  const safeFid      = escapeHtml(facultyId);
  const safeEmail    = escapeHtml(email);
  const safePassword = escapeHtml(tempPassword);
  const safeDept     = escapeHtml(department);
  const loginUrl     = 'https://wadeh.in/login';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Faculty</p>
    <div style="font-size:44px;margin:0 0 10px;">&#128218;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Welcome to WMCH!</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">Your faculty account has been created.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Welcome to the faculty team at <strong>Wadeh Medical College &amp; Hospital</strong>!
      Your account is ready. Please use the credentials below to access the portal.
    </p>
    ${card(`
      <p style="margin:0 0 14px;font-size:14px;font-weight:700;color:#1a3a2a;">Your Details</p>
      <table width="100%" cellpadding="0" cellspacing="0">
        ${row('Faculty ID', `<code style="background:#e5e7eb;padding:3px 8px;border-radius:5px;font-family:monospace;font-size:14px;font-weight:700;letter-spacing:1px;">${safeFid}</code>`)}
        ${row('Department', safeDept)}
        ${row('Login Email', safeEmail)}
        ${row('Temporary Password', `<code style="background:#e5e7eb;padding:3px 8px;border-radius:5px;font-family:monospace;font-size:13px;">${safePassword}</code>`)}
      </table>
    `)}
    <p style="margin:0;font-size:13px;color:#dc2626;text-align:center;">&#9888;&nbsp; Please change your password immediately after first login.</p>
    ${ctaButton(loginUrl, 'Login to Portal &rarr;')}
    <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${loginUrl}" style="color:#2d6a4f;">${loginUrl}</a>
    </p>`;

  return {
    subject: `Welcome to WMCH — Faculty ID: ${safeFid}`,
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function forgotPasswordLinkEmail(resetUrl: string) {
  const safeUrl = escapeHtml(resetUrl);

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Security</p>
    <div style="font-size:40px;margin:0 0 10px;">&#128274;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Password Reset</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">We received a request to reset your password.</p>`;

  const body = `
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;text-align:center;">
      Click the button below to choose a new password for your WMCH Portal account.
      This link is valid for <strong>15 minutes</strong> and can only be used once.
    </p>
    ${ctaButton(safeUrl, 'Reset My Password &rarr;')}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Or copy this link into your browser:<br>
      <a href="${safeUrl}" style="color:#2d6a4f;word-break:break-all;">${safeUrl}</a>
    </p>
    <p style="margin:24px 0 0;font-size:12px;color:#dc2626;text-align:center;">
      &#9888;&nbsp; If you did not request a password reset, you can safely ignore this email.
      Your account has not been changed.
    </p>`;

  return {
    subject: 'Reset Your Password — WMCH Portal',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function passwordResetEmail(name: string, tempPassword: string) {
  const safeName     = escapeHtml(name);
  const safePassword = escapeHtml(tempPassword);
  const loginUrl     = 'https://wadeh.in/login';

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Security</p>
    <div style="font-size:40px;margin:0 0 10px;">&#128274;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:26px;font-weight:700;">Password Reset</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">A temporary password has been issued.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Your password for the WMCH portal has been reset by an administrator.
      Use the temporary password below to log in and set a new password immediately.
    </p>
    ${card(`
      <p style="margin:0 0 8px;color:#6b7280;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Temporary Password</p>
      <p style="margin:0;text-align:center;">
        <code style="background:#1a3a2a;color:#6ee7b7;padding:10px 20px;border-radius:8px;font-family:monospace;font-size:18px;font-weight:700;letter-spacing:2px;">${safePassword}</code>
      </p>
    `)}
    <p style="margin:0;font-size:13px;color:#dc2626;text-align:center;">&#9888;&nbsp; This password expires after first use. Do not share it.</p>
    ${ctaButton(loginUrl, 'Login &amp; Change Password &rarr;')}
    <p style="margin:12px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${loginUrl}" style="color:#2d6a4f;">${loginUrl}</a>
    </p>
    <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;">
      If you did not request this reset, please contact IT immediately at it@wadeh.in.
    </p>`;

  return {
    subject: 'Password Reset — WMCH Portal',
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

export function feeReminderEmail(name: string, dueAmount: number, dueDate: string, portalUrl: string) {
  const safeName     = escapeHtml(name);
  const safeDueDate  = escapeHtml(dueDate);
  const safePortal   = escapeHtml(portalUrl);
  const amt          = `&#8377;${Number(dueAmount).toLocaleString('en-IN')}`;

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Finance</p>
    <div style="font-size:40px;margin:0 0 8px;">&#128197;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:24px;font-weight:700;">Fee Payment Reminder</h1>
    <p style="margin:0;color:#d4edda;font-size:14px;">You have pending dues requiring your attention.</p>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      This is a reminder that you have an outstanding fee balance that is due. Please clear it before the due date to avoid any late fine charges.
    </p>
    ${card(`
      <p style="margin:0 0 4px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Outstanding Amount</p>
      <p style="margin:0;color:#dc2626;font-size:36px;font-weight:900;text-align:center;font-family:monospace;">${amt}</p>
      <p style="margin:8px 0 0;color:#6b7280;font-size:12px;text-align:center;">Due by: <strong>${safeDueDate}</strong></p>
    `, '#fff5f5', '#fecaca')}
    ${ctaButton(safePortal, 'Pay Now &rarr;')}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
      Login at <a href="${safePortal}" style="color:#2d6a4f;">${safePortal}</a>
    </p>
    <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;">
      For fee-related queries contact the accounts department at accounts@wadeh.in
    </p>`;

  return {
    subject: `Fee Payment Reminder — ₹${Number(dueAmount).toLocaleString('en-IN')} due by ${safeDueDate}`,
    html: emailShell('linear-gradient(135deg,#7f1d1d 0%,#b91c1c 100%)', header, body),
  };
}

export function feePaymentReceiptEmail(
  name: string,
  receiptNumber: string,
  amount: number,
  paymentMode: string,
  templateName: string,
  paymentDate: Date,
) {
  const safeName     = escapeHtml(name);
  const safeReceipt  = escapeHtml(receiptNumber);
  const safeTemplate = escapeHtml(templateName);
  const safeMode     = escapeHtml(paymentMode.replace('_', ' '));
  const amt          = `&#8377;${Number(amount).toLocaleString('en-IN')}`;
  const dateStr      = paymentDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  const header = `
    <p style="margin:0 0 8px;color:#a8d5b5;font-size:11px;letter-spacing:3px;text-transform:uppercase;font-weight:600;">WMCH Finance</p>
    <div style="font-size:40px;margin:0 0 8px;">&#10003;</div>
    <h1 style="margin:0 0 8px;color:#fff;font-size:24px;font-weight:700;">Payment Received</h1>
    <div style="display:inline-block;background:rgba(110,231,183,.2);border:1px solid #6ee7b7;border-radius:50px;padding:6px 18px;">
      <span style="color:#6ee7b7;font-size:13px;font-weight:600;">&#10003;&nbsp;Confirmed</span>
    </div>`;

  const body = `
    <p style="margin:0 0 16px;font-size:16px;color:#111827;">Dear <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 20px;font-size:14px;color:#6b7280;line-height:1.7;">
      Your fee payment has been received and recorded. Please find your receipt details below.
    </p>
    ${card(`
      <p style="margin:0 0 4px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;font-weight:600;text-align:center;">Receipt Number</p>
      <p style="margin:0;color:#1a3a2a;font-size:22px;font-weight:900;text-align:center;font-family:monospace;letter-spacing:2px;">${safeReceipt}</p>
    `)}
    ${card(`
      <p style="margin:0 0 14px;font-size:14px;font-weight:700;color:#1a3a2a;">Payment Details</p>
      <table width="100%" cellpadding="0" cellspacing="0">
        ${row('Fee Account', safeTemplate)}
        ${row('Amount Paid', `<strong style="color:#059669;">${amt}</strong>`)}
        ${row('Payment Mode', safeMode)}
        ${row('Date', dateStr)}
        ${row('Status', '<span style="color:#059669;">&#10003;&nbsp;Successful</span>')}
      </table>
    `, '#f0fdf4', '#6ee7b7')}
    <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;">
      For any discrepancies, contact accounts@wadeh.in with the receipt number above.
    </p>`;

  return {
    subject: `Fee Receipt ${safeReceipt} — WMCH`,
    html: emailShell('linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%)', header, body),
  };
}

