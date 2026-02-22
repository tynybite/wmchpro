# PLAN.md - Student Roll Number Generation

## 🎯 Task Objective

Implement an automatic, unique, and incremental roll number generator for students based on the requested formula:
`[YEAR (2-digit)]` + `[COLLEGE SHORT NAME]` + `[PROGRAM CODE]` + `[INCREMENTAL COUNTER (3-digit)]`
Example: **26WMCH1001**

## 🧩 Formula Breakdown

For `26WMCH1001`:

1. `26` -> 2-digit academic admission year (from `appSettings` or student's `admissionDate`).
2. `WMCH` -> The College Short Name (from `appSettings.college_short_name`).
3. `1` -> Program/Course Code (e.g., `1` for CEMS, `2` for DEMS, etc.).
4. `001` -> The 3-digit incremental counter for that specific year and program.

## 🏗 Architecture & Features (Proposed)

### 1. Database Schema Updates

- Add a new table/model called `Sequence` to strictly track and increment counters to prevent race conditions during concurrent admissions.

```prisma
model Sequence {
  id    String @id @default(cuid())
  name  String @unique // e.g., "ROLL_2026_1"
  value Int    @default(0)
}
```

### 2. Program Code Mapping

We will assign a single-digit integer code to each program inside a unified utility function (or add a new `code Int` field to the `Program` model).

- e.g., CEMS = 1, DEMS = 2, BEMS = 3, MD = 4, PHD = 5.

### 3. Generation Logic (Backend Utility)

Create a utility function `generateRollNumber(studentId, batchId, admissionDate)`:

1. Fetch the `admission_year` from app settings (or fallback to `admissionDate.getFullYear() % 100`).
2. Fetch the program details for the student's batch to get the `Program Code`.
3. Build the Sequence Name: `ROLL_${year}_${programCode}`.
4. Atomically increment the sequence in the database.
5. Format the Counter with padding (e.g., `001`).
6. Assemble strings: `${year}WMCH${programCode}${paddedCounter}`.

### 4. Integration Points

- **API `POST /admin/students`**: When an admin manually adds a student, generate the Roll Number automatically before inserting the `Student` record.
- **API `PATCH /admin/students/:id`**: Allow the admin to regenerate or assign a roll number if one is missing.

## 🚀 Execution Phases (Phase 2 - After Approval)

### Parallel Group 1: Database (Backend)

- Update `schema.prisma` with the `Sequence` model and run `npx prisma db push`.
- Create `packages/api/src/lib/sequence.ts` to handle atomic increments.

### Parallel Group 2: API (Backend)

- Create `generateRollNumber` utility logic.
- Update `packages/api/src/routes/admin/students.ts` to automatically assign roll numbers upon student creation.

### Parallel Group 3: Polish (UI & Testing)

- Display the generated Roll Number vividly on the Student Profile UI (`StudentProfile.tsx`).
- Run `lint_runner.py` and manually verify roll number generation via creating a dummy student.
