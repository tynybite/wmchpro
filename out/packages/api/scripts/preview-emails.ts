#!/usr/bin/env node
/**
 * Email Preview Script
 * Usage:
 *   npm run preview:emails                          # Generate HTML + open in browser
 *   npm run preview:emails -- --send me@example.com # Also send all via SMTP
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import 'dotenv/config';

import {
  applicationConfirmationEmail,
  admissionApprovalEmail,
  admissionRejectionEmail,
  resultPublishedEmail,
  adminWelcomeEmail,
  passwordResetEmail,
} from '../src/services/email.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Inline OTP templates ───────────────────────────────────────────────────
function otpTemplate(otp: string, context: 'login' | 'app') {
  const title = context === 'login' ? 'Login Verification Code' : 'Email Verification Code';
  const body  = context === 'login'
    ? 'Use this code to complete your login to the WMCH Portal.'
    : 'Use this code to verify your email and continue your application.';
  return {
    subject: `Your ${title} — WMCH`,
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:40px 16px;">
<tr><td align="center"><table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
  <tr><td style="background:linear-gradient(135deg,#1a3a2a 0%,#2d6a4f 100%);border-radius:16px 16px 0 0;padding:32px 48px;text-align:center;">
    <p style="margin:0 0 6px;color:#a8d5b5;font-size:12px;letter-spacing:3px;text-transform:uppercase;">WMCH</p>
    <h1 style="margin:0;color:#fff;font-size:24px;font-weight:700;">${title}</h1>
  </td></tr>
  <tr><td style="background:#fff;padding:40px 48px;text-align:center;">
    <p style="margin:0 0 24px;color:#374151;font-size:15px;">${body}</p>
    <div style="background:#f0fdf4;border:2px dashed #86efac;border-radius:12px;padding:24px;margin:0 auto 24px;max-width:200px;">
      <p style="margin:0 0 4px;color:#94a3b8;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Your Code</p>
      <p style="margin:0;color:#1a3a2a;font-size:36px;font-weight:900;letter-spacing:8px;font-family:'Courier New',monospace;">${otp}</p>
    </div>
    <p style="margin:0;color:#9ca3af;font-size:13px;">Expires in <strong>5 minutes</strong>. Do not share it with anyone.</p>
  </td></tr>
  <tr><td style="background:#1a3a2a;border-radius:0 0 16px 16px;padding:20px 48px;text-align:center;">
    <p style="margin:0;color:#6b9e7e;font-size:12px;">Wadeh Medical College &amp; Hospital · admissions@wadeh.in</p>
  </td></tr>
</table></td></tr></table>
</body></html>`,
  };
}

// ─── Test fixture data ──────────────────────────────────────────────────────
const FAKE_APP_ID = 'bd599906-a195-4215-ac7d-f1ec5a259150';
const FAKE_NAME   = 'Snehashis Mukherjee';
const FAKE_EMAIL  = 'snehashis@example.com';
const FAKE_ROLL   = 'WMCH-2026-0042';
const FAKE_PASS   = 'Temp@2026!';
const FAKE_OTP    = '847291';

const templates = [
  { id: '1-application-received',  label: 'Application Received',          ...applicationConfirmationEmail(FAKE_NAME, FAKE_APP_ID, { paymentId: 'pay_QZ8x3kALmnop9R', feeAmount: 500, method: 'card', network: 'Visa', last4: '4242' }) },
  { id: '2-admission-approved',    label: 'Admission Approved',            ...admissionApprovalEmail(FAKE_NAME, FAKE_ROLL, FAKE_EMAIL, FAKE_PASS) },
  { id: '3-admission-rejected',    label: 'Admission Rejected',            ...admissionRejectionEmail(FAKE_NAME) },
  { id: '4-result-published',      label: 'Result Published',              ...resultPublishedEmail(FAKE_NAME, 'MBBS 1st Year — Nov 2025') },
  { id: '5-admin-welcome',         label: 'Admin Account Setup',           ...adminWelcomeEmail(FAKE_NAME, FAKE_PASS) },
  { id: '6-password-reset',        label: 'Password Reset',                ...passwordResetEmail(FAKE_NAME, FAKE_PASS) },
  { id: '7-login-otp',             label: 'Login 2FA OTP',                 ...otpTemplate(FAKE_OTP, 'login') },
  { id: '8-application-otp',       label: 'Application Email OTP',         ...otpTemplate(FAKE_OTP, 'app') },
];

// ─── Output directory ────────────────────────────────────────────────────────
const OUT_DIR = path.join(__dirname, 'email-previews');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ─── Build preview shell (navbar + iframe) ───────────────────────────────────
function buildPreview(label: string, subject: string, html: string, idx: number) {
  const total = templates.length;
  const prev  = idx > 0         ? `${String(idx).padStart(2,'0')}-${templates[idx-1].id}.html`   : null;
  const next  = idx < total - 1 ? `${String(idx+2).padStart(2,'0')}-${templates[idx+1].id}.html` : null;
  const safe  = html.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/\n/g,' ');

  return `<!DOCTYPE html><html>
<head><meta charset="UTF-8"><title>[Preview] ${label}</title>
<style>
  *{box-sizing:border-box}body{margin:0;background:#0f172a;font-family:'Segoe UI',sans-serif}
  .bar{position:fixed;top:0;left:0;right:0;z-index:99;background:#1e293b;border-bottom:1px solid #334155;
       padding:10px 20px;display:flex;align-items:center;gap:12px}
  .badge{background:#2d6a4f;color:#a8d5b5;padding:3px 12px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap}
  .info{flex:1;min-width:0}.name{color:#f1f5f9;font-size:14px;font-weight:600}
  .subj{color:#94a3b8;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ct{color:#475569;font-size:12px;white-space:nowrap}
  .nav a{color:#94a3b8;text-decoration:none;padding:5px 12px;border:1px solid #334155;border-radius:7px;
         font-size:12px;margin-left:4px;transition:all .15s}
  .nav a:hover{background:#334155;color:#f1f5f9}.nav a.off{opacity:.3;pointer-events:none}
  iframe{position:fixed;top:52px;left:0;right:0;bottom:0;width:100%;height:calc(100vh - 52px);border:none;background:#fff}
</style></head>
<body>
<div class="bar">
  <span class="badge">📧 Email Preview</span>
  <div class="info"><div class="name">${label}</div><div class="subj">Subject: ${subject}</div></div>
  <span class="ct">${idx+1} / ${total}</span>
  <div class="nav">
    <a href="${prev}" class="${prev?'':'off'}">&#8592; Prev</a>
    <a href="${next}" class="${next?'':'off'}">Next &#8594;</a>
  </div>
</div>
<iframe srcdoc="${safe}"></iframe>
</body></html>`;
}

// ─── Write files ─────────────────────────────────────────────────────────────
console.log('\n📧  Generating email previews...\n');
let firstFile = '';

templates.forEach((t, i) => {
  const filename = `${String(i+1).padStart(2,'0')}-${t.id}.html`;
  const filepath = path.join(OUT_DIR, filename);
  fs.writeFileSync(filepath, buildPreview(t.label, t.subject, t.html, i), 'utf-8');
  if (i === 0) firstFile = filepath;
  console.log(`  ✅  ${filename}  —  ${t.label}`);
});

console.log(`\n📁  Saved to: ${OUT_DIR}\n`);

// Open first file in browser
const opener = process.platform === 'darwin' ? `open "${firstFile}"`
             : process.platform === 'win32'  ? `start "" "${firstFile}"`
             : `xdg-open "${firstFile}"`;
try {
  execSync(opener);
  console.log('🌐  Opened in browser. Use Prev / Next to navigate.\n');
} catch {
  console.log(`🌐  Open in browser: ${firstFile}\n`);
}

// ─── Optional: send all via SMTP ─────────────────────────────────────────────
async function sendAll(recipient: string) {
  const nodemailer = (await import('nodemailer')).default;
  const transport  = nodemailer.createTransport({
    host:   process.env.SMTP_HOST   ?? 'smtp-relay.brevo.com',
    port:   Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth:   { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  console.log(`\n📬  Sending ${templates.length} test emails to ${recipient}...\n`);
  for (const t of templates) {
    try {
      await transport.sendMail({
        from:    `"WMCH Email Preview" <${process.env.SMTP_FROM ?? 'no-reply@wadeh.in'}>`,
        to:      recipient,
        subject: `[TEST] ${t.subject}`,
        html:    t.html,
      });
      console.log(`  ✅  ${t.label}`);
    } catch (e: any) {
      console.error(`  ❌  ${t.label}: ${e.message}`);
    }
  }
  console.log('\n✅  Done.\n');
}

const si = process.argv.indexOf('--send');
if (si !== -1) {
  const addr = process.argv[si + 1];
  if (!addr?.includes('@')) { console.error('❌  Usage: --send you@example.com'); process.exit(1); }
  await sendAll(addr);
}
