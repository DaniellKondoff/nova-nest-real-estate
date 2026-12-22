# Admin properties page refactoring plan (DDD + hexagonal)

_21 Dec 2026 · Item 3 of `docs/refactoring-todo.md` ("Slim down the admin properties page") · Based on `dev/ai-refactoring` @ `8a4875b` (PR #28 merged: PropertyForm already lives in `src/modules/listings`). Target branch at the end: `dev/ai-refactoring`._

## Summary

The admin list "Имоти" (`src/app/admin/properties/page.tsx`, 379 lines, 13 `useState`, 4 `any`, one component that queries Supabase twice, deletes, bulk-deletes and keeps all screen state) and the two components only it uses (`PropertiesTable.tsx` 256 lines, `PropertiesSearchBar.tsx` 106 lines) become a fourth bounded context of the **Listings** module: `src/modules/listings/inventory/`, the admin's inventory of listings (списък с имоти). The two delete routes it calls (`DELETE /api/admin/properties/[id]` and `POST /api/admin/properties/bulk-delete`), which plan 3 left out on purpose, move onto the module too.

- `inventory/` owns: the list row read model (`ListingSummary`), the query (search, category, status, page), the selection, price / view count / status formatting, the screen state as a pure reducer, and the **removal** of listings (one or many), which it composes from Property (the record) and Photos (the files), the same way the Editor composes them for a save.
- `property/` and `photos/` get only the small additions removal needs (delete a record, list a property's photo files for the server), each in its own step inside its own context.
- `shared/` gains `ListingStatus`, because Property and Inventory then use it the same way.

`src/app/admin/properties/page.tsx` ends as a one-line re-export of the inventory screen, the screen behaves exactly as today until the refactor is done, and the known quirks (listed below, 16 of them) are fixed afterwards in `fix` steps, one flipped `quirk:` test at a time. Moving the filters into URL search params (the todo's second idea) is the first of those fixes, because it changes behaviour (back button, reload, shared links).

The work runs in 8 phases and 30 steps (one of them, IX7, optional), in the style of plans 2 and 3: tooling, one characterisation safety net for the whole screen (Stryker baseline ≥ 80 %), then the contexts in upstream-to-downstream order (Property, Photos, then Inventory from domain to server), wrap-up, behaviour fixes, merge.

Expected result: about 990 lines (page, table, search bar, the two delete route bodies) become roughly 900 lines in files of under 150 lines each, with the page itself one line, every message and rule written once, ~50 fast unit tests and 2 characterisation suites guarding the screen.

This plan is meant to be handed to an executing agent as is. It reuses the conventions, tooling and harness of plans 2 and 3; read `docs/3-property-form-refactoring-plan.md` and CLAUDE.md sections 12 and 13 first.

## Starting point

| Piece | Where | State |
| --- | --- | --- |
| Plan 3 (PropertyForm → `src/modules/listings/{photos,property,editor,shared}`) | `dev/ai-refactoring` @ `8a4875b` | Merged (PR #28). Harness still shows LW3 as not started and PH6, PR5, LX1, LX3, LX4 as "waiting for Daniel's DB check": Daniel records those first (step I0.0) |
| Harness with plan files (`.claude/refactoring/plans/*.json` + `*.progress.json`), kinds `tooling/a11y/fake/suite/baseline/refactor/server/close/wrapup/fix`, `dbChecksBefore` | `.claude/refactoring/` | Done. One gap for this plan: it assumes one plan per module root (`locate()` returns the first plan whose module matches), see "Fitting the harness" |
| Listings boundary lint (6 rules, contexts `photos/property/editor`, upstream map `editor → property, photos`) | `eslint.config.mjs` | Done; needs `inventory` added |
| Stryker default `mutate` covers `src/modules/listings/**` | `stryker.config.json` | Done, no change needed |
| Test seams: `renderWithRouter()` (`src/test/next-router.tsx`), `test.env` Supabase host `http://database.test`, `holdRequests()` (post/put/delete only), `properties-backend.ts`, `properties-database.ts` | `src/test/` | Done; `holdRequests` needs `get`, the list needs its own fake (PostgREST select with embedded tables, count, range, `or`) |
| `propertyGateway.remove(id)` (HTTP `DELETE /api/admin/properties/[id]`) | `listings/property/adapters/http` | Exists; the Editor uses it to roll back a half-saved create (LX3). Inventory reuses it |
| Shared admin components `AdminPagination`, `DeleteConfirmModal`, `AdminToast` | `src/components/admin/` | Also used by CRM, testimonials, inquiries: **stay where they are, unchanged** |

Today's code in numbers:

| File | Lines | Notes |
| --- | --- | --- |
| `src/app/admin/properties/page.tsx` | 379 | 13 `useState`, 3 `useEffect`, the Supabase list query written twice (load, refresh after bulk delete; the second selects `images(*)`), `select *` on properties, categories and neighborhoods, 4 `any`, 3 handlers with `fetch` |
| `src/components/admin/PropertiesTable.tsx` | 256 | Only caller is the page. Selection checkboxes, thumbnail, `formatPrice`, `formatViewCount`, status badge map, empty state |
| `src/components/admin/PropertiesSearchBar.tsx` | 106 | Only caller is the page. Debounced search (300 ms), uncontrolled category and status selects, "Добави имот" |
| `src/app/api/admin/properties/[id]/route.ts` `DELETE` | ~110 | Inline auth, `parseInt` id, exists check, image URLs, Storage delete, row delete (cascades), revalidate. `PUT` in the same file is already on the module |
| `src/app/api/admin/properties/bulk-delete/route.ts` | 135 | Inline auth, body check, per id: image URLs → Storage → row delete; counts; three answers |

Callers: only `/admin/properties/` renders the page; only the page imports `PropertiesTable` and `PropertiesSearchBar` (check with `graphify importers` before deleting); the delete route is also called by the Editor's rollback; bulk-delete only by the page.

## What the page does today

The agent must keep every one of these exactly as it is until the fix phase.

**Loading and list**

- On mount: categories through `getAllPropertyCategories()` (browser client, active only, by `sort_order`; a failure is only logged and leaves the dropdown with "Всички категории" alone), and the list through the browser Supabase client: `properties` with `category:property_categories(*)`, `neighborhood:neighborhoods(*)`, `images:property_images(id, url, is_primary, sort_order)`, `count: "exact"`, newest first (`created_at desc`), `range((page-1)*20, page*20-1)`.
- Filters: search → `or(title_bg.ilike.%term%, address_bg.ilike.%term%)` (term not escaped), category → `eq(category_id, parseInt)`, status → `eq(status)`. Every change of search, category, status or page loads again and clears the selection. **The page is not reset when a filter changes.**
- While loading: spinner + "Зареждане..." instead of the table and pagination. Load error: the **whole page** (heading and toolbar included) is replaced by a red box "Грешка при зареждане на имотите", and nothing brings it back but a reload.
- Heading "Імоти" (the first letter is the Ukrainian `І`, U+0406, not `И`) and "Управление на имоти и обяви".

**Toolbar** (`PropertiesSearchBar`): search box "Търсене по заглавие или адрес..." debounced 300 ms; category select "Всички категории" + active categories; status select "Всички", "Налични", "В процес", "Продадени", "Отдадени", "Архивирани"; button "Добави имот" → `/admin/properties/create`.

**Table** (`PropertiesTable`): columns Снимка, Заглавие, Цена, Категория, Квартал, Статус, Прегледи, Действия. Thumbnail: primary photo, else the first, else `/images/logo.png` (alt = title). Price: `€` + EUR in `bg-BG` format, else BGN + " лв", else "—" (0 counts as missing). View count: null/0 → "0", < 1000 as is, < 1,000,000 → one decimal + "K", else "M" (so 999,950 shows "1000.0K"). Status badges: Наличен, В процес, Продаден, Отдаден, Архивиран. Edit (title "Редактирай") → `/admin/properties/{id}/edit`; delete (title "Изтрий") opens the dialog. Empty list: "Няма добавени имоти" and a "Добави имот" button that goes to `/admin/properties/new/edit`.

**Pagination** (shared `AdminPagination`, 20 per page): "Показани a-b от N", previous/next, page numbers current ± 2, hidden when N = 0.

**Selection**: a checkbox per row and a header checkbox (all rows of the current page; indeterminate when some). With a selection: blue bar "Избрани N имота", "Изтрий избраните", "Отмени избора".

**Delete one**: dialog "Изтриване на имот", "Сигурни ли сте, че искате да изтриете "{title}"? Това действие не може да бъде отменено.", Отказ / Изтрий (Escape and a click outside cancel, except while deleting). Confirm → `DELETE /api/admin/properties/{id}`. Success: the row is removed locally, the total goes down by 1, nothing is reloaded, no message. Failure: toast with the server's `error` (or "Грешка при изтриване на имота"), the dialog stays open.

**Delete many**: dialog with title "Изтриване на имот", "Сигурни ли сте, че искате да изтриете {N} имота? Всички избрани имоти ще бъдат архивирани.", button "Изтрий всички". Confirm → `POST /api/admin/properties/bulk-delete { propertyIds }`. Success (also partial): green box with the server's `message` (or "Успешно изтрити {deleted} имота") for 5 s, the list is loaded again with the same filters and page (a failed reload is ignored), selection cleared, dialog closed. Failure: toast with the server's `error` (or "Грешка при изтриване на имотите"), dialog stays open.

**Server**

| Route | Answers today |
| --- | --- |
| `DELETE /api/admin/properties/[id]` | 401 "Неоторизиран достъп", 403 "Нямате администраторски права" (inline auth); `parseInt` id, NaN → 400 "Невалиден ID на имот" ("12abc" is 12); not found → 404 "Имотът не е намерен"; image URL query fails → 500 "Грешка при изтриване на имот"; Storage delete fails → 500 "Грешка при изтриване на снимките от хранилището" (row kept); row delete fails → 500 "Грешка при изтриване на имот" (files already gone); success → `revalidatePublicPages()`, 200 `{ message: "Имотът е изтрит успешно" }`; anything thrown → 500 "Вътрешна грешка на сървъра" |
| `POST /api/admin/properties/bulk-delete` | 401/403 as above; `propertyIds` not a non-empty array → 400 "Моля предоставете ID на имоти за изтриване"; ids through `parseInt`, NaN dropped silently, none left → 400 "Невалидни ID на имоти"; per id, one after another: image URLs (fail → failed), Storage (fail → failed, row kept), row delete (fail → failed); an id that doesn't exist **counts as deleted**, a repeated id counts twice; revalidate once if any deleted; all ok → 200 `{ success: true, deleted, message: "Успешно изтрити {n} имота" }`; some → 200 `{ success: true, deleted, failed, message: "Изтрити {n} от {total} имота" }`; none → 500 `{ error: "Грешка при изтриване на имотите", failed }`; invalid JSON or anything thrown → 500 "Вътрешна грешка на сървъра" |

The row delete cascades to `property_images`, `property_property_features`, `property_embeddings`, `crm_contact_properties` and sets `inquiries.property_id` / `testimonials.property_id` to NULL (database, unchanged).

## Quirks to pin before refactoring

Each gets a `quirk:` test in I3 (or a use-case test in IN8 for the server-only ones) and stays until the fix phase.

1. Changing the search or a filter keeps the current page: on page 3, a filter with 5 results shows an empty table and "Показани 41-5 от 5".
2. The empty table says "Няма добавени имоти" also when only the filters match nothing.
3. The empty-state "Добави имот" button goes to `/admin/properties/new/edit` (the edit page for id NaN), not to `/admin/properties/create`.
4. The heading is "Імоти" with a Ukrainian `І`.
5. A comma or parenthesis in the search breaks the PostgREST `or` filter: the whole page turns into "Грешка при зареждане на имотите", toolbar included, until a reload.
6. `%` and `_` in the search act as wildcards (the term is not escaped).
7. After deleting one listing nothing is reloaded: the page shows 19 rows, the first listing of the next page doesn't move up, and deleting the last row of a page leaves an empty table.
8. Deleting one listing shows no confirmation; deleting many shows a green box for 5 s; errors are toasts.
9. The bulk dialog says the listings "ще бъдат архивирани", but they are deleted for good, photos included; its title is the singular "Изтриване на имот".
10. A partial bulk failure ("Изтрити 2 от 3 имота") is shown in the green success box.
11. Deleting one listing that is also selected leaves it in the selection: the bar still counts it and a bulk delete sends its id again.
12. A server answer that isn't JSON (a 502 page) shows the JSON parser's English error in the toast.
13. No request is cancelled: when an older list response arrives after a newer one, the older results stay on screen (pin with `holdRequests("get", …)`).
14. The view count 999,950 shows "1000.0K"; a price of 0 shows "—".
15. Server: bulk delete counts ids that don't exist (and repeated ids) as deleted, and drops non-numbers silently.
16. Server: both routes remove the Storage files before the row; when the row delete then fails, the listing stays without photo files.

Also noted, out of scope: the edit page's `propertyData as any` and its client-side loading (a separate, small item), the legacy write handlers in `src/app/api/properties/*` (`POST`, `PUT`, `DELETE` behind `isAdminUserServer()`, no UI caller), `AdminPagination`'s English `aria-label`s and hard-coded colours (shared with 3 other screens), and `getAllPropertyCategories()`'s `select("*")` (in `src/lib/queries`, used by the editor pages too).

## Domain model

Inventory is a new bounded context next to the three of plan 3. It is **downstream** of Property and Photos (customer–supplier), exactly like the Editor: it reads listings for the admin and removes them, but owns no table of its own.

| Context | Language (BG) | Owns | Tables | Relation |
| --- | --- | --- | --- | --- |
| **Property** (exists) | Имот, обява | The record; now also "delete a record" and "does it exist" on the server | `properties` (+ cascades) | Upstream |
| **Photos** (exists) | Снимки | The photos; now also "the file addresses of a property's photos" for the server | `property_images`, Storage `property-images` | Upstream |
| **Editor** (exists) | Добави / Редактирай имот | Save with photos | none | Downstream, unchanged |
| **Inventory** (new) | Имоти (списък), избрани, изтриване | The admin's list: row read model, query, pagination, selection, formatting, screen state, removal of one or many listings | none (reads `properties` with its category, neighborhood and photo rows) | Downstream of Property and Photos |

**Read model and value objects** (`inventory/domain`, plain types and functions, no classes)

| Name | What | Rules (today's) |
| --- | --- | --- |
| `ListingSummary` | One table row: `id`, `title`, `priceEur`, `priceBgn`, `status`, `viewCount`, `categoryName`, `neighborhoodName`, `thumbnailUrl` | `thumbnailOf(photos)`: primary, else first, else `/images/logo.png` |
| `ListingQuery` | `{ search, categoryId, status, page }` | `EMPTY_QUERY` (page 1); `withSearch/withCategory/withStatus` **keep the page** (quirk 1); `withPage` |
| `Page` | `PAGE_SIZE = 20`, `rowRange(page)` → `{ from, to }`, `pageCount(total)` | `ceil(total / 20)` |
| `Selection` | ids as strings, as today | `selectPage(visibleIds, checked)`, `toggle(selection, id, checked)`, `isWholePage`, `isPartOfPage` |
| Formatting | `formatPrice(eur, bgn)`, `formatViewCount(n)` | Today's strings, incl. quirk 14 |
| Labels | `STATUS_BADGES` (singular: Наличен…, plus a tone key `green/yellow/red/blue/gray`; the Tailwind classes stay in `ui/`), `STATUS_FILTERS` (plural: Налични…) | Two label sets on purpose |
| Messages | `INVENTORY_MESSAGES`: load error, delete fallbacks, dialog texts, "Избрани {n} имота", bulk success fallback | Bulgarian, written once |

**Removal policy** (`inventory/application/removal-use-cases.ts`, server): remove one = id check → exists (404) → photo file addresses (500) → remove files (500 storage) → delete record (500) → refresh public pages. Remove many = body check → per id in order the same steps without the exists check, collecting deleted / failed → refresh once if any → result `{ deleted, failed, requested }`. Today's order (files before row, quirk 16) and counting (quirk 15) are kept until the fix phase.

**Screen state** (`inventory/application/inventory-state.ts`): one pure reducer `inventoryReducer(state, action)` holding `query`, `items`, `total`, `loading`, `loadError`, `selection`, `pendingDelete` (`{ id, title } | null`), `deleting`, `bulkConfirmOpen`, `bulkDeleting`, `banner`. Actions: `searchChanged`, `categoryChanged`, `statusChanged`, `pageChanged`, `loadStarted`, `loaded`, `loadFailed`, `selectionChanged`, `selectionCleared`, `deleteAsked`, `deleteCancelled`, `deleteStarted`, `deleted(id)`, `deleteFailed`, `bulkAsked`, `bulkCancelled`, `bulkStarted`, `bulkDeleted(message, refreshed?)`, `bulkFailed`, `bannerExpired`. This is the todo's "move filter/selection/pagination state into a reducer". The reducer knows nothing about React; the hook runs the effects.

**Shared kernel** (`listings/shared/domain`): `ListingError` (exists) and now `ListingStatus` (moved from `property/domain/property.ts`; `property/domain` re-exports it so no importer changes).

## C4 diagrams of the end result

### Level 2: containers

```mermaid
flowchart TB
  admin([Admin<br/>Person: manages listings])
  subgraph app[Nova Nest web app: Next.js 15 on Vercel]
    list[Admin listings screen<br/>React in the browser, /admin/properties/<br/>listings inventory ui + browser adapters]:::changed
    editor[Admin property editor<br/>/admin/properties/create, /id/edit]
    api[Admin property API<br/>DELETE /api/admin/properties/id, POST .../bulk-delete<br/>inline auth -> inventory removal service]:::changed
    api2[Admin property API, plan 3<br/>POST, PUT, photos]
    cache[(Next data cache + ISR pages)]
  end
  auth[Supabase Auth]
  pg[(Supabase Postgres<br/>properties + categories, neighborhoods, property_images)]
  storage[(Supabase Storage<br/>property-images)]
  admin -- searches, filters, deletes --> list
  admin -- edits --> editor
  list -- PostgREST read with the admin session --> pg
  list -- JSON over HTTPS --> api
  editor -- rollback delete --> api
  editor --> api2
  api -- verify admin --> auth
  api -- delete rows --> pg
  api -- remove files --> storage
  api -- revalidatePublicPages --> cache
  classDef changed stroke-width:3px
```

*Thick border: rebuilt around `src/modules/listings/inventory`. The list still reads straight from Supabase in the browser, as today (fix IX7 may move it behind an API route).*

### Level 3: components

```mermaid
flowchart TB
  page[src/app/admin/properties/page.tsx<br/>one-line re-export]
  subgraph inventory[Inventory context: downstream]
    iui[ui: InventoryScreen composition root, useInventory<br/>InventoryToolbar, ListingsTable, ListingRow, StatusBadge,<br/>BulkActionsBar, SuccessBanner, LoadState, RemoveDialogs]
    iapp[application: inventoryReducer<br/>browser ports ListingReader, CategoryOptions, ListingRemover<br/>server removal use cases + ports ListingRecords, ListingPhotoFiles]
    idom[domain: ListingSummary, ListingQuery, Selection, PAGE_SIZE,<br/>formatPrice, formatViewCount, STATUS_BADGES, STATUS_FILTERS, messages]
    ibrowser[adapters/browser: supabaseListingReader, categoryOptions<br/>adapters/http: httpListingRemover]
    inext[adapters/next + server.ts: removal bodies, makeInventoryService]
  end
  subgraph property[Property context]
    prepo[server.ts: property repository + exists, delete]
    pgw[index.ts: propertyGateway.remove]
  end
  subgraph photos[Photos context]
    phrepo[server.ts: photo repository listOf, PhotoFiles adapter]
  end
  kernel[shared: ListingError, ListingStatus, PublicPages, responses, parsePropertyId]
  routes[DELETE /api/admin/properties/id<br/>POST /api/admin/properties/bulk-delete<br/>inline admin auth]
  shared_ui[src/components/admin: AdminPagination, DeleteConfirmModal, AdminToast]

  page --> iui
  iui --> iapp
  iui --> idom
  iui --> shared_ui
  iapp --> idom
  idom --> kernel
  ibrowser -. implements .-> iapp
  inext -. implements .-> iapp
  ibrowser -- index.ts --> pgw
  inext -- server.ts --> prepo
  inext -- server.ts --> phrepo
  routes -- server.ts --> inext
  ibrowser == HTTPS ==> routes
```

*Solid: depends on; dotted: implements a port; double: runtime HTTPS. Inventory reaches Property and Photos only through their `index.ts` (browser) and `server.ts` (server composition in `adapters/next`); its `application/` uses only their `domain/` and `application/` types. Property and Photos never import Inventory or each other.*

## Target module layout

```
src/modules/listings/
  shared/domain/        listing-error.ts, listing-status.ts (ListingStatus, LISTING_STATUSES)   ← moved here in IN1
  property/             (plan 3) + application/ports.server.ts: PropertyRepository.exists(id), .delete(id)
                        + adapters/supabase + in-memory implement them; server.ts also exports
                        createSupabasePropertyRepository                                         ← I5
  photos/               (plan 3) server.ts also exports createSupabasePhotoRepository and storagePhotoFiles ← I6
  editor/               (plan 3, unchanged)
  inventory/
    domain/             listing-summary.ts (ListingSummary, thumbnailOf),
                        listing-query.ts (ListingQuery, EMPTY_QUERY, with*, PAGE_SIZE, rowRange, pageCount),
                        selection.ts, formatting.ts (formatPrice, formatViewCount),
                        status-labels.ts (STATUS_BADGES, STATUS_FILTERS), messages.ts, index.ts
    application/        listing-reader.ts (port: find(query) -> { items, total }), category-options.ts (port: list()),
                        listing-remover.ts (port: remove(id), removeMany(ids) -> { message }),
                        inventory-state.ts (inventoryReducer, initial state, actions),
                        ports.server.ts (ListingRecords: exists, delete; ListingPhotoFiles: urlsOf, remove),
                        removal-use-cases.ts (removeOne, removeMany), index.ts
    adapters/
      browser/          supabase-listing-reader.ts (browser client, columns listed, row -> ListingSummary),
                        category-options.ts (wraps getAllPropertyCategories)
      http/             http-listing-remover.ts (remove = propertyGateway.remove; removeMany = bulk-delete fetch)
      in-memory/        in-memory-listing-reader.ts, in-memory-listing-remover.ts, in-memory-listing-records.ts
      next/             removal-bodies.ts (parseBulkIds), make-inventory-service.ts   (server only)
    ui/                 InventoryScreen.tsx (composition root, ~70 lines), useInventory.ts (useReducer + effects),
                        useDebouncedValue.ts, InventoryHeading.tsx, InventoryToolbar.tsx, ListingsTable.tsx,
                        ListingRow.tsx, StatusBadge.tsx, BulkActionsBar.tsx, SuccessBanner.tsx, LoadState.tsx,
                        RemoveDialogs.tsx (both DeleteConfirmModal uses)
    index.ts            browser API: InventoryScreen (default), domain types
    server.ts           import "server-only"; makeInventoryService(supabase), errorResponse, parsePropertyId

src/app/admin/properties/page.tsx              export { default } from "@/modules/listings/inventory";
src/components/admin/PropertiesTable.tsx       re-export from IN6, deleted in IW1 (no other caller)
src/components/admin/PropertiesSearchBar.tsx   re-export from IN6, deleted in IW1
src/app/api/admin/properties/[id]/route.ts     DELETE: inline auth (unchanged) -> makeInventoryService().removeOne()
src/app/api/admin/properties/bulk-delete/route.ts  POST: inline auth -> makeInventoryService().removeMany()
```

Why `adapters/browser/` and not `adapters/supabase/`: in this module `adapters/supabase/` means server only and `ui/` may not import it (rule 4). The list reads with the **browser** client, as today, so its adapter gets its own folder that `ui/` may use. Nothing in `adapters/browser/` may import `server-only` code.

**Dependency rules**: the 6 listings rules of plan 3 hold unchanged; I0.2 adds `inventory` to the contexts and `inventory → property, photos` to the upstream map, plus one exception: `inventory/adapters/next/` may import the upstream contexts' `server.ts` (server composition), nothing else of theirs. Property and Photos never import Inventory. Inventory never imports Editor.

## Fitting the harness

The harness already runs plan files. This plan adds `.claude/refactoring/plans/4-admin-properties.json` (step table at the end) and `4-admin-properties.progress.json`. One change is needed (I0.1), because plans 3 and 4 share the module root `src/modules/listings`:

- `locate()` returns the first plan whose module matches, so plan 3's `contexts`/`edges` would apply and `inventory → property` would be reported as rule 5. Fix: plans that declare the same `module` are merged into one module view (union of `contexts`, `edges` per context, `uses`, `routes`), used by `moduleLocation()` and the rule checks; steps and progress stay per plan. Plan 4's file declares `contexts: ["inventory"]`, `edges: { "inventory": ["property", "photos"] }`, `serverEdges: { "inventory": ["property", "photos"] }` (the `adapters/next → server.ts` exception) and its two routes; plan 3's file is not edited.
- The inline-auth check already covers every plan's `routes`; `[id]/route.ts` is in both plans (fine, it counts handlers per file).
- The guard allows edits in `src/modules/listings/**` only through the active step's `edit` globs, so I5 and I6 (Property, Photos) list exactly their context folder.
- `selftest.mjs` gains cases: `inventory → property/index.ts` allowed, `inventory/application → property/application` types allowed, `inventory/adapters/next → photos/server.ts` allowed, `inventory/ui → property/server.ts` refused, `property → inventory` refused, `photos/domain` importing React refused; all old cases still pass.
- Skill: `refactor-listings-step` (from plan 3) is reused; I0.1 adds the inventory context and this plan's rules to it. `characterisation-tester` agent and `write-characterisation-tests` skill reused unchanged.
- The step ids (`I…`) don't overlap with plans 2 and 3 (F, C, N, W, X, L, PH, PR, E, LW, LX).

Harness files, `eslint.config.mjs` boundary part and `stryker.config.json` are protected by the hook: I0.1 and I0.2 are done by Daniel or by a session started with `NOVA_REFACTOR_HARNESS=off`.

**Where this plan runs.** Nothing else is running on `dev/ai-refactoring` now, so no worktree is needed: a branch `refactor/admin-properties` from the latest committed `dev/ai-refactoring` in the main checkout `D:\MyCode\NovaNest\nova-nest-real-estate`, merged back in IW3 (fast-forward). If Daniel wants to keep working elsewhere meanwhile, use a worktree as in plan 3 (`git worktree add ../nova-nest-admin-properties -b refactor/admin-properties dev/ai-refactoring`, own `.env.local`, `npm ci`, port 3001, `CLAUDE_PROJECT_DIR=$PWD`).

## Rules for the executing agent

Same as plans 2 and 3, with these specifics:

1. **Where**: branch `refactor/admin-properties` (see above). Keep CRLF; compare with `git diff --ignore-cr-at-eol`.
2. **One step, then stop** (unless Daniel says to run the plan in a loop, then: local commit per step on the branch, judgement calls recorded in the report, stop only for a DB/schema need or a gate stuck after 2 honest attempts). Never push or open a PR.
3. **Read first**: CLAUDE.md (Tests, sections 12 and 13, Admin Route Auth Pattern, Creating DB Changes), this plan, plan 3, `docs/characterisation/PropertyForm.md` as the report format. Use graphify before grepping when `graphify-out/graph.json` exists (`graphify def/callers/importers/outline`); `graphify update .` after each step.
4. **No behaviour change** until IW2 is done; behaviour changes only as the `fix` steps IX1 to IX7. Characterisation tests and their fake are never edited to make a refactor step pass.
5. **Characterisation tests** import only `@/app/admin/properties/page` and helpers/fakes in `src/test/`, never `src/modules`.
6. **Admin auth stays inline** in both route handlers; services get the Supabase client for data only.
7. **No `select("*")` in module code**: the list reader names its columns, including the embedded ones (`category:property_categories(id, name_bg)`, `neighborhood:neighborhoods(id, name_bg)`, `images:property_images(id, url, is_primary, sort_order)`, plus `id, title_bg, price_eur, price_bgn, status, view_count, created_at`). Check with the screen what else is read before trimming.
8. **Shared admin components stay untouched** (`AdminPagination`, `DeleteConfirmModal`, `AdminToast`): CRM, testimonials and inquiries use them.
9. **No new dependencies, no database change.** Tailwind classes byte for byte, `#D4AF37` included (tokens come in IX6).
10. **DB steps** (I5, IN9): Daniel runs the manual check against Supabase; the agent writes the checklist.

## Test strategy

| Layer | What it covers | Tools | Fake | Budget |
| --- | --- | --- | --- | --- |
| Characterisation (2 suites) | What an admin sees and does on `/admin/properties/` through the real page, real Supabase browser client and real `fetch` | Vitest + jsdom, RTL, user-event | MSW: `src/test/fakes/admin-listings-backend.ts` | < 5 s per suite, no test over 400 ms |
| Unit | Formatting, query, selection, labels, reducer (every action), removal use cases (every answer in the table above) | Vitest, node env | In-memory adapters | < 1 s per file |
| Hook | `useInventory` with in-memory reader/remover: load on query change, selection cleared, banner timer, toasts | `renderHook` + `AdminToastProvider` | In-memory | < 1 s |
| Adapter contract | `describeListingReaderContract()` (browser Supabase adapter + MSW fake vs in-memory: filters, order, range, count, errors); `describeListingRemoverContract()` (HTTP vs in-memory: messages, fallbacks, partial results) | Vitest | Both | < 1 s |
| Repository | `exists`/`delete` of the property repository, `listOf` reused for URLs | Vitest + real client | `properties-database.ts` | < 1 s |
| Mutation | Stryker `--mutate` per M step | Stryker | none | ≥ 80 % without timeouts |
| Manual | Auth, cascades, Storage files, revalidation | Daniel's dev server | none | ~10 min |

**Test seams** (I0.3; none mocks a module):

- `src/test/properties-page.tsx`: `renderPropertiesPage()` = `renderWithRouter(<AdminToastProvider><Page /></AdminToastProvider>)`, returns the recording router.
- `holdRequests()` gains `"get"` (for quirk 13), additive; plan 3 tests unaffected.
- Timers: the search debounce (300 ms) and the banner (5 s) would break the 400 ms budget, so the suites use `vi.useFakeTimers({ shouldAdvanceTime: true })` and `userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime })`. Check in I0.3 that MSW and RTL's `findBy*` still work with them; if not, keep real timers only in the 2 tests that need the debounce and put them in their own `describe`.
- `next/image` in jsdom: the default loader skips the remote-host check under `NODE_ENV=test`; a throw-away render in I0.3 confirms a Storage URL thumbnail renders.

**Fake backend** (`admin-listings-backend.ts`, I2): in-memory `properties` (with `created_at`, `view_count`, prices, status), `property_categories` (incl. an inactive one), `neighborhoods`, `property_images`, Storage objects. Handlers:

- `GET http://database.test/rest/v1/properties`: parses `select` with embedded resources (`alias:table(cols)` or `(*)`), `order=created_at.desc`, `offset`/`limit` (supabase-js `range`), `category_id=eq.n`, `status=eq.x`, `or=(title_bg.ilike.*t*,address_bg.ilike.*t*)` with `%`/`*` wildcards and `_`, case-insensitive; `Prefer: count=exact` → `Content-Range: from-to/total`. An `or` value whose parts don't parse as `column.op.value` → 400 like PostgREST (quirk 5). Answers only the selected columns.
- `GET …/rest/v1/property_categories` (`is_active=eq.true`, `order=sort_order.asc`).
- `DELETE /api/admin/properties/:id` and `POST /api/admin/properties/bulk-delete` with today's messages, codes and quirks 15–16 (copied from the routes), removing rows, photo rows and Storage objects.
- `failNext("list" | "categories" | "delete" | "bulk", { status?, body?, html? })`, a per-id failure switch for partial bulk results, and a log of calls (to assert "no reload after a single delete").
- Seed helpers: `listing()`, 45 listings over 3 pages with distinct titles, addresses, statuses, prices (EUR, BGN only, none, 0) and view counts (null, 0, 999, 1500, 999950, 2500000).

## Step-by-step plan

30 steps in 8 phases. Phases follow the bounded contexts, upstream before downstream: after tooling and the safety net, **Property** and **Photos** each get the one small capability removal needs (a step each, in their own context), then **Inventory** is built from domain to server. Step ids: **I0.x** tooling, **I1–I4** safety net, **I5** Property, **I6** Photos, **IN** Inventory, **IW** wrap-up, **IX** fixes.

**Gate for every step**: `npm test` green with no characterisation test or fake edited (from I5 on), `npm run type-check`, `npm run lint` (incl. the listings rules), and a click-through of `/admin/properties/` (search, both filters, paging, select, delete one, delete many) plus create and edit still opening. **M** steps also run Stryker on what they touched (≥ 80 % without timeouts). **DB** steps need Daniel's manual check.

### Phase 0: Tooling (Daniel or a harness-off session)

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| I0.0 | Close plan 3's bookkeeping | Daniel records the DB checks `PH6, PR5, LX1, LX3, LX4` and LW3 as done (PR #28 is merged); branch `refactor/admin-properties` created from committed `dev/ai-refactoring` | `harness status` shows plan 3 complete and nothing waiting |
| I0.1 | Harness: two plans on one module | Plan file + progress file for this plan; `lib.mjs` merges module views of plans with the same `module` (contexts, edges, `serverEdges`, uses, routes); selftest cases listed above; `refactor-listings-step` skill knows `inventory` | `node .claude/refactoring/selftest.mjs` all green; `harness status` shows plan 4 with I0.2 next |
| I0.2 | Lint for the inventory context | `eslint.config.mjs`: `inventory` in `LISTINGS_CONTEXTS`, `LISTINGS_UPSTREAM.inventory = ["property", "photos"]`, the `adapters/next → upstream server.ts` exception, rule 5 message names both downstream contexts | Lint green; throw-away bad imports (`property → inventory`, `inventory/ui → photos/server.ts`, React in `inventory/domain`) fail, then are removed |
| I0.3 | Test seams | `src/test/properties-page.tsx`, `holdRequests("get", …)`, fake-timer pattern checked, `next/image` throw-away render | Existing tests green; a throw-away test renders the page against an empty MSW backend and finds "Управление на имоти и обяви", then is removed |

### Phase 1: Safety net for the whole screen (`characterisation-tester` agent, I1..I4 as one range)

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| I1 | Accessible names | No visual change: search input `aria-label="Търсене"`, selects `aria-label="Категория"` / `"Статус"`, header checkbox `aria-label="Избери всички на страницата"`, row checkboxes `aria-label="Избери {title}"`, edit/delete buttons `aria-label="Редактирай {title}"` / `"Изтрий {title}"` (titles stay), loading `role="status"`, load error and green box `role="alert"` / `role="status"`. `AdminPagination` and `DeleteConfirmModal` untouched | Visual check |
| I2 | Fake backend | `src/test/fakes/admin-listings-backend.ts` as described | Used by I3 |
| I3 | Characterisation suites | `src/components/admin/__tests__/PropertiesPage.browse.characterisation.test.tsx` and `PropertiesPage.remove.characterisation.test.tsx`, ~50 tests, outline below, quirks 1–14 pinned | Green on unchanged code, each suite < 5 s |
| I4 **M** | Mutation baseline | Stryker on `page.tsx`, `PropertiesTable.tsx`, `PropertiesSearchBar.tsx`; report `docs/characterisation/PropertiesPage.md` (results, survivors, deliberately untested, runtime) | ≥ 80 % without timeouts |

Outline for I3 (the agent may add tests, not drop any):

- **browse**: heading "Імоти" exact (quirk 4) and subtitle; spinner text while the first load is held; rows newest first with every column (thumbnail primary/first/logo, price EUR/BGN/"—"/0 → "—", category and neighborhood or "—", the 5 badges, view counts incl. "1000.0K" and "2.5M"); edit button navigates to `/admin/properties/{id}/edit`; "Добави имот" → `/admin/properties/create`; category options (active only, by sort order) and the 6 status options; a failed categories load leaves "Всички категории" and still lists; pagination "Показани 1-20 от 45", next, a page number, previous, last page "41-45"; search (debounced: no request before 300 ms) by title and by address, case-insensitive; `%`/`_` wildcards (quirk 6); category filter, status filter, both together; filter on page 3 keeps the page (quirk 1) and shows "Няма добавени имоти" (quirk 2); no listings at all: empty state, no pagination, its button → `/admin/properties/new/edit` (quirk 3); comma in the search → whole page replaced by the error, toolbar gone (quirk 5); load failure → the error; held older response wins (quirk 13).
- **remove**: dialog texts and buttons; Отказ, Escape and a click outside close it; while deleting, buttons disabled and Escape ignored; confirm → row gone, "Показани 1-19 от 44", no list request after the DELETE (quirk 7), no message (quirk 8), row/photos/files gone in the fake; deleting the only row of the last page → empty table (quirk 7); server error → toast with its text, dialog open; non-JSON 502 → English parser message (quirk 12); selection: row checkbox, header checkbox selects the page, indeterminate state, bar text, "Отмени избора", cleared on page and filter change; deleting a selected row individually keeps the count (quirk 11); bulk dialog title and "ще бъдат архивирани" (quirk 9), "Изтрий всички"; bulk success → green "Успешно изтрити 3 имота", list reloaded with the same filters, selection cleared, box gone after 5 s; partial → "Изтрити 2 от 3 имота" in green (quirk 10); total failure → toast, dialog open; fallback messages when the server sends no `error`/`message`.

### Phase 2: Property context (removal support)

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| I5 **M DB** | Delete a record | `PropertyRepository.exists(id)` and `.delete(id)` (rejects with an "unavailable" `ListingError`), in the Supabase repository (`select("id")`, `.delete().eq("id")`) and the in-memory one; `property/server.ts` also exports `createSupabasePropertyRepository`. No caller yet | Repository tests against `properties-database.ts` (exists true/false, delete, error → "unavailable"); Stryker on the changed files; manual: none needed beyond the gate (no route uses it yet), the DB check is done with IN9 |

### Phase 3: Photos context (removal support)

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| I6 **M** | Photo files for the server | `photos/server.ts` exports `createSupabasePhotoRepository` (its `listOf(propertyId)` gives the URLs) and `storagePhotoFiles` (the `PhotoFiles` adapter now inline in `make-photo-service.ts`, moved to `adapters/storage/storage-photo-files.ts`, still wrapping `deletePropertyImagesByUrls`). `makePhotoService` uses the moved adapter | Existing photo tests green; a small test that `storagePhotoFiles.remove` forwards the URLs (MSW on Storage); Stryker on the changed files |

### Phase 4: Inventory context

Starts from the page, table, search bar and the two delete route bodies. Ends with the page as a one-line re-export and both routes delegating. Browser side first (IN1–IN7), then the server (IN8–IN9), then close (IN10).

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| IN1 **M** | Inventory domain + `ListingStatus` in the kernel | `ListingStatus` moves to `listings/shared/domain/listing-status.ts`, `property/domain` re-exports it. `inventory/domain`: everything in "Read model and value objects". `PropertiesTable` uses `formatPrice`, `formatViewCount`, `thumbnailOf`, `STATUS_BADGES` (classes by tone in the component), `selectPage`/`toggle`; `PropertiesSearchBar` builds the status options from `STATUS_FILTERS`; the page uses `PAGE_SIZE`, `rowRange`, `pageCount` and the messages | Unit tests for every function and string incl. quirk 14 + characterisation green |
| IN2 | Reader port + browser adapters | `ListingReader`, `CategoryOptions`; `supabaseListingReader` (one query with listed columns; row → `ListingSummary`; throws a `ListingError("unavailable", INVENTORY_MESSAGES.loadFailed)`), `categoryOptions` (wraps `getAllPropertyCategories`, maps to `{ id, name }`); in-memory reader; `describeListingReaderContract()`. The page's two copies of the query go: load and bulk refresh both call `reader.find(query)`. `PropertiesTable` takes `ListingSummary[]` (its props change; it has no other caller) | Contract tests + characterisation green |
| IN3 | Remover port + HTTP adapter | `ListingRemover`; `httpListingRemover` (`remove` = `propertyGateway.remove` through `property/index.ts`; `removeMany` = today's fetch, `message` fallback, `error` fallback; the non-JSON quirk 12 kept); in-memory remover; `describeListingRemoverContract()`. The page calls it instead of `fetch` | Contract tests + characterisation green |
| IN4 **M** | Screen state reducer | `inventory/application/inventory-state.ts` as in "Screen state", with today's transitions: filters keep the page (quirk 1), query and page changes clear the selection, `deleted(id)` removes the row and lowers the total without touching the selection (quirks 7, 11), `bulkDeleted` sets the banner and, when given, the refreshed rows. The page's `useState`s are replaced by one `useReducer` | Reducer unit tests for every action, incl. the quirks + characterisation green |
| IN5 **M** | `useInventory` hook | `inventory/ui/useInventory.ts`: `useReducer` + effects (load on query/page change, categories once, 5 s banner timer, toasts through `useAdminToast()`), handlers `ask/confirm/cancel` for one and many; ports passed in with the real adapters as defaults. `useDebouncedValue` for the search box. The page keeps only JSX | `renderHook` tests with in-memory adapters (load order, selection cleared, banner expiry with fake timers, failure toasts) + characterisation green |
| IN6 **M** | Table and toolbar into the module | `ListingsTable`, `ListingRow`, `StatusBadge`, `InventoryToolbar` in `inventory/ui/` with the same markup and classes; `src/components/admin/PropertiesTable.tsx` and `PropertiesSearchBar.tsx` become re-exports | Characterisation green + visual check |
| IN7 **M** | Composition root | `InventoryScreen.tsx` (~70 lines: heading, toolbar, banner, bulk bar, load state, table, `AdminPagination`, `RemoveDialogs`), `inventory/index.ts`; `src/app/admin/properties/page.tsx` becomes `export { default } from "@/modules/listings/inventory";` | Characterisation green; `/admin/properties/` builds (`npm run type-check`; Daniel's `npm run build` locally) |
| IN8 **M** | Removal server pieces | `inventory/application/ports.server.ts` (`ListingRecords`, `ListingPhotoFiles`), `removal-use-cases.ts` (`removeOne(id)`, `removeMany(body)`) with today's order, counting and messages; `adapters/next/removal-bodies.ts` (`parseBulkIds`: the two 400 messages, `parseInt`, NaN dropped); results shaped like today's JSON (`{ message }`; `{ success, deleted, failed?, message }`; `{ error, failed }` with 500); in-memory records/files with failure switches. No route uses them yet | Use-case tests: one per row of the server table above, incl. quirks 15, 16 + Stryker |
| IN9 **DB** | Removal routes | `make-inventory-service.ts` composes `createSupabasePropertyRepository` + `createSupabasePhotoRepository` + `storagePhotoFiles` + `nextPublicPages` into the ports; `inventory/server.ts`; `DELETE` in `[id]/route.ts` and `POST` in `bulk-delete/route.ts` keep inline auth, then `parsePropertyId` / `request.json()` → service → today's JSON; errors through `errorResponse` (same `{ error }` bodies and codes; check that `details` stays absent) | Unit tests green + manual: delete one with photos (row gone, files gone in Storage, public page 404 after revalidation), bulk delete 3 incl. a non-existent id ("Успешно изтрити 3 имота", quirk 15), 401 without a session, 400 for `/api/admin/properties/abc/`, Editor rollback still works (force a photo failure on create) |
| IN10 **M** | Close the Inventory context | Stryker over `listings/inventory/**` and the changed shared files; CLAUDE.md section 13: inventory row in the table, "How the list flows" (`InventoryScreen → useInventory → inventoryReducer + supabaseListingReader / httpListingRemover → routes → makeInventoryService → removeOne/removeMany`), the `adapters/browser/` note; report section | ≥ 80 %; Daniel's review |

### Phase 5: Wrap-up

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| IW1 **M** | Remove dead code | Delete `PropertiesTable.tsx` and `PropertiesSearchBar.tsx` (after `graphify importers`), leftovers; no `any` left in the touched files; final Stryker over `src/modules/listings/**`; line counts before/after | ≥ 80 %; full gate |
| IW2 | Document | CLAUDE.md Tests paragraph names the 2 suites and the fake; tick item 3 in `docs/refactoring-todo.md`; save this plan as `docs/4-admin-properties-refactoring-plan.md`; `graphify update .` | Daniel's review |

### Phase 6: Behaviour fixes (`kind: "fix"`)

Each flips its `quirk:` tests on purpose, updates `docs/characterisation/PropertiesPage.md` and the CLAUDE.md known-quirks list. Same order as plan 3's run: fixes before the merge, DB checks collected before IW3.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| IX1 **M** | Filters in the URL | `ListingQuery` ↔ search params (`q`, `category`, `status`, `page`) through a `useInventoryQuery()` hook on `useSearchParams`/`router.replace` (search debounced, `scroll: false`); reload, back button and shared links keep the view; any filter change resets the page to 1. Quirk 1. The reducer loses `query` (the URL owns it) | Flipped quirk test + new tests (open `/admin/properties/?status=sold&page=2` shows that view; back restores the previous filter) |
| IX2 **M** | Honest empty states | "Няма имоти по тези критерии" + "Изчисти филтрите" when filters are set; "Добави имот" in the empty state → `/admin/properties/create`. Quirks 2, 3 | Flipped quirk tests |
| IX3 **M** | Consistent delete feedback | After a single delete the page reloads (and steps back a page when it became empty), the deleted id leaves the selection, success toasts for one and many (the green box goes), partial bulk results as a warning toast naming the count, bulk dialog title "Изтриване на имоти" and text "…ще бъдат изтрити завинаги, заедно със снимките им." Quirks 7–11 | Flipped quirk tests |
| IX4 **M** | Safe search and loading | Escape `,()` and `%_` in the search term in `supabaseListingReader`; a load error shows inline under the toolbar with "Опитай отново" instead of replacing the page; stale responses ignored (request id or `AbortController`); non-JSON answers fall back to the Bulgarian message. Quirks 5, 6, 12, 13 | Flipped quirk tests + contract tests |
| IX5 **M DB** | Honest bulk delete | Ids de-duplicated; a missing id is reported as not found, not as deleted; rows are deleted before the files (files best effort and logged, like photo removal), so a failed row delete never leaves a listing without photos. Quirks 15, 16 | Flipped use-case tests; manual with a forced Storage failure |
| IX6 **M** | Small fixes | Heading "Имоти"; view count "1.0M" for 999,950; a price of 0 shows "€0"; design tokens (`text-accent`, `bg-accent`…) instead of `#D4AF37` in the inventory UI. Quirks 4, 14 | Flipped quirk tests + visual check |
| IX7 **DB** (optional) | Read through the admin API | `GET /api/admin/properties` (inline auth, server client, same query) and `httpListingReader`; the browser no longer queries Postgres directly. Only if Daniel wants it (see decisions) | Contract test switched to the HTTP adapter; manual |

### Phase 7: Merge

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| IW3 | Merge into `dev/ai-refactoring` | After Daniel's DB checks for I5/IN9/IX5 (and IX7): fast-forward `dev/ai-refactoring` to `refactor/admin-properties`; worktree removed if one was used | Full gate + selftest green on `dev/ai-refactoring`; `harness status` shows plans 3 and 4 complete; pushing stays Daniel's call |

## Draft step table for the harness

For `.claude/refactoring/plans/4-admin-properties.json` (I0.1). Macros below. `TEST` includes `src/test/properties-page.tsx`.

```json
{
  "$comment": "Step table for docs/4-admin-properties-refactoring-plan.md. Shares the module root with plan 3: the harness merges contexts/edges of plans on the same module (I0.1). serverEdges: contexts whose adapters/next may import an upstream context's server.ts. Fixes run before the merge IW3; DB checks are collected before it.",
  "plan": "docs/4-admin-properties-refactoring-plan.md",
  "module": "src/modules/listings",
  "contexts": ["inventory"],
  "edges": { "inventory": ["property", "photos"] },
  "serverEdges": { "inventory": ["property", "photos"] },
  "uses": [],
  "routes": ["src/app/api/admin/properties/[id]/route.ts", "src/app/api/admin/properties/bulk-delete/route.ts"],
  "baseline": { "inventory": "I4", "property": "I4", "photos": "I4" },
  "dbChecksBefore": "IW3",
  "phases": { "I": "Phases 0 and 1 Tooling, safety net", "I5": "Phase 2 Property", "I6": "Phase 3 Photos", "IN": "Phase 4 Inventory", "IW": "Phase 5 Wrap-up", "IX": "Phase 6 Behaviour fixes" },
  "macros": {
    "INVENTORY": ["src/modules/listings/inventory/**"],
    "PROPERTY": ["src/modules/listings/property/**"],
    "PHOTOS": ["src/modules/listings/photos/**"],
    "LSHARED": ["src/modules/listings/shared/**"],
    "PAGE": ["src/app/admin/properties/page.tsx"],
    "PARTS": ["src/components/admin/PropertiesTable.tsx", "src/components/admin/PropertiesSearchBar.tsx"],
    "ROUTES": ["src/app/api/admin/properties/[id]/route.ts", "src/app/api/admin/properties/bulk-delete/route.ts"],
    "TEST": ["src/components/admin/__tests__/PropertiesPage.*.characterisation.test.tsx", "src/test/properties-page.tsx"],
    "FAKE": ["src/test/fakes/admin-listings-backend.ts"],
    "REPORT": ["docs/characterisation/PropertiesPage.md"]
  },
  "steps": [
    { "id": "I0.1", "context": "all", "kind": "tooling", "title": "Harness: two plans on one module", "edit": [] },
    { "id": "I0.2", "context": "all", "kind": "tooling", "title": "Lint for the inventory context", "edit": [] },
    { "id": "I0.3", "context": "all", "kind": "tooling", "title": "Test seams", "edit": ["src/test/properties-page.tsx", "src/test/hold-requests.ts", "src/test/setup.ts", "vitest.config.mts"] },

    { "id": "I1", "context": "all", "kind": "a11y", "group": "admin-properties-characterisation", "title": "Accessible names", "edit": ["PAGE", "PARTS", "REPORT"] },
    { "id": "I2", "context": "all", "kind": "fake", "group": "admin-properties-characterisation", "title": "Fake backend", "edit": ["FAKE", "REPORT"] },
    { "id": "I3", "context": "all", "kind": "suite", "group": "admin-properties-characterisation", "title": "Characterisation suites", "edit": ["TEST", "FAKE", "REPORT"] },
    { "id": "I4", "context": "all", "kind": "baseline", "mutation": true, "group": "admin-properties-characterisation", "title": "Mutation baseline", "edit": ["TEST", "FAKE", "REPORT"], "mutate": ["PAGE", "PARTS"] },

    { "id": "I5", "context": "property", "kind": "server", "mutation": true, "db": true, "title": "Delete a record", "edit": ["PROPERTY", "REPORT"] },
    { "id": "I6", "context": "photos", "kind": "refactor", "mutation": true, "title": "Photo files for the server", "edit": ["PHOTOS", "REPORT"] },

    { "id": "IN1", "context": "inventory", "kind": "refactor", "mutation": true, "title": "Inventory domain + ListingStatus in the kernel", "edit": ["INVENTORY", "LSHARED", "src/modules/listings/property/domain/**", "PAGE", "PARTS", "REPORT"] },
    { "id": "IN2", "context": "inventory", "kind": "refactor", "title": "Reader port + browser adapters", "edit": ["INVENTORY", "PAGE", "PARTS", "REPORT"] },
    { "id": "IN3", "context": "inventory", "kind": "refactor", "title": "Remover port + HTTP adapter", "edit": ["INVENTORY", "PAGE", "REPORT"] },
    { "id": "IN4", "context": "inventory", "kind": "refactor", "mutation": true, "title": "Screen state reducer", "edit": ["INVENTORY", "PAGE", "REPORT"] },
    { "id": "IN5", "context": "inventory", "kind": "refactor", "mutation": true, "title": "useInventory hook", "edit": ["INVENTORY", "PAGE", "PARTS", "REPORT"] },
    { "id": "IN6", "context": "inventory", "kind": "refactor", "mutation": true, "title": "Table and toolbar into the module", "edit": ["INVENTORY", "PAGE", "PARTS", "REPORT"] },
    { "id": "IN7", "context": "inventory", "kind": "refactor", "mutation": true, "title": "Composition root", "edit": ["INVENTORY", "PAGE", "PARTS", "REPORT"] },
    { "id": "IN8", "context": "inventory", "kind": "refactor", "mutation": true, "title": "Removal server pieces", "edit": ["INVENTORY", "LSHARED", "REPORT"] },
    { "id": "IN9", "context": "inventory", "kind": "server", "db": true, "title": "Removal routes", "edit": ["INVENTORY", "LSHARED", "ROUTES", "REPORT"] },
    { "id": "IN10", "context": "inventory", "kind": "close", "mutation": true, "title": "Close the Inventory context", "edit": ["INVENTORY", "LSHARED", "REPORT"], "mutate": ["src/modules/listings/inventory/**", "src/modules/listings/shared/**"] },

    { "id": "IW1", "context": "all", "kind": "wrapup", "mutation": true, "title": "Remove dead code", "edit": ["INVENTORY", "LSHARED", "PAGE", "PARTS", "ROUTES", "REPORT"], "mutate": ["src/modules/listings/**"] },
    { "id": "IW2", "context": "all", "kind": "wrapup", "title": "Document", "edit": ["REPORT"] },

    { "id": "IX1", "context": "all", "kind": "fix", "mutation": true, "title": "Filters in the URL", "edit": ["INVENTORY", "TEST", "FAKE", "REPORT"] },
    { "id": "IX2", "context": "all", "kind": "fix", "mutation": true, "title": "Honest empty states", "edit": ["INVENTORY", "TEST", "FAKE", "REPORT"] },
    { "id": "IX3", "context": "all", "kind": "fix", "mutation": true, "title": "Consistent delete feedback", "edit": ["INVENTORY", "TEST", "FAKE", "REPORT"] },
    { "id": "IX4", "context": "all", "kind": "fix", "mutation": true, "title": "Safe search and loading", "edit": ["INVENTORY", "TEST", "FAKE", "REPORT"] },
    { "id": "IX5", "context": "all", "kind": "fix", "mutation": true, "db": true, "title": "Honest bulk delete", "edit": ["INVENTORY", "ROUTES", "TEST", "FAKE", "REPORT"] },
    { "id": "IX6", "context": "all", "kind": "fix", "mutation": true, "title": "Small fixes", "edit": ["INVENTORY", "TEST", "FAKE", "REPORT"] },
    { "id": "IX7", "context": "all", "kind": "fix", "db": true, "optional": true, "title": "Read through the admin API", "edit": ["INVENTORY", "src/app/api/admin/properties/route.ts", "TEST", "FAKE", "REPORT"] },

    { "id": "IW3", "context": "all", "kind": "wrapup", "title": "Merge into dev/ai-refactoring", "edit": [] }
  ]
}
```

`IN1` may touch `property/domain` only to move `ListingStatus` and re-export it; any other change inside `property/` or `photos/` during the Inventory phase means I5/I6 missed something: stop and report. If the harness has no `optional` flag, I0.1 adds it (skipped steps count as done) or IX7 is left out of the file until Daniel decides.

## Risks

| Risk | Where | Likelihood | Mitigation |
| --- | --- | --- | --- |
| The PostgREST fake (embedded selects, `or`, count, range) is wrong in a way that hides a behaviour change | I2, IN2 | Medium | The reader contract test runs the real supabase-js client against it; I3 asserts the exact query results, and I0.3/I2 compare one captured real request URL (from Daniel's dev server network tab) with what the fake parses |
| Fake timers fight MSW or `findBy*` | I0.3, I3 | Medium | Checked in I0.3; fallback: real timers in an isolated `describe` for the 2 timing tests |
| Moving the screen behind a re-export breaks the App Router page (client component default export from a server `page.tsx`) | IN7 | Low | `InventoryScreen` keeps `"use client"`; type-check and Daniel's local build; the characterisation suite imports the page itself |
| Listing fewer columns changes what the table shows | IN2 | Low | Every shown field has a characterisation test; the column list is derived from `ListingSummary` |
| The Editor's rollback (`propertyGateway.remove`) breaks when the DELETE route moves | IN9 | Medium | The plan 3 suites cover the rollback path against their own fake; IN9's manual check forces a photo failure on create |
| Two plans on one module confuse the guard or the lint | I0.1, I0.2 | Medium | Selftest cases for both directions; the plan 3 file is not edited |
| Storage or auth hidden in a helper fails at runtime (CLAUDE.md warning) | IN9 | Medium | Auth inline; services only touch data; manual check incl. 401 |
| `ListingStatus` move breaks a plan 3 import | IN1 | Low | `property/domain` re-exports it; type-check |

## Decisions for Daniel before the agent starts

The plan assumes the first option of each.

1. **Removal**: Inventory composes Property (record) and Photos (files) on the server, like the Editor does in the browser; or Property owns removal and calls a photo-cleanup port.
2. **Read path**: keep the browser Supabase read behind the `ListingReader` port, as today (IX7 optional); or move it to `GET /api/admin/properties` during the refactor.
3. **State**: a reducer during the refactor, URL search params as fix IX1; or URL params from the start (that changes behaviour before the safety net is flipped, so it is not recommended).
4. **Where**: a branch `refactor/admin-properties` in the main checkout (nothing else is running); or a worktree as in plan 3.
5. **Fix order**: fixes IX1 to IX6 before the merge, as plan 3 ended up running; or merge first and fix on `dev/ai-refactoring`.
