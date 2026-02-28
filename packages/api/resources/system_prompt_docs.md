# WMCH Pro — Complete System Documentation

> **Wadeh Medical College & Hospital — College Management System**
> Last Updated: 2026-02-27 | Version: 1.0.0

## AI-Friendly Documentation Summary (LLMs.txt style)

This document serves as the absolute single source of truth for the **WMCH Pro** codebase. It is designed to provide full context to AI conversational agents.

- **Root**: Monorepo managed by Turborepo (`apps/landing`, `apps/portal`, `packages/api`, `packages/ui`, `packages/types`, `packages/data`).
- **Landing (Astro 5 + React)**: Public website (`wadeh.in`). Port 4321.
- **Portal (Next.js 15)**: Role-based dashboard (`portal.wadeh.in`). Port 3001. Roles: ADMIN, MODERATOR, TEACHER, STUDENT.
- **API (Hono + Prisma)**: Node.js backend (`api.wadeh.in`). Port 3000. Uses MySQL and Redis.
- **Key Flow**: Visitors -> `Lead` -> `Application` (multi-step, payment via Razorpay) -> Admin Approves -> `Student` + `User` + `Profile` auto-created.
- **Authentication**: JWT access (1hr) + refresh (7d), role-based middleware. Supports App 2FA and Email OTP.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture & Monorepo Structure](#2-architecture--monorepo-structure)
3. [Technology Stack](#3-technology-stack)
4. [Apps — Landing Website](#4-apps--landing-website)
5. [Apps — Portal (Admin/Student/Teacher)](#5-apps--portal)
6. [Packages — API Backend](#6-packages--api-backend)
7. [Database Schema & Models](#7-database-schema--models)
8. [API Route Reference](#8-api-route-reference)
9. [Authentication & Security](#9-authentication--security)
10. [Role-Based Access Control (RBAC)](#10-role-based-access-control)
11. [Middleware Layer](#11-middleware-layer)
12. [Services — Email & SMS](#12-services--email--sms)
13. [Shared Packages — Types, Data, UI](#13-shared-packages)
14. [Deployment & Infrastructure](#14-deployment--infrastructure)
15. [Environment Variables](#15-environment-variables)
16. [Portal Pages & Components](#16-portal-pages--components)
17. [Landing Pages & Components](#17-landing-pages--components)
18. [AI Chatbot Integration](#18-ai-chatbot-integration)
19. [Payment Integration](#19-payment-integration)
20. [File Upload System](#20-file-upload-system)
21. [Academic Modules](#21-academic-modules)
22. [Programs & Courses Data](#22-programs--courses-data)

---

## 1. Project Overview

**WMCH Pro** is a full-stack college management system built for **Wadeh Medical College & Hospital**. It handles the entire student lifecycle — from lead capture and admission applications to enrollment, attendance tracking, exam management, fee payments, and faculty coordination.

### What the System Does

- **Public-facing landing website** at `wadeh.in` — showcases programs, captures leads, handles applications, student verification
- **Admin/Student/Teacher portal** at `portal.wadeh.in` — full management dashboard with role-based access
- **REST API backend** at `api.wadeh.in` — Hono-based Node.js server with MySQL database
- **AI-powered chatbot** in the portal — Google Gemini-based assistant for portal navigation help

### Domain & URLs

| Service          | Production URL            | Local Dev URL           | Port |
| ---------------- | ------------------------- | ----------------------- | ---- |
| Landing Website  | `https://wadeh.in`        | `http://localhost:4321` | 4321 |
| Portal (Next.js) | `https://portal.wadeh.in` | `http://localhost:3001` | 3001 |
| API Server       | `https://api.wadeh.in`    | `http://localhost:3000` | 3000 |

### Key Business Entities

| Entity            | Purpose                                                       |
| ----------------- | ------------------------------------------------------------- |
| **Lead**          | Prospective student who filled inquiry form                   |
| **Application**   | Formal admission application (multi-step wizard with payment) |
| **Student**       | Enrolled student with roll number and batch                   |
| **Faculty**       | Teacher with department, subjects, and qualifications         |
| **Program**       | Academic program (BEMS, MD, PhD, DEMS, CEMS)                  |
| **Batch**         | Group of students (e.g., 26BEMS = 2026 BEMS intake)           |
| **Subject**       | Academic subject linked to a program and semester             |
| **Exam**          | Assessment with type (Internal/External/Practical)            |
| **Attendance**    | Daily attendance records per student per subject              |
| **Fee Structure** | Annual fee breakdown per program                              |
| **Payment**       | Razorpay-processed payment record                             |
| **Coupon**        | Discount code for application fees                            |
| **Notice**        | Announcements targeted by role                                |
| **News**          | Public news articles with slugs                               |
| **Event**         | Calendar events                                               |
| **Timetable**     | Class schedule entries                                        |

---

## 2. Architecture & Monorepo Structure

The project uses a **Turborepo monorepo** with npm workspaces.

```
wmchpro/
├── apps/
│   ├── landing/          # Astro 5 + React — public website
│   └── portal/           # Next.js 15 — admin/student/teacher dashboard
├── packages/
│   ├── api/              # Hono + Prisma — REST API server
│   ├── data/             # Static data (courses, FAQs, testimonials)
│   ├── types/            # Shared TypeScript types & RBAC definitions
│   └── ui/               # Shared UI components (shadcn-based)
├── turbo.json            # Turborepo pipeline config
├── package.json          # Root workspace config
├── tsconfig.base.json    # Shared TypeScript config
├── .env                  # Environment variables (root)
├── .env.example          # Environment template
└── .github/              # CI/CD workflows
```

### Turborepo Pipeline

```json
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**"] },
    "dev": { "cache": false, "persistent": true },
    "lint": { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] }
  }
}
```

### Workspace Scripts

| Command                 | Description                                 |
| ----------------------- | ------------------------------------------- |
| `npm run dev`           | Start all services (landing + portal + API) |
| `npm run dev:landing`   | Start landing site only                     |
| `npm run dev:portal`    | Start portal only                           |
| `npm run dev:api`       | Start API server only                       |
| `npm run build`         | Build all packages                          |
| `npm run build:landing` | Build landing for production                |
| `npm run build:portal`  | Build portal for production                 |
| `npm run build:api`     | Build API for production                    |

---

## 3. Technology Stack

### Frontend — Landing Website (`apps/landing`)

| Technology        | Version | Purpose                                        |
| ----------------- | ------- | ---------------------------------------------- |
| **Astro**         | 5.3.0   | Static site generator with island architecture |
| **React**         | 19.0.0  | Interactive islands (forms, wizards)           |
| **Tailwind CSS**  | 4.0.6   | Utility-first CSS framework                    |
| **Framer Motion** | 12.4.7  | Animations                                     |
| **Lucide React**  | 0.475.0 | Icon library                                   |
| **Sonner**        | 2.0.7   | Toast notifications                            |
| **Zod**           | 3.25.76 | Form validation                                |
| **jsPDF**         | 4.2.0   | PDF generation                                 |

### Frontend — Portal (`apps/portal`)

| Technology              | Version | Purpose                            |
| ----------------------- | ------- | ---------------------------------- |
| **Next.js**             | 15.2.0  | React framework (App Router)       |
| **React**               | 19.0.0  | UI library                         |
| **Tailwind CSS**        | 4.0.6   | Styling                            |
| **Recharts**            | 3.7.0   | Dashboard charts                   |
| **React Hook Form**     | 7.71.1  | Form management                    |
| **Framer Motion**       | 12.4.7  | Animations                         |
| **jose**                | 6.1.3   | JWT verification (Edge-compatible) |
| **next-themes**         | 0.4.6   | Dark/light mode                    |
| **TinyMCE**             | 6.3.0   | Rich text editor                   |
| **html2canvas + jsPDF** | —       | PDF export                         |
| **qrcode.react**        | 4.2.0   | QR code generation                 |

### Backend — API (`packages/api`)

| Technology                | Version | Purpose                               |
| ------------------------- | ------- | ------------------------------------- |
| **Hono**                  | 4.7.4   | Lightweight web framework             |
| **@hono/node-server**     | 1.13.7  | Node.js adapter for Hono              |
| **Prisma**                | 5.22.0  | ORM for MySQL                         |
| **MySQL**                 | —       | Primary relational database           |
| **ioredis**               | 5.9.3   | Redis client (caching, rate limiting) |
| **jsonwebtoken**          | 9.0.2   | JWT signing/verification              |
| **bcryptjs**              | 2.4.3   | Password hashing                      |
| **nodemailer**            | 6.9.16  | Email sending via SMTP                |
| **otplib**                | 13.3.0  | TOTP 2FA (authenticator apps)         |
| **qrcode**                | 1.5.4   | QR code for 2FA setup                 |
| **zod**                   | 3.25.76 | Request validation                    |
| **@google/generative-ai** | 0.24.1  | Gemini AI chatbot                     |

### Infrastructure

| Technology         | Purpose                                   |
| ------------------ | ----------------------------------------- |
| **Docker**         | Containerization (3 Dockerfiles)          |
| **Coolify**        | Self-hosted deployment platform           |
| **Hostinger SMTP** | Production email via `smtp.hostinger.com` |
| **Fast2SMS**       | SMS/OTP delivery (India)                  |
| **Razorpay**       | Payment gateway                           |
| **Redis**          | Caching, rate limiting, session tokens    |
| **Node.js 20**     | Runtime (Alpine-based Docker)             |

---

## 4. Apps — Landing Website

**Package:** `@wmchpro/landing`
**Framework:** Astro 5 with React islands
**Port:** 4321
**Build Output:** `dist/server/entry.mjs` (SSR mode)
**Adapter:** `@astrojs/node` (standalone mode)
**Site URL:** `https://wadeh.in`

### Landing Pages

| Page            | Route              | Description                                |
| --------------- | ------------------ | ------------------------------------------ |
| Home            | `/`                | Hero, programs showcase, testimonials, CTA |
| About           | `/about`           | College information, mission, vision       |
| Programs Index  | `/programs`        | All available programs listing             |
| Program Detail  | `/programs/[id]`   | Individual program with syllabus, FAQs     |
| Admissions      | `/admissions`      | Admission process, requirements            |
| Apply           | `/apply`           | Multi-step application wizard              |
| Contact         | `/contact`         | Contact form, map, details                 |
| FAQs            | `/faqs`            | Frequently asked questions                 |
| News Index      | `/news`            | News articles listing                      |
| News Article    | `/news/[slug]`     | Individual news article                    |
| Placements      | `/placements`      | Placement statistics                       |
| Stipend         | `/stipend`         | Stipend program details                    |
| Login           | `/login`           | Portal login form                          |
| Forgot Password | `/forgot-password` | Password reset request                     |
| Reset Password  | `/reset-password`  | Password reset with token                  |
| Change Password | `/change-password` | First-login password change                |
| Setup 2FA       | `/setup-2fa`       | Two-factor authentication setup            |
| Verify Student  | `/verify-student`  | Public student verification by roll+DOB    |

### Landing Components — Astro

| Component       | File                    | Purpose                  |
| --------------- | ----------------------- | ------------------------ |
| Navbar          | `Navbar.astro`          | Site navigation header   |
| Footer          | `Footer.astro`          | Site footer with links   |
| SectionHeader   | `SectionHeader.astro`   | Reusable section title   |
| BreadcrumbTrail | `BreadcrumbTrail.astro` | Page breadcrumbs         |
| WhatsAppButton  | `WhatsAppButton.astro`  | Floating WhatsApp CTA    |
| BaseHead        | `BaseHead.astro`        | HTML head with SEO meta  |
| Layout          | `Layout.astro`          | Base page layout wrapper |

### Landing Components — React Islands (Interactive)

| Component          | File                             | Purpose                                |
| ------------------ | -------------------------------- | -------------------------------------- |
| ApplicationWizard  | `islands/ApplicationWizard.tsx`  | Multi-step admission form with payment |
| LoginForm          | `islands/LoginForm.tsx`          | Login with 2FA support                 |
| ContactForm        | `islands/ContactForm.tsx`        | Contact inquiry form                   |
| LeadCaptureForm    | `islands/LeadCaptureForm.tsx`    | Lead capture popup/inline              |
| ConsultationPopup  | `islands/ConsultationPopup.tsx`  | Consultation booking popup             |
| FAQAccordion       | `islands/FAQAccordion.tsx`       | Expandable FAQ section                 |
| ForgotPasswordForm | `islands/ForgotPasswordForm.tsx` | Forgot password flow                   |
| ResetPasswordForm  | `islands/ResetPasswordForm.tsx`  | Reset password with token              |
| ChangePassword     | `islands/ChangePassword.tsx`     | Force password change                  |
| SetupTwoFactor     | `islands/SetupTwoFactor.tsx`     | 2FA setup with QR code                 |
| VerifyStudentForm  | `islands/VerifyStudentForm.tsx`  | Student verification form              |
| HomeIsland         | `islands/HomeIsland.tsx`         | Dynamic home page content              |

### Landing Config

```javascript
// astro.config.mjs
{
  site: 'https://wadeh.in',
  output: 'server',           // SSR mode
  adapter: node({ mode: 'standalone' }),
  integrations: [react(), sitemap()],
  vite: { plugins: [tailwindcss()], envDir: '../../' },
  image: { remotePatterns: [{ protocol: 'https', hostname: 'api.wadeh.in' }] }
}
```

---

## 5. Apps — Portal

**Package:** `@wmchpro/portal`
**Framework:** Next.js 15 (App Router)
**Port:** 3001
**Build Output:** `.next/standalone` (Docker-optimized)
**Theme:** Dark/Light mode via `next-themes`
**Fonts:** DM Sans (body), Playfair Display (headings), JetBrains Mono (code)

### Portal Route Structure

The portal uses Next.js App Router with route groups for role-based layouts:

```
src/app/
├── (admin)/admin/           # Admin-only routes
│   ├── layout.tsx           # Admin shell (sidebar + content)
│   ├── dashboard/           # Analytics dashboard
│   ├── applications/        # Admission applications management
│   ├── students/            # Student directory & profiles
│   ├── faculty/             # Faculty management
│   ├── faculty-subjects/    # Faculty-subject assignments
│   ├── leads/               # CRM lead management (Kanban + Analytics)
│   ├── attendance/          # Attendance management
│   ├── batches/             # Batch management
│   ├── exams/               # Exam scheduling & results
│   ├── finance/             # Fee structure management
│   ├── payments/            # Payment tracking
│   ├── programs/            # Program & admission cycle management
│   ├── coupons/             # Discount coupon management
│   ├── news/                # News article management
│   ├── notices/             # Notice/announcement management
│   ├── settings/            # App settings & branding
│   ├── timetable/           # Timetable management
│   └── profile/             # Admin profile
├── (student)/student/       # Student-only routes
│   ├── layout.tsx           # Student shell
│   ├── fees/                # Fee viewing & payment
│   └── exams/               # Exam results viewing
├── (teacher)/teacher/       # Teacher-only routes
│   ├── layout.tsx           # Teacher shell
│   ├── dashboard/           # Teacher dashboard
│   ├── subjects/            # Assigned subjects
│   ├── attendance/          # Attendance marking
│   ├── exams/               # Exam & marks management
│   └── notices/             # Notice creation
└── login/                   # Public login page
```

### Admin Dashboard Charts

| Chart Component      | File                       | Data Visualized           |
| -------------------- | -------------------------- | ------------------------- |
| ApplicationsChart    | `ApplicationsChart.tsx`    | Application volume trends |
| StudentsChart        | `StudentsChart.tsx`        | Student enrollment stats  |
| RevenueChart         | `RevenueChart.tsx`         | Revenue tracking          |
| FeeCollectionChart   | `FeeCollectionChart.tsx`   | Fee collection rates      |
| LeadsPieChart        | `LeadsPieChart.tsx`        | Lead source distribution  |
| EnrollmentTrendChart | `EnrollmentTrendChart.tsx` | Enrollment trends         |
| AttendanceRadarChart | `AttendanceRadarChart.tsx` | Attendance patterns       |
| ExamPerformanceChart | `ExamPerformanceChart.tsx` | Exam score distributions  |

### Admin Feature Components

| Component           | File                      | Features                            |
| ------------------- | ------------------------- | ----------------------------------- |
| ApplicationsTable   | `ApplicationsTable.tsx`   | List, filter, paginate applications |
| ApplicationDetail   | `ApplicationDetail.tsx`   | View, approve, reject with preview  |
| LeadManager         | `LeadManager.tsx`         | CRUD leads with search/filter       |
| KanbanBoardView     | `KanbanBoardView.tsx`     | Drag-drop lead pipeline             |
| LeadAnalyticsView   | `LeadAnalyticsView.tsx`   | Lead metrics & charts               |
| SmartInboxView      | `SmartInboxView.tsx`      | Communication inbox                 |
| LeadProfileDrawer   | `LeadProfileDrawer.tsx`   | Detailed lead sidebar               |
| FacultyManager      | `FacultyManager.tsx`      | CRUD faculty with email onboarding  |
| FacultyProfile      | `FacultyProfile.tsx`      | Detailed faculty view               |
| AssignmentManager   | `AssignmentManager.tsx`   | Faculty-subject-batch assignments   |
| ProgramManager      | `ProgramManager.tsx`      | CRUD programs & admission cycles    |
| BatchManager        | `BatchManager.tsx`        | CRUD batches                        |
| CouponManager       | `CouponManager.tsx`       | CRUD discount coupons               |
| FinanceManager      | `FinanceManager.tsx`      | Fee structures CRUD                 |
| AttendanceManager   | `AttendanceManager.tsx`   | View/manage attendance              |
| ExamList            | `ExamList.tsx`            | Exam listing                        |
| ExamDetail          | `ExamDetail.tsx`          | Exam details & results              |
| SettingsManager     | `SettingsManager.tsx`     | App settings editor                 |
| SmtpSettingsManager | `SmtpSettingsManager.tsx` | SMTP configuration                  |

### Portal Middleware (Authentication)

The portal uses Next.js middleware (`middleware.ts`) for server-side auth:

1. **Public routes** — `/login`, `/_next`, static files bypass auth
2. **Token check** — Reads `access_token` from httpOnly cookie
3. **JWT verification** — Uses `jose` library (Edge-compatible) to verify signature
4. **Expiry check** — Rejects expired tokens, attempts silent refresh
5. **2FA gate** — Blocks access if authenticator app 2FA is not enabled
6. **RBAC routing** — Redirects users to their role-specific dashboard
7. **Moderator restrictions** — Limits moderators to leads, applications, dashboard
8. **Silent refresh** — On expired access token, redirects to refresh endpoint

```typescript
// Allowed routes per role
ADMIN: ["/admin"];
MODERATOR: ["/moderator"]; // Further restricted to leads/applications/dashboard
TEACHER: ["/teacher"];
STUDENT: ["/student"];

// Landing pages after login
ADMIN: "/admin/dashboard";
MODERATOR: "/admin/dashboard";
TEACHER: "/teacher";
STUDENT: "/student";
```

### Portal Next.js Config

```typescript
{
  output: 'standalone',                    // Docker-optimized build
  transpilePackages: ['@wmchpro/ui', '@wmchpro/types'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'api.wadeh.in' },
      { protocol: 'http', hostname: 'localhost' }
    ]
  },
  experimental: {
    serverActions: { bodySizeLimit: '4mb' }
  }
}
```

---

## 6. Packages — API Backend

**Package:** `@wmchpro/api`
**Framework:** Hono 4.7 on Node.js
**ORM:** Prisma with MySQL
**Port:** 3000
**Entry:** `src/index.ts`
**Dev command:** `tsx watch --env-file .env src/index.ts`
**Build:** `tsc && tsc-alias --resolve-full-paths`

### API Architecture

```
packages/api/src/
├── index.ts                 # Entry point — Hono app, middleware, route mounting
├── lib/
│   ├── auth.ts              # (unused legacy)
│   ├── db.ts                # Prisma client singleton
│   ├── jwt.ts               # JWT sign/verify functions
│   ├── redis.ts             # Redis client (optional, graceful fallback)
│   └── sequence.ts          # Roll number generation
├── middleware/
│   ├── auth.ts              # requireAuth — JWT Bearer validation
│   ├── rbac.ts              # requirePermission / requireRole
│   └── rate-limit.ts        # IP-based rate limiting (Redis/in-memory)
├── routes/
│   ├── auth.ts              # Login, 2FA, register, password reset
│   ├── applications.ts      # Application CRUD, OTP, upload, approve/reject
│   ├── leads.ts             # Lead CRUD with OTP verification
│   ├── public.ts            # Public endpoints (programs, news, verify-student)
│   ├── chat.ts              # AI chatbot (Gemini)
│   ├── admin/               # 16 admin route files
│   ├── student/             # Student-specific routes
│   ├── teacher/             # Teacher-specific routes
│   └── profile/             # Profile management
├── services/
│   ├── email.ts             # Nodemailer + 8 HTML email templates
│   └── sms.ts               # Fast2SMS OTP & transactional SMS
└── prisma/
    ├── schema.prisma         # Database schema (654 lines, 25 models)
    ├── seed.ts               # Database seeder
    └── seed-accounts.ts      # Account seeder
```

### Global Middleware Stack

Applied to every request in order:

1. **Logger** — `hono/logger` — request/response logging
2. **Secure Headers** — `hono/secure-headers` — CSP, CORP (cross-origin for images)
3. **CORS** — Dynamic origin checking from `CORS_ORIGINS` env var + `*.netlify.app`
4. **Rate Limiting** — Per-route rate limits (see below)

### Rate Limiting Configuration

| Route                                 | Window | Max Requests | Purpose                |
| ------------------------------------- | ------ | ------------ | ---------------------- |
| `POST /auth/login`                    | 60s    | 10           | Brute-force prevention |
| `POST /auth/refresh`                  | 60s    | 20           | Token refresh          |
| `POST /auth/exchange-code`            | 60s    | 20           | Auth code exchange     |
| `POST /leads`                         | 60s    | 20           | Lead spam prevention   |
| `POST /applications/send-email-otp`   | 60s    | 5            | OTP spam prevention    |
| `POST /applications/verify-email-otp` | 60s    | 10           | OTP brute-force        |
| `POST /applications/draft`            | 60s    | 30           | Draft save throttle    |
| `POST /applications/upload`           | 60s    | 30           | Upload throttle        |
| `POST /applications/submit`           | 60s    | 10           | Submit throttle        |
| `POST /applications/validate-coupon`  | 60s    | 20           | Coupon abuse           |
| `POST /chat`                          | 60s    | 20           | AI usage throttle      |

### Health Check Endpoints

| Endpoint      | Response                                                        |
| ------------- | --------------------------------------------------------------- |
| `GET /`       | `{ name: "WMCH Pro API", version: "1.0.0", status: "healthy" }` |
| `GET /health` | `{ status: "ok" }`                                              |

### Static File Serving

`GET /uploads/*` serves uploaded application documents with:

- Path traversal prevention (`..` stripped)
- MIME type detection (JPEG, PNG, WebP, HEIC, PDF)
- `Cache-Control: private, max-age=3600`

---

## 7. Database Schema & Models

**Database:** MySQL  
**ORM:** Prisma 5.22  
**Schema File:** `packages/api/prisma/schema.prisma` (654 lines)  
**Connection:** `mysql://user:password@host:3306/wmchpro`

### Enums

| Enum                | Values                                          | Used By     |
| ------------------- | ----------------------------------------------- | ----------- |
| `Role`              | ADMIN, MODERATOR, TEACHER, STUDENT              | User        |
| `DegreeType`        | BEMS, MD, PHD, DEMS, CEMS                       | Program     |
| `LeadStatus`        | NEW, CONTACTED, ADMITTED, REJECTED              | Lead        |
| `DiscountType`      | PERCENTAGE, FIXED                               | Coupon      |
| `ApplicationStatus` | DRAFT, SUBMITTED, REVIEWING, APPROVED, REJECTED | Application |
| `StudentStatus`     | ACTIVE, INACTIVE, GRADUATED, DROPPED            | Student     |
| `AttendanceStatus`  | PRESENT, ABSENT, LATE                           | Attendance  |
| `ExamType`          | INTERNAL, EXTERNAL, PRACTICAL                   | Exam        |
| `FeeStatus`         | PENDING, PARTIAL, PAID, OVERDUE                 | FeeLedger   |
| `PaymentStatus`     | PENDING, SUCCESS, FAILED                        | Payment     |

### Models Summary (25 total)

#### User (table: `users`)

- `id` (String, CUID, PK)
- `email` (String, unique)
- `hashedPassword` (String)
- `role` (Role, default: STUDENT)
- `emailVerified` (Boolean, default: false)
- `mustChangePassword` (Boolean, default: false)
- `twoFactorAppEnabled` (Boolean, default: false)
- `twoFactorEmailEnabled` (Boolean, default: false)
- `twoFactorSecret` (String, nullable)
- `customPermissions` (Json, nullable — per-user MODERATOR overrides)
- `isActive` (Boolean, default: true)
- `createdAt`, `updatedAt`
- **Relations:** sessions[], profile?

#### Session (table: `sessions`)

- `id` (String, PK)
- `userId` (String, FK → User)
- `expiresAt` (DateTime)
- **Index:** userId

#### Profile (table: `profiles`)

- `id` (String, CUID, PK)
- `userId` (String, unique, FK → User)
- `fullName` (String)
- `avatarUrl` (String, nullable)
- `phone` (String, nullable)
- `dateOfBirth` (DateTime, @db.Date, nullable)
- `gender`, `bloodGroup`, `religion`, `fatherName` (nullable)
- `address` (Text, nullable)
- `city`, `state`, `pincode` (nullable)
- **Relations:** user, student?, faculty?, notices[]

#### Program (table: `programs`)

- `id` (String, CUID, PK)
- `name`, `shortName` (String)
- `degreeType` (DegreeType)
- `durationMonths` (Int), `durationDisplay` (String)
- `tuitionInr` (Float, default: 0), `tuitionDisplay` (String)
- `description` (Text)
- `eligibility`, `outcomes`, `tags` (Json arrays, default: [])
- `isActive` (Boolean, default: true)
- **Relations:** admissionCycles[], batches[], subjects[], feeStructures[]

#### AdmissionCycle (table: `admission_cycles`)

- `id`, `programId` (FK → Program), `year` (Int)
- `startDate`, `endDate` (@db.Date)
- `isOpen` (Boolean, default: true)
- **Relations:** program, applications[]

#### Lead (table: `leads`)

- `id` (CUID, PK), `readableId` (unique, nullable)
- `name`, `email`, `phone`, `program` (String)
- `degreeType` (nullable), `status` (LeadStatus, default: NEW)
- `notes` (Text, nullable), `score` (Int, default: 0)
- `assignedTo`, `source` (nullable)
- **Relations:** activities[], applications[]

#### LeadActivity (table: `lead_activities`)

- `id`, `leadId` (FK → Lead)
- `activityType` (String: note|email|call|system|status_change)
- `content` (Text), `createdBy` (nullable)

#### Coupon (table: `coupons`)

- `code` (String, PK)
- `discountType` (DiscountType), `discountValue` (Float)
- `active` (Boolean), `maxUses` (nullable), `usedCount` (Int)
- `expiresAt` (nullable)

#### Application (table: `applications`)

- `id` (CUID, PK)
- `programId`, `cycleId`, `leadId` (nullable FKs)
- `status` (ApplicationStatus, default: DRAFT)
- `currentStep` (Int, default: 1)
- `stepData` (Json, default: {}), `documents` (Json, default: [])
- `feeAmount` (Float), `couponCode`, `paymentId` (nullable)
- `applicantName`, `applicantEmail`, `applicantPhone` (nullable)
- **Indexes:** cycleId, leadId, status, applicantEmail
- **Relations:** cycle?, lead?, student?, payments[]

#### Batch (table: `batches`)

- `id`, `programId` (FK → Program), `name` (String)
- `currentSemester` (Int, default: 1)
- `startDate`, `endDate` (@db.Date)
- **Relations:** program, students[], exams[], facultySubjects[], timetableEntries[]

#### Student (table: `students`)

- `id`, `profileId` (unique FK → Profile)
- `batchId` (nullable FK → Batch)
- `applicationId` (unique, nullable FK → Application)
- `enrollmentNumber` (unique), `rollNumber` (nullable)
- `admissionDate` (@db.Date), `status` (StudentStatus, default: ACTIVE)
- **Relations:** profile, batch?, application?, attendance[], examResults[], feeLedger[], payments[], bookIssues[]

#### Faculty (table: `faculty`)

- `id`, `facultyId` (unique, nullable), `profileId` (unique FK → Profile)
- `department`, `designation` (String)
- `qualifications` (Json array), `bio` (Text, nullable)
- `slug` (unique), `isActive` (Boolean)
- `dateOfBirth`, `joiningDate` (@db.Date, nullable)
- `gender`, `bloodGroup`, `specialization`, `experience` (nullable)
- `documents` (Json array)
- **Relations:** profile, facultySubjects[]

#### Subject (table: `subjects`)

- `id`, `programId` (FK → Program)
- `name`, `code` (unique), `semester` (Int), `credits` (Int, default: 3)
- **Relations:** program, attendance[], exams[], facultySubjects[], timetableEntries[]

#### FacultySubject (table: `faculty_subjects`)

- Composite PK: `[facultyId, subjectId, batchId]`
- **Relations:** faculty, subject, batch

#### Attendance (table: `attendance`)

- `id`, `studentId`, `subjectId` (FKs)
- `date` (@db.Date), `status` (AttendanceStatus)
- `markedBy` (String — userId of teacher)
- **Unique:** [studentId, subjectId, date]

#### Exam (table: `exams`)

- `id`, `subjectId`, `batchId` (FKs)
- `examType` (ExamType), `date` (@db.Date), `maxMarks` (Float)
- `isPublished` (Boolean), `publishedAt` (nullable)
- **Relations:** subject, batch, results[]

#### ExamResult (table: `exam_results`)

- `id`, `examId`, `studentId` (FKs)
- `marksObtained` (Float), `grade`, `remarks` (nullable)
- **Unique:** [examId, studentId]

#### FeeStructure (table: `fee_structures`)

- `id`, `programId` (FK → Program)
- `year` (Int), `components` (Json array), `totalAmount` (Float)
- **Relations:** program, ledgers[]

#### FeeLedger (table: `fee_ledger`)

- `id`, `studentId`, `feeStructureId` (nullable FK)
- `amountDue`, `amountPaid` (Float), `dueDate` (@db.Date)
- `status` (FeeStatus, default: PENDING)
- **Relations:** student, feeStructure?, payments[]

#### Payment (table: `payments`)

- `id`, `studentId`, `ledgerId`, `applicationId` (nullable FKs)
- `razorpayOrderId`, `razorpayPaymentId` (nullable)
- `amount` (Float), `status` (PaymentStatus), `paymentMethod` (nullable)

#### Book (table: `books`)

- `id`, `title`, `author`, `isbn` (nullable)
- `copiesTotal`, `copiesAvailable` (Int, default: 1)
- **Relations:** issues[]

#### BookIssue (table: `book_issues`)

- `id`, `bookId`, `studentId` (FKs)
- `issuedDate`, `dueDate` (@db.Date), `returnedDate` (nullable)

#### Notice (table: `notices`)

- `id`, `title`, `content` (Text)
- `targetRole` (String: all|student|teacher|admin)
- `isActive`, `publishedAt`, `createdBy` (FK → Profile)

#### News (table: `news`)

- `id`, `title`, `slug` (unique), `content` (Text)
- `excerpt` (Text, nullable), `imageUrl`, `authorId` (nullable)
- `tags` (Json array), `isActive`, `publishedAt`

#### Event (table: `events`)

- `id`, `title`, `description` (Text, nullable)
- `date` (DateTime), `location`, `imageUrl` (nullable), `isActive`

#### AppSetting (table: `app_settings`)

- `key` (String, PK), `value` (Json), `updatedAt`

#### Sequence (table: `sequences`)

- `name` (String, PK — e.g., `ROLL_2026_CEMS`), `value` (Int, default: 0)

#### TimetableEntry (table: `timetable_entries`)

- `id`, `batchId`, `subjectId` (FKs)
- `date` (@db.Date), `startTime`, `endTime` (String: "09:00")
- `room` (nullable)
- **Unique:** [batchId, date, startTime]

### Entity Relationships Diagram (Text)

```
User 1──1 Profile 1──1? Student
                   1──1? Faculty
                   1──N  Notice (creator)

Program 1──N AdmissionCycle 1──N Application
        1──N Batch 1──N Student
                   1──N Exam
                   1──N FacultySubject
                   1──N TimetableEntry
        1──N Subject 1──N Attendance
                     1──N Exam
                     1──N FacultySubject
                     1──N TimetableEntry
        1──N FeeStructure 1──N FeeLedger

Student 1──N Attendance
        1──N ExamResult
        1──N FeeLedger 1──N Payment
        1──N Payment
        1──N BookIssue

Faculty 1──N FacultySubject

Lead 1──N LeadActivity
     1──N Application

Application 1──N Payment
            1──1? Student

Book 1──N BookIssue
```

---

## 8. API Route Reference

### Auth Routes (`/auth`)

| Method | Endpoint                 | Auth        | Description                                                   |
| ------ | ------------------------ | ----------- | ------------------------------------------------------------- |
| POST   | `/auth/login`            | No          | Login with email/password → returns authCode or 2FA challenge |
| POST   | `/auth/verify-2fa`       | No          | Verify 2FA code (APP or EMAIL) → returns authCode             |
| POST   | `/auth/exchange-code`    | No          | Exchange short-lived authCode for access+refresh tokens       |
| POST   | `/auth/logout`           | Yes         | Invalidate session                                            |
| POST   | `/auth/refresh`          | No          | Exchange refresh token for new access token                   |
| GET    | `/auth/me`               | Yes         | Get authenticated user profile                                |
| PATCH  | `/auth/me`               | Yes         | Update profile (fullName, phone, avatarUrl)                   |
| POST   | `/auth/me/avatar`        | Yes         | Upload avatar image (JPEG/PNG/WebP, max 5MB)                  |
| GET    | `/auth/avatar/:filename` | No          | Serve avatar image (1yr cache)                                |
| POST   | `/auth/register`         | Yes (ADMIN) | Create new user account                                       |
| POST   | `/auth/change-password`  | No          | Change password with temp token                               |
| POST   | `/auth/forgot-password`  | No          | Request password reset email                                  |
| POST   | `/auth/reset-password`   | No          | Reset password with token                                     |

### Application Routes (`/applications`)

| Method | Endpoint                             | Auth       | Description                                 |
| ------ | ------------------------------------ | ---------- | ------------------------------------------- |
| POST   | `/applications/send-email-otp`       | No         | Send OTP to applicant email                 |
| POST   | `/applications/verify-email-otp`     | No         | Verify email OTP, return existing draft     |
| POST   | `/applications/draft`                | No         | Save/update application draft               |
| DELETE | `/applications/draft`                | No         | Delete abandoned draft                      |
| GET    | `/applications/fee`                  | No         | Get application fee from settings           |
| POST   | `/applications/validate-coupon`      | No         | Validate discount coupon code               |
| POST   | `/applications/submit`               | No         | Submit application with payment             |
| POST   | `/applications/upload`               | No         | Upload document for application             |
| GET    | `/applications`                      | Yes (PERM) | List all applications (paginated)           |
| GET    | `/applications/:id`                  | Yes (PERM) | Get single application with program         |
| GET    | `/applications/:id/preview-approval` | Yes (PERM) | Preview roll number & batch before approval |
| POST   | `/applications/:id/approve`          | Yes (PERM) | Approve → creates User, Profile, Student    |
| POST   | `/applications/:id/reject`           | Yes (PERM) | Reject application, send email              |
| GET    | `/applications/:id/documents`        | Yes (PERM) | Get application documents                   |

### Lead Routes (`/leads`)

| Method | Endpoint                | Auth       | Description                             |
| ------ | ----------------------- | ---------- | --------------------------------------- |
| POST   | `/leads/send-otp`       | No         | Send email OTP for lead verification    |
| POST   | `/leads/verify-otp`     | No         | Verify lead email OTP                   |
| POST   | `/leads`                | No         | Create new lead from website            |
| GET    | `/leads`                | Yes (PERM) | List leads (paginated, filterable)      |
| GET    | `/leads/:id`            | Yes (PERM) | Get lead with activities & applications |
| PATCH  | `/leads/:id`            | Yes (PERM) | Update lead status/notes/assignment     |
| DELETE | `/leads/:id`            | Yes (PERM) | Delete lead                             |
| POST   | `/leads/:id/activities` | Yes (PERM) | Add activity to lead                    |

### Public Routes (`/public`)

| Method | Endpoint                 | Auth | Description                |
| ------ | ------------------------ | ---- | -------------------------- |
| GET    | `/public/programs`       | No   | List active programs       |
| GET    | `/public/programs/:id`   | No   | Get program details        |
| GET    | `/public/news`           | No   | List recent news           |
| GET    | `/public/news/:slug`     | No   | Get news by slug           |
| GET    | `/public/events`         | No   | List upcoming events       |
| GET    | `/public/faculty`        | No   | List active faculty        |
| GET    | `/public/faculty/:slug`  | No   | Get faculty by slug        |
| GET    | `/public/settings`       | No   | Get public app settings    |
| GET    | `/public/notices`        | No   | List active notices        |
| POST   | `/public/verify-student` | No   | Verify student by roll+DOB |

### Admin Routes

| Route Group      | Base Path                 | Key Operations                           |
| ---------------- | ------------------------- | ---------------------------------------- |
| Students         | `/admin/students`         | List, get, update, delete students       |
| Faculty          | `/admin/faculty`          | CRUD faculty with email onboarding       |
| Dashboard        | `/admin/dashboard`        | Aggregated stats and analytics           |
| News             | `/admin/news`             | CRUD news articles                       |
| Notices          | `/admin/notices`          | CRUD role-targeted notices               |
| Coupons          | `/admin/coupons`          | CRUD discount coupons                    |
| Payments         | `/admin/payments`         | List, filter payments                    |
| Settings         | `/admin/settings`         | CRUD app settings, SMTP config           |
| Users            | `/admin/users`            | CRUD user accounts, reset passwords      |
| Exams            | `/admin/exams`            | CRUD exams, enter marks, publish results |
| Batches          | `/admin/batches`          | CRUD batches                             |
| Subjects         | `/admin/subjects`         | CRUD subjects                            |
| Timetable        | `/admin/timetable`        | CRUD timetable entries                   |
| Programs         | `/admin/programs`         | CRUD programs & admission cycles         |
| Finance          | `/admin/finance`          | CRUD fee structures                      |
| Faculty-Subjects | `/admin/faculty-subjects` | Assign faculty to subjects/batches       |
| Attendance       | `/admin/attendance`       | View/manage attendance records           |

### Student Routes

| Route Group | Base Path        | Key Operations                                         |
| ----------- | ---------------- | ------------------------------------------------------ |
| Fees        | `/student/fees`  | View fee ledger, create Razorpay order, verify payment |
| Exams       | `/student/exams` | View published exam results                            |

### Teacher Routes

| Route Group | Base Path             | Key Operations              |
| ----------- | --------------------- | --------------------------- |
| Dashboard   | `/teacher/dashboard`  | Overview stats              |
| Subjects    | `/teacher/subjects`   | View assigned subjects      |
| Attendance  | `/teacher/attendance` | Mark daily attendance       |
| Exams       | `/teacher/exams`      | Create exams, enter marks   |
| Notices     | `/teacher/notices`    | Create notices for students |

### Chat Route (`/chat`)

| Method | Endpoint | Auth | Description                       |
| ------ | -------- | ---- | --------------------------------- |
| POST   | `/chat`  | Yes  | Send message to Gemini AI chatbot |

### Profile Route (`/profile/security`)

| Method  | Endpoint              | Auth | Description                |
| ------- | --------------------- | ---- | -------------------------- |
| Various | `/profile/security/*` | Yes  | 2FA setup, password change |

---

## 9. Authentication & Security

### Login Flow

```
1. Client POST /auth/login { email, password }
2. Server checks account lockout (5 failed → 15min lock)
3. Server verifies password (bcrypt, 12 rounds)
4. If mustChangePassword → return tempToken for password change
5. If 2FA enabled:
   a. Generate 5-min tempToken + OTP
   b. Send OTP via email if email 2FA enabled
   c. Return { requiresTwoFactor: true, allowedMethods, tempToken }
   d. Client POST /auth/verify-2fa { tempToken, code, method }
6. Create DB session (7-day expiry)
7. Sign access token (JWT, 1hr) with: userId, email, role, profileId, fullName, sessionId, 2FA status
8. Sign refresh token (JWT, 7d) with: userId, sessionId
9. Wrap tokens in short-lived authCode (30s)
10. Return authCode to client
11. Client exchanges authCode → receives access+refresh tokens
12. Client stores tokens in httpOnly cookies
```

### JWT Structure

**Access Token (1 hour):**

```json
{
  "userId": "cuid",
  "email": "user@email.com",
  "role": "ADMIN|MODERATOR|TEACHER|STUDENT",
  "profileId": "cuid",
  "fullName": "Name",
  "sessionId": "uuid",
  "twoFactorAppEnabled": true,
  "twoFactorEmailEnabled": true,
  "customPermissions": ["leads:read", ...]
}
```

**Refresh Token (7 days):**

```json
{ "userId": "cuid", "sessionId": "uuid" }
```

### Account Lockout

- **Max attempts:** 5 failed logins per email
- **Lockout duration:** 15 minutes
- **Tracking:** Redis-backed (in-memory fallback)
- **Anti-enumeration:** Failed attempts tracked for non-existent emails too

### Two-Factor Authentication

- **App-based (TOTP):** Uses `otplib` for Google Authenticator / Authy
- **Email-based:** 6-digit OTP sent via SMTP (5-min expiry)
- **Mandatory gate:** Portal middleware blocks access if app 2FA is not enabled
- **First login:** Users are redirected to 2FA setup page

### Password Security

- **Hashing:** bcrypt with 12 salt rounds
- **Min length:** 8 characters (login: 6, register: 8)
- **Forced change:** `mustChangePassword` flag forces change on first login
- **Reset flow:** Token-based (15-min expiry), invalidates all sessions

---

## 10. Role-Based Access Control

### Roles & Permissions

The RBAC system is defined in `packages/types/src/roles.ts` and enforced both server-side (API middleware) and client-side (Next.js middleware).

**ADMIN** — Full access to all 34+ permissions

**MODERATOR** — Limited to:

- `leads:read`, `leads:write`, `leads:delete`
- `applications:read`, `applications:write`, `applications:approve`
- `students:read`
- Portal restricted to: `/admin/leads`, `/admin/applications`, `/admin/dashboard`

**TEACHER** — Academic operations:

- `students:read`, `faculty:own`
- `attendance:read`, `attendance:write`
- `exams:read`, `exams:write`, `results:read`, `results:write`
- `notices:read`, `notices:own`
- `batches:read`, `subjects:read`, `timetable:read`

**STUDENT** — Own data only:

- `applications:own`, `students:own`
- `attendance:own`, `results:own`, `fees:own`
- `notices:read`, `news:read`

### Custom Permissions (Moderators)

Moderators can have `customPermissions` JSON array on their User record. When set, these override the default MODERATOR permissions, allowing fine-grained per-user access control.

### Permission Check Logic

```typescript
function hasPermission(role, permission, customPermissions?) {
  if (role === "ADMIN") return true; // Admin bypasses all checks
  if (customPermissions?.length > 0)
    return customPermissions.includes(permission);
  return ROLE_PERMISSIONS[role].includes(permission);
}
```

---

## 11. Middleware Layer

### API Middleware (`packages/api/src/middleware/`)

#### `auth.ts` — JWT Authentication

- Extracts Bearer token from `Authorization` header
- Verifies JWT signature using `jsonwebtoken`
- Attaches decoded user payload to Hono context (`c.set('user', payload)`)
- Returns 401 on missing/invalid/expired tokens

#### `rbac.ts` — Permission & Role Guards

- `requirePermission(...permissions)` — checks user has specific permission(s)
- `requireRole(...roles)` — checks user has specific role(s)
- Supports custom per-user permissions for MODERATOR role
- Returns 403 on forbidden access

#### `rate-limit.ts` — IP-Based Rate Limiting

- **Redis-backed** in production (atomic INCR + EXPIRE)
- **In-memory Map** fallback for development
- Key format: `rl:{ip}:{path}`
- Returns 429 with `Retry-After` header on exceeded limits
- Cleanup interval: 60s for in-memory store

### Portal Middleware (`apps/portal/middleware.ts`)

- Uses `jose` library for Edge-compatible JWT verification
- Reads `access_token` from httpOnly cookie
- Implements silent token refresh via `/api/auth/refresh-redirect`
- Enforces 2FA gate (blocks access if app 2FA not enabled)
- RBAC routing: redirects users to role-appropriate pages
- Moderator path restrictions (leads/applications/dashboard only)
- Passes `x-user-id` and `x-user-role` headers to downstream pages

---

## 12. Services — Email & SMS

### Email Service (`packages/api/src/services/email.ts`)

**Transport:** Nodemailer via SMTP (Hostinger: `smtp.hostinger.com:465` SSL)
**Sender:** `noreply@wadeh.in` (default) or `admissions@wadeh.in`

#### Email Templates (8 total)

| Template Function                                             | Subject                                     | Sent When                      |
| ------------------------------------------------------------- | ------------------------------------------- | ------------------------------ |
| `loginOtpEmail(otp)`                                          | "Your Login Verification Code — WMCH"       | 2FA login verification         |
| `applicationOtpEmail(otp)`                                    | "Verify Your Email — WMCH Admissions"       | Application email verification |
| `applicationConfirmationEmail(name, appId, payment?)`         | "✓ Application Received — WMCH Admissions"  | After application submission   |
| `admissionApprovalEmail(name, roll, email, password)`         | "Admission Approved — Welcome to WMCH!"     | Admin approves application     |
| `admissionRejectionEmail(name)`                               | "Application Update — WMCH Admissions"      | Admin rejects application      |
| `resultPublishedEmail(name, examName)`                        | "Results Published: {exam} — WMCH"          | Exam results published         |
| `adminWelcomeEmail(name, tempPassword)`                       | "Your WMCH Admin Account — Action Required" | New admin account created      |
| `facultyWelcomeEmail(name, facultyId, email, password, dept)` | "Welcome to WMCH — Faculty ID: {id}"        | New faculty onboarded          |
| `passwordResetEmail(name, tempPassword)`                      | "Password Reset — WMCH Portal"              | Admin resets user password     |

#### Email Template Features

- Responsive HTML with inline CSS
- Green gradient branding (`#1a3a2a` → `#2d6a4f`)
- XSS prevention via `escapeHtml()` helper
- Shared layout shell with header, body, footer
- Payment details card (card, UPI, netbanking display)
- Step-by-step "what happens next" guides

### SMS Service (`packages/api/src/services/sms.ts`)

**Provider:** Fast2SMS (India)
**API:** `https://www.fast2sms.com/dev/bulkV2`
**Sender ID:** `WMCHPR`

| Function                                           | Purpose                         |
| -------------------------------------------------- | ------------------------------- |
| `sendOtp(mobile, otp)`                             | Send OTP via Fast2SMS DLT route |
| `sendTransactionalSms(mobile, message, senderId?)` | Send transactional SMS          |
| `generateOtp()`                                    | Generate 6-digit CSPRNG OTP     |

---

## 13. Shared Packages

### `@wmchpro/types` (`packages/types/`)

Shared TypeScript interfaces and RBAC definitions used across API and frontend.

**Files:**

- `models.ts` — 25+ interfaces: User, Profile, Program, Lead, Application, Student, Faculty, Subject, Exam, Payment, Notice, News, etc.
- `roles.ts` — Permission definitions (34 permissions), role-permission mapping, route guards, helper functions
- `api.ts` — API request/response types: LoginRequest/Response, CreateLeadRequest, SaveDraftRequest, SubmitApplicationRequest, etc.
- `index.ts` — Re-exports all

### `@wmchpro/data` (`packages/data/`)

Static content data used primarily by the landing website.

**Files:**

- `courses.ts` — 5 course definitions (BEMS, MD, PhD, DEMS, CEMS) with full syllabus, eligibility, outcomes, FAQs, benefits
- `contact.ts` — Contact information
- `faqs.ts` — General FAQ data
- `testimonials.ts` — Student testimonials
- `blogs.ts` — Blog/article data
- `stipend.ts` — Stipend program details

#### Programs/Courses Data

| Program                                           | Short    | Degree | Duration  | Tuition    |
| ------------------------------------------------- | -------- | ------ | --------- | ---------- |
| Bachelor of Electro-Homeopathy Medicine & Surgery | B.E.M.S. | BEMS   | 4.5 Years | ₹10 Lakhs  |
| Master of Electro-Homeopathy Medicine             | M.D.     | MD     | 2 Years   | ₹9 Lakhs   |
| Doctor of Philosophy in Electro-Homeopathy        | Ph.D.    | PHD    | 3-5 Years | Contact Us |
| Diploma in Electro-Homeopathy Medicine & Surgery  | D.E.M.S. | DEMS   | 2 Years   | ₹1.8 Lakhs |
| Certificate in Electro-Homeopathy Medicine        | C.E.M.S. | CEMS   | 6 Months  | ₹30,000    |

### `@wmchpro/ui` (`packages/ui/`)

Shared UI components based on shadcn/ui pattern.

**Components:**

- `badge.tsx` — Badge component
- `button.tsx` — Button with variants
- `chart.tsx` — Chart wrapper (Recharts)
- `checkbox.tsx` — Checkbox input
- `data-table.tsx` — Data table with sorting/filtering
- `input.tsx` — Text input
- `label.tsx` — Form label
- `lib/utils.ts` — `cn()` class merge utility
- `styles/theme.css` — Design tokens and theme variables

---

## 14. Deployment & Infrastructure

### Docker Setup

Each service has its own Dockerfile using multi-stage builds:

#### Landing Dockerfile (`apps/landing/Dockerfile`)

```
Base: node:20-alpine
Build: npm run build:landing
Output: dist/server/entry.mjs
Port: 4321
CMD: node dist/server/entry.mjs
```

#### Portal Dockerfile (`apps/portal/Dockerfile`)

```
Base: node:20-alpine
Build: npm run build:portal
Output: .next/standalone (Next.js optimized)
Port: 3001
CMD: node apps/portal/server.js
ENV: NEXT_TELEMETRY_DISABLED=1
```

#### API Dockerfile (`packages/api/Dockerfile`)

```
Base: node:20-alpine + openssl
Build: prisma generate → tsc → npm prune --omit=dev
Output: packages/api/dist/index.js
Port: 3000
Volume: /app/uploads (persistent storage for documents)
CMD: node packages/api/dist/index.js
```

### Deployment Platform

**Coolify** (self-hosted) — Docker-based deployment platform that manages:

- Container orchestration
- SSL/TLS certificates
- Environment variable injection
- Volume persistence for uploads
- Redis service for caching

### Production Architecture

```
Internet
  │
  ├── wadeh.in (Landing) ──── Astro SSR ──── Port 4321
  │       │
  │       └── api.wadeh.in (API) ──── Hono ──── Port 3000
  │               │                                │
  │               ├── MySQL Database               │
  │               ├── Redis Cache                  │
  │               ├── Hostinger SMTP              │
  │               ├── Fast2SMS                    │
  │               ├── Razorpay                    │
  │               └── Google Gemini API           │
  │
  └── portal.wadeh.in (Portal) ──── Next.js ──── Port 3001
          │
          └── api.wadeh.in (API calls)
```

---

## 15. Environment Variables

### Required Variables

| Variable             | Description                         | Example                               |
| -------------------- | ----------------------------------- | ------------------------------------- |
| `DATABASE_URL`       | MySQL connection string             | `mysql://user:pass@host:3306/wmchpro` |
| `JWT_SECRET`         | JWT signing secret (min 32 chars)   | `wmchpro-dev-jwt-secret-32chars!!`    |
| `JWT_REFRESH_SECRET` | Refresh token secret (min 32 chars) | `wmchpro-dev-refresh-secret-32ch!!`   |
| `PORT`               | API server port                     | `3000`                                |

### SMTP Configuration

| Variable    | Description                       | Default              |
| ----------- | --------------------------------- | -------------------- |
| `SMTP_HOST` | SMTP server hostname              | `smtp.hostinger.com` |
| `SMTP_PORT` | SMTP port (465=SSL, 587=STARTTLS) | `465`                |
| `SMTP_USER` | SMTP username                     | `noreply@wadeh.in`   |
| `SMTP_PASS` | SMTP password                     | —                    |

### SMS Configuration

| Variable             | Description                         |
| -------------------- | ----------------------------------- |
| `FAST2SMS_API_KEY`   | Fast2SMS API key                    |
| `FAST2SMS_SENDER_ID` | DLT registered sender ID (`WMCHPR`) |

### Payment Configuration

| Variable                 | Description                      |
| ------------------------ | -------------------------------- |
| `RAZORPAY_KEY_ID`        | Razorpay API key ID              |
| `RAZORPAY_KEY_SECRET`    | Razorpay API secret              |
| `PUBLIC_RAZORPAY_KEY_ID` | Public Razorpay key for frontend |

### URL Configuration

| Variable                  | Production Value                           |
| ------------------------- | ------------------------------------------ |
| `NEXT_PUBLIC_API_URL`     | `https://api.wadeh.in`                     |
| `PUBLIC_API_URL`          | `https://api.wadeh.in`                     |
| `PUBLIC_PORTAL_URL`       | `https://portal.wadeh.in`                  |
| `NEXT_PUBLIC_LANDING_URL` | `https://wadeh.in`                         |
| `LANDING_URL`             | `https://wadeh.in`                         |
| `PORTAL_URL`              | `https://portal.wadeh.in`                  |
| `CORS_ORIGINS`            | `https://portal.wadeh.in,https://wadeh.in` |

### Optional

| Variable                      | Description                                   |
| ----------------------------- | --------------------------------------------- |
| `REDIS_URL`                   | Redis connection string (`redis://host:6379`) |
| `GEMINI_API_KEY`              | Google Gemini API key for AI chatbot          |
| `NEXT_PUBLIC_TINYMCE_API_KEY` | TinyMCE rich text editor key                  |

---

## 16. Portal Pages & Components

### Admin Navigation Sidebar (`admin-sidebar.tsx`)

The Admin sidebar is the primary navigation for the `ADMIN` role. It contains the following exact structure mapped directly to source files in `src/app/(admin)/admin`:
| Menu Item | Sub-Items | Route | Description | Permission | Source File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dashboard** | - | `/admin/dashboard` | Main analytics dashboard showing Applications, Students, Revenue, Leads | - | `(admin)/admin/dashboard/page.tsx` |
| **Users** | - | `/admin/users` | Manage portal users (list, create, edit roles, force password resets) | `users:read` | `(admin)/admin/users/page.tsx` |
| **Leads** | - | `/admin/leads` | CRM style lead management (Kanban, Smart Inbox, Analytics View) | `leads:read` | `(admin)/admin/leads/page.tsx` |
| **Applications** | - | `/admin/applications` | Review admission applications, view uploaded documents, process approvals/rejections | `applications:read` | `(admin)/admin/applications/page.tsx` |
| **Programs** | - | `/admin/programs` | Manage college programs, admissions cycles, durations, fees | `programs:read` | `(admin)/admin/programs/page.tsx` |
| **Academics** | Students | `/admin/students` | Detailed Student directory with search, filter by program/batch | `students:read` | `(admin)/admin/students/page.tsx` |
| | Batches | `/admin/batches` | Batch management, creation, definition of start/end dates | `students:read` | `(admin)/admin/batches/page.tsx` |
| | Subjects | `/admin/subjects` | Subject management, credits, program assignment | `students:read` | `(admin)/admin/subjects/page.tsx` |
| | Exams | `/admin/exams` | Exam scheduling, defining types (Internal/External/Practical) | `students:read` | `(admin)/admin/exams/page.tsx` |
| | Results | `/admin/results` | View and publish Exam results for students | `students:read` | `(admin)/admin/results/page.tsx` |
| **Faculty** | - | `/admin/faculty` | Faculty management, automated onboarding emails, qualifications | `faculty:read` | `(admin)/admin/faculty/page.tsx` |
| **Attendance** | - | `/admin/attendance` | Institutional attendance tracking, reporting | `attendance:read` | `(admin)/admin/attendance/page.tsx` |
| **Timetable** | - | `/admin/timetable` | Class scheduling, room assignments | `timetable:read` | `(admin)/admin/timetable/page.tsx` |
| **Finance** | - | `/admin/finance` | Define fee structures (annual fees, breakdown, components) | `fees:read` | `(admin)/admin/finance/page.tsx` |
| **Coupons** | - | `/admin/coupons` | Application discount codes (fixed vs percentage, limits) | `coupons:read` | `(admin)/admin/coupons/page.tsx` |
| **Payments** | - | `/admin/payments` | Payment tracking from Razorpay orders | `payments:read` | `(admin)/admin/payments/page.tsx` |
| **Communication** | News | `/admin/news` | Public news management using TinyMCE rich text editor | `notices:write` | `(admin)/admin/news/page.tsx` |
| | Notices | `/admin/notices` | Internal portal announcements targeting specific roles | `notices:write` | `(admin)/admin/notices/page.tsx` |
| **Settings** | Branding | `/admin/settings/branding`| App settings (College Name, SMTP configure, open/close admissions) | `settings:read` | `(admin)/admin/settings/page.tsx` |

### Student Navigation Sidebar (`student-sidebar.tsx`)

Navigation for the `STUDENT` role.
| Menu Item | Route | Description | Source File |
| :--- | :--- | :--- | :--- |
| **Dashboard** | `/student` | Overview, quick stats on attendance and recent notices | `(student)/student/page.tsx` |
| **Attendance** | `/student/attendance` | View detailed personal attendance | `(student)/student/attendance/page.tsx` |
| **Fees** | `/student/fees` | View ledgers and pay fees via Razorpay gateway | `(student)/student/fees/page.tsx` |
| **Results** | `/student/results` | View published exam results and grades | `(student)/student/results/page.tsx` |
| **Notices** | `/student/notices` | Read notices from admin and assigned teachers | `(student)/student/notices/page.tsx` |
| **ID Card** | `/student/id-card` | View and download digital ID card as PDF/Image | `(student)/student/id-card/page.tsx` |

### Teacher Navigation Sidebar (`teacher-sidebar.tsx`)

Navigation for the `TEACHER` role.
| Menu Item | Route | Description | Source File |
| :--- | :--- | :--- | :--- |
| **Dashboard** | `/teacher` | Dashboard overview for teacher statistics | `(teacher)/teacher/page.tsx` |
| **My Subjects** | `/teacher/subjects` | View subjects assigned to this teacher | `(teacher)/teacher/subjects/page.tsx` |
| **Attendance** | `/teacher/attendance` | Mark daily student attendance for assigned batches | `(teacher)/teacher/attendance/page.tsx` |
| **Exams & Results** | `/teacher/exams` | Create exams, enter marks for students | `(teacher)/teacher/exams/page.tsx` |
| **Notices** | `/teacher/notices` | Create student notices | `(teacher)/teacher/notices/page.tsx` |

### Moderator Navigation Sidebar (`moderator-sidebar.tsx`)

Navigation for the `MODERATOR` role.
| Menu Item | Route | Description |
| :--- | :--- | :--- |
| **Dashboard** | `/moderator` | Moderator specific dashboard |
| **Leads** | `/moderator/leads` | Manage specific assigned leads |
| **Applications** | `/moderator/applications`| Process specific applications |
| **Students** | `/moderator/students` | View specific students |

### Global Portal Components

| Component      | File                                    | Purpose                                                       |
| -------------- | --------------------------------------- | ------------------------------------------------------------- |
| AIChatbot      | `components/AIChatbot.tsx`              | Floating AI assistant widget that uses Gemini via `/api/chat` |
| ThemeProvider  | `components/theme-provider.tsx`         | Dark/light mode wrapper                                       |
| SidebarContext | `admin/_components/sidebar-context.tsx` | Context provider for sidebar toggling                         |

---

## 17. Landing Pages & Components

### Page Templates

Each landing page is located in `apps/landing/src/pages` and follows the Astro layout pattern:

```astro
---
import Layout from '../layouts/Layout.astro';
---
<Layout title="Page Title" description="SEO description">
  <!-- Page content -->
</Layout>
```

### Complete Landing Page Inventory (`apps/landing/src/pages`)

| File/Path               | URL Route          | Type    | Detailed Description                                                   | Interactive Components Used             |
| :---------------------- | :----------------- | :------ | :--------------------------------------------------------------------- | :-------------------------------------- |
| `index.astro`           | `/`                | Page    | Main homepage, hero section, CTA, feature highlights, and lead capture | `<HomeIsland />`, `<LeadCaptureForm />` |
| `about.astro`           | `/about`           | Page    | College mission, vision, history, and leadership                       | None                                    |
| `admissions.astro`      | `/admissions`      | Page    | Overview of admission rules, timelines, and application guidance       | None                                    |
| `apply.astro`           | `/apply`           | Page    | The core admission application multi-step wizard                       | `<ApplicationWizard />`                 |
| `change-password.astro` | `/change-password` | Page    | Forced password update page for first-time logins or resets            | `<ChangePassword />`                    |
| `contact.astro`         | `/contact`         | Page    | Contact details, physical location map, and inquiry form               | `<ContactForm />`                       |
| `faqs.astro`            | `/faqs`            | Page    | Frequently Asked Questions expandable accordion list                   | `<FAQAccordion />`                      |
| `forgot-password.astro` | `/forgot-password` | Page    | Request password reset email flow entry                                | `<ForgotPasswordForm />`                |
| `login.astro`           | `/login`           | Page    | Public Auth entry point. Redirects based on role post-login            | `<LoginForm />`                         |
| `placements.astro`      | `/placements`      | Page    | Placement data, alumni statistics, and recruiter info                  | None                                    |
| `reset-password.astro`  | `/reset-password`  | Page    | Uses token from email to securely set a new password                   | `<ResetPasswordForm />`                 |
| `setup-2fa.astro`       | `/setup-2fa`       | Page    | Renders TOTP QR code and setup process                                 | `<SetupTwoFactor />`                    |
| `stipend.astro`         | `/stipend`         | Page    | Explanation of the student stipend program                             | None                                    |
| `verify-student.astro`  | `/verify-student`  | Page    | Public student validation via Roll Number and Date of Birth            | `<VerifyStudentForm />`                 |
| `news/index.astro`      | `/news`            | Page    | Paginated list of all active news and announcements                    | None                                    |
| `news/[slug].astro`     | `/news/:slug`      | Dynamic | Single news article view loaded by slug                                | None                                    |
| `programs/index.astro`  | `/programs`        | Page    | List of all available major programs (BEMS, MD, CEMS)                  | None                                    |
| `programs/[id].astro`   | `/programs/:id`    | Dynamic | Single program details (duration, tuition, syllabus)                   | None                                    |

### Key Landing Features

1. **Application Wizard (`<ApplicationWizard />`)**
   - **Step 0**: Email OTP verification (rate limited, 5min expiry) to grab existing `application.stepData` drafts.
   - **Step 1**: Personal info (Name, DOB, Gender, Religion, etc.)
   - **Step 2**: Educational background (10+2, Board, Year of pass)
   - **Step 3**: Document upload (`POST /applications/upload` to local storage volume)
   - **Step 4**: Payment via **Razorpay** and Coupon support (`POST /applications/validate-coupon`)
   - **Step 5**: Submission (`POST /applications/submit`), sends success email with receipt.

2. **Login System (`<LoginForm />`)**
   - Implements JWT-based auth and returns an HTTP-only token.
   - Handled via Edge Next.js Middleware.
   - Requires 2FA challenge via TOTP App or Emal OTP.

3. **Student Verification (`<VerifyStudentForm />`)**
   - Fetches DB via `POST /public/verify-student` matching `rollNumber` AND `profile.dateOfBirth`.
   - Returns public "Student details confirmed" to avoid fraud.

---

| :--- | :--- | :--- | :--- |
| **Dashboard** | - | `/admin/dashboard` | Main analytics dashboard | - |
| **Users** | - | `/admin/users` | Manage portal users | `users:read` |
| **Leads** | - | `/admin/leads` | CRM style lead management | `leads:read` |
| **Applications** | - | `/admin/applications` | Review admission applications | `applications:read` |
| **Programs** | - | `/admin/programs` | Manage college programs | `programs:read` |
| **Academics** | Students | `/admin/students` | Student directory | `students:read` |
| | Batches | `/admin/batches` | Batch management | `students:read` |
| | Subjects | `/admin/subjects` | Subject management | `students:read` |
| | Exams | `/admin/exams` | Exam scheduling | `students:read` |
| | Results | `/admin/results` | Exam results | `students:read` |
| **Faculty** | - | `/admin/faculty` | Faculty management | `faculty:read` |
| **Attendance** | - | `/admin/attendance` | Attendance tracking | `attendance:read` |
| **Timetable** | - | `/admin/timetable` | Class scheduling | `timetable:read` |
| **Finance** | - | `/admin/finance` | Fee structures | `fees:read` |
| **Coupons** | - | `/admin/coupons` | Application discount codes | `coupons:read` |
| **Payments** | - | `/admin/payments` | Payment tracking | `payments:read` |
| **Communication** | News | `/admin/news` | Public news management | `notices:write` |
| | Notices | `/admin/notices` | Internal portal announcements | `notices:write` |
| **Settings** | Branding | `/admin/settings/branding`| App settings | `settings:read` |

### Student Navigation Sidebar (`student-sidebar.tsx`)

Navigation for the `STUDENT` role.
| Menu Item | Route | Description |
| :--- | :--- | :--- |
| **Dashboard** | `/student` | Overview |
| **Attendance** | `/student/attendance` | View attendance |
| **Fees** | `/student/fees` | View ledgers and pay fees |
| **Results** | `/student/results` | View published exam results |
| **Notices** | `/student/notices` | Read notices from admin/teachers |
| **ID Card** | `/student/id-card` | View and download digital ID card |

### Teacher Navigation Sidebar (`teacher-sidebar.tsx`)

Navigation for the `TEACHER` role.
| Menu Item | Route | Description |
| :--- | :--- | :--- |
| **Dashboard** | `/teacher` | Dashboard overview |
| **My Subjects** | `/teacher/subjects` | Assigned subjects list |
| **Attendance** | `/teacher/attendance` | Mark daily student attendance |
| **Exams & Results** | `/teacher/exams` | Create exams, enter marks |
| **Notices** | `/teacher/notices` | Create student notices |

### Moderator Navigation Sidebar (`moderator-sidebar.tsx`)

Navigation for the `MODERATOR` role.
| Menu Item | Route | Description |
| :--- | :--- | :--- |
| **Dashboard** | `/moderator` | Moderator specific dashboard |
| **Leads** | `/moderator/leads` | Manage specific assigned leads |
| **Applications** | `/moderator/applications`| Process specific applications |
| **Students** | `/moderator/students` | View specific students |

### Global Portal Components

| Component      | File                                    | Purpose                      |
| -------------- | --------------------------------------- | ---------------------------- |
| AIChatbot      | `components/AIChatbot.tsx`              | Floating AI assistant widget |
| ThemeProvider  | `components/theme-provider.tsx`         | Dark/light mode              |
| SidebarContext | `admin/_components/sidebar-context.tsx` | Sidebar state management     |

### Student Pages

| Page         | Path             | Description               |
| ------------ | ---------------- | ------------------------- |
| Student Home | `/student`       | Dashboard overview        |
| Fees         | `/student/fees`  | Fee ledger, make payments |
| Exams        | `/student/exams` | View published results    |

### Teacher Pages

| Page         | Path                  | Description               |
| ------------ | --------------------- | ------------------------- |
| Teacher Home | `/teacher`            | Dashboard overview        |
| Subjects     | `/teacher/subjects`   | Assigned subjects list    |
| Attendance   | `/teacher/attendance` | Mark daily attendance     |
| Exams        | `/teacher/exams`      | Create exams, enter marks |
| Notices      | `/teacher/notices`    | Create student notices    |

### Global Portal Components

| Component        | File                                       | Purpose                      |
| ---------------- | ------------------------------------------ | ---------------------------- |
| AIChatbot        | `components/AIChatbot.tsx`                 | Floating AI assistant widget |
| ThemeProvider    | `components/theme-provider.tsx`            | Dark/light mode              |
| AdminSidebar     | `admin/_components/admin-sidebar.tsx`      | Navigation sidebar           |
| AdminMainContent | `admin/_components/admin-main-content.tsx` | Content wrapper              |
| SidebarContext   | `admin/_components/sidebar-context.tsx`    | Sidebar state management     |

---

## 17. Landing Pages & Components

### Page Templates

Each landing page follows the Astro layout pattern:

```astro
---
import Layout from '../layouts/Layout.astro';
---
<Layout title="Page Title" description="SEO description">
  <!-- Page content -->
</Layout>
```

### Complete Landing Page Inventory (`apps/landing/src/pages`)

| File/Path               | URL Route          | Type    | Description                                       |
| :---------------------- | :----------------- | :------ | :------------------------------------------------ |
| `index.astro`           | `/`                | Page    | Main homepage, hero section, CTA                  |
| `about.astro`           | `/about`           | Page    | College mission, vision, history                  |
| `admissions.astro`      | `/admissions`      | Page    | Overview of admission rules, timelines            |
| `apply.astro`           | `/apply`           | Page    | Mounts the `<ApplicationWizard />` island         |
| `change-password.astro` | `/change-password` | Page    | Mounted for forced password updates               |
| `contact.astro`         | `/contact`         | Page    | Contact details and inquiry form                  |
| `faqs.astro`            | `/faqs`            | Page    | Frequently Asked Questions list                   |
| `forgot-password.astro` | `/forgot-password` | Page    | Request password reset email flow                 |
| `login.astro`           | `/login`           | Page    | Public Auth entry point (`<LoginForm />`)         |
| `placements.astro`      | `/placements`      | Page    | Placement data and recruiter info                 |
| `reset-password.astro`  | `/reset-password`  | Page    | Uses token to set a new password                  |
| `setup-2fa.astro`       | `/setup-2fa`       | Page    | QR code rendering for TOTP Apps                   |
| `stipend.astro`         | `/stipend`         | Page    | Explanation of the stipend program                |
| `verify-student.astro`  | `/verify-student`  | Page    | Public student validation via Roll Number and DOB |
| `news/index.astro`      | `/news`            | Page    | Paginated list of all active news                 |
| `news/[slug].astro`     | `/news/:slug`      | Dynamic | Single news article view                          |
| `programs/index.astro`  | `/programs`        | Page    | List of all available programs                    |
| `programs/[id].astro`   | `/programs/:id`    | Dynamic | Single program details (syllabus, etc)            |

### Key Landing Features

1. **Application Wizard** — Multi-step form with:
   - Email OTP verification
   - Personal information
   - Education details
   - Program selection
   - Document upload (passport photo, ID, certificates)
   - Coupon code validation
   - Razorpay payment integration
   - Draft save/resume capability

2. **Login System** — Supports:
   - Email/password login
   - 2FA challenge (app or email)
   - Auth code exchange
   - Cookie-based token storage
   - Redirect to portal

3. **Student Verification** — Public page where anyone can:
   - Enter roll number + date of birth
   - See verified student details (name, program, batch, status)

---

## import Layout from '../layouts/Layout.astro';

<Layout title="Page Title" description="SEO description">
  <!-- Page content -->
</Layout>
```

### Layout Structure

```
BaseHead.astro → SEO meta, Open Graph, fonts
Layout.astro → html > body > Navbar + slot + Footer + WhatsAppButton
```

### Key Landing Features

1. **Application Wizard** — Multi-step form with:
   - Email OTP verification
   - Personal information
   - Education details
   - Program selection
   - Document upload (passport photo, ID, certificates)
   - Coupon code validation
   - Razorpay payment integration
   - Draft save/resume capability

2. **Login System** — Supports:
   - Email/password login
   - 2FA challenge (app or email)
   - Auth code exchange
   - Cookie-based token storage
   - Redirect to portal

3. **Student Verification** — Public page where anyone can:
   - Enter roll number + date of birth
   - See verified student details (name, program, batch, status)

---

## 18. AI Chatbot Integration

**Location:** Portal-wide (`AIChatbot.tsx` in root layout)
**Backend:** `packages/api/src/routes/chat.ts`
**AI Model:** Google Gemini (`gemini-flash-latest`)
**Rate Limit:** 20 messages/minute per authenticated user

### System Prompt

The chatbot is configured as "WMCH Pro Assistant" with knowledge of:

- Dashboard, Applications, Students, Fee Management
- Exams, Attendance, Timetable, Notices
- Faculty Management, Profile & Security

### Chatbot Rules

- Helps navigate the portal
- Provides step-by-step guidance
- Never shares technical details (DB schema, API endpoints)
- Never generates or executes code
- Keeps responses under 200 words
- Uses markdown formatting
- Responds in user's language
- Maintains conversation history (last 10 messages)

### Chat API Request/Response

```typescript
// Request
POST /chat (authenticated)
{
  "message": "How do I check my attendance?",
  "history": [
    { "role": "user", "text": "..." },
    { "role": "assistant", "text": "..." }
  ]
}

// Response
{ "success": true, "data": { "reply": "markdown response..." } }
```

---

## 19. Payment Integration

**Provider:** Razorpay
**Mode:** Test (rzp*test*\*) / Live
**Use Cases:** Application fee payment, Student fee payment

### Application Fee Payment Flow

1. Frontend gets fee amount from `GET /applications/fee`
2. User optionally applies coupon via `POST /applications/validate-coupon`
3. Frontend creates Razorpay checkout with `PUBLIC_RAZORPAY_KEY_ID`
4. On payment success, submits application with `POST /applications/submit`
5. API creates Payment record and sends confirmation email
6. API fetches payment method details from Razorpay API for email

### Student Fee Payment Flow

1. Student views fee ledger at `/student/fees`
2. Creates Razorpay order via `POST /student/fees/create-order`
3. Completes payment via Razorpay checkout
4. Verifies payment via `POST /student/fees/verify-payment` (signature verification)
5. Updates FeeLedger status and creates Payment record

---

## 20. File Upload System

### Application Document Upload

- **Endpoint:** `POST /applications/upload`
- **Storage:** `packages/api/uploads/applications/{year}_{name}_{shortId}/`
- **Max size:** 10 MB
- **Allowed types:** JPEG, PNG, WebP, HEIC
- **Document types:** Passport photo, ID proof, certificates
- **Serving:** `GET /uploads/*` with MIME detection and caching

### Avatar Upload

- **Endpoint:** `POST /auth/me/avatar`
- **Storage:** `packages/api/uploads/avatars/`
- **Max size:** 5 MB
- **Allowed types:** JPEG, PNG, WebP
- **Serving:** `GET /auth/avatar/:filename` with 1-year cache
- **Naming:** `{userId}-{timestamp}.{ext}`

### Docker Volume

- Production: `/app/uploads` declared as Docker VOLUME
- Persisted across container restarts via Coolify volume management

---

## 21. Academic Modules

### Attendance System

- Teachers mark attendance per student per subject per date
- Statuses: PRESENT, ABSENT, LATE
- Unique constraint: one record per student+subject+date
- Tracked by: `markedBy` field (teacher's userId)
- Students can view their own attendance only

### Exam & Results System

- Exam types: INTERNAL, EXTERNAL, PRACTICAL
- Linked to subject + batch
- Teachers enter marks with optional grade and remarks
- Admin publishes results (sets `isPublished` + `publishedAt`)
- Students see only published results
- Email notification on result publication

### Timetable System

- Entries: batch + subject + date + time range + room
- Unique constraint: one entry per batch+date+startTime
- Format: "09:00" - "10:30"
- Managed by admin, read by teachers and students

### Fee Management

- FeeStructure: per-program, per-year with component breakdown (Json)
- FeeLedger: per-student fee records with status tracking
- Payment: Razorpay-processed with order ID, payment ID, method
- Statuses: PENDING → PARTIAL → PAID (or OVERDUE)

### Roll Number Generation

```
Format: {2-digit year}{college_short_name}{program_code}{3-digit counter}
Example: 26WMCH1001

Program Codes:
  BEMS → 1
  CEMS → 2
  DEMS → 3
  MD   → 4
  PHD  → 5

Counter: Auto-incrementing per year+program using atomic DB upsert
```

---

## 22. Programs & Courses Data

### B.E.M.S. (Bachelor of Electro-Homeopathy Medicine & Surgery)

- **Duration:** 4.5 Years (54 months)
- **Tuition:** ₹10,00,000
- **Eligibility:** 10+2 with PCB, min 50% aggregate
- **Syllabus:** 4 years covering Foundation, Core Medical Sciences, Clinical Training, Advanced Practice & Internship
- **Outcomes:** Licensed Practitioner, Clinical Expertise, Community Health, Advanced Studies

### M.D. (Master of Electro-Homeopathy Medicine)

- **Duration:** 2 Years (24 months)
- **Tuition:** ₹9,00,000
- **Eligibility:** B.E.M.S. degree, min 55% undergraduate
- **Syllabus:** Advanced Theory, Research Foundation, Dissertation, Specialization Tracks
- **Outcomes:** Specialist Practitioner, Research Leadership, Academic Excellence

### Ph.D. (Doctor of Philosophy in Electro-Homeopathy)

- **Duration:** 3-5 Years (36+ months)
- **Tuition:** Contact Us
- **Eligibility:** M.D. degree, Research Proposal, Interview
- **Research Areas:** Clinical Efficacy, Pharmacological Research, Comparative Medicine

### D.E.M.S. (Diploma in Electro-Homeopathy Medicine & Surgery)

- **Duration:** 2 Years (24 months)
- **Tuition:** ₹1,80,000
- **Eligibility:** 10+2, science preferred, min 17 years age
- **Features:** Practical focus, faster entry, pathway to B.E.M.S.

### C.E.M.S. (Certificate in Electro-Homeopathy Medicine)

- **Duration:** 6 Months
- **Tuition:** ₹30,000
- **Eligibility:** 10th pass, no prior experience required
- **Features:** Entry-level, affordable, pathway to D.E.M.S./B.E.M.S.

---

## Appendix A: API Scripts

| Script         | Command                                   | Purpose                 |
| -------------- | ----------------------------------------- | ----------------------- |
| Dev server     | `tsx watch --env-file .env src/index.ts`  | Hot-reload development  |
| Build          | `npm run db:generate && tsc && tsc-alias` | Production build        |
| DB push        | `prisma db push`                          | Push schema to database |
| DB migrate     | `prisma migrate dev`                      | Run migrations          |
| DB seed        | `tsx prisma/seed.ts`                      | Seed initial data       |
| Preview emails | `tsx scripts/preview-emails.ts`           | Preview email templates |

## Appendix B: Key File Sizes

| File                       | Lines | Purpose                    |
| -------------------------- | ----- | -------------------------- |
| `schema.prisma`            | 654   | Database schema            |
| `auth.ts` (routes)         | 796   | Authentication endpoints   |
| `applications.ts` (routes) | 905   | Application management     |
| `email.ts` (services)      | 430   | Email templates            |
| `courses.ts` (data)        | 295   | Course definitions         |
| `models.ts` (types)        | 284   | TypeScript interfaces      |
| `leads.ts` (routes)        | 266   | Lead management            |
| `index.ts` (API entry)     | 196   | Server setup               |
| `public.ts` (routes)       | 183   | Public endpoints           |
| `roles.ts` (types)         | 169   | RBAC definitions           |
| `middleware.ts` (portal)   | 131   | Portal auth middleware     |
| `api.ts` (types)           | 121   | API request/response types |
| `chat.ts` (routes)         | 114   | AI chatbot                 |

## Appendix C: External Service Integrations

| Service            | Purpose                                               | Config                     |
| ------------------ | ----------------------------------------------------- | -------------------------- |
| **MySQL**          | Primary database                                      | `DATABASE_URL`             |
| **Redis**          | Rate limiting, OTP storage, auth codes, session cache | `REDIS_URL` (optional)     |
| **Hostinger SMTP** | Transactional emails                                  | `SMTP_HOST/PORT/USER/PASS` |
| **Fast2SMS**       | SMS OTP delivery (India)                              | `FAST2SMS_API_KEY`         |
| **Razorpay**       | Payment processing                                    | `RAZORPAY_KEY_ID/SECRET`   |
| **Google Gemini**  | AI chatbot (gemini-flash-latest)                      | `GEMINI_API_KEY`           |
| **TinyMCE**        | Rich text editor (news/notices)                       | `TINYMCE_API_KEY`          |
| **Coolify**        | Self-hosted deployment                                | Docker-based               |

---

> **End of Documentation**
> Total Models: 25 | Total API Routes: 50+ | Total Pages: 40+
> Generated from complete codebase scan on 2026-02-27

---

## Appendix D: Admission Application Workflow (Detailed)

### Step-by-Step Application Process

The admission application is a multi-step wizard that handles the entire student admission pipeline from initial inquiry to enrollment.

#### Step 0: Email Verification

1. Applicant enters email address on `/apply` page
2. System checks if email already has an account → blocks with error
3. System checks if email has a submitted application → blocks with error
4. Rate limit: 1 OTP per email per 60 seconds
5. 6-digit OTP generated and stored in Redis (or in-memory fallback)
6. OTP sent via SMTP email (also logged to terminal for dev)
7. Applicant enters OTP on frontend
8. System verifies OTP, checks expiry (5 minutes)
9. If existing DRAFT application found for this email → returns draft data for resume
10. Frontend proceeds to Step 1 with verified email

#### Step 1: Personal Information

Collected fields:

- Full Name (required)
- Date of Birth (required, used for student verification later)
- Gender (required)
- Email (pre-filled from OTP verification)
- Phone number (required)
- Father's Name
- Blood Group
- Religion
- Address, City, State, Pincode

#### Step 2: Education Details

Collected fields:

- Previous qualification (10+2 or equivalent)
- Board/University name
- Year of passing
- Percentage/CGPA
- Program choice (BEMS, MD, PhD, DEMS, CEMS)

#### Step 3: Document Upload

Required documents:

- Passport Size Photo (JPEG/PNG/WebP/HEIC, max 10MB)
- Aadhar Card / ID Proof
- 10th Mark Sheet
- 12th Mark Sheet
- Other certificates (optional)

Upload process:

1. Frontend sends file via `POST /applications/upload` (multipart)
2. Server validates MIME type and size
3. File saved to `uploads/applications/{year}_{name}_{shortId}/{fieldName}_{timestamp}.{ext}`
4. URL returned to frontend, stored in application's `documents` JSON array

#### Step 4: Review & Payment

1. Application summary displayed for review
2. Application fee fetched from `GET /applications/fee` (stored in AppSetting)
3. Optional: Apply coupon code via `POST /applications/validate-coupon`
   - Returns discount type (PERCENTAGE or FIXED) and value
   - Frontend calculates discounted amount
4. Razorpay checkout opens with calculated amount
5. On payment success, `paymentId` captured

#### Step 5: Submission

1. `POST /applications/submit` with: id, paymentId, feeAmount, couponCode
2. Server validates application exists and is DRAFT
3. If coupon used, increments coupon `usedCount`
4. Application status changed to SUBMITTED
5. Payment record created in `payments` table
6. Confirmation email sent with:
   - Application ID (shortened + full)
   - Payment details (method, last4, UPI ID, etc.)
   - "What happens next" steps
7. API fetches Razorpay payment details for email enrichment

#### Draft Save Mechanism

- Application auto-saved at each step via `POST /applications/draft`
- Uses UUID-based upsert (create if new, update if exists)
- Stores all step data in `stepData` JSON field
- Applicants can close browser and resume later (draft retrieved on OTP verification)
- Only DRAFT applications can be updated
- Abandoned drafts can be deleted via `DELETE /applications/draft`

### Admin Approval Workflow

When admin approves an application (`POST /applications/:id/approve`):

1. **Preview** — Admin first previews via `GET /applications/:id/preview-approval`
   - Shows expected roll number (peeked, not committed)
   - Shows expected batch name (e.g., "26BEMS")
   - Shows resolved program name

2. **Approval Transaction** (atomic — all or nothing):
   a. Create User account (email, hashed temp password, role=STUDENT)
   b. Create Profile (full name, phone, DOB, gender, blood group, religion, address, avatar from passport photo)
   c. Find or create Batch by naming convention (e.g., "26BEMS")
   d. Generate Roll Number via atomic sequence (e.g., "26WMCH1001")
   e. Generate Enrollment Number (e.g., "WMCH-2026-26WMCH1001")
   f. Create Student record (linked to profile, batch, application)
   g. Update Application status to APPROVED

3. **Post-Approval**:
   - Send approval email with: roll number, login email, temporary password
   - Student must change password on first login (`mustChangePassword: true`)
   - Student is auto-enrolled with email 2FA enabled

### Admin Rejection Workflow

When admin rejects an application (`POST /applications/:id/reject`):

1. Application status changed to REJECTED
2. Rejection email sent to applicant
3. Rejection email is professional and encouraging (apply again next cycle)

---

## Appendix E: Lead CRM System (Detailed)

### Lead Lifecycle

```
Website Visitor → Inquiry Form → NEW Lead
                                    │
                      Admin Review ──┤
                                    │
                              CONTACTED (phone/email follow-up)
                                    │
                        ┌───────────┼───────────┐
                        │                       │
                    ADMITTED                 REJECTED
                    (application             (not interested
                     submitted)               or not eligible)
```

### Lead Sources

- `website` — Contact form or lead capture popup
- `referral` — Word of mouth
- `social` — Social media inquiry
- Custom source tracking via `source` field

### Lead Management Features

1. **Kanban Board** (`KanbanBoardView.tsx`)
   - Drag-and-drop between status columns (NEW → CONTACTED → ADMITTED/REJECTED)
   - Visual pipeline management

2. **Analytics View** (`LeadAnalyticsView.tsx`)
   - Lead source distribution (pie chart)
   - Conversion funnel metrics
   - Time-to-contact analytics

3. **Smart Inbox** (`SmartInboxView.tsx`)
   - Communication history per lead
   - Activity timeline

4. **Lead Profile** (`LeadProfileDrawer.tsx`)
   - Full lead details in side panel
   - Activity log with types: note, email, call, system, status_change
   - Linked applications

### Lead Activity Types

| Type            | Created When           |
| --------------- | ---------------------- |
| `note`          | Admin adds manual note |
| `email`         | Email sent to lead     |
| `call`          | Phone call logged      |
| `system`        | System-generated event |
| `status_change` | Lead status updated    |

### Lead Scoring

Each lead has a `score` field (0-100) that can be manually updated by admins to prioritize follow-ups.

---

## Appendix F: Faculty Management (Detailed)

### Faculty Onboarding Flow

1. Admin creates faculty via `POST /admin/faculty`:
   - Provides: email, fullName, department, designation, qualifications, bio
   - Optional: dateOfBirth, gender, bloodGroup, joiningDate, specialization, experience
2. System auto-generates:
   - Faculty ID (sequential: WMCH-F-001)
   - URL slug (kebab-case from name)
   - Temporary password (8-char hex)
   - User account (role=TEACHER, mustChangePassword=true, email2FA=true)
   - Profile record
3. Welcome email sent with: Faculty ID, login email, temp password, department
4. Faculty logs in → forced password change → 2FA setup

### Faculty-Subject Assignments

- Managed via `/admin/faculty-subjects` (AssignmentManager component)
- Composite key: `[facultyId, subjectId, batchId]`
- One faculty can teach multiple subjects across multiple batches
- Assignments drive: attendance marking rights, exam creation rights

### Faculty Profile Fields

| Field          | Type   | Description                          |
| -------------- | ------ | ------------------------------------ |
| facultyId      | String | Auto-generated (WMCH-F-XXX)          |
| department     | String | Academic department                  |
| designation    | String | Professor, Associate Professor, etc. |
| qualifications | Json[] | Degrees and certifications           |
| bio            | Text   | Professional biography               |
| slug           | String | URL-safe identifier                  |
| specialization | String | Area of expertise                    |
| experience     | String | Years/description of experience      |
| documents      | Json[] | Uploaded documents                   |

---

## Appendix G: Redis Architecture

### Redis Key Patterns

| Pattern                | TTL       | Purpose                        |
| ---------------------- | --------- | ------------------------------ |
| `auth:code:{code}`     | 30s-10min | Short-lived auth code → tokens |
| `auth:2fa:{token}`     | 5min      | Temp 2FA session               |
| `auth:lockout:{email}` | 16min     | Account lockout tracking       |
| `app:otp:{email}`      | 5min      | Application email OTP          |
| `lead:otp:{email}`     | 5min      | Lead email OTP                 |
| `rl:{ip}:{path}`       | varies    | Rate limiting counter          |

### Graceful Degradation

When Redis is unavailable (no `REDIS_URL` configured):

- All features fall back to in-memory Maps
- In-memory stores cleaned every 60 seconds
- Single-instance only (no distributed locking)
- Suitable for development and small deployments

### Redis Connection

```typescript
// Supports standard redis:// and TLS rediss:// URLs
// Auto-detects TLS from protocol
// Accepts self-signed certs (for Coolify internal Redis)
// Max 3 retry attempts with exponential backoff
// Graceful error logging (no crashes)
```

---

## Appendix H: Security Measures

### API Security

1. **Helmet/Secure Headers** — cross-origin resource policy, CSP
2. **CORS** — Whitelisted origins only (portal + landing)
3. **Rate Limiting** — Per-route, per-IP limits (Redis-backed)
4. **JWT** — Short-lived access tokens (1hr), long-lived refresh (7d)
5. **bcrypt** — Password hashing with 12 salt rounds
6. **Account Lockout** — 5 failed attempts → 15min lock
7. **Anti-Enumeration** — Consistent responses for invalid users
8. **Path Traversal Prevention** — `..` stripped from upload paths
9. **File Type Validation** — MIME type whitelist for uploads
10. **Input Validation** — Zod schemas on all endpoints
11. **XSS Prevention** — HTML escaping in email templates
12. **CSPRNG** — Cryptographically secure OTP generation
13. **Session Management** — DB-backed sessions, expiry enforcement

### Portal Security

1. **JWT Signature Verification** — Edge-compatible via `jose`
2. **2FA Gate** — App-based 2FA mandatory for portal access
3. **RBAC** — Role + permission checks at middleware level
4. **Silent Refresh** — Automatic token renewal
5. **Cookie Security** — httpOnly cookies for tokens
6. **Moderator Restrictions** — Path-level access controls

### Data Security

1. **Environment Secrets** — JWT secrets crash on missing (no fallback)
2. **Redis TLS** — Supports encrypted connections
3. **SMTP SSL** — Port 465 with SSL
4. **Razorpay Signature** — Server-side payment verification

---

## Appendix I: Error Handling Patterns

### API Error Responses

All API responses follow a consistent format:

```typescript
// Success
{ "success": true, "data": { ... } }

// Error
{ "success": false, "error": "Human-readable message" }

// Validation Error
{ "success": false, "errors": { "fieldErrors": {...}, "formErrors": [...] } }

// Paginated
{ "success": true, "data": [...], "pagination": { "page": 1, "limit": 50, "total": 100, "totalPages": 2 } }
```

### HTTP Status Codes Used

| Code | Meaning               | Used For                                      |
| ---- | --------------------- | --------------------------------------------- |
| 200  | OK                    | Successful GET/PATCH/POST                     |
| 201  | Created               | Successful resource creation                  |
| 400  | Bad Request           | Validation errors, invalid input              |
| 401  | Unauthorized          | Missing/invalid auth token                    |
| 403  | Forbidden             | Insufficient permissions                      |
| 404  | Not Found             | Resource not found                            |
| 409  | Conflict              | Duplicate resource (email exists)             |
| 429  | Too Many Requests     | Rate limit exceeded                           |
| 500  | Internal Server Error | Unhandled errors (details logged server-side) |
| 503  | Service Unavailable   | AI service not configured                     |

### Global Error Handler

```typescript
app.onError((err, c) => {
  // Log full error server-side (never exposed to client)
  console.error(`[${new Date().toISOString()}] Unhandled error:`, err.message);
  return c.json({ success: false, error: "Internal Server Error" }, 500);
});
```

---

## Appendix J: App Settings Keys

The `app_settings` table stores dynamic configuration:

| Key                  | Type    | Description                                |
| -------------------- | ------- | ------------------------------------------ |
| `college_name`       | String  | Full college name                          |
| `college_short_name` | String  | Short name for roll numbers (e.g., "WMCH") |
| `tagline`            | String  | College tagline                            |
| `admission_open`     | Boolean | Whether admissions are currently open      |
| `admission_year`     | Number  | Current admission year                     |
| `admission_deadline` | String  | Application deadline date                  |
| `phone`              | String  | College contact phone                      |
| `email`              | String  | College contact email                      |
| `address`            | String  | College address                            |
| `application_fee`    | Number  | Application fee amount in INR              |

---

> **End of Complete System Documentation**
> **Line Count Target: 2000+ lines**
> **Sections: 22 main + 10 appendices**
> **Models: 25 | API Routes: 50+ | Pages: 40+ | Email Templates: 9**
> **Generated from exhaustive codebase scan on 2026-02-27**

---

## Appendix K: Student Verification System

### Public Verification Endpoint

Any person can verify a student's enrollment status via the public landing page at `/verify-student`.

**Request:** `POST /public/verify-student`

```json
{ "rollNumber": "26WMCH1001", "dob": "2000-05-15" }
```

**Process:**

1. Find student by `rollNumber` in `students` table
2. Load profile, batch, program, and application data
3. Check profile `dateOfBirth` first
4. If missing, backfill from application `stepData.personalInfo.dob`
5. If avatar missing, backfill from application passport photo document
6. Persist any backfilled data to profile
7. Compare DOB (date-only comparison, timezone-safe)
8. On match: return public student details

**Response (on success):**

```json
{
  "success": true,
  "data": {
    "name": "Student Name",
    "avatarUrl": "/uploads/applications/.../photo.jpg",
    "rollNumber": "26WMCH1001",
    "enrollmentNumber": "WMCH-2026-26WMCH1001",
    "program": "Bachelor of Electro-Homeopathy Medicine & Surgery",
    "batch": "26BEMS",
    "status": "ACTIVE",
    "admissionDate": "2026-02-27"
  }
}
```

### Data Backfill Logic

The verification endpoint includes smart backfilling:

- If `profile.dateOfBirth` is null → extracts from `application.stepData.personalInfo.dob`
- If `profile.avatarUrl` is null → extracts from `application.documents` (passport photo)
- Backfilled data persisted to profile for future lookups
- Non-critical: backfill failures are logged but don't block verification

---

## Appendix L: Batch Management

### Batch Naming Convention

- Format: `{2-digit year}{programShortName}`
- Example: `26BEMS` = 2026 intake of BEMS program
- Auto-created during application approval if not exists

### Batch Fields

| Field           | Type         | Description                       |
| --------------- | ------------ | --------------------------------- |
| id              | CUID         | Primary key                       |
| programId       | FK → Program | Associated program                |
| name            | String       | Batch identifier (e.g., "26BEMS") |
| currentSemester | Int          | Current semester (default: 1)     |
| startDate       | Date         | Batch start date                  |
| endDate         | Date         | Expected graduation date          |

### Batch Auto-Creation

During application approval:

1. Resolve program from application (programId or stepData fallback)
2. Build expected batch name: `{yearPrefix}{programShortClean}`
3. Search for existing batch with matching program + name
4. If not found → auto-create with:
   - Start date: August 1st of current year
   - End date: start + program's `durationMonths`

---

## Appendix M: Coupon System

### Coupon Types

| Type         | Value        | Example                  |
| ------------ | ------------ | ------------------------ |
| `PERCENTAGE` | % off        | 50% off application fee  |
| `FIXED`      | ₹ amount off | ₹200 off application fee |

### Validation Rules

- Code must exist and be `active: true`
- Not expired (`expiresAt` check)
- Usage limit not reached (`usedCount < maxUses`)
- Case-insensitive (uppercased before lookup)

### Usage Tracking

- `usedCount` incremented on application submission
- `maxUses` is nullable (unlimited if null)

---

## Appendix N: Notice & Communication System

### Notice Targeting

| Target Role | Visible To    |
| ----------- | ------------- |
| `all`       | Everyone      |
| `student`   | Students only |
| `teacher`   | Teachers only |
| `admin`     | Admins only   |

### News System

- News articles with unique slugs for SEO-friendly URLs
- Rich text content (HTML via TinyMCE editor)
- Image URL support
- Tag-based categorization (JSON array)
- Published date tracking

### Event System

- Calendar events with date, location, description
- Image support
- Active/inactive toggle
- Future events listing (auto-filtered by date)

---

## Appendix O: Complete File Inventory

### Root Configuration (5 files)

- `package.json` — Workspace config, scripts
- `turbo.json` — Build pipeline
- `tsconfig.base.json` — Shared TS config
- `.env` / `.env.example` — Environment variables
- `.dockerignore` — Docker build exclusions
- `.gitignore` — Git exclusions

### Landing App (46 source files)

- 18 pages (.astro)
- 17 interactive islands (.tsx)
- 7 layout/component files (.astro)
- 1 global CSS file
- 1 utility library
- 1 PDF generator
- 1 Astro config

### Portal App (88+ source files)

- 22+ page files
- 30+ feature components
- 8 dashboard chart components
- 3 layout files
- 1 middleware file
- 1 Next.js config
- 1 AI chatbot component + CSS

### API Package (41 source files)

- 1 entry point (index.ts)
- 3 library files (jwt, redis, sequence)
- 1 database client (db.ts)
- 3 middleware files
- 2 service files (email, sms)
- 16 admin route files
- 5 public/auth/application route files
- 3 student route files
- 5 teacher route files
- 1 chat route file
- 1 profile route file

### Types Package (4 source files)

- models.ts (284 lines — 25+ interfaces)
- roles.ts (169 lines — RBAC system)
- api.ts (121 lines — request/response types)
- index.ts (re-exports)

### Data Package (7 source files)

- courses.ts (295 lines — 5 full program definitions)
- contact.ts, faqs.ts, testimonials.ts, blogs.ts, stipend.ts
- index.ts (re-exports)

### UI Package (10 source files)

- 7 components (badge, button, chart, checkbox, data-table, input, label)
- 1 utility library (cn function)
- 1 theme CSS file
- 1 index re-export

### Prisma (3 files)

- schema.prisma (654 lines — 25 models, 10 enums)
- seed.ts — Database seeder
- seed-accounts.ts — Default account seeder

### Dockerfiles (3 files)

- apps/landing/Dockerfile (39 lines)
- apps/portal/Dockerfile (41 lines)
- packages/api/Dockerfile (66 lines)

**Total Source Files: ~200+**
**Total Lines of Source Code: ~15,000+**

---

> **WMCH Pro — Complete System Documentation**
> This document contains the exhaustive technical specification of the WMCH Pro college management system.
> For questions, contact the development team.

---

## Appendix P: College Public Information & Curriculum

_This section contains the exact public information listed on the landing pages. Use this to accurately answer prospective student questions._

### College Identity & History

- **Name:** Wadeh Medical College & Hospital (WMCH)
- **Short Name:** WMCH
- **Tagline:** Revive, Restore, Renew.
- **Founded:** 2023 in Nalhati, Birbhum.
- **Vision:** To be India's most trusted institution for Electro-Homeopathy education — producing competent practitioners who revive natural healing.
- **Mission:** To deliver rigorous medical education integrating Electro-Homeopathy with modern research and provide affordable healthcare.
- **Leadership:** MD. Wahidur Rahaman (Chairman & Founder), Snehashis Mukherjee (Technical Architect), Samiul Hoque (SEO Expert)

### Contact Information

- **Phone:** 9564400943
- **Email:** admissions@wadeh.in
- **Website:** www.wadeh.in
- **Address:** Nazrul Palli, near Jumma Masjid, Nalhati, Birbhum, West Bengal 731243, India.
- **Working Hours:** Weekdays 9:00 AM - 6:00 PM. Saturday 9:00 AM - 2:00 PM. Sunday Closed.
- **Hospital Services:** OPD with Medicine, IPD with patient care.

### Academic Programs (Courses)

#### 1. B.E.M.S. (Bachelor of Electro-Homeopathy Medicine & Surgery)

- **Duration:** 4.5 Years (54 months)
- **Tuition Fee:** 10 Lakhs (₹10,00,000)
- **Eligibility:** 10+2 with PCB (Physics, Chemistry, Biology), Minimum 50% aggregate marks.
- **Description:** Comprehensive undergraduate program combining traditional principles with modern medical science.
- **Syllabus:** Foundation Studies, Core Medical Sciences, Clinical Training, Advanced Practice & Internship.
- **Outcomes:** Licensed Practitioner, Clinical Expertise, Community Health worker.

#### 2. M.D. (Master of Electro-Homeopathy Medicine)

- **Duration:** 2 Years (24 months)
- **Tuition Fee:** 9 Lakhs (₹9,00,000)
- **Eligibility:** B.E.M.S. or equivalent degree, Minimum 55% in undergraduate.
- **Description:** Advanced postgraduate program focused on research, advanced therapeutics, and clinical leadership.
- **Syllabus:** Advanced Theory & Research Foundation, Research & Dissertation, Specialization Tracks.
- **Outcomes:** Specialist Practitioner, Research Leadership, Academic positions.

#### 3. Ph.D. (Doctor of Philosophy in Electro-Homeopathy)

- **Duration:** 3-5 Years
- **Tuition Fee:** Contact Us
- **Eligibility:** Master's degree (M.D.) in Electro-Homeopathy, Research Proposal, Interview.
- **Description:** The pinnacle of academic achievement contributing groundbreaking research to the field.

#### 4. D.E.M.S. (Diploma in Electro-Homeopathy Medicine & Surgery)

- **Duration:** 2 Years (24 months)
- **Tuition Fee:** 1.8 Lakhs (₹1,80,000)
- **Eligibility:** 10+2 or equivalent, Science background preferred, Minimum 17 years age.
- **Description:** Fast-track diploma focused on practical skills and foundational knowledge. Pathway to B.E.M.S.
- **Syllabus:** Foundation & Basic Sciences, Clinical Practice & Application, Practical Training.

#### 5. C.E.M.S. (Certificate in Electro-Homeopathy Medicine)

- **Duration:** 6 Months
- **Tuition Fee:** ₹30,000
- **Eligibility:** 10th pass or equivalent. No prior medical experience required.
- **Description:** Entry-level foundation course for those wanting to explore holistic healthcare.
- **Syllabus:** Introduction, Health & Wellness, Practical Application.

### Scholarships & Financial Assistance

- **Stipend Program:** Financial assistance available for eligible merit students to support their education and living expenses during the course duration.

### Frequently Asked Questions (from website)

**Q: Is B.E.M.S. a recognized degree?**
_A: Yes, B.E.M.S. is a comprehensive degree program designed to train students in Electro-Homeopathy. Graduates are eligible to practice as qualified practitioners._

**Q: Can I pursue M.D. after B.E.M.S.?**
_A: Absolutely! B.E.M.S. graduates are eligible to pursue M.D. in Electro-Homeopathy or other postgraduate programs in allied health sciences._

### Admissions & Applications Flow

1. **Apply Online:** Prospective students visit `/apply`.
2. **Email Verification:** An OTP verifies the email address before the application starts.
3. **Form Filling:** Personal details, educational background, document uploads (ID, Photo, Marksheets).
4. **Payment:** A nominal application fee is paid securely via Razorpay (discount coupons available).
5. **Review:** The admin team reviews the application and documents on the portal. Approved applicants are assigned a Roll Number.
