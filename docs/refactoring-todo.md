# Refactoring TODO – maintainability hot spots

_Analysis date: 2026-12-18 · based on master @ `a6f7329` · source: graphify code graph (`npm run graph`) + manual review._

Files were ranked by size, number of symbols, fan-in (how many files depend on it), fan-out (how many files it imports), `useState` count and `any` casts. Admin code is where the debt is; the public site is in reasonable shape. No import cycles were found.

## Priority list

### 1. Merge the three admin "manager" screens (highest value, low risk)
- [x] `src/components/admin/FeaturesManager.tsx` (589 lines, 11 `useState`, 4 fetches)
- [x] `src/components/admin/CategoriesManager.tsx` (461 lines, 8 `useState`, 4 fetches)
- [x] `src/components/admin/NeighborhoodsManager.tsx` (537 lines, 8 `useState`, 3 fetches, 3 `any`)

_Done on 2026-12-20, as the `src/modules/catalogue/` module instead of one generic manager: [plan](2-admin-managers-refactoring-plan.md). The text below is the original idea._

Near-identical list / create / edit / delete screens. Extract a generic `AdminEntityManager` (columns + form fields + endpoint as config) and keep only entity-specific fields per screen. Expected saving: ~1,000 lines.

### 2. Split `PropertyForm`
- [x] `src/components/admin/PropertyForm.tsx` (881 lines, one component)
  - Inline `PropertyFormSchema` (line ~21) duplicates validation that belongs in `src/lib/validations.ts`.
  - `handleFormSubmit` (~130 lines) mixes property save, image upload/delete and feature linking. Split into helpers / a `usePropertySubmit` hook.
  - Break the form into sections (basics, location, details, features, images).

_Done on 2026-12-20, as the `src/modules/listings/` module: [plan](3-property-form-refactoring-plan.md). The text above is the original idea._

### 3. Slim down the admin properties page
- [x] `src/app/admin/properties/page.tsx` (379 lines, 17 `useState`, 4 `any`, highest admin fan-out)
  - Move filter/selection/pagination state into a reducer or URL search params.

_Done on 2026-12-21, as the `inventory` context of `src/modules/listings/`: [plan](4-admin-properties-refactoring-plan.md). The text above is the original idea._

### 4. CRM typing and size
- [ ] `src/lib/queries/crm.ts` (497 lines, 28 `any`, used by 10 files) – add the CRM tables to `database.generated.ts` (regenerate types) to drop the `as any` cast pattern.
- [ ] `src/components/admin/crm/ContactInfoCard.tsx` (564 lines, 12 `useState`) – split view vs. edit mode; move fetches to `crm-client.ts`.
- [ ] Also large: `crm/ActivityTimeline.tsx` (480), `crm/TasksSection.tsx` (385), `crm/LinkedProperties.tsx` (346).

### 5. High fan-in modules (change with care)
Not complex, but most of the app depends on them, so changes ripple:
- `src/lib/utils.ts` – used by 53 files
- `src/types/property.ts` – used by 41 files (40 symbols)
- `src/lib/supabase/server.ts` – used by 32 files
- `src/config/site.ts` – used by 26 files

## Lower priority
- `src/app/api/admin/features/[id]/route.ts` (311 lines) – long, partly because admin auth must stay inlined per handler (see CLAUDE.md); review for other duplication only.
- `src/components/property/PropertyGalleryLightbox.tsx` (442) and `src/components/chat/ChatWidget.tsx` (421) – large client islands, fine for now.
- Public pages with the highest fan-out (`(site)/properties/[id]/page.tsx` 26 imports, `(site)/properties/page.tsx` 25) are under 211 lines each – OK.
