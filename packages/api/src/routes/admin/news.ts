import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminNews = new Hono();
adminNews.use('*', requireAuth, requirePermission('news:write'));

// ---- GET /admin/news ----
adminNews.get('/', async (c) => {
  const data = await db.news.findMany({ orderBy: { createdAt: 'desc' } });
  return c.json({ success: true, data });
});

// ---- POST /admin/news ----
const createNewsSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  excerpt: z.string().optional(),
  imageUrl: z.string().optional(),
  tags: z.array(z.string()).default([]),
});

adminNews.post('/', async (c) => {
  const body = await c.req.json();
  const result = createNewsSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const data = result.data;
  const slug = data.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  const news = await db.news.create({
    data: { ...data, slug, tags: data.tags },
  });

  return c.json({ success: true, data: news }, 201);
});

// ---- DELETE /admin/news/:id ----
adminNews.delete('/:id', async (c) => {
  await db.news.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

export default adminNews;
