# Admin Panel Completion - Platform Engineering Approach

## Goal
Build reusable generic admin components (DataTable, DataForm) to rapidly make all non-functional admin pages (Faculty, News, Notices, etc.) functional, and replace hardcoded dashboard data with real API metrics. Includes a final security audit.

## Tasks
- [ ] Task 1: Create Generic `DataTable` and `DataForm` UI components in `apps/portal` → Verify: Render correctly with mock data.
- [ ] Task 2: Standardize Admin API Response patterns in `packages/api` → Verify: Endpoints return a consistent envelope.
- [ ] Task 3: Implement Dashboard Stats API (`/admin/dashboard/stats`) and update `admin/page.tsx` → Verify: Dashboard shows real DB stats for Leads, Applications, etc.
- [ ] Task 4: Implement Faculty CRUD API and integrate `DataTable` in `admin/faculty` → Verify: Can add/edit/delete Faculty from Admin UI.
- [ ] Task 5: Implement News CRUD API and integrate `DataTable` in `admin/news` → Verify: Can add/edit/delete News items.
- [ ] Task 6: Implement Notices CRUD API and integrate `DataTable` in `admin/notices` → Verify: Can add/edit/delete Notices.
- [ ] Task 7: Run Security Audit script (`security_scan.py`) and fix critical blockers → Verify: Audit passes without high-severity issues.

## Done When
- [ ] All placeholder "coming soon" pages are replaced with working data tables.
- [ ] Dashboard displays live data from the database.
- [ ] System passes the security scan check.
