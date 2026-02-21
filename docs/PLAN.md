# Orchestration Plan: Complete Codebase Audit for `wmchpro`

## 1. Goal

Provide a comprehensive codebase report for the `wmchpro` workspace (including `landing` and `portal` apps), analyzing issues, vulnerabilities, security concerns, code quality (what's bad/good), and optimization opportunities.

## 2. Approach: Multi-Agent Orchestration

We will use Phase 2 (Implementation) to run multiple specialized agents in parallel to inspect every aspect of the codebase.

### Agents Involved (Minimum 3 required)

- **`security-auditor`**: Will run the `.agent/skills/vulnerability-scanner/scripts/security_scan.py` and manually check for A01-A10 (OWASP 2025) vulnerabilities.
- **`performance-optimizer` & `seo-specialist`**: Will review `landing` and `portal` for Core Web Vitals, SEO fundamentals (E-E-A-T), and bundle sizes.
- **`backend-specialist` & `frontend-specialist`**: Will perform deep code quality reviews using `code-review-checklist`, looking for anti-patterns (magic numbers, deep nesting, missing error handling).

## 3. Execution Steps (Post-Approval)

1. **Automated Security Scan**: Run global `security_scan.py` to get a baseline of vulnerabilities.
2. **Lint & Type Check**: Run project-wide `npm run lint` / type checks to find programmatic errors.
3. **Deep Component Audit**:
   - Identify critical paths: Authentication, Data fetching, Route handlers, Forms.
   - Review architectural decisions (e.g., how the apps share packages).
4. **Synthesis & Reporting**: Generate a final `Orchestration Report` detailing all findings, categorized by Severity/Impact, with actionable remediation steps.

## 4. Verification

The final step will be running the testing protocols (`playwright_runner.py`) and standard `.agent` checklists to ensure all identified checks are formally reported.
