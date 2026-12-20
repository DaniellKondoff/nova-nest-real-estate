# Admin managers refactoring plan (DDD + hexagonal)

_19 Dec 2026 · Living version with drawn diagrams: [Claude Doc](https://claude.ai/artifact/W16nwBKnt5X959kxvtbyi7)_

## Summary

The three admin screens on Настройки (Категории, Квартали, Характеристики) and their six `/api/admin/*` route files become one **Listing catalogue** module: `src/modules/catalogue/` with a small shared kernel and three submodules, one per bounded context (`features`, `categories`, `neighborhoods`), each split into domain, application, adapters and UI. The settings page keeps importing the same three components, and every screen behaves exactly as today until the refactor is done.

The work runs in 5 phases and 33 small steps, one phase per bounded context: Features, then Categories, then Neighborhoods, each finished from tests to server before the next starts, with a short tooling phase before and a wrap-up after. Each step leaves the app working and passes the same gate: characterisation tests green, `npm run type-check`, `npm run lint`, and a click-through of the affected tab. Behaviour changes (error toasts, cache revalidation, slug safety) come only after the refactor, one flipped quirk test at a time.

Expected result: about 2,900 lines across 3 components and 6 route files go down to roughly 1,500 lines, with the business rules in one place each, about 40 fast unit tests on pure code, and 3 characterisation suites guarding the screens.

This plan is meant to be handed to an executing agent as is. It extends, and for the Features screen supersedes, [docs/1-features-manager-refactoring-plan.md](https://claude.ai/artifact/6cwREo7akShZiUBgrJtgNy).

## Starting point

Work starts on Daniel’s local branch `dev/ai-refactoring`, created from master `eabf267`. Features has its characterisation tests on master; Categories and Neighborhoods have no tests yet. The plan starts from master and does not reuse the step 3 and 4 commits.

| Piece | Where it is | State |
| --- | --- | --- |
| Vitest 3 + RTL + user-event + MSW harness, `npm test`, CI test step | master (PR #27) | Done. Vitest is pinned to 3.x for Node 20 CI |
| Accessible names on the Features screen | master (PR #27) | Done |
| 31 Features characterisation tests + in-memory fake `src/test/fakes/features-backend.ts` | master (PR #27) | Done |
| Step 3: `src/modules/features/domain` (Feature, FeatureDraft, categories + labels, `validateFeatureDraft`) used by the component and both routes | Daniel’s PC, branch `refactor/features-step3-domain`, commit `9951618` | Not on master; not reused by this plan |
| Step 4: `src/modules/features/application/feature-list-view.ts` (`buildFeatureListView`) | Same branch, commit `12d504d` | Not on master; not reused by this plan |
| Stryker mutation testing | Nowhere | Not started |
| Characterisation agent prompt | `/mnt/project-files/bdd-skill/agents/characterisation-tester.md` | Draft |

Today’s code in numbers:

| File | Lines | Notes |
| --- | --- | --- |
| `src/components/admin/FeaturesManager.tsx` | 598 | 11 `useState`, filter + sort toolbar, `aria-label`s added |
| `src/components/admin/CategoriesManager.tsx` | 461 | 8 `useState`, icon-only buttons with no name, labels not linked |
| `src/components/admin/NeighborhoodsManager.tsx` | 537 | 8 `useState`, 3 `any`, buttons named only "Редактирай"/"Изтрий" via `title` |
| `src/app/api/admin/{features,categories,neighborhoods}/route.ts` + `[id]/route.ts` | 1,301 together | Inline admin auth repeated in every handler (required by CLAUDE.md), `select("*")` on GET |

All three screens have exactly one caller: `src/app/admin/settings/page.tsx`, which imports the default exports from `@/components/admin/*Manager`. Nothing else calls `/api/admin/{features,categories,neighborhoods}`.

## What is shared and what is entity-specific

About two thirds of each screen and route is the same CRUD skeleton; the rest is real domain difference. The shared part goes into `catalogue/shared`, the differences stay in each submodule. Rule of thumb for the agent: extract to shared only what at least two of the three entities use today in the same way.

| Concern | Features | Categories | Neighborhoods | Goes to |
| --- | --- | --- | --- | --- |
| Screen shape: header + "Добави …" button, inline form, table, delete dialog, "Зареждане..." spinner | Yes | Yes | Yes | shared UI kit |
| Load list, reload after every mutation, swallow errors with `console.error` | Yes | Yes | Yes | shared hook + HTTP gateway |
| State: form open, create vs edit, field errors, error cleared on typing, delete target | Yes | Yes | Yes | shared reducer |
| Bulgarian name: required, trimmed check, max length | 100 | 50 | 100 | shared rule, length per entity |
| English name | Optional | Optional | Required in UI, optional on server | entity |
| Slug: required, `^[a-z0-9-]+$`, unique on server | No slug | Yes, auto-filled from the Bulgarian name (Cyrillic kept) | Yes, auto-filled from the English name via `generateSlug` | shared Slug value object; auto-fill rule per entity |
| Active toggle in the table (Активна/Неактивна) | Yes | Yes | No column | shared component, opt-in |
| Icon (Lucide name, optional) | Yes | Yes | No | shared field, opt-in |
| Sort order | Edited in form, must be ≥ 0 | Column exists, not edited | No | entity |
| Grouping (5 feature categories + labels) | Yes | No | No | features only |
| Filter / sort toolbar and counts | Yes | No | No | features only (`buildFeatureListView`) |
| Coordinates (both or neither, lat ±90, lng ±180) | No | No | Yes | neighborhoods only |
| Description and SEO title/description/keywords | No | No | Yes | neighborhoods only |
| List order from server | `sort_order`, `created_at` | `sort_order`, `created_at` | `name_bg` | entity repository |
| Delete blocked while listings use it | via `property_property_features` | via `properties.category_id` | via `properties.neighborhood_id` | shared policy, entity usage adapter |
| Public cache tag revalidated after a change | None (bug) | `categories` | `neighborhoods` | shared port, entity tag |
| Server: inline auth, id parsing, Zod validation, 404 / 400 / 500 mapping, partial update with “” → null | Yes | Yes | Yes | shared server helpers (never auth) |

The slug rule, the “in use” rule and the name rule are each written 3 to 4 times today (component, POST schema, PUT schema, sometimes the DB). After the refactor each lives once in a domain file, and the Zod schemas are built from it.

## Domain model

Features, categories and neighborhoods are the reference vocabulary that listings are described with. Each is its own small **bounded context** with its own model, rules and language, and the three share a small **shared kernel** (the DDD pattern for a jointly owned core). Together they sit under `catalogue/`, next to the **Listings** context (properties) and **CRM**. Listings refer to catalogue terms only by id.

**Aggregates** (each is its own small aggregate root, no aggregate holds another):

| Aggregate | Bulgarian term | Identity | Value objects | Invariants |
| --- | --- | --- | --- | --- |
| `Feature` | Характеристика | numeric id | `BilingualName` (bg max 100, en optional), `FeatureCategory`, `IconName`, `SortOrder`, `Activation` | name required, sort order ≥ 0, category is one of 5 |
| `Category` | Категория | numeric id | `BilingualName` (bg max 50, en optional), `Slug`, `IconName`, `Activation` | name required, slug valid and unique |
| `Neighborhood` | Квартал | numeric id | `BilingualName` (bg and en max 100, en required in the form), `Slug`, `Coordinates`, `SeoMeta`, description | name required, slug valid and unique, coordinates both or neither and in range |

**Shared kernel** (`catalogue/shared/domain`), used by all three:

- `FieldErrors<Draft>` and `hasErrors()`: the result of validating a draft, one Bulgarian message per field.
- `validateRequiredText(value, max, messages)`: the name rule with its exact messages.
- `Slug`: `SLUG_PATTERN`, `validateSlug()` and its two messages. How a slug is suggested from a name stays per entity.
- `CatalogueError`: a tagged union `{ kind: "validation" | "not-found" | "in-use" | "slug-taken" | "unavailable", message }`. Browser and server map to and from it.

**Policies** (domain rules that need outside information, so they sit in application use cases behind ports):

- *A term used by any listing can’t be deleted.* Port `ListingUsage.isUsed(id)`; one Supabase adapter per entity.
- *A slug is unique per entity.* Port `Repository.findIdBySlug(slug)`; checked on create and on update when the slug is sent.
- *Public pages must reflect catalogue changes.* Port `PublicCache.invalidate()`; the Next adapter calls `revalidateTag(<entity tag>)`. Features keeps calling nothing until the behaviour-fix phase.

**Read models**: `FeatureListView` (filter, sort, per-category counts, already built in step 4). Categories and Neighborhoods show the server order, so they need none.

Kept deliberately light: plain types and functions, no classes unless behaviour needs them, no DI container, no event bus, no generic repository base class. The entity drafts stay as today’s form shapes (strings for number inputs in Neighborhoods), so the refactor can’t change behaviour by accident.

## C4 diagrams of the end result

Two levels tell the story. The container view (level 2, with the people and external systems of level 1) shows that only the admin UI and the admin API change. The component view (level 3) shows how the catalogue module is built inside them.

### Level 2: containers

```mermaid
flowchart TB
  admin([Admin<br/>Person: edits catalogue])
  visitor([Visitor<br/>Person: browses listings])
  subgraph app[Nova Nest web app: Next.js 15 on Vercel]
    ui[Admin settings UI<br/>React in the browser<br/>catalogue ui/ + http/ adapters]:::changed
    api[Admin API routes<br/>/api/admin/* for 3 entities<br/>inline auth -> use cases]:::changed
    pub[Public site<br/>RSC + ISR pages]
    cache[(Next data cache<br/>tags: features, categories, neighborhoods)]
  end
  auth[Supabase Auth<br/>signed-in session]
  pg[(Supabase Postgres<br/>property_features, property_categories, neighborhoods,<br/>properties, property_property_features, admin_profiles)]
  admin -- edits --> ui
  visitor -- browses --> pub
  ui -- JSON --> api
  api -- verify admin --> auth
  api -- read / write --> pg
  api -- revalidateTag --> cache
  pub -- reads --> cache
  cache -- on miss --> pg
  classDef changed stroke-width:3px
```

*C4 level 2: containers after the refactor. Thick border: rebuilt around `src/modules/catalogue`.*

The admin’s browser calls the admin API, which checks the session inline and then hands off to the catalogue use cases; public pages keep reading through the tagged data cache.

### Level 3: components of the catalogue module

```mermaid
flowchart TB
  subgraph browser[Browser hexagon]
    ui[UI, driving adapter<br/>XManager composition roots, forms, columns<br/>shared/ui kit, useCatalogueManager]
    bapp[Browser application<br/>port CatalogueGateway<br/>FeatureListView read model]
    http[HTTP gateway<br/>fetch /api/admin/*, errors -> CatalogueError]
    mem[In-memory fakes<br/>gateway + repository for tests]
  end
  subgraph server[Server hexagon]
    routes[Route handlers, driving adapter<br/>inline admin auth, parse, call server.ts, toResponse]
    sapp[Server application<br/>createTerm / updateTerm / deleteTerm<br/>ports Repository, ListingUsage, PublicCache]
    supa[Supabase adapters<br/>repository + ListingUsage per entity]
    pc[PublicCache<br/>revalidateTag, features: no-op until fixed]
  end
  subgraph domain[Domain: pure TypeScript]
    kernel[shared kernel<br/>FieldErrors, requiredText, Slug, CatalogueError]
    fd[features]
    cd[categories]
    nd[neighborhoods]
  end
  ui --> bapp --> domain
  http -. implements .-> bapp
  mem -. implements .-> bapp
  routes --> sapp --> domain
  supa -. implements .-> sapp
  pc -. implements .-> sapp
  http == runtime call over HTTPS ==> routes
```

*C4 level 3: components of the catalogue module. Arrows point at what a part depends on; dotted arrows: adapters implementing ports.*

Two hexagons share one domain: in the browser React drives the application through the `CatalogueGateway` port, in the server the route handlers drive the use cases through the repository, usage and cache ports. Only adapters touch React, `fetch`, Supabase or Next.

## Target module layout

Everything lives under `src/modules/catalogue/`. Each submodule has the same four layers and exposes only its `index.ts` files; the UI and route handlers are thin adapters around it.

```
src/modules/catalogue/
  shared/
    domain/            field-errors.ts, required-text.ts, slug.ts, catalogue-error.ts, index.ts
    application/       catalogue-gateway.ts (browser port), ports.server.ts (Repository, ListingUsage, PublicCache),
                       crud-use-cases.ts (createTerm / updateTerm / deleteTerm with the policies), index.ts
    adapters/
      http/            http-catalogue-gateway.ts (fetch + error mapping), index.ts
      next/            responses.ts (CatalogueError -> NextResponse), parse-id.ts, zod.ts (schemas from domain rules)
      in-memory/       in-memory-gateway.ts, in-memory-repository.ts (fakes for unit tests)
    ui/                useCatalogueManager.ts (reducer hook), ManagerHeader, LoadingState, CatalogueTable,
                       RowActions, ActivationToggle, fields/ (Text, TextArea, Select, Number, Checkbox), FormActions,
                       DeleteTermDialog, index.ts
  features/
    domain/            feature.ts, feature-category.ts, index.ts          (step F2)    
    application/       feature-list-view.ts, use-cases.ts, index.ts       (F4, F6, F8)  
    adapters/
      http/            feature-gateway.ts (shared HTTP gateway configured for /api/admin/features)
      supabase/        supabase-feature-repository.ts, supabase-feature-usage.ts   (server-only)
      next/            next-feature-cache.ts                                   (server-only)
    ui/                useFeaturesManager.ts, FeaturesToolbar.tsx, FeatureForm.tsx, feature-columns.tsx,
                       FeaturesManager.tsx (composition root)
    index.ts           public browser API: FeaturesManager + domain types
    server.ts          public server API: makeFeatureService(supabase)
  categories/          same shape, no list view, slug suggestion from name_bg
  neighborhoods/       same shape, coordinates.ts + seo-meta.ts in domain, slug suggestion from name_en

src/components/admin/{Features,Categories,Neighborhoods}Manager.tsx
                       one line each: export { default } from "@/modules/catalogue/<x>/ui/<X>Manager"
src/app/api/admin/<x>/route.ts, [id]/route.ts
                       inline auth (unchanged), then parse -> service.<useCase>() -> toResponse()
```

**Dependency rules** (enforced by ESLint `import/no-restricted-paths` overrides in `eslint.config.mjs`, set as errors for `src/modules/**`):

1. `domain/` imports nothing outside its own `domain/` and `shared/domain/`: no React, Next, Supabase, Zod or `@/lib`.
2. `application/` imports only `domain/` (own and shared). Ports are types; no `fetch`, no Supabase.
3. `adapters/` may import anything external, but never `ui/`.
4. `ui/` imports `application/`, `domain/`, `shared/ui` and the browser adapters; never `supabase/` or `next/` adapters.
5. One submodule never imports another submodule’s internals. Cross-entity reuse goes through `shared/`.
6. Code outside `src/modules/catalogue` imports only `<x>/index.ts` (browser) or `<x>/server.ts` (route handlers). `server.ts` starts with `import "server-only"`.

Why `catalogue/` and not three top-level modules: the three bounded contexts share one kernel and one admin page, and a top-level `src/modules/shared/` would become a dumping ground for unrelated contexts (CRM, listings) later. The plan starts from master, so nothing has to move; the older `src/modules/features/` on Daniel’s step 3 branch is not used.

## Rules for the executing agent

The agent works one step at a time on Daniel’s branch and stops for his review after every step. It never commits, pushes or opens a pull request.

1. **Where**: Daniel’s checkout `D:\MyCode\NovaNest\nova-nest-real-estate`, branch `dev/ai-refactoring`. Keep the files’ CRLF line endings; compare with `git diff --ignore-cr-at-eol`.
2. **One step, then stop**: finish a step, run its gate, and report: files changed, gate output (test count, type-check, lint, Stryker score when the step has one) and anything surprising. Wait until Daniel has committed before starting the next step, so every step is one reviewable commit.
3. **Read first**: `CLAUDE.md` (Tests, Admin Route Auth Pattern, API Response Envelope, Creating DB Changes), this plan, `docs/1-features-manager-refactoring-plan.md`, and `/mnt/project-files/bdd-skill/agents/characterisation-tester.md` for the characterisation steps (C1 to C4, N1 to N4). Use graphify (`graphify def/callers/outline`) before grepping when `graphify-out/graph.json` exists, and run `graphify update .` after each step.
4. **No behaviour change** until phase 4 is done. Existing characterisation tests are never edited to make a step pass. If a step seems to need it, stop and report.
5. **Tests are fixed points**: characterisation tests import only `@/components/admin/<X>Manager` and the MSW fakes; they never import from `src/modules`. Unit tests for new pure code live next to it in `__tests__/`.
6. **Admin auth stays inline** in every route handler exactly as CLAUDE.md shows. Shared server code may take the Supabase client for data access only, never to check auth.
7. **No `select("*")`** in new repository code: list the columns the screen and the routes need.
8. **No new runtime dependencies.** Dev dependencies only for Stryker (phase 0).
9. **Stop and ask** when a gate stays red after 2 honest attempts, when a step needs a database change, or when a rule here conflicts with what the code needs.
10. **No real database** is needed except for the steps marked DB (F9, C8, N8), which need Daniel’s local dev server with Supabase for the manual CRUD check; the agent prepares the checklist and Daniel runs it.

## Test strategy

Three layers of tests, each with a different job. The characterisation suites are the safety net and never change during the refactor; the unit tests grow as pure code appears; mutation testing proves the net has no holes.

| Layer | What it covers | Tools | Fake | Speed budget |
| --- | --- | --- | --- | --- |
| Characterisation (one suite per screen) | What an admin sees and does on each tab, end to end through the real component and real `fetch` | Vitest + jsdom, RTL, user-event | In-memory MSW backend per route family (`src/test/fakes/<x>-backend.ts`) | Under 5 s per suite, no test over 300 ms |
| Unit (pure code) | Domain rules, read models, reducer, use cases with policies, error mapping, Zod schemas built from domain rules | Vitest, node environment | In-memory gateway and repository from `shared/adapters/in-memory` | Under 1 s per file |
| Gateway contract | That the HTTP gateway + MSW fake and the in-memory gateway behave the same for list, create, update, delete and every error kind | Vitest, one shared `describeGatewayContract()` run against both | Both fakes | Under 1 s |
| Mutation | That the two layers above fail when behaviour changes | StrykerJS + `@stryker-mutator/vitest-runner` (supports Vitest ≥ 2, Node ≥ 20) | None | Run per step on the files that step touched |
| Manual | Admin auth, Supabase queries, cache revalidation | Daniel’s local dev server | None | About 5 minutes per tab |

**Characterisation rules** (same as the Features suite, see CLAUDE.md “Tests”): render only `<XManager />` from its stable path; query by role, label and visible text; never mock `fetch`, hooks or modules; assert on what the screen shows and what the fake backend stores; name odd behaviour `quirk: …`. The fakes must mirror the real routes: ordering, 201 on create, partial PUT with “” → null, 400 for slug conflicts and for terms in use, 404 for unknown ids.

**Mutation gate**: `stryker.config.json` with `testRunner: "vitest"`, `thresholds: { high: 80, low: 60, break: 80 }` and `mutate` set per run (one screen or one module). Skip mutants that can’t change behaviour: Tailwind `className` strings and `console.error` calls, through a small ignore plugin (`ignorers`, Stryker ≥ 7.3) or `// Stryker disable next-line` comments with a reason. Bulgarian text mutants stay in, because the tests read visible text. Every surviving mutant either gets a test or is written down in `docs/characterisation/<X>.md` as deliberately untested.

**When each layer runs**: characterisation + unit on every step (`npm test`); contract tests from step F5; Stryker at the gates marked in the plan; manual check at every DB step and at the end.

## Step-by-step plan

The phases follow the bounded contexts: each phase takes one context (Features, then Categories, then Neighborhoods) all the way from tests to server, in small steps. After each phase one screen and its API are fully on the new architecture, and the other two are untouched. Phase 0 prepares the tooling and starts from master `eabf267`; phase 4 wraps up.

33 steps in 5 phases. The shared kernel grows only when a context needs it: Features creates it, Categories adds the slug rule and the slug-uniqueness policy, Neighborhoods only uses what is there.

**Gate for every step**: `npm test` green with no characterisation test edited, `npm run type-check`, `npm run lint` (including the module boundary rules from step 0.2), and a click-through of the touched tab on Настройки. Steps marked **M** also run Stryker on the files they touched and need a score of at least 80 %. Steps marked **DB** also need Daniel’s manual CRUD check against Supabase on his local dev server.

### Phase 0: Foundations (tooling only), done

**Done** on 19 Dec 2026, commit `095de42` on `dev/ai-refactoring`. Stryker is pinned to `~9.6.1` because 10.x needs Node 22 and CI runs Node 20. The layer rules use `import/no-restricted-paths` zones plus `no-restricted-imports` for framework packages; all 10 deliberately bad imports in throw-away files were caught. Run a mutation test with `npm run test:mutation -- --mutate <file>`.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| 0.1 | Stryker set-up | Dev deps `@stryker-mutator/core` + `@stryker-mutator/vitest-runner`; `stryker.config.json`; script `test:mutation`; ignore plugin for `className` and `console.error`; `reports/` git-ignored | A dry run on one small file works |
| 0.2 | Module boundary lint | import/no-restricted-paths zones + `no-restricted-imports` overrides in `eslint.config.mjs`, as errors, for the 6 dependency rules under `src/modules/catalogue/**` (they apply as soon as the first file lands there) | Lint green; a throw-away file with a bad import (React in `domain/`) fails, then is removed |

### Phase 1: Features context, done

**Done** on 19 Dec 2026, commits `f1a311d` (F1) to `b3a02d9` (F9) on `dev/ai-refactoring`, then F10. Mutation score over `features/**` and `shared/**`: 95.09 %, no timeouts; survivors are explained in `docs/characterisation/FeaturesManager.md`. Differences from the steps below: `features/server.ts` came in F6 instead of F9, number fields use `TextField`, `TextArea` waits for Neighborhoods, the shared form card `TermForm` was added, and the slug check is not in the use cases until Categories needs it (C5 to C8).

Starts from master: the characterisation suite and its fake backend from PR #27 are the only Features work reused. The step 3 and 4 commits on `refactor/features-step3-domain` are not cherry-picked; the domain and list view are built again here, in the target folders. This phase also creates the shared kernel and UI kit the other two contexts reuse.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| F1 **M** | Mutation baseline | Stryker on `FeaturesManager.tsx` as it is on master | ≥ 80 %, survivors listed in `docs/characterisation/FeaturesManager.md` |
| F2 **M** | Features domain | `catalogue/features/domain`: `Feature`, `FeatureDraft`, `EMPTY_FEATURE_DRAFT`, `featureToDraft`, `FEATURE_CATEGORIES` + Bulgarian labels, `validateFeatureDraft` with today’s messages. The component and both routes use them; the routes’ Zod schemas are built from the domain constants | Unit tests for every rule and message + characterisation green |
| F3 **M** | Shared domain kernel | Extract `FieldErrors<D>`, `hasErrors`, `validateRequiredText` and `CatalogueError` (class with `kind`) into `catalogue/shared/domain`; Features domain switches to them | Unit tests for the kernel; F2 tests stay green |
| F4 **M** | Features list view | `catalogue/features/application/feature-list-view.ts`: `buildFeatureListView(features, query)` (filter, sort, per-category counts, no `any`), replacing the inline filter and sort | Unit tests for filter, sort (incl. the category-key quirk) and counts + characterisation green |
| F5 | Browser port + HTTP adapter | `CatalogueGateway<T, CreateBody, UpdateBody>` (`list`, `create`, `update`, `remove`), `createHttpCatalogueGateway({ basePath, listKey })` rejecting with `CatalogueError` that carries the server’s `error` text, `createInMemoryGateway()`, `describeGatewayContract()`. `featureGateway` replaces the 4 `fetch` calls. These go to `shared/` right away because they are configured, not entity-specific | Characterisation green (MSW still answers HTTP) + contract tests against both gateways |
| F6 **M** | Manager state | `useCatalogueManager(config)` reducer hook for loading, items, form (closed, create, edit), draft, field errors, delete target. Config: `gateway`, `emptyDraft`, `toDraft`, `validate`, `toCreateBody`, `toUpdateBody`, optional `onFieldChange` and `toggleActive`. Keeps today’s order: reload shows the full spinner, the dialog closes before the delete runs, errors are only logged. `useFeaturesManager` = this hook + the list query + `buildFeatureListView`. The 11 `useState`s go | Reducer unit tests + hook tests with the in-memory gateway + characterisation green |
| F7 **M** | UI kit + Features UI split | `shared/ui`: `ManagerHeader`, `LoadingState`, `CatalogueTable` (column config), `RowActions`, `ActivationToggle`, `fields/*`, `FormActions`, `DeleteTermDialog` (wraps `DeleteConfirmModal`). Features: `FeaturesToolbar`, `FeatureForm`, `feature-columns`, `FeaturesManager` composition root (about 80 lines). `src/components/admin/FeaturesManager.tsx` becomes a one-line re-export. Same texts, roles, labels and Tailwind classes | Characterisation green + the tab looks identical |
| F8 **M** | Shared server pieces | `shared/application/ports.server.ts` (`CatalogueRepository`, `ListingUsage`, `PublicCache`), `crud-use-cases.ts` (create: validate → insert → invalidate; update: exists → partial update → invalidate; delete: exists → not in use → delete → invalidate), in-memory repository, `next/responses.ts`, `parse-id.ts`, `zod.ts` | Use-case unit tests with in-memory adapters; no route uses it yet |
| F9 **DB** | Features server | `SupabaseFeatureRepository` (columns: id, name\_bg, name\_en, category, icon, is\_active, sort\_order, created\_at), `SupabaseFeatureUsage` (`property_property_features`), `PublicCache` no-op (today’s missing revalidation, kept on purpose), `makeFeatureService(supabase)` in `features/server.ts`; both routes keep inline auth and delegate. Response shapes, codes, messages and order of checks unchanged | Unit tests + characterisation green + manual check: list, create, edit, toggle, delete, delete-in-use, 401 without a session |
| F10 **M** | Close the Features context | Stryker over `catalogue/features/**` and `catalogue/shared/**`; first version of the CLAUDE.md “Modules (DDD + hexagonal)” section; line counts before and after | ≥ 80 %; Daniel’s review |

### Phase 2: Categories context

Run the `characterisation-tester` agent for C1 to C4. Quirks to pin are in the Quirks section.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| C1 | Accessible names | `aria-label="Редактирай {name_bg}"` / `"Изтрий {name_bg}"` on the icon buttons, `htmlFor`/`id` with a `category-` prefix on every label (the checkbox `id="is_active"` becomes `category-is-active`). No visual change | Visual check |
| C2 | In-memory backend | `src/test/fakes/categories-backend.ts`, same API as `features-backend.ts` plus slug-conflict 400s, exact messages from the real routes, order by `sort_order` then `created_at` | Used by C3 |
| C3 | Characterisation suite | `CategoriesManager.characterisation.test.tsx`, about 25 tests including the quirks | Green on unchanged code, under 5 s |
| C4 **M** | Mutation baseline | Stryker on `CategoriesManager.tsx` | ≥ 80 %, survivors documented |
| C5 **M** | Categories domain + Slug in the kernel | `shared/domain/slug.ts` (`SLUG_PATTERN`, `validateSlug`, messages). `catalogue/categories/domain`: `Category`, `CategoryDraft`, `EMPTY_CATEGORY_DRAFT`, `categoryToDraft`, `validateCategoryDraft` (name max 50 + slug), `suggestCategorySlug` keeping today’s regex exactly. The component uses them | Unit tests, including the quirks |
| C6 | Categories state | `categoryGateway` (`listKey: "categories"`), `useCategoriesManager` = shared hook with `onFieldChange` (name\_bg → slug) and `toggleActive` | Contract tests reuse `describeGatewayContract`; characterisation green |
| C7 **M** | Categories UI on the kit | `CategoryForm`, `category-columns`, `CategoriesManager` composition root; old path re-exports | Characterisation green + visual check |
| C8 **DB** | Categories server + slug policy | Shared use cases gain the optional slug-uniqueness policy (`findIdBySlug`, except self on update). `SupabaseCategoryRepository` (columns: id, name\_bg, name\_en, slug, icon, is\_active, sort\_order, created\_at), usage via `properties.category_id`, `PublicCache` with tag `categories`; routes delegate | Unit tests + manual check incl. duplicate slug |
| C9 **M** | Close the Categories context | Stryker over `catalogue/categories/**` and the changed shared files; update the CLAUDE.md section | ≥ 80 %; Daniel’s review |

### Phase 3: Neighborhoods context

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| N1 | Accessible names | Same as C1 with a `neighborhood-` prefix; the `title` attributes stay | Visual check |
| N2 | In-memory backend | `neighborhoods-backend.ts`: order by `name_bg`, slug-conflict 400s, `"" → null`, the `0 → null` coordinate quirk | Used by N3 |
| N3 | Characterisation suite | `NeighborhoodsManager.characterisation.test.tsx`, about 25 tests | Green on unchanged code, under 5 s |
| N4 **M** | Mutation baseline | Stryker on `NeighborhoodsManager.tsx` | ≥ 80 %, survivors documented |
| N5 **M** | Neighborhoods domain | Move `generateSlug` from `@/lib/utils` into `shared/domain/slug.ts` and re-export it there (4 other callers keep working). `catalogue/neighborhoods/domain`: `Neighborhood` (no `any`: `Json` for amenities and transport\_info), `NeighborhoodDraft` (strings as in the form), `coordinates.ts`, `validateNeighborhoodDraft`, `toNeighborhoodBody` keeping today’s mapping (an empty field is sent as undefined) and sending coordinates only when both are filled | Unit tests, including the “can’t clear a field on edit” quirk at body level |
| N6 | Neighborhoods state | `neighborhoodGateway`, `useNeighborhoodsManager` (no `toggleActive`, `onFieldChange` name\_en → slug) | Contract + characterisation green |
| N7 **M** | Neighborhoods UI on the kit | `NeighborhoodForm` (textarea, number inputs, SEO row), `neighborhood-columns` (coordinates as `toFixed(4)`, hidden when 0), composition root, re-export | Characterisation green + visual check |
| N8 **DB** | Neighborhoods server | `SupabaseNeighborhoodRepository` with all 12 columns listed, usage via `properties.neighborhood_id`, tag `neighborhoods`, insert keeps today’s falsy-to-null mapping (so 0 coordinates become null); routes delegate | Unit tests + manual check incl. coordinates |
| N9 **M** | Close the Neighborhoods context | Stryker over `catalogue/neighborhoods/**`; update the CLAUDE.md section | ≥ 80 %; Daniel’s review |

### Phase 4: Wrap-up

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| W1 | Settings page smoke test | `src/app/admin/settings/__tests__/settings-page.test.tsx`: Категории opens by default, each tab shows its screen | Green |
| W2 **M** | Remove dead code | Delete leftovers; no `any` and no `select("*")` left in the six routes and the module; final Stryker over `src/modules/catalogue/**`; line counts | ≥ 80 % overall; full gate |
| W3 | Document | Final CLAUDE.md section and Tests paragraph naming all three suites; tick item 1 in `docs/refactoring-todo.md`; `graphify update .`. Save this plan as `docs/2-admin-managers-refactoring-plan.md` only when Daniel asks | Daniel’s review |

## Quirks to pin before refactoring

These are today’s odd behaviours found while reading the code. Each gets a `quirk:` test in step C3 or N3 and stays exactly as it is until the behaviour-fix phase. The Features quirks are already pinned on master.

**Categories**

1. Typing a Bulgarian name auto-fills the slug with Cyrillic ("Апартаменти" → "апартаменти"), which then fails “Slug може да съдържа само малки букви, цифри и тирета”. The admin must type the slug by hand.
2. Editing the Bulgarian name of an existing category overwrites its slug, which feeds the public landing URLs (`CATEGORY_LANDING_NAMES`).
3. Leading or trailing spaces in the name become hyphens in the slug.
4. Name limit is 50 characters (Features and Neighborhoods allow 100).
5. Failed save, delete or toggle: no message; delete of a category with listings closes the dialog and the row stays.
6. Failed list load shows "Няма създадени категории".
7. "Добави категория" while editing keeps the form in edit mode.
8. Sort order exists in the database but can’t be set; new categories get the database default.

**Neighborhoods**

1. The slug is auto-filled from the English name, also when editing, so changing the English name changes the public neighborhood URL `/{slug}/`.
2. Clearing description, SEO fields or coordinates on edit does nothing: the form sends `undefined` and the server keeps the old value.
3. English name is required in the form but optional on the server.
4. One coordinate without the other shows the same message under both fields.
5. A coordinate of exactly 0 is stored as null and shown as “—” in the table.
6. The list is ordered by Bulgarian name (others by sort order).
7. There is no activation toggle.
8. Errors are swallowed the same way as in Categories, including delete of a neighborhood with listings.

**All three**

- Every reload replaces the whole screen with "Зареждане...".
- Edits to neighborhood descriptions don’t refresh the semantic-search embeddings (only `/api/admin/embeddings/sync-all` does). Out of scope, noted for later.

## Risks

| Risk | Where | Likelihood | Mitigation |
| --- | --- | --- | --- |
| A shared helper that receives the Supabase client “silently fails at runtime” (CLAUDE.md warning about auth helpers) | F9, C8, N8 | Medium | Auth stays inline; repositories only read and write data. Every DB step has Daniel’s manual check, including a 401 without a session, before he commits |
| The shared hook, kit or use cases are shaped too closely around Features and fit Categories badly | F5 to F8, then C5 to C8 | Medium | Config is plain data and callbacks, no inheritance. Categories may reshape shared code in its own steps, with Features’ tests guarding. If shared code needs `if (entity === …)`, the logic moves back into the context |
| A UI split changes markup in a way the tests don’t see (spacing, a class) | F7, C7, N7 | Medium | Keep the Tailwind classes byte-for-byte; visual click-through is part of the gate |
| Slug and order-of-check behaviour on the server changes by accident | C8, N8 | Medium | Use-case tests pin the order (id → auth → body → exists → slug → write); messages come from one table per context, copied from today’s routes |
| Stryker is slow on the jsdom suites | F1, C4, N4 | Low | `mutate` one file per run, `vitest.related` test selection, run in the background on Daniel’s PC |
| Rebuilding the Features domain drifts from the routes’ current Zod rules (the old step 3 also touched both routes) | F2 | Low | F2 unit tests cover every message; the old step 3 commit `9951618` may be read as a reference, never cherry-picked |
| CRLF line endings on Daniel’s checkout produce noisy diffs | All | Low | Write CRLF, review with `--ignore-cr-at-eol` |
| The public site reads the same tables through `src/lib/queries/*` and could be confused with the new repositories | F9, C8, N8 | Low | The module covers admin management only; public queries stay in `src/lib/queries` and move later, if ever, in their own plan |

## After the refactor

Behaviour fixes come only once phase 4 is done. Each one flips the matching `quirk:` test on purpose, in its own step, so a reviewer sees exactly what changed.

1. _Done (X1)._ Show save, delete, toggle and load errors with `useAdminToast()` on all three screens (one change in the shared hook).
2. _Done (X2), for all three through `createNextPublicCache(tag)`; Features also refresh the ISR pages, because listing pages show feature names._ Revalidate public pages after catalogue changes: Features gets `revalidateTag("features")`; Categories and Neighborhoods also call `revalidatePublicPages()`, because landing and neighborhood pages are ISR. Only the `PublicCache` adapters change.
3. _Done (X3)._ Slugs: suggest a Latin slug from the Bulgarian name for categories (transliterate), and never auto-change the slug of an existing category or neighborhood; changing it needs an explicit edit with a warning that the public URL changes.
4. _Done (X5), and a coordinate of 0 is kept too._ Neighborhoods: clearing an optional field on edit really clears it.
5. _Done (X4)._ "Добави …" while editing starts a fresh form; no full-screen spinner on reload; the delete dialog stays open with a spinner until the delete is done.
6. Optional: re-embed a neighborhood after its description changes.

**Decisions for Daniel before the agent starts** (the plan assumes the first option of each):

- Module root: `src/modules/catalogue/{shared,features,categories,neighborhoods}`, or three top-level modules plus `src/modules/shared`.
- Server steps inside each context phase (F8 to F9, C8, N8, as planned), or browser side only in this round and the server later, as the Features-only plan did with its step 8.
- Mutation gate: break the build under 80 % (`break: 80`) locally only, or also add Stryker to CI later.
