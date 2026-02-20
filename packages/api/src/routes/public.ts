import { Hono } from 'hono';
import { db } from '../lib/db';

const publicApi = new Hono();

// ---- GET /public/programs ----
publicApi.get('/programs', async (c) => {
  const programs = await db.program.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });
  return c.json({ success: true, data: programs });
});

// ---- GET /public/programs/:id ----
publicApi.get('/programs/:id', async (c) => {
  const program = await db.program.findUnique({ where: { id: c.req.param('id') } });
  if (!program) return c.json({ success: false, error: 'Program not found' }, 404);
  return c.json({ success: true, data: program });
});

// ---- GET /public/news ----
publicApi.get('/news', async (c) => {
  const limit = Number(c.req.query('limit') ?? 10);
  const news = await db.news.findMany({
    where: { isActive: true },
    orderBy: { publishedAt: 'desc' },
    take: limit,
  });
  return c.json({ success: true, data: news });
});

// ---- GET /public/news/:slug ----
publicApi.get('/news/:slug', async (c) => {
  const article = await db.news.findUnique({ where: { slug: c.req.param('slug') } });
  if (!article) return c.json({ success: false, error: 'Article not found' }, 404);
  return c.json({ success: true, data: article });
});

// ---- GET /public/events ----
publicApi.get('/events', async (c) => {
  const events = await db.event.findMany({
    where: { isActive: true, date: { gte: new Date() } },
    orderBy: { date: 'asc' },
  });
  return c.json({ success: true, data: events });
});

// ---- GET /public/faculty ----
publicApi.get('/faculty', async (c) => {
  const faculty = await db.faculty.findMany({
    where: { isActive: true },
    include: { profile: { select: { fullName: true, avatarUrl: true } } },
    orderBy: { createdAt: 'asc' },
  });
  return c.json({ success: true, data: faculty });
});

// ---- GET /public/faculty/:slug ----
publicApi.get('/faculty/:slug', async (c) => {
  const faculty = await db.faculty.findUnique({
    where: { slug: c.req.param('slug') },
    include: { profile: { select: { fullName: true, avatarUrl: true, phone: true } } },
  });
  if (!faculty) return c.json({ success: false, error: 'Faculty not found' }, 404);
  return c.json({ success: true, data: faculty });
});

// ---- GET /public/settings ----
publicApi.get('/settings', async (c) => {
  const keys = ['college_name', 'college_short_name', 'tagline', 'admission_open', 'admission_year', 'admission_deadline', 'phone', 'email', 'address'];
  const settings = await db.appSetting.findMany({
    where: { key: { in: keys } },
  });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  return c.json({ success: true, data: map });
});

// ---- GET /public/notices ----
publicApi.get('/notices', async (c) => {
  const notices = await db.notice.findMany({
    where: { isActive: true },
    orderBy: { publishedAt: 'desc' },
    take: 10,
  });
  return c.json({ success: true, data: notices });
});

export default publicApi;
