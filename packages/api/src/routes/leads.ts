import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';

const leads = new Hono();

// ---- POST /leads (public — lead capture from website) ----
const createLeadSchema = z.object({
  fullName: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email'),
  mobile: z.string().min(10, 'Mobile number must be at least 10 digits'),
  course: z.string().min(1, 'Course is required'),
  degreeType: z.string().optional(),
  source: z.string().optional(),
});

leads.post('/', async (c) => {
  const body = await c.req.json();
  const result = createLeadSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { fullName, email, mobile, course, degreeType, source } = result.data;

  const lead = await db.lead.create({
    data: {
      name: fullName,
      email,
      phone: mobile,
      program: course,
      degreeType,
      source: source ?? 'website',
      status: 'NEW',
    },
  });

  return c.json({ success: true, data: lead }, 201);
});

// ---- GET /leads (admin + moderator) ----
leads.get('/', requireAuth, requirePermission('leads:read'), async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const status = c.req.query('status');
  const search = c.req.query('search');

  const where: any = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { activities: true } } },
    }),
    db.lead.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /leads/:id ----
leads.get('/:id', requireAuth, requirePermission('leads:read'), async (c) => {
  const lead = await db.lead.findUnique({
    where: { id: c.req.param('id') },
    include: {
      activities: { orderBy: { createdAt: 'desc' } },
      applications: true,
    },
  });

  if (!lead) {
    return c.json({ success: false, error: 'Lead not found' }, 404);
  }

  return c.json({ success: true, data: lead });
});

// ---- PATCH /leads/:id ----
const leadUpdateSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'ADMITTED', 'REJECTED']).optional(),
  notes: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
});

leads.patch('/:id', requireAuth, requirePermission('leads:write'), async (c) => {
  const body = await c.req.json();
  const parsed = leadUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  const user = getUser(c);

  const lead = await db.lead.update({
    where: { id: c.req.param('id') },
    data: parsed.data,
  });

  // Log status change activity
  if (body.status) {
    await db.leadActivity.create({
      data: {
        leadId: lead.id,
        activityType: 'status_change',
        content: `Status changed to ${body.status}`,
        createdBy: user.userId,
      },
    });
  }

  return c.json({ success: true, data: lead });
});

// ---- DELETE /leads/:id ----
leads.delete('/:id', requireAuth, requirePermission('leads:delete'), async (c) => {
  await db.lead.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

// ---- POST /leads/:id/activities ----
leads.post('/:id/activities', requireAuth, requirePermission('leads:write'), async (c) => {
  const body = await c.req.json();
  const user = getUser(c);

  const activity = await db.leadActivity.create({
    data: {
      leadId: c.req.param('id'),
      activityType: body.activityType ?? 'note',
      content: body.content,
      createdBy: user.userId,
    },
  });

  return c.json({ success: true, data: activity }, 201);
});

export default leads;
