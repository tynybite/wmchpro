# Wadeh SEO and Knowledge Panel Optimization Plan

## Objective

To achieve a rich Google Search result for "wadeh" comparable to the Knowledge Panel and detailed sitelinks seen for "Sun Web Service," we need to implement best-in-class `<head>` meta properties, JSON-LD Schema.org structured data, and semantic HTML structure.

> [!IMPORTANT]
> The large panel on the right side of the search result is a **Google Knowledge Panel**, specifically derived from a **Google Business Profile (formerly Google My Business)**.
> **Manual User Action Required:** The business owner must register "Wadeh Medical College & Hospital" on Google Business Profile, verify the address, and fill in complete details (phone, logo, website, opening hours, products/programs). This cannot be done via code. The code changes below will feed structured data to corroborate this profile.

## Proposed Changes

### 1. Comprehensive Structured Data (Schema.org)

- **LocalBusiness / CollegeOrUniversity Schema:** Expand the existing `EducationalOrganization` schema in `apps/landing/src/pages/index.astro` to include exact details matching the Google Business Profile (logo, address, geo-coordinates, telephone).
- **WebSite Schema:** Add `WebSite` schema with a `potentialAction` (SearchAction) to encourage Google Sitelinx search boxes.
- **Site Navigation Element Schema:** Ensure navigation menus are semantically structured so Google knows exactly which subpages to promote as sitelinks.

### 2. OpenGraph and Meta Tags

- Refine `<title>` and `<meta name="description">` to perfectly encapsulate the college brand, ensuring keywords appear naturally (E-E-A-T principles).
- Explicitly set `og:image` and `og:logo` tags to ensure Google associates the visual assets with the brand search.

### 3. Sitelinks Optimization

- Sitelinks are generated automatically by Google based on site structure and user behavior. We will ensure the main programs (B.E.M.S, M.D., etc.) are in a highly crawlable format on the homepage with clear `<nav>`, deep linked anchored headers, and clean URLs so Google promotes them below the main search result.

## Orchestration Plan (Phase 2 - Execution)

Once this plan is approved, we will orchestrate the following agents in parallel:

- **`seo-specialist`**: Injects advanced structured data into `BaseHead.astro` and `index.astro`. Updates all meta labels.
- **`frontend-specialist`**: Audits and adjusts `Navbar.astro` and inner `<nav>` structures for clearer sitelink generation by Google crawlers mapping `H1`, `H2` hierarchy.
- **`test-engineer`**: Validates the `sitemap.xml` and `robots.txt` output to ensure complete indexing.

## Verification Plan

### Automated Tests

- Run `npm run typecheck` to ensure the new schema structures do not break existing TypeScript interfaces.
- Run `npm run lint` to ensure code quality is maintained.

### Manual Verification

- Review the generated output in the `/apps/landing/dist` folder (or via dev server) and test the homepage markup using the [Google Rich Results Test](https://search.google.com/test/rich-results) tool to confirm that `CollegeOrUniversity` and `WebSite` schemas are valid.
- The user will verify that the site structure is clean and matches the meta tag requirements.
