import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import authRoutes from './routes/auth';
import leadRoutes from './routes/leads';
import applicationRoutes from './routes/applications';
import publicRoutes from './routes/public';
import adminStudentRoutes from './routes/admin/students';
import adminFacultyRoutes from './routes/admin/faculty';
import adminNewsRoutes from './routes/admin/news';
import adminNoticeRoutes from './routes/admin/notices';
import adminDashboardRoutes from './routes/admin/dashboard';
import adminCouponRoutes from './routes/admin/coupons';
import adminPaymentRoutes from './routes/admin/payments';
import adminSettingsRoutes from './routes/admin/settings';
import adminUserRoutes from './routes/admin/users';
import studentFeeRoutes from './routes/student/fees';
import teacherDashboardRoutes from './routes/teacher/dashboard';
import teacherSubjectRoutes from './routes/teacher/subjects';
import teacherAttendanceRoutes from './routes/teacher/attendance';
import teacherExamRoutes from './routes/teacher/exams';
import teacherNoticeRoutes from './routes/teacher/notices';
import { rateLimit } from './middleware/rate-limit';

const app = new Hono();

// ---- Global Middleware ----

// Logging
app.use('*', logger());

// Security headers
app.use('*', secureHeaders());

const defaultOrigins = ['http://localhost:3001', 'http://localhost:4321'];

app.use('*', cors({
  origin: (origin) => {
    if (!origin) return defaultOrigins[0];
    const allowedOrigins = process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
      : defaultOrigins;
      
    if (allowedOrigins.includes(origin) || origin.endsWith('.netlify.app') || origin.startsWith('http://localhost:')) {
      return origin;
    }
    return allowedOrigins[0];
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
app.use('/applications/draft', rateLimit(60_000, 30));
app.use('/applications/upload', rateLimit(60_000, 30));
app.use('/applications/submit', rateLimit(60_000, 10));
app.use('/applications/validate-coupon', rateLimit(60_000, 20));
app.route('/applications', applicationRoutes);
app.route('/public', publicRoutes);
app.route('/admin/students', adminStudentRoutes);
app.route('/admin/faculty', adminFacultyRoutes);
app.route('/admin/dashboard', adminDashboardRoutes);
app.route('/admin/news', adminNewsRoutes);
app.route('/admin/notices', adminNoticeRoutes);
app.route('/admin/coupons', adminCouponRoutes);
app.route('/admin/payments', adminPaymentRoutes);
app.route('/admin/settings', adminSettingsRoutes);
app.route('/admin/users', adminUserRoutes);
app.route('/student/fees', studentFeeRoutes);

// Teacher routes
app.route('/teacher/dashboard', teacherDashboardRoutes);
app.route('/teacher/subjects', teacherSubjectRoutes);
app.route('/teacher/attendance', teacherAttendanceRoutes);
app.route('/teacher/exams', teacherExamRoutes);
app.route('/teacher/notices', teacherNoticeRoutes);


// ---- 404 Handler ----
app.notFound((c) => {
  return c.json({ success: false, error: 'Not Found' }, 404);
});

// ---- Error Handler ----
app.onError((err, c) => {
  // Log the error server-side for debugging (never send to client)
  console.error(`[${new Date().toISOString()}] Unhandled error:`, err.message);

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
