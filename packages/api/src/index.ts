import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { metricsRegistry, httpErrorsTotal } from './lib/metrics';
import { structuredLogger } from './middleware/structured-logger';
import { alertOnError } from './middleware/error-alerter';

import authRoutes from './routes/auth';
import leadRoutes from './routes/leads';
import applicationRoutes from './routes/applications';
import publicRoutes from './routes/public';
import noticesRoutes from './routes/notices';
import adminStudentRoutes from './routes/admin/students';
import profileSecurityRoutes from './routes/profile/security';
import adminFacultyRoutes from './routes/admin/faculty';
import adminNewsRoutes from './routes/admin/news';
import adminNoticeRoutes from './routes/admin/notices';
import adminDashboardRoutes from './routes/admin/dashboard';
import adminCouponsRoutes from './routes/admin/coupons';
import adminPaymentsRoutes from './routes/admin/payments';
import adminSettingsRoutes from './routes/admin/settings';
import adminUsersRoutes from './routes/admin/users';
import adminExamsRoutes from './routes/admin/exams';
import adminBatchesRoutes from './routes/admin/batches';
import adminSubjectsRoutes from './routes/admin/subjects';
import adminTimetableRoutes from './routes/admin/timetable';
import adminProgramsRoutes from './routes/admin/programs';

import adminFeeHeadsRoutes from './routes/admin/fee-heads';
import adminFeeTemplatesRoutes from './routes/admin/fee-templates';
import { adminFeeAssignmentsRoutes } from './routes/admin/fee-assignments';
import adminFacultySubjectsRoutes from './routes/admin/faculty-subjects';
import adminAttendanceRoutes from './routes/admin/attendance';
import chatRoutes from './routes/chat';
import { studentFeesRoutes } from './routes/student/fees';
import studentExamsRoutes from './routes/student/exams';
import teacherDashboardRoutes from './routes/teacher/dashboard';
import teacherSubjectsRoutes from './routes/teacher/subjects';
import teacherAttendanceRoutes from './routes/teacher/attendance';
import teacherExamsRoutes from './routes/teacher/exams';
import teacherNoticesRoutes from './routes/teacher/notices';
import teacherStudentsRoutes from './routes/teacher/students';
import teacherBatchesRoutes from './routes/teacher/batches';
import { adminConcessionsRoutes } from './routes/admin/concessions';
import { adminFinanceReportsRoutes } from './routes/admin/finance-reports';
import adminResultsRoutes from './routes/admin/results';
import adminGradeScalesRoutes from './routes/admin/grade-scales';
import adminExamSessionsRoutes from './routes/admin/exam-sessions';
import { rateLimit } from './middleware/rate-limit';

const app = new Hono();

// ---- Global Middleware ----

// Logging
app.use('*', structuredLogger());

// Security headers — cross-origin resource policy set to cross-origin
// because the portal (different origin) needs to load images from the API.
// CORS middleware already restricts which origins can access the API.
app.use('*', secureHeaders({
  crossOriginResourcePolicy: 'cross-origin',
}));

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
  : ['http://localhost:3001', 'http://localhost:4321'];

app.use('*', cors({
  origin: (origin) => {
    if (!origin) return corsOrigins[0] ?? '';
    if (
      corsOrigins.includes(origin) ||
      origin.endsWith('.netlify.app') ||
      origin.endsWith('.wadeh.in') ||
      origin === 'https://wadeh.in'
    ) {
      return origin;
    }
    return corsOrigins[0] ?? '';
  },
  credentials: true,
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
}));

// ---- Health Check ----
app.get('/', (c) => {
  return c.json({
    name: 'WMCH Pro API',
    version: '1.0.0',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

// ---- Prometheus Metrics ----
app.get('/metrics', async (c) => {
  const metrics = await metricsRegistry.metrics();
  return c.text(metrics, 200, { 'Content-Type': metricsRegistry.contentType });
});

// ---- Static File Serving (uploaded documents) ----
app.get('/uploads/*', async (c) => {
  const { createReadStream, existsSync } = await import('fs');
  const { resolve } = await import('path');
  const filePath = c.req.path.replace(/^\/uploads\//, '');
  const safePath = filePath.replace(/\.\./g, '').replace(/\/+/g, '/'); // prevent traversal
  const fullPath = resolve(process.cwd(), 'uploads', safePath);

  if (!fullPath.includes('/uploads/') || !existsSync(fullPath)) {
    return c.json({ error: 'File not found' }, 404);
  }

  const ext = fullPath.split('.').pop()?.toLowerCase() ?? '';
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf',
  };
  const contentType = mimeTypes[ext] ?? 'application/octet-stream';

  const stream = createReadStream(fullPath);
  return new Response(stream as any, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=3600',
    },
  });
});


// ---- Mount Routes ----
// Auth routes: rate-limited to prevent brute-force (10 req/min per IP)
app.use('/auth/login', rateLimit(60_000, 10));
app.use('/auth/refresh', rateLimit(60_000, 20));
app.use('/auth/exchange-code', rateLimit(60_000, 20));
app.route('/auth', authRoutes);

// Public lead capture: rate-limited to prevent spam (20 req/min)
app.use('/leads', rateLimit(60_000, 20));
app.route('/leads', leadRoutes);

// Application routes: rate-limited public endpoints (30 req/min)
app.use('/applications/send-email-otp', rateLimit(60_000, 5));
app.use('/applications/verify-email-otp', rateLimit(60_000, 10));
app.use('/applications/draft', rateLimit(60_000, 30));
app.use('/applications/upload', rateLimit(60_000, 30));
app.use('/applications/submit', rateLimit(60_000, 10));
app.use('/applications/validate-coupon', rateLimit(60_000, 20));
app.route('/applications', applicationRoutes);

// Public routes: rate-limited to mitigate abuse
app.use('/public/verify-student', rateLimit(60_000, 5));   // Brute-force protection
app.use('/public/*', rateLimit(60_000, 60));                // General DDoS mitigation
app.route('/public', publicRoutes);
app.route('/notices', noticesRoutes);
app.route('/profile/security', profileSecurityRoutes);
app.route('/admin/students', adminStudentRoutes);
app.route('/admin/faculty', adminFacultyRoutes);
app.route('/admin/dashboard', adminDashboardRoutes);
app.route('/admin/news', adminNewsRoutes);
app.route('/admin/notices', adminNoticeRoutes);
app.route('/admin/coupons', adminCouponsRoutes);
app.route('/admin/payments', adminPaymentsRoutes);
app.route('/admin/settings', adminSettingsRoutes);
app.route('/admin/users', adminUsersRoutes);
app.route('/admin/exams', adminExamsRoutes);
app.route('/admin/batches', adminBatchesRoutes);
app.route('/admin/subjects', adminSubjectsRoutes);
app.route('/admin/timetable', adminTimetableRoutes);
app.route('/admin/programs', adminProgramsRoutes);

app.route('/admin/finance/fee-heads', adminFeeHeadsRoutes);
app.route('/admin/finance/fee-templates', adminFeeTemplatesRoutes);
app.route('/admin/finance/fee-assignments', adminFeeAssignmentsRoutes);
app.route('/admin/finance/concessions', adminConcessionsRoutes);
app.route('/admin/finance/reports', adminFinanceReportsRoutes);
app.route('/admin/faculty-subjects', adminFacultySubjectsRoutes);
app.route('/admin/attendance', adminAttendanceRoutes);
app.route('/admin/results', adminResultsRoutes);
app.route('/admin/grade-scales', adminGradeScalesRoutes);
app.route('/admin/exam-sessions', adminExamSessionsRoutes);
app.route('/student/fees', studentFeesRoutes);
app.route('/student/exams', studentExamsRoutes);

// Teacher routes
app.route('/teacher/dashboard', teacherDashboardRoutes);
app.route('/teacher/subjects', teacherSubjectsRoutes);
app.route('/teacher/attendance', teacherAttendanceRoutes);
app.route('/teacher/exams', teacherExamsRoutes);
app.route('/teacher/notices', teacherNoticesRoutes);
app.route('/teacher/students', teacherStudentsRoutes);
app.route('/teacher/batches', teacherBatchesRoutes);

// AI Chat: rate-limited to prevent cost abuse (10 req/min)
app.use('/chat', rateLimit(60_000, 10));
app.route('/chat', chatRoutes);


// ---- 404 Handler ----
app.notFound((c) => {
  return c.json({ success: false, error: 'Not Found' }, 404);
});

// ---- Error Handler ----
app.onError((err, c) => {
  const method = c.req.method;
  const path = c.req.path;

  // Record metric
  httpErrorsTotal.inc({ method, path });

  // Log locally
  console.error(`[${new Date().toISOString()}] 🔴 Unhandled error in ${method} ${path}:`, err.message);

  // Send admin email if configured (rate-limited)
  // Send admin email if configured (rate-limited)
  // Safely extract userId without strict typing since global errors can happen anywhere
  const user = (c.get as any)('user');
  const userId = user?.userId;
  const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip');
  
  // Non-blocking catch
  void alertOnError(method, path, err, { userId, ip });

  return c.json(
    {
      success: false,
      error: 'Internal Server Error',
    },
    500,
  );
});

// ---- Start Server ----
const port = Number(process.env.PORT ?? 3000);

serve({
  fetch: app.fetch,
  port,
}, (info) => {
  console.log(`🚀 WMCH Pro API running on http://localhost:${info.port}`);
});

export default app;
