import { Hono } from 'hono';
import { db } from '../lib/db';
import { cacheGet, cacheSet } from '../lib/cache';

const publicApi = new Hono();

// ---- GET /public/programs ----
publicApi.get('/programs', async (c) => {
  const cached = await cacheGet('public:programs');
  if (cached) return c.json({ success: true, data: cached });

  const programs = await db.program.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
  });
  await cacheSet('public:programs', programs, 600);
  return c.json({ success: true, data: programs });
});

// ---- GET /public/programs/:id ----
publicApi.get('/programs/:id', async (c) => {
  const program = await db.program.findUnique({ where: { id: c.req.param('id') } });
  if (!program) return c.json({ success: false, error: 'Program not found' }, 404);
  return c.json({ success: true, data: program });
});

// ---- GET /public/programs-open ----
publicApi.get('/programs-open', async (c) => {
  // We don't heavily cache this because open/close status can change instantly
  const programs = await db.program.findMany({
    where: { 
      isActive: true,
      admissionCycles: {
        some: {
          isOpen: true
        }
      }
    },
    include: {
      admissionCycles: {
        where: { isOpen: true },
        orderBy: { year: 'desc' },
        take: 1
      }
    },
    orderBy: { name: 'asc' },
  });
  return c.json({ success: true, data: programs });
});

// ---- GET /public/news ----
publicApi.get('/news', async (c) => {
  const limit = Number(c.req.query('limit') ?? 10);
  const cacheKey = `public:news:${limit}`;
  const cached = await cacheGet(cacheKey);
  if (cached) return c.json({ success: true, data: cached });

  const news = await db.news.findMany({
    where: { isActive: true },
    orderBy: { publishedAt: 'desc' },
    take: limit,
  });
  await cacheSet(cacheKey, news, 300);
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
  const cached = await cacheGet('public:events');
  if (cached) return c.json({ success: true, data: cached });

  const events = await db.event.findMany({
    where: { isActive: true, date: { gte: new Date() } },
    orderBy: { date: 'asc' },
  });
  await cacheSet('public:events', events, 600);
  return c.json({ success: true, data: events });
});

// ---- GET /public/faculty ----
publicApi.get('/faculty', async (c) => {
  const cached = await cacheGet('public:faculty');
  if (cached) return c.json({ success: true, data: cached });

  const faculty = await db.faculty.findMany({
    where: { isActive: true },
    include: { profile: { select: { fullName: true, avatarUrl: true } } },
    orderBy: { createdAt: 'asc' },
  });
  await cacheSet('public:faculty', faculty, 600);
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
  const cached = await cacheGet('public:settings');
  if (cached) return c.json({ success: true, data: cached });

  const keys = ['college_name', 'college_short_name', 'tagline', 'admission_open', 'admission_year', 'admission_deadline', 'phone', 'email', 'address', 'enable_chatbot'];
  const settings = await db.appSetting.findMany({
    where: { key: { in: keys } },
  });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  await cacheSet('public:settings', map, 300);
  return c.json({ success: true, data: map });
});

// ---- GET /public/notices ----
publicApi.get('/notices', async (c) => {
  const cached = await cacheGet('public:notices');
  if (cached) return c.json({ success: true, data: cached });

  const notices = await db.notice.findMany({
    where: { isActive: true },
    orderBy: { publishedAt: 'desc' },
    take: 10,
  });
  await cacheSet('public:notices', notices, 300);
  return c.json({ success: true, data: notices });
});

// ---- POST /public/verify-student ----
publicApi.post('/verify-student', async (c) => {
  try {
    const body = await c.req.json();
    const rollNumber = typeof body.rollNumber === 'string' ? body.rollNumber.trim() : '';
    const dob = typeof body.dob === 'string' ? body.dob.trim() : '';

    if (!rollNumber || !dob) {
      return c.json({ success: false, error: 'Roll number and Date of Birth are required' }, 400);
    }

    const student = await db.student.findFirst({
      where: { rollNumber },
      include: {
        profile: true,
        batch: { include: { program: true } },
        application: { select: { stepData: true, documents: true } },
      }
    });

    if (!student) {
      return c.json({ success: false, error: 'Student not found with the provided roll number' }, 404);
    }

    // Verify DOB — check profile first, fall back to application stepData
    let profileDob = student.profile.dateOfBirth;
    const backfillData: Record<string, any> = {};

    if (!profileDob && student.application?.stepData) {
      const appStepData = student.application.stepData as Record<string, any>;
      const personalDob = appStepData.personalInfo?.dob;
      if (personalDob) {
        profileDob = new Date(personalDob);
        backfillData.dateOfBirth = profileDob;
      }
    }

    // Backfill avatarUrl from application documents if missing
    let avatarUrl = student.profile.avatarUrl;
    if (!avatarUrl && student.application?.documents) {
      const docs = Array.isArray(student.application.documents) ? (student.application.documents as any[]) : [];
      const photoDoc = docs.find((d: any) => {
        const fn = (d.fieldName || '').toLowerCase();
        return fn === 'passport size photo' || fn === 'passport_size_photo' || fn === 'photo';
      });
      if (photoDoc?.url) {
        avatarUrl = photoDoc.url;
        backfillData.avatarUrl = avatarUrl;
      }
    }

    // Persist any backfilled data
    if (Object.keys(backfillData).length > 0) {
      try {
        await db.profile.update({
          where: { id: student.profile.id },
          data: backfillData,
        });
      } catch (e) {
        console.warn('[verify-student] Failed to backfill profile:', e);
      }
    }

    if (!profileDob) {
      return c.json({ success: false, error: 'Student date of birth is not recorded' }, 400);
    }

    const profileDobString = profileDob.toISOString().split('T')[0];
    const requestedDobString = new Date(dob).toISOString().split('T')[0];

    if (profileDobString !== requestedDobString) {
      return c.json({ success: false, error: 'Verification failed. Incorrect details.' }, 400);
    }

    // Verification successful, return public details
    return c.json({
      success: true,
      data: {
        name: student.profile.fullName,
        avatarUrl,
        rollNumber: student.rollNumber,
        enrollmentNumber: student.enrollmentNumber,
        program: student.batch?.program?.name,
        batch: student.batch?.name,
        status: student.status,
        admissionDate: student.admissionDate,
      }
    });
  } catch (error) {
    console.error('[verify-student] Error:', error);
    return c.json({ success: false, error: 'Internal server error while verifying student' }, 500);
  }
});

export default publicApi;
