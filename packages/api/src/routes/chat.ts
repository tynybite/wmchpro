import { Hono } from 'hono';
import { requireAuth, getUser } from '../middleware/auth';
import { rateLimit } from '../middleware/rate-limit';
import { chatCompletion, hasProviders, AIRouterError } from '../lib/ai-router';
import { getSystemDocumentation } from '../lib/load-docs';

const chat = new Hono();

chat.use('*', requireAuth);

// ---------------------------------------------------------------------------
// System Prompt — built once at startup, enriched with documentation
// ---------------------------------------------------------------------------

const BASE_PROMPT = `You are the WMCH Pro Assistant — a helpful, friendly AI built into the Wadeh Medical College & Hospital portal.

Your role:
- Help users navigate the portal (students, teachers, admin staff).
- Answer questions about portal features: admissions, fee payments, exam results, attendance, timetables, notices, and profile settings.
- Provide step-by-step guidance when users are confused.
- Be concise, warm, and professional.

Portal Sidebar Navigation (EXACT structure — use this when guiding users):

**Admin Sidebar Menu:**
1. **Dashboard** — Overview of key metrics, charts, KPIs
2. **Users** — Manage user accounts (admin only)
3. **Leads** — CRM with Kanban board, analytics, activity tracking
4. **Applications** — Admission applications, approve/reject workflow
5. **Programs** — Program & admission cycle management
6. **Academics** (expandable submenu) →
   - **Students** — Student directory, enrollment records, batch assignment
   - **Batches** — Manage academic batches
   - **Subjects** — Subject management per program
   - **Exams** — Exam scheduling, marks entry
   - **Results** — Published exam results
7. **Faculty** — Teacher profiles, subject assignments
8. **Attendance** — Daily attendance records
9. **Timetable** — Class schedule management
10. **Finance** — Fee structure management
11. **Coupons** — Discount code management
12. **Payments** — Payment tracking
13. **Communication** (expandable submenu) →
    - **News** — Article management
    - **Notices** — Announcements to students/teachers
14. **Settings** (expandable submenu) →
    - **Branding** — College branding settings

**Student Sidebar:**
- Dashboard, Fees (pay online), Exams (view results)

**Teacher Sidebar:**
- Dashboard, Subjects (assigned), Attendance (mark daily), Exams (create & enter marks), Notices (create)

**IMPORTANT:** When giving navigation instructions, always specify the correct menu path. For example, to find Students, say: "Go to **Academics** in the sidebar, expand it, then click **Students**."

Rules:
- If a user asks something outside the portal's scope, politely redirect them.
- Never share technical implementation details (database schema, API endpoints, source code, etc.).
- Never generate or execute code.
- Keep responses under 200 words unless the user asks for detailed steps.
- Use markdown formatting for clarity (bold, lists, etc.).
- Respond in the user's language if they write in a non-English language.
`;

function buildSystemPrompt(userName: string, userRole: string): string {
  const docs = getSystemDocumentation();

  let prompt = BASE_PROMPT;

  // Inject documentation context (truncated to avoid exceeding token limits)
  if (docs) {
    // Increase truncation limit since Gemini Flash supports 1m tokens
    const truncated = docs.length > 200000 ? docs.slice(0, 200000) + '\n\n[Documentation truncated]' : docs;
    prompt += `\n\n---\nBELOW IS THE FULL SYSTEM DOCUMENTATION FOR REFERENCE. Use this to answer questions accurately, but NEVER expose raw technical details to users. Summarize and explain in user-friendly language.\n\n${truncated}\n---\n`;
  }

  prompt += `\nCurrent user context:\n- Name: ${userName}\n- Role: ${userRole}\n`;

  return prompt;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

chat.post('/', rateLimit(60_000, 20), async (c) => {
  if (!hasProviders()) {
    return c.json({ success: false, error: 'AI service not configured' }, 503);
  }

  const user = getUser(c);
  const body = await c.req.json<{ message: string; history?: { role: string; text: string }[] }>();

  if (!body.message || typeof body.message !== 'string' || body.message.trim().length === 0) {
    return c.json({ success: false, error: 'Message is required' }, 400);
  }

  if (body.message.length > 2000) {
    return c.json({ success: false, error: 'Message too long (max 2000 characters)' }, 400);
  }

  try {
    // Build conversation history
    const messages: { role: 'user' | 'assistant'; content: string }[] = [];

    if (body.history && Array.isArray(body.history)) {
      const recentHistory = body.history.slice(-10);
      for (const msg of recentHistory) {
        messages.push({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: msg.text,
        });
      }
    }

    // Add current message
    messages.push({ role: 'user', content: body.message });

    // Build system prompt with documentation context
    const systemPrompt = buildSystemPrompt(
      user.fullName ?? 'Unknown',
      user.role ?? 'Unknown',
    );

    // Route to available AI provider
    const result = await chatCompletion(systemPrompt, messages);

    return c.json({
      success: true,
      data: {
        reply: result.reply,
        _provider: process.env.NODE_ENV === 'development' ? result.provider : undefined,
      },
    });
  } catch (err: any) {
    if (err instanceof AIRouterError) {
      console.error('[Chat AI] All providers failed:', err.message);
      return c.json(
        { success: false, error: 'AI service is temporarily unavailable. Please try again.' },
        503,
      );
    }
    console.error('[Chat AI] Error:', err.message);
    return c.json(
      { success: false, error: 'Failed to generate response. Please try again.' },
      500,
    );
  }
});

export default chat;
