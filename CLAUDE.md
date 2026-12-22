# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Nova Nest Real Estate** is a Bulgarian real estate platform built for Stara Zagora. The application is Bulgarian-only. It provides property listings, search/filtering, neighborhood pages, SEO-optimized structured data, and an admin panel for managing properties, inquiries, and testimonials.

## Technology Stack

- **Framework**: Next.js 15 with App Router (using Turbopack for fast builds)
- **Language**: TypeScript (strict mode enabled)
- **Database**: Supabase (PostgreSQL with generated types)
- **Styling**: Tailwind CSS v4 with custom design tokens
- **UI Components**: Radix UI primitives + custom components
- **Forms**: React Hook Form + Zod validation
- **Fonts**: Inter (Latin + Cyrillic subsets via next/font)
- **i18n**: Bulgarian only (`bg`); old `/en/*` URLs permanently redirect to `/` via `next.config.ts` redirects

## Essential Commands

### Development
```bash
npm run dev          # Start dev server with Turbopack (port 3000)
npm run build        # Production build with Turbopack
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript type checking without emitting files
npm run test         # Run the Vitest suite once (npm run test:watch to watch)
npm run test:mutation -- --mutate <file>  # Stryker mutation run on one file (80% break threshold, see stryker.config.json)
npm run ci           # Run type-check, lint, tests, and build (for CI/CD pipelines)
```

**Tests**: Vitest + React Testing Library + MSW in jsdom (`vitest.config.mts`, setup in `src/test/`). They run without Supabase. Three kinds exist so far:
- **Unit tests** next to the code in `src/modules/catalogue/**/__tests__/` (see [Modules](#12-modules-ddd--hexagonal)), and `src/lib/__tests__/utils.test.ts`.
- **Characterisation tests** of the three admin screens on Настройки: `FeaturesManager`, `CategoriesManager` and `NeighborhoodsManager` (`src/components/admin/__tests__/<X>Manager.characterisation.test.tsx`). They pin today's behaviour: they only use roles, labels and visible text, plus an in-memory fake of each screen's API (`src/test/fakes/{features,categories,neighborhoods}-backend.ts`). Never mock `fetch`, hooks or modules there, and never assert on CSS classes or internals. Tests named `quirk:` record odd current behaviour; change one only on purpose. What each suite covers, its mutation score and its survivors are in `docs/characterisation/<X>Manager.md`.
- **Characterisation tests of the property form** (`src/components/admin/__tests__/PropertyForm.{create,edit,photos}.characterisation.test.tsx`), under the same rules. They share `src/test/property-form.tsx` and run against `src/test/fakes/properties-backend.ts`, which stands in for the admin property routes and Supabase Storage. See `docs/characterisation/PropertyForm.md`.
- **Characterisation tests of the admin list "Имоти"** (`src/components/admin/__tests__/PropertiesPage.{browse,remove}.characterisation.test.tsx`), under the same rules. They render the page itself, share `src/test/properties-page.tsx` and run against `src/test/fakes/admin-listings-backend.ts`, which answers like Supabase's HTTP API and the two delete routes. See `docs/characterisation/PropertiesPage.md`.
- **A smoke test** of the Настройки page (`src/app/admin/settings/__tests__/settings-page.test.tsx`): each tab shows its own screen.

Elsewhere, verify via `npm run type-check`, `npm run lint`, and manual testing in the browser.

### Environment Setup
```bash
npm run setup:env    # Copy env.example to .env.local
npm install          # Install dependencies
```

Required environment variables in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_NAME` (optional)
- `NEXT_PUBLIC_APP_URL` (optional, defaults to localhost:3000)
- `ANTHROPIC_API_KEY` (required for `/api/chat` — the AI property assistant; route returns 503 when unset)
- `OPENAI_API_KEY` (used for embeddings that power semantic search — see `openai` dependency and `src/lib/search/semantic.ts`)

## Architecture Patterns

### 1. Supabase Client Architecture

**Server-side** (RSC, Route Handlers):
- Use `getServerClient()` from `src/lib/supabase/server.ts`
- Async/await required for `cookies()` in Next.js 15+
- Access to server-only database operations

**Client-side** (Browser components):
- Use `getBrowserClient()` from `src/lib/supabase/client.ts`
- Manual cookie handling via document.cookie
- Client components must be marked with `'use client'`

### 2. Type System

**Generated Types**:
- `src/types/database.generated.ts` contains Supabase-generated database types
- Regenerate when database schema changes

**Domain Types**:
- `src/types/property.ts` - Property enums and interfaces (Bulgarian market-specific)
- `src/types/search.ts` - Search and filter types
- `src/types/admin.ts` - Admin panel types
- `src/types/forms.ts` - Form validation schemas

**Path Alias**: All imports use `@/*` alias mapping to `./src/*`

### 3. Data Fetching Patterns

**Server-side queries** (`src/lib/queries/`):
- `properties.ts` - Property listing queries (server-side)
- `features.ts` - Property features and categories
- `categories.ts` - Property categories
- `neighborhoods.ts` - Neighborhood data
- `testimonials.ts` - Testimonials with ratings (server RSC)

**Client-side queries**:
- Some query files have `-client.ts` variants for browser components
- Example: `testimonials-client.ts` for client-side testimonial fetching

**Public listing search (SSR)**:
- `/properties` is a server component that reads `searchParams` and calls `searchPropertyListings()` (`src/lib/queries/property-listings.ts`, cookie-free static client). `POST /api/properties/search` is a thin wrapper around the same function.
- URL contract helpers live in `src/lib/search/params.ts` (`urlParamsToFilters`, `buildPropertiesHref`, `PROPERTIES_PAGE_SIZE`). Filters/sort/pagination are real links or native GET forms, enhanced via `PropertiesNavigationProvider` (transition + dimmed results).
- Shared listing select clause: `src/lib/queries/listing-select.ts` (no `select *`).

**Custom Hooks** (`src/hooks/`):
- `useAuth.ts` - Authentication state
- `usePropertyViewTracking.ts` - Property view analytics

### 4. API Route Structure

All API routes in `src/app/api/` follow Next.js 15 async params pattern:

```typescript
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  // ... handle request
}
```

**Public API routes**:
- `/api/properties` - Property listings with search/filters
- `/api/properties/[id]` - Single property details
- `/api/properties/[id]/view` - Track property views
- `/api/properties/[id]/images` - Property image management
- `/api/properties/nearby` - Nearby properties
- `/api/properties/search` - Property search endpoint
- `/api/search` - Global search
- `/api/categories` - Property categories
- `/api/neighborhoods` - Neighborhood listings
- `/api/inquiries` - Submit property inquiries
- `/api/images/[id]` - Image operations
- `/api/images/[id]/primary` - Set primary image
- `/api/health` - Health check endpoint
- `/api/chat` - Streaming AI property assistant (SSE response), backed by `src/lib/chat/` (Anthropic SDK, rate-limited per IP via `rate-limit.ts`)
- `/api/search/semantic` - Vector similarity search over properties/neighborhoods via `src/lib/search/semantic.ts` (OpenAI embeddings + Supabase pgvector RPCs)

**Admin API routes** (`/api/admin/*`):
- `/api/admin/properties` - CRUD for properties
- `/api/admin/properties/[id]` - Single property operations
- `/api/admin/properties/[id]/images` - Admin image management
- `/api/admin/properties/bulk-delete` - Bulk delete properties
- `/api/admin/testimonials` - CRUD for testimonials
- `/api/admin/testimonials/[id]` - Single testimonial operations
- `/api/admin/inquiries` - Inquiry management
- `/api/admin/inquiries/[id]` - Single inquiry operations
- `/api/admin/neighborhoods` - Neighborhood management
- `/api/admin/neighborhoods/[id]` - Single neighborhood operations
- `/api/admin/categories` - Category management
- `/api/admin/categories/[id]` - Single category operations
- `/api/admin/features` - Feature management
- `/api/admin/features/[id]` - Single feature operations
- `/api/admin/dashboard` - Dashboard stats
- `/api/admin/embeddings/sync-all` - Re-generate property/neighborhood embeddings for semantic search
- `/api/admin/crm/*` - CRM contacts, activities, and tasks (see [CRM Module](#11-crm-module))

### 5. SEO Implementation

**Rules (keep these or rankings break)**:
- Every absolute URL (canonical, og:url, breadcrumbs, JSON-LD) goes through `absoluteUrl()` in `src/lib/seo/config.ts` (canonical host + trailing slash). Property URLs: `propertyPath(id, slug)` from `property-slug.ts`.
- Page titles never contain the brand – the root template appends `| Nova Nest`. Use `generateMetadata()` from `lib/seo/metadata.ts`.
- Property H1, `<title>` and breadcrumb use the fact-based `propertyHeadline()` ("Апартамент за продажба, 53 м², кв. Опълченски"); the admin `title_bg` is only a subtitle, shown via `displayTitle()` (sentence-cases ALL-CAPS). Use `neighborhoodLabel()` for "кв. X" / "село X".
- Never attach testimonials/reviews to listings (Google review-snippet policy). Listing schema = `RealEstateListing` (+ `Product` only when priced), availability from `status`.
- Pages without listings and without real text are thin content: 404 (landing combos) or `noindex,follow` + left out of the sitemap (neighborhoods, see `isNeighborhoodIndexable`).
- Admin listing mutations must call `revalidatePublicPages()` (`src/lib/revalidate.ts`) – public pages are ISR.
- NAP (name/address/phone/email) comes from `src/config/site.ts`; schema reuses it – keep it identical to the Google Business Profile.

**Keyword landing pages** (`src/lib/seo/landing.ts`, ISR):
- `/imoti-za-prodazhba/[category]/`, `/imoti-pod-naem/[category]/` (`(site)/_landing/operation-landing.tsx`), `/{neighborhood}/{category}/`
- Category URL slugs are plural (`apartamenti`, `kashti`…) mapped from DB slugs in `CATEGORY_LANDING_NAMES`.
- Apartment rooms pages ("двустайни апартаменти"): `/imoti-za-prodazhba/dvustaini-apartamenti/`, `/imoti-pod-naem/…`, `/{neighborhood}/dvustaini-apartamenti/` – slugs in `ROOM_LANDINGS` (1–3, 4 = 4+), served by the same `[[...category]]` / `[category]` routes. Which pages exist is decided only by `roomLandingsFor()` (operation: ≥1 listing; neighborhood: ≥`MIN_NEIGHBORHOOD_ROOM_LISTINGS` and fewer than its `/apartamenti/` parent, else it's a duplicate) – routes, sitemap, nav and internal links all use it. UI: `RoomTypeNav` (tiles on apartment landing pages), `RoomsQuickFilter` (one-tap rooms pills on `/properties/`).
- `/properties/` canonicalizes to the matching live landing page (`liveLandingPathFor`, incl. a single `rooms` value + apartments). Counts/stats come from `getCachedListingIndex()` (`lib/queries/listing-index.ts`) via `getLandingData()`.

**Structured Data** (`src/components/seo/`): `OrganizationSchema`/`WebsiteSchema` (root layout), `BreadcrumbSchema` (one per page), `PropertySchema`, `ItemListSchema` (landing pages), `FAQSchema` (only for FAQs visible on the page).

**Metadata/Schema generation** (`src/lib/seo/`): `metadata.ts`, `property-metadata.ts`, `neighborhood-metadata.ts`, `property-schema.ts`, `generate-schema.ts`, `breadcrumb-helpers.ts`, `og-image.tsx` (next/og with bundled Inter in `src/assets/fonts` for Cyrillic).

**Dynamic Routes**:
- `src/app/sitemap.ts` - revalidated hourly; only indexable 200 URLs
- `src/app/robots.ts` - never disallow `/_next/`
- `src/app/opengraph-image.tsx` (site card), `(site)/properties/[id]/og.jpg/route.tsx` (listing card JPEG, URL from `propertyOgImageUrl()`) - social cards
- OG image URLs must return 200 directly – a trailing-slash 308 makes Facebook/Messenger drop the image. Use a file-extension path (`og.jpg`) or an explicit trailing slash; never the `opengraph-image` file convention on dynamic routes (its hashed URL has no slash). Satori can't decode WebP – `renderOgCard` re-encodes photos to JPEG via sharp; listing cards are served as JPEG (`toJpegResponse`) – photo PNGs are ~1 MB. sharp must stay on Next's version (one libvips per process) and its native binary is added to the route via `outputFileTracingIncludes` in `next.config.ts` (tracing can't follow sharp's computed `require`). Bump `OG_CARD_VERSION` when the card changes – Facebook caches images by URL.

### 6. Bulgarian Localization

**Language**: All user-facing content is in Bulgarian (Cyrillic)
- Property types: "Апартамент", "Къща", "Офис", etc.
- Form labels and validation messages are bilingual (BG/EN)
- Bulgarian phone format: `+359 XX XXX XXXX` or `08X XXX XXXX`
- Postal codes: `6000-6999` (Stara Zagora region)

**Validation** (`src/lib/validations.ts`):
- `bgPhoneRegex` - Bulgarian phone validation
- `bgPostalCodeRegex` - Stara Zagora postal codes
- `emailRegex` - Common TLDs including `.bg`

### 7. Design System

**Tokens** – single source: `@theme` in `src/styles/globals.css` (Tailwind v4, there is no tailwind.config). Light theme only.
- Primary Navy: `#1a2642` → `bg-primary` / `text-primary` (+ `-light`, `-dark`)
- Accent Gold: `#d4af37` → `bg-accent` / `text-accent` (+ `-light`, `-dark` for hover/text on white)
- `rounded-card`, `shadow-card|soft|lift|gold`, fluid type `text-display|h2|h3`, `.reveal` (CSS-only scroll fade), `--header-h`
- Never hardcode hex values in components; use the tokens. `cn()` in `@/lib/utils` knows the custom tokens.

**Public pages are server-first & mobile-first**:
- Public routes live in the `src/app/(site)/` route group (server Header/Footer in `(site)/layout.tsx`); admin is outside it.
- Keep client components as small leaf islands; prefer links/anchors and native forms over onClick handlers.
- Design at 360–430px first: 44px min tap targets, 16px inputs, `svh/dvh`, safe-area insets, scroll-snap rows instead of JS carousels.
- Layout primitives: `Section`, `SectionHeading`, `containerClass` (`ui/section.tsx`), `Button` with `asChild` (`ui/button.tsx`).

**Saved listings ("Избрани имоти", no accounts)**:
- Property ids in `localStorage` (`nn:saved:v1`, newest first, max 50) via `src/lib/saved/store.ts` (`useSavedIds`, `toggleSaved`, `removeSaved`, `clearSaved`) – server snapshot is always empty, so SSR renders "not saved".
- `SaveButton` (heart) sits on every `PropertyCard` image (z-10 above the stretched link) and in `PropertyHeader`; `HeaderSavedLinkClient` shows the count once something is saved.
- `/izbrani/` (`site.pages.saved`) is a static noindex shell: `SavedListingsClient` calls the `getSavedListings` server action (`(site)/izbrani/actions.ts`) and renders the returned data with `SavedListingsView` (cards + comparison table); ids that no longer exist are pruned client-side. Actions return data, not JSX – client components in action JSX must already be in the page's client manifest. Not in the sitemap.

**Components** (`src/components/`):
- `ui/` - Base UI primitives (Button, Input, Card, Typography, etc.)
- `property/` - Property listing components (Card, Grid, Filters, etc.)
- `layout/` - Layout components (Header, Footer, Container, etc.)
- `admin/` - Admin panel components
- `forms/` - Form components (ContactForm, HeroSearchForm)
- `seo/` - SEO structured data components

**Spacing**: 8px grid system (use Tailwind's numeric scale)

**Typography**: Inter font loaded via next/font with CSS variable `--font-inter`

### 8. Property Data Model

Key property attributes for Bulgarian market:
- **Types**: Apartment, House, Office, Garage, Plot, Commercial
- **Status**: Sale, Rent, Sold, Rented, Reserved
- **Condition**: New, Excellent, Good, Needs Renovation, Under Construction
- **Heating**: Central (ТЕЦ), Individual Gas, Electric, Solid Fuel, None
- **Features**: Rooms, bedrooms, bathrooms, area (sqm), floor, total floors
- **Bulgarian-specific**: Parking spots, balcony, terrace, basement, attic, elevator

### 9. Neighborhood Landing Pages

**Route**: `src/app/(site)/[neighborhood-slug]/page.tsx`

Dynamic neighborhood pages with SEO optimization:
- Breadcrumb structured data
- Neighborhood-specific property listings
- Local area information and statistics
- Canonical URLs with trailing slashes

**Data**: Neighborhoods defined in `src/constants/neighborhoods.ts`

### 10. Admin Panel

**Authentication**: Supabase Auth with role-based access
- Admin routes protected via `src/lib/auth-server.ts`
- Admin profiles stored in `admin_profiles` table
- Role-based permissions system
- Feedback: use `useAdminToast()` (`src/components/admin/AdminToast.tsx`, provider mounted in `admin/layout.tsx`) instead of `alert()`; don't re-check auth in admin pages (middleware + layout do it)

**Admin Routes** (`src/app/admin/`):
- `/admin/dashboard` - Overview with stats
- `/admin/properties` - Property management with bulk operations
- `/admin/testimonials` - Testimonial CRUD
- `/admin/inquiries` - Inquiry management with status tracking
- `/admin/analytics/views` - Property view analytics
- `/admin/crm` - CRM contact list with filters and pagination
- `/admin/crm/[id]` - CRM contact detail with activity timeline and linked properties/neighborhoods

### 11. CRM Module

**Types** (`src/types/crm.ts`):
- `CrmContact`, `CrmActivity`, `CrmTask`, `CrmContactWithRelations`, `CrmTaskWithContact`
- Status: `active | inactive | closed`; Client types: `buyer | seller | renter | landlord`
- Activity types: `note | call | meeting`; Task types: `call | meeting | follow_up | other`
- Label maps: `CRM_STATUS_LABELS`, `CRM_CLIENT_TYPE_LABELS`, `CRM_ACTIVITY_TYPE_LABELS`, `CRM_TASK_TYPE_LABELS`

**Queries** (`src/lib/queries/crm.ts` server-side, `crm-client.ts` for browser components): `getCrmContacts`, `getCrmContactById`, `createCrmContact`, `updateCrmContact`, `deleteCrmContact`, `getCrmActivities`, `createCrmActivity`, `updateCrmActivity`, `deleteCrmActivity`, `linkPropertyToContact`, `unlinkPropertyFromContact`, `linkNeighborhoodToContact`, `unlinkNeighborhoodFromContact`, `getCrmDashboardStats`, plus CRUD for tasks

**API routes** (`/api/admin/crm/`):
- `GET/POST /contacts` — list with filters + create
- `GET/PUT/DELETE /contacts/[id]` — single contact CRUD
- `GET/POST /contacts/[id]/activities` — activity list + create
- `PUT/DELETE /contacts/[id]/activities/[activityId]` — edit/delete activity
- `POST/DELETE /contacts/[id]/properties` — link/unlink property
- `POST/DELETE /contacts/[id]/neighborhoods` — link/unlink neighborhood
- `GET/POST /contacts/[id]/tasks` — task list + create
- `PUT/DELETE /contacts/[id]/tasks/[taskId]` — edit/delete task
- `GET /tasks/today` — today's tasks across all contacts (dashboard widget)

**Components** (`src/components/admin/crm/`): `ContactsTable`, `CreateContactModal`, `ContactInfoCard`, `LinkedProperties`, `TasksSection`, `TodaysTasksWidget`

**CRM tables not in generated types**: `crm_contacts`, `crm_activities`, `crm_contact_properties`, `crm_contact_neighborhoods`, `crm_tasks` require the cast pattern:
```typescript
(supabase.from("crm_contacts" as any) as any).select(...)
```

### 12. Modules (DDD + Hexagonal)

The admin reference data (features, categories, neighborhoods) lives in `src/modules/catalogue/`, one bounded context per kind of term plus a small `shared/` kernel. The refactoring that built it is done; its plan, steps and reasons are in `docs/2-admin-managers-refactoring-plan.md`. The screens are used only by `src/app/admin/settings/page.tsx`, through the one-line re-exports in `src/components/admin/<X>Manager.tsx`. Public pages read the same tables through `src/lib/queries/`, not through this module.

| Layer | Holds | May import |
| --- | --- | --- |
| `domain/` | Types, labels, rules and Bulgarian messages. Pure TypeScript | Own `domain/`, `shared/domain/` |
| `application/` | Read models, use cases, ports (interfaces) | `domain/`, `application/` (own and shared) |
| `adapters/http/` | Browser gateway that calls `/api/admin/*` | Anything except `ui/` |
| `adapters/supabase/`, `adapters/next/` | Server only: repository, usage check, Zod schemas, service | Anything except `ui/` |
| `ui/` | Hooks and components | Everything except `adapters/supabase/`, `adapters/next/`, `server.ts` |

**Dependency rules** (ESLint errors, `eslint.config.mjs`): the table above, plus a context never imports another context (reuse goes through `shared/`), and code outside `src/modules` imports only `<context>/index.ts` (browser) or `<context>/server.ts` (route handlers). Don't work around them with a disable comment.

**How a request flows**: `FeaturesManager` → `useFeaturesManager` → `useCatalogueManager` (shared state) → `featureGateway` (HTTP) → route handler (inline auth) → `makeFeatureService(supabase)` → `createCrudUseCases` (validate → exists → slug free → in use → write → refresh public pages) → Supabase repository. Categories and Neighborhoods follow the same path with their own names.

**Rules**:
- Auth stays inline in every route handler ([pattern](#admin-route-auth-pattern)). Services get the Supabase client for data only and never check who the user is.
- Failures are a `CatalogueError` with a `kind` and a Bulgarian message. `errorResponse()` turns it into the JSON answer; the HTTP gateway turns that back into a `CatalogueError`, and `useCatalogueManager` shows its message with `useAdminToast()`. Tests that render a manager or its hook need `AdminToastProvider` as wrapper.
- Each business rule and message lives once, in `domain/`. The Zod schemas in `adapters/next/` are built from it. The form and the API differ on purpose where they do today: the API accepts a name of only spaces, and for neighborhoods it doesn't require an English name or check the range of the coordinates.
- Every successful change refreshes the public site through `createNextPublicCache(tag)`: the data tagged with the context's name, and the ISR pages (`revalidatePublicPages()`).
- Repositories list their columns; no `select("*")`.
- Terms with a slug: the format and its messages are in `shared/domain/slug.ts`, "no two terms share a slug" is the optional `uniqueSlug` policy of `createCrudUseCases`, and a new term's slug follows its name through `onFieldChange` + `followName()` (Categories: the Bulgarian name, Neighborhoods: the English one) until the admin types a slug. `generateSlug()` writes Cyrillic in Latin by the official transliteration. A stored slug never changes by itself; editing it shows `slugWarning()`, because it changes the public address and landing pages look categories up by it.
- Put code in `shared/` only when at least two contexts use it the same way. If shared code needs to know which context it serves, move that part back into the context.

**Known quirks** still there, each with a `quirk:` test to flip when it is fixed (the bugs under "After the refactor" in the plan are fixed):
- All three: names are stored with the spaces typed around them.
- Features and Categories: saving a form that was open while the same term's status was switched puts the old status back (tested in Categories).
- Features: sorting by category follows the internal key, not the Bulgarian label.
- Categories: a new category gets sort order 0, so it goes to the top, and a Bulgarian name that is already used is refused with a general message.
- Categories and Neighborhoods: a failed database lookup counts as "not found", or as a free slug.

A neighborhood's update clears the optional fields that are sent empty ("" or, for coordinates, null) and keeps the missing ones.

**Tests**:
- Characterisation tests import only `@/components/admin/<X>Manager` (a one-line re-export) and the fakes in `src/test/fakes/`, never `src/modules`. They are not edited to make a refactoring step pass.
- Domain, use cases and state: plain unit tests with the fakes from `shared/adapters/in-memory/`. `describeGatewayContract()` runs against both the HTTP and the in-memory gateway.
- Repositories: the real Supabase client against an in-memory database that answers like Supabase's HTTP API: `src/test/fakes/features-database.ts`, and for the others `categories-database.ts` and `neighborhoods-database.ts` next to the service tests.
- `npm run test:mutation` covers this module by default and fails under 80%.

**Adding a context**: write the characterisation suite first (the `characterisation-tester` agent), then copy the shape of the closest one: `categories/` (name and slug), `features/` (a list with filters and sorting) or `neighborhoods/` (number and long text fields, a form shape that differs from the API's): `domain/` → `adapters/http/` gateway → `ui/` hook on `useCatalogueManager` → `ui/` components from `shared/ui/` → `adapters/supabase/` + `adapters/next/` → `index.ts` and `server.ts`.

### 13. Listings module (the property form and the list of properties)

The admin form behind "Добави нов имот" and "Редактирай имот", and the admin list "Имоти", live in `src/modules/listings/`, with the same layers and rules as the [catalogue module](#12-modules-ddd--hexagonal). Plans and reasons: `docs/3-property-form-refactoring-plan.md` and `docs/4-admin-properties-refactoring-plan.md`. The two form pages import it through the one-line re-export `src/components/admin/PropertyForm.tsx`; `src/app/admin/properties/page.tsx` is itself a one-line re-export of the inventory screen.

| Context | Owns | Server side |
| --- | --- | --- |
| `photos/` | Picking, checking, uploading and ordering a property's photos; which one is the main photo | `makePhotoService`: `POST` and `DELETE /api/admin/properties/[id]/images` |
| `property/` | The property record: its rules and messages, plots, feature groups | `makePropertyService`: `POST /api/admin/properties`, `PUT /api/admin/properties/[id]` |
| `editor/` | Saving a property with its photos, and the form's sections | none |
| `inventory/` | The admin's list: search, filters, pages, selection, and deleting one or many listings with their photos | `makeInventoryService`: `DELETE /api/admin/properties/[id]`, `POST /api/admin/properties/bulk-delete` |
| `shared/` | `ListingError`, the `PublicPages` port, responses and the id check of the routes | |

**How a save flows**: `PropertyForm` → `usePropertySubmit` → `submitListing` → `propertyGateway` (the record), `photoStorage` (files, from the browser straight to Storage), `photoGateway` (photo rows) → route handlers (inline auth) → services.

**How the list flows**: `InventoryScreen` → `useInventory` → `useInventoryQuery` (search, filters and page, kept in the address: `?q=&category=&status=&page=`) + `inventoryReducer` (the rest of the screen's state) + `supabaseListingReader` (reads in the browser with the admin's session) and `httpListingRemover` → route handlers (inline auth) → `makeInventoryService` → `removeOne` / `removeMany`, which put the property repository and the photo files together.

`inventory/adapters/browser/` holds the adapters that use the browser's Supabase client, so `ui/` may import them; `adapters/supabase/` stays server only. `inventory/index.ts` exports only `InventoryScreen` and types: the page that re-exports it is a server file.

A removal deletes the row before the photo files: a failure may leave files behind (logged), never a listing without its photos. After any deletion the list is loaded again, and a page that no longer exists gives way to the last one. The search text goes through `containing()`, which escapes it for PostgREST's `or=(…)`; don't build that filter by hand.

**Tests**: `renderWithRouter()` (`src/test/next-router.tsx`) renders components that use `useRouter()`; with a `start` address it also drives `useSearchParams()` and the back button. `describePhotoGatewayContract()` and `describePropertyGatewayContract()` run against both the HTTP and the in-memory gateways. Repositories run against `src/test/fakes/properties-database.ts`. The mutation gate covers this module by default.

**Rules**: the form and the API share one schema, `createPropertySchema(currentYear)`, built from `PROPERTY_RULES` and `layoutFields()` in `property/domain/`. The legacy handlers in `src/app/api/properties/*` still use `AdminPropertySchema` from `src/lib/validations.ts`.

**Dependencies**: property and photos never import each other. The editor and the inventory are downstream of both and don't know each other: their `application/` uses the `domain/` and `application/` of property and photos, everything else only their `index.ts`. Only `inventory/adapters/next/` may also import their `server.ts`. Listings may use a catalogue context from `adapters/` or `ui/` through its `index.ts`; the catalogue never imports listings. Tests may combine layers and contexts.

## Important Implementation Notes

### API Response Envelope

Route handlers built after the CRM module use helpers from `src/lib/api.ts` instead of raw `NextResponse.json()`:
- `ok(data, init?)` → `{ data, message? }`
- `fail(err, init?)` → `{ error, code?, details? }`
- Convenience wrappers: `validationError`, `unauthorized`, `notFound`, `serverError`

Older routes still return `NextResponse.json({ error: ... })` directly — match the convention of the file you're editing rather than mixing both in one route.

### Admin Route Auth Pattern

Every admin API route handler **must inline auth** — do not extract it into a helper that accepts the supabase client as a parameter. The helper abstraction silently fails at runtime even when TypeScript passes. Copy this pattern from existing working routes:

```typescript
const supabase = await getServerClient();
const { data: { user }, error: authError } = await supabase.auth.getUser();
if (authError || !user) return NextResponse.json({ error: "Неоторизиран достъп" }, { status: 401 });

const { data: adminProfile, error: adminError } = await supabase
  .from("admin_profiles").select("role").eq("user_id", user.id).single();
if (adminError || !adminProfile) return NextResponse.json({ error: "Нямате администраторски права" }, { status: 403 });
```

### Next.js 15 Patterns

1. **Async Dynamic APIs**: All dynamic APIs (`cookies()`, `headers()`, `params`) must be awaited
2. **Server Components by Default**: Components are RSC unless marked with `'use client'`
3. **Turbopack**: Used for both dev and build (configured in `next.config.ts`)
4. **Trailing Slashes**: Enabled in `next.config.ts` - all URLs end with `/` for SEO consistency

### File Naming Conventions

- Page routes: `page.tsx`
- Layouts: `layout.tsx`
- Loading states: `loading.tsx`
- Not found: `not-found.tsx`
- API routes: `route.ts`
- Client components: Often suffixed with `-client.ts` for query files

### Code Quality

ESLint rules are warnings (not errors) to allow flexibility:
- `@typescript-eslint/no-explicit-any: warn`
- `@typescript-eslint/no-unused-vars: warn`
- Run `npm run lint` to check for issues

### Image Handling

**Next Image Configuration** (`next.config.ts`):
- Formats: WebP only (AVIF removed to reduce transformation costs)
- Cache TTL: 31 days; explicit `deviceSizes`/`imageSizes` tuned to Tailwind breakpoints
- Remote patterns configured for Supabase Storage, Unsplash, UI Avatars, Google Maps/user content
- Property images domain: `img.novanest.bg` (or `NEXT_PUBLIC_PROPERTY_IMAGES_HOST`)

**Image Storage**:
- Property images stored in Supabase Storage bucket
- Image CRUD via `/api/images/[id]` and `/api/properties/[id]/images`
- Max upload size: 5MB (validated in `src/lib/validations.ts`)

**Logo & icons**: `public/images/logo.png`, `src/app/{favicon.ico,icon.png,apple-icon.png}` and `public/icons/*` (manifest) are generated by `node scripts/generate-icons.mjs` from `scripts/assets/logo-source.jpg` – regenerate, don't hand-edit. Don't add `public/favicon.ico` (conflicts with `app/favicon.ico`).

### Security Headers

Configured in `next.config.ts`:
- CSP is built (`csp` const) but currently commented out of the emitted headers — re-enable by uncommenting the `Content-Security-Policy` header line once verified
- Strict-Transport-Security enabled
- X-Frame-Options: SAMEORIGIN
- Permissions-Policy for geolocation/camera/microphone

### Analytics & Consent (GA4 + Consent Mode v2)

- `components/analytics/GoogleAnalytics.tsx` (server, mounted in `(site)/layout.tsx` only – never admin) sets consent default `denied`, restores the saved choice, then loads gtag. No `NEXT_PUBLIC_GA_ID` = no scripts, no banner.
- Choice is stored in `localStorage` (`nn:consent:v1`) via `src/lib/consent/store.ts` (`useConsent`, `setConsent`, `openConsentPanel`). `CookieConsentBanner` is the only UI; the footer `CookieSettingsButton` reopens it.
- Only `analytics_storage` is ever granted (no ads). Any new tracking/third-party script must respect consent, and the privacy policy (section 7) must stay accurate.

### Magic UI Integration

Placeholder directories for MCP-fetched components:
- `src/magic/components/` - Magic UI components
- `src/magic/icons/` - Icon assets
- `src/magic/styles/` - Additional styles

## Common Development Tasks

### Adding a New Property Field

1. Update database schema in Supabase
2. Regenerate types: Update `src/types/database.generated.ts`
3. Update `src/types/property.ts` interfaces
4. Add validation in `src/lib/validations.ts`
5. Update API route handlers in `src/app/api/properties/`
6. Update UI components in `src/components/property/`

### Creating a New API Endpoint

1. Create `route.ts` in `src/app/api/[your-endpoint]/`
2. Use Next.js 15 async params pattern (see examples in existing routes)
3. Use `getServerClient()` for database access
4. Return `NextResponse.json()` with proper status codes
5. Add TypeScript types in `src/types/api.ts`

### Adding a New Page

1. Create `page.tsx` in appropriate `src/app/` directory
2. Generate metadata using `generateMetadata()` from `src/lib/seo/metadata.ts`
3. Add route to sitemap in `src/app/sitemap.ts`
4. Add breadcrumb schema if applicable
5. Ensure Bulgarian language content

### Working with Forms

1. Define Zod schema in `src/lib/validations.ts`
2. Use React Hook Form with `@hookform/resolvers/zod`
3. Create form component in `src/components/forms/`
4. Use Bulgarian/English bilingual error messages
5. Follow existing form patterns (e.g., `ContactForm`, `PropertyInquiryForm`)

### Creating DB Changes
1. When you change Database Schema always create migration script below scripts\migrations
2. When new DB select is needed avoid Select * from table, I prefer to select what is needed only.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Setup (once per machine): `uv tool install "graphifyy[sql]"` (or `pipx install "graphifyy[sql]"`), then `npm run graph` to build it (local tree-sitter parse, no API key, ~5s). `graphify-out/` is gitignored, so each machine builds its own; `graphify hook install` keeps it fresh on commit/checkout. Run `/graphify .` inside Claude Code for a richer graph that also covers docs and names the communities. The `.claude/settings.json` hooks are no-ops when graphify isn't installed.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
