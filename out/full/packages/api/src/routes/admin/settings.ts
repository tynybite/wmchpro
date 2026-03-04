import { Hono } from 'hono';
import { db } from '../../lib/db';
import { cacheInvalidate } from '../../lib/cache';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminSettings = new Hono();
adminSettings.use('*', requireAuth, requirePermission('settings:read'));

// ---- GET /admin/settings ----
adminSettings.get('/', async (c) => {
  const settings = await db.appSetting.findMany();
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  return c.json({ success: true, data: map });
});

// ---- GET /admin/settings/:key ----
adminSettings.get('/:key', async (c) => {
  const setting = await db.appSetting.findUnique({ where: { key: c.req.param('key') } });
  if (!setting) return c.json({ success: false, error: 'Setting not found' }, 404);
  return c.json({ success: true, data: setting });
});

// ---- PUT /admin/settings/:key ----
adminSettings.put('/:key', requirePermission('settings:write'), async (c) => {
  const { value } = await c.req.json();
  const setting = await db.appSetting.upsert({
    where: { key: c.req.param('key') },
    update: { value },
    create: { key: c.req.param('key')!, value },
  });
  await cacheInvalidate('public:settings');
  return c.json({ success: true, data: setting });
});

export default adminSettings;
