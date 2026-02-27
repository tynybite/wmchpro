# AI Portal Integration & Security Audit Plan

## 1. Vulnerability Scanner Results

We ran the `security_scan.py` over your `wmchpro` codebase.

### Key Findings

- **High Risk (Dependencies):** The scanner flagged `jsonwebtoken` (`9.0.2` has known issues, should update), `axios` (v1.x has DoS vulnerabilities in older patches/minors), and `express` (ensure up-to-date versions).
- **Code Patterns:** Found 4 instances of XSS risks. E.g., `dangerouslySetInnerHTML` in `RichTextDisplay.tsx` and `document.write` in `ApplicationDetail.tsx`.
- **Config:** Missing strong security headers (CSP, HSTS).

_Action:_ We will update the vulnerable packages and sanitize the inputs where `innerHTML` is used as part of the orchestration rollout.

---

## 2. Portal AI Implementation Plan

**Objective:** Implement an AI assistant in the Admin/Student portal where users can ask questions about the app usage, policies, or navigation.

### Architecture Choice: Retrieval-Augmented Generation (RAG)

To make the AI answer questions specifically about _this app's usage_, we cannot rely on the LLM's general knowledge. We need to feed it your app's documentation.

### Components Needed:

1. **Frontend (Portal App):**
   - A sticky Chatbot Widget (e.g., using `ai` (Vercel AI SDK) and TailwindCSS) in the bottom-right corner of the portal.
   - It will maintain a chat history session.
2. **Backend (API Layer):**
   - A new `/api/admin/ai/chat` endpoint to handle the streaming requests.
3. **Knowledge Base (Vector Database):**
   - We need to store your app's FAQs and usage documents. Since your stack uses PostgreSQL, we can enable the `pgvector` extension, or use a separate service like Supabase or Pinecone.

### Implementation Steps (Phase 2)

1. Set up Vercel AI SDK in the frontend for smooth streaming responses.
2. Build the Chatbot UI component (collapsible window).
3. Create the backend endpoint to call an LLM (e.g., OpenAI `gpt-4o-mini` or Anthropic `claude-3-haiku` via your preferred API key).
4. (Optional but recommended) Map out a basic system prompt that explains the portal's features to the AI so it can guide users accurately.

---

## User Review Required

Do you approve this plan? (Y/N)

- **Y**: We will proceed to Phase 2 (Implementation). Specialized agents (`frontend-specialist`, `backend-specialist`, `security-auditor`) will run in parallel to execute the AI UI and fix the security issues.
- **N**: Let me know if you want to change the AI tech stack (e.g., specific LLM provider) or focus solely on security first.
