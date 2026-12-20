# PropertyForm refactoring plan (DDD + hexagonal)

_20 Dec 2026, revised 15:00 · Item 2 of `docs/refactoring-todo.md` · Based on `dev/ai-refactoring` @ `4710cee` (Daniel's PC; plan 2 done through W3, its bug-fix steps X1 to X5 running, X1 active). Target branch at the end: `dev/ai-refactoring`._

## Summary

The admin "Добави имот" / "Редактирай имот" form (`src/components/admin/PropertyForm.tsx`, 881 lines, one component) and its photo picker (`ImageUpload.tsx`, 283 lines) become a **Listings** module: `src/modules/listings/` with three bounded contexts, one folder each, and a tiny shared kernel:

- `property/`: the property record (имот) itself: its draft, field rules and Bulgarian messages, the plot exemption, the body sent to the API, and the server side that writes `properties` and `property_property_features`.
- `photos/`: the photos of a property (снимки): the gallery draft (kept, removed, new), the primary and sort-order rules, file checks, upload to Storage, and the server side that writes `property_images`.
- `editor/`: the admin use case that combines the two: the submit flow (save property, then photos), the React Hook Form wiring, and the form split into sections.

The create and edit pages keep importing `@/components/admin/PropertyForm` with the same props, and the form behaves exactly as today until the refactor is done.

The work runs in 7 phases and 36 small steps, in the same style as `docs/2-admin-managers-refactoring-plan.md`: **one phase per bounded context**. After tooling and one characterisation safety net for the whole form (it is one screen, so it is pinned once, with an 80 % Stryker baseline), each context is taken all the way from domain to server before the next starts: **Photos**, then **Property**, then **Editor**, then a wrap-up that merges the branch into `dev/ai-refactoring`, then the behaviour fixes as `fix` steps, the same way plan 2 added X1 to X5. After each context phase that context is fully on the new architecture and the rest of the form still runs on the old code. Every step leaves the app working and passes the same gate. Behaviour changes (the many quirks listed below) come only after the refactor, one flipped `quirk:` test at a time.

Expected result: about 1,650 lines (form, photo picker, the parts of 3 route files it uses) become roughly 1,300 lines spread over files of under 150 lines each, with every rule written once, ~60 fast unit tests on pure code and 3 characterisation suites guarding the form.

This plan is meant to be handed to an executing agent as is. It reuses the conventions, tooling and harness of plan 2; read that plan first.

## Starting point

| Piece | Where | State |
| --- | --- | --- |
| Plan 2 (admin managers → `src/modules/catalogue`) | `dev/ai-refactoring` | Done through W3 (`6b54c15`): all three screens on the module, 3 characterisation suites, settings smoke test, item 1 of the todo ticked |
| Plan 2 bug fixes X1 to X5 (toasts, public cache, slugs, form/spinner, clearing fields) | `dev/ai-refactoring`, harness patch `4710cee` | Running in the main checkout (X1 active, uncommitted). New step kind `fix` in the harness may change the safety net (`mayChangeSafetyNet`); this plan reuses it for its own fixes |
| Vitest 3 + RTL + user-event + MSW, `npm test` | `dev/ai-refactoring` | Done (plan 2) |
| Stryker 9.6 + ignore plugin (`class-names`, `console-calls`), `npm run test:mutation` | same | Done (plan 2, step 0.1). Default `mutate` covers only `src/modules/catalogue/**` |
| Module boundary lint (`import/no-restricted-paths` + `no-restricted-imports`) | `eslint.config.mjs` | Done for `src/modules/catalogue/**` only |
| Refactoring harness (`.claude/refactoring/*`, `refactor-guard.mjs` hook, skills `next-refactor-step`, `refactor-catalogue-step`, agents `characterisation-tester`, `catalogue-refactorer`) | `.claude/` | Done and still guarding the catalogue, but hard-wired to plan 2 (see "Fitting the harness") |
| `write-characterisation-tests` skill + `characterisation-tester` agent | `.claude/` | Done; reused as is for L1 to L4 |
| PropertyForm, `ImageUpload`, the 3 property route files, `vitest.config.mts`, `src/test/setup.ts` | `dev/ai-refactoring` | Unchanged since this plan was first written; nothing in plan 2 or X1 to X5 touches them. No PropertyForm tests yet |

Today's code in numbers:

| File | Lines | Notes |
| --- | --- | --- |
| `src/components/admin/PropertyForm.tsx` | 881 | 6 `useState`, React Hook Form + inline Zod schema, 6 copy-pasted number fields with inline `validate`, `handleFormSubmit` of ~130 lines doing 7 HTTP/Storage calls, 1 `any` |
| `src/components/admin/ImageUpload.tsx` | 283 | Only caller is PropertyForm. Validation, compression, previews, existing vs new photos |
| `src/app/api/admin/properties/route.ts` | 121 | `POST`: inline auth, `AdminPropertySchema`, insert, feature links, embedding sync, revalidate |
| `src/app/api/admin/properties/[id]/route.ts` | 251 | `PUT` (used by the form) and `DELETE` (used by the list page, **out of scope**) |
| `src/app/api/admin/properties/[id]/images/route.ts` | 184 | `POST` and `DELETE` of image records |
| `src/app/admin/properties/create/page.tsx`, `[id]/edit/page.tsx` | 113, 140 | Client pages that load categories, neighborhoods, features (and the property) and render the form. Unchanged by this plan except W-step clean-up |

Callers: only the two pages import `PropertyForm`; only `PropertyForm` imports `ImageUpload`. The form calls `PUT/POST /api/admin/properties…`, `POST/DELETE /api/admin/properties/[id]/images` and Supabase Storage directly from the browser (`uploadPropertyImage` in `src/lib/storage.ts`). `AdminPropertySchema` in `src/lib/validations.ts` is also used by the legacy `src/app/api/properties/*` write handlers, so it stays where it is.

## What PropertyForm does today

The agent must keep every one of these exactly as it is until phase 6 is closed.

**Fields and rules (browser, Zod schema at line 21 + inline `validate`)**

| Field | UI | Browser rule and message | Server rule (`AdminPropertySchema`) |
| --- | --- | --- | --- |
| `title_bg` * | text | min 3 "Въведете заглавие.", max 200 "Максимум 200 символа" | min 3 |
| `title_en` | text | max 200 | not validated, read raw `body.title_en \|\| null` |
| `description_bg` * | textarea | min 20 "Минимум 20 символа", max 5000 | min 10 |
| `description_en` | textarea | max 5000 | read raw `\|\| null` |
| `address_bg` * | text | min 3 "Въведете адрес" | min 3, nullable |
| `price_eur` * | number, step 0.01, min 1 | ≥ 1 "Цената трябва да е поне 1 EUR", **empty allowed** (NaN) | ≥ 0, nullable |
| `price_bgn` | not in the UI | ≥ 0 | ≥ 0 |
| `operation_type` * | 2 radios, default Продажба | sale / rent | same |
| `status` | not in the UI | default `available`, edit keeps the stored one | 5 values |
| `category_id` * | select, placeholder disabled | positive int "Изберете тип имот", **empty allowed** (NaN) | positive int, required |
| `neighborhood_id` * | select | same, "Изберете квартал" | same |
| `area_sqm` | number | ≥ 0 | ≥ 0 |
| `rooms` | number | 1–20 "Брой стаи трябва да е между 1 и 20" | int ≥ 0 |
| `bedrooms` | number | 0–10 "Брой спални трябва да е между 0 и 10" | int ≥ 0 |
| `bathrooms` | number | 0–10 "Брой бани трябва да е между 0 и 10" | int ≥ 0 |
| `floor` | number | −5–100 "Етажът трябва да е между -5 и 100" | int **≥ 0** |
| `total_floors` | number | 1–100 "Общо етажи трябва да е между 1 и 100" | not validated, read raw `\|\| null` |
| `year_built` | number | 1800–`CURRENT_YEAR` (hard-coded **2025**) | 1800 – this year |
| `latitude`, `longitude` | not in the UI | number | number |
| `features` | checkboxes, grouped | array of ids | read raw from body |

Plot exemption: when the selected category's `name_bg` is exactly "Парцел" or "Парцели", the 6 layout fields get the hint "(незадължително за парцел)" and skip their range check (the Zod `int()` check still runs); changing the category clears or re-triggers those errors.

**Submit flow** (`handleFormSubmit`)

- No photo at all → "Моля, добавете поне една снимка", nothing is sent.
- **Create**: `POST /api/admin/properties` (error → server's `error` text or "Грешка при запазване на имота") → upload every new file to Storage in parallel → `POST …/images` with `is_primary` on the first, `sort_order` 0..n, `alt_text_bg` = title (non-2xx → "Грешка при запазване на снимките") → `router.push("/admin/properties/")`.
- **Edit**: `PUT /api/admin/properties/{id}` (error → server text or "Грешка при обновяване на имота") → `DELETE …/images` with the removed ids (response ignored) → upload new files → `POST …/images` with `is_primary` only when no existing photo is left and index 0, `sort_order` = kept count + index (response ignored) → push.
- While saving the button shows a spinner and "Запазване..." and is disabled; on error the red box shows the message and the button comes back; on success it stays disabled until navigation.

**Photo picker** (`ImageUpload`): "Съществуващи снимки" / "Нови снимки" sections, "Главна" badge, remove buttons titled "Изтрий", drop zone text, max 10 in total ("Максимум 10 снимки", "Можете да добавите само още N снимки"), type and 5 MB checks from `validateImageFile`, compression of files over 300 KB (fails open), counter "N от 10 снимки общо." plus "Първата нова снимка ще стане главната." when there are only new photos.

**Server** (the parts the form uses): inline admin auth (401/403), `parseInt` id (400 "Невалиден ID на имот"), 400 `{ error: "Невалидни данни", details }`, 500 messages per route, feature links replaced on PUT (delete all, insert) and inserted on POST (errors only logged), `syncPropertyEmbedding` (errors logged; before revalidation on POST, after it on PUT), `revalidatePublicPages()`, images POST checks the property exists (404), images DELETE does not check which property the ids belong to and leaves the files in Storage.

## Quirks to pin before refactoring

Each gets a `quirk:` test in L3 and stays as it is until the behaviour-fix phase.

1. A listing can be saved with an empty price although the field is marked required (NaN passes the browser schema, the server accepts null).
2. With no category or neighborhood chosen, the browser lets the form through and the server answers "Невалидни данни" in the red box; no message under the field.
3. A basement floor (−1 … −5) passes the form and is refused by the server with "Невалидни данни".
4. `year_built` 2026 is refused by the form ("…между 1800 и 2025"): the year is hard-coded.
5. The browser wants 20 characters of description, the server 10.
6. On edit, every stored value that is 0 (floor 0 = ground floor, area 0, price 0) is shown empty and saved back as null (`|| undefined`).
7. `status`, `latitude` and `longitude` have no field; create stores `available` and no coordinates, edit keeps the stored ones.
8. A decimal number of rooms (or other int field) shows Zod's default English message, also for plots.
9. Plot detection depends on the Bulgarian category name ("Парцел"/"Парцели"); renaming that category in Настройки silently turns the exemption off.
10. Feature groups appear in the order of the first feature of each group in the list, and the `buildingType` group shows its raw key as heading (only 4 of the 5 labels exist here; the catalogue has all 5 in `FEATURE_CATEGORY_LABELS`).
11. If a photo upload or the images POST fails after the property was created, the property stays without photos; pressing save again creates a second property.
12. On edit, failures of the image DELETE and POST are ignored and the form navigates away as if all went well.
13. On edit, new photos get `sort_order` = kept count + index, which can collide with existing sort orders; removing the primary photo while others remain leaves the property without a primary.
14. Removing an existing photo deletes the DB row only; the file stays in Storage. The DELETE route deletes any image id it gets, not only ones of that property.
15. Files are compressed twice (on pick in `ImageUpload`, then again in `uploadPropertyImage`; the second is a no-op for files under 300 KB).
16. After a successful save the button stays on "Запазване..." until the list page has loaded.
17. Server 400 details are never shown; every validation failure on the server is the same "Невалидни данни".

Also noted, out of scope: the legacy write handlers in `src/app/api/properties/*` (POST/PUT/DELETE behind `isAdminUserServer()`) duplicate the admin routes and aren't called by the UI; the edit page casts the property row with `as any`; property DELETE and bulk-delete belong to item 3 of the todo.

## Domain model

Listings sits next to the catalogue and is split into three **bounded contexts**, each with its own model, rules and language, and each in its own folder with the four layers. Listings refers to catalogue terms (category, neighborhood, feature) only by id and reads their data through the props it is given, so it never imports catalogue internals.

| Context | Language (BG) | Owns | Tables | Relation |
| --- | --- | --- | --- | --- |
| **Photos** | Снимки, главна снимка | The photos of one property: picking, checks, upload, primary and order | `property_images`, Storage bucket `property-images` | Upstream; knows a property only by id |
| **Property** | Имот, обява, парцел | The property record: fields, both rule sets, plot exemption, feature selection | `properties`, `property_property_features` | Upstream; knows nothing about photos |
| **Editor** | Добави / Редактирай имот | The admin use case that saves a property and then its photos, and the form layout | none | Downstream of both (customer–supplier): uses their published `index.ts` only, owns no rules of its own |

**Aggregates**

| Aggregate | Bulgarian | Identity | Value objects | Invariants (today's form rules) |
| --- | --- | --- | --- | --- |
| `Property` | Имот | numeric id | `BilingualText` (title, description), `Address`, `Price` (EUR, BGN), `OperationType`, `ListingStatus`, `Layout` (area, rooms, bedrooms, bathrooms, floor, total floors, year built), `Coordinates`, `FeatureSelection` (ids), `CategoryRef`, `NeighborhoodRef` | title 3–200, description 20–5000, address ≥ 3, price ≥ 1 when given, layout ranges unless plot |
| `PropertyPhotos` | Снимки | property id | `PropertyPhoto` (id, url, alt, primary, sort order), `GalleryDraft` (kept, removed ids, new files), `PhotoFile` (name, type, size) | at least 1 photo, at most 10, jpg/png/webp, ≤ 5 MB, exactly the primary rule of today |

**Policies**

- *Plot exemption*: layout ranges don't apply to a plot. `isPlotCategory(category)` in `property/domain`, today by name. The fix phase may switch it to the category slug.
- *Primary photo*: create: the first new photo; edit: the first new photo only when no existing photo is kept. `planPhotoRecords()` in `photos/domain`.
- *Sort order*: create: index; edit: kept count + index (quirk 13).
- *Public pages and search reflect a change*: ports `PublicPages.revalidate()` and `SearchIndex.sync(id)` on the server, adapters call `revalidatePublicPages()` and `syncPropertyEmbedding()`.

**Two rule sets on purpose.** The browser and the API disagree today (quirks 1 to 5, 8, 17). The domain keeps both, named `PROPERTY_FORM_RULES` and `PROPERTY_API_RULES`, each with its messages, so the refactor can't merge them by accident. Making them one is the first behaviour fix.

**Read model**: `groupFeatures(features)` → ordered groups with labels (today's order and the 4-label map, quirk 10).

**Shared kernel** (`listings/shared/domain`): only `ListingError` (`{ kind: "validation" | "not-found" | "unavailable" | "storage", message }`), used by `property`, `photos` and `editor`. Nothing else goes there unless two submodules use it the same way.

Kept light like plan 2: plain types and functions, no classes unless behaviour needs them, no DI container. `PropertyDraft` stays today's form shape (numbers may be `NaN`), so behaviour can't drift.

## C4 diagrams of the end result

Two levels, as in plan 2. The container view (level 2, with the people and external systems of level 1) shows that only the admin property pages and the admin property API change. The component view (level 3) shows the three bounded contexts inside them.

### Level 2: containers

```mermaid
flowchart TB
  admin([Admin<br/>Person: adds and edits listings])
  visitor([Visitor<br/>Person: browses listings])
  subgraph app[Nova Nest web app: Next.js 15 on Vercel]
    ui[Admin property editor<br/>React in the browser<br/>/admin/properties/create, /admin/properties/id/edit<br/>listings editor ui + http and storage adapters]:::changed
    api[Admin property API<br/>POST /api/admin/properties, PUT /api/admin/properties/id,<br/>POST + DELETE /api/admin/properties/id/images<br/>inline auth -> listings services]:::changed
    pub[Public site<br/>RSC + ISR pages]
    cache[(Next data cache<br/>listings tag + layout)]
  end
  auth[Supabase Auth<br/>signed-in session]
  pg[(Supabase Postgres<br/>properties, property_property_features,<br/>property_images, admin_profiles)]
  storage[(Supabase Storage<br/>bucket property-images)]
  openai[OpenAI embeddings<br/>semantic search index]
  admin -- fills in the form --> ui
  visitor -- browses --> pub
  ui -- JSON over HTTPS --> api
  ui -- uploads photos --> storage
  api -- verify admin --> auth
  api -- read / write --> pg
  api -- syncPropertyEmbedding --> openai
  api -- revalidatePublicPages --> cache
  pub -- reads --> cache
  cache -- on miss --> pg
  pub -- photo URLs --> storage
  classDef changed stroke-width:3px
```

*C4 level 2: containers after the refactor. Thick border: rebuilt around `src/modules/listings`. Photos still go from the browser straight to Storage, as today.*

### Level 3: components of the listings module

```mermaid
flowchart TB
  pages[Create and edit pages<br/>src/app/admin/properties/...<br/>import @/components/admin/PropertyForm, re-export]

  subgraph editor[Editor context: browser only, downstream]
    eui[ui: PropertyForm composition root<br/>usePropertyForm, usePropertySubmit<br/>sections: BasicInfo, Location, Details, Features, Photos, SubmitBar<br/>fields kit, React Hook Form]
    eapp[application: submitListing<br/>create: property -> upload -> add photos<br/>edit: update -> remove -> upload -> add]
  end

  subgraph property[Property context]
    pdom[domain: PropertyDraft, PROPERTY_FORM_RULES, PROPERTY_API_RULES<br/>LAYOUT_FIELDS, isPlotCategory, groupFeatures]
    papp[application: port PropertyGateway<br/>server use cases createProperty / updateProperty<br/>ports PropertyRepository, FeatureLinks, SearchIndex, PublicPages]
    phttp[adapters/http + form:<br/>httpPropertyGateway, propertyFormSchema Zod]
    psrv[adapters/supabase + next, server.ts:<br/>repository, feature links, schemas,<br/>embeddingSearchIndex, nextPublicPages, makePropertyService]
  end

  subgraph photos[Photos context]
    gui[ui: PhotosField, DropZone, ExistingPhotos, NewPhotos<br/>useGalleryDraft]
    gdom[domain: GalleryDraft, PropertyPhoto, MAX_PHOTOS<br/>checkPhotoFiles, planPhotoRecords]
    gapp[application: ports PhotoGateway, PhotoStorage<br/>server use cases addPhotos / removePhotos<br/>port PhotoRepository, PublicPages]
    ghttp[adapters/http + storage:<br/>httpPhotoGateway, supabasePhotoStorage, compress]
    gsrv[adapters/supabase + next, server.ts:<br/>photo repository, schemas, makePhotoService]
  end

  kernel[shared kernel<br/>ListingError]

  subgraph routes[Route handlers, driving adapters]
    rprop[POST /api/admin/properties<br/>PUT /api/admin/properties/id<br/>inline admin auth, id check]
    rphoto[POST + DELETE /api/admin/properties/id/images<br/>inline admin auth, id check]
  end

  pages --> eui
  eui --> eapp
  eui -- index.ts --> gui
  eui -- index.ts --> phttp
  eapp -- index.ts --> papp
  eapp -- index.ts --> gapp
  gui --> gdom
  papp --> pdom
  gapp --> gdom
  pdom --> kernel
  gdom --> kernel
  phttp -. implements .-> papp
  ghttp -. implements .-> gapp
  psrv -. implements .-> papp
  gsrv -. implements .-> gapp
  rprop -- server.ts --> psrv
  rphoto -- server.ts --> gsrv
  phttp == HTTPS ==> rprop
  ghttp == HTTPS ==> rphoto
```

*C4 level 3: components of `src/modules/listings`. Solid arrows point at what a part depends on; dotted arrows: adapters implementing ports; double arrows: runtime calls over HTTPS. Property and Photos never depend on each other or on Editor; Editor reaches them only through their `index.ts`, the routes only through `server.ts`.*

Two hexagons per upstream context, one domain each: in the browser the Editor drives Property and Photos through `PropertyGateway`, `PhotoGateway` and `PhotoStorage`; on the server the route handlers drive the use cases through the repository, feature-link, search-index and public-pages ports. Only adapters touch React, `fetch`, Supabase, Storage, OpenAI or Next.

## Target module layout

```
src/modules/listings/
  shared/
    domain/            listing-error.ts, index.ts
  property/
    domain/            property.ts (Property, PropertyBody, OperationType, ListingStatus),
                       property-draft.ts (PropertyDraft, EMPTY_PROPERTY_DRAFT, propertyToDraft, draftToBody),
                       property-rules.ts (PROPERTY_FORM_RULES, PROPERTY_API_RULES, messages, CURRENT_YEAR),
                       layout.ts (LAYOUT_FIELDS table: field, label, min, max, placeholder, message; validateLayoutValue),
                       plot.ts (isPlotCategory), feature-groups.ts (groupFeatures, FEATURE_GROUP_LABELS), index.ts
    application/       property-gateway.ts (browser port: create(body) -> { id }, update(id, body)),
                       ports.server.ts (PropertyRepository, FeatureLinks, SearchIndex, PublicPages),
                       property-use-cases.ts (createProperty, updateProperty: today's order of steps), index.ts
    adapters/
      http/            http-property-gateway.ts (fetch + error text -> ListingError)
      form/            property-form-schema.ts (browser: Zod schema for React Hook Form, built from
                       PROPERTY_FORM_RULES; NaN unions kept)
      in-memory/       in-memory-property-gateway.ts, in-memory-property-repository.ts (test fakes)
      supabase/        supabase-property-repository.ts (columns listed), supabase-feature-links.ts   (server only)
      next/            property-schemas.ts (Zod built from PROPERTY_API_RULES), responses.ts,
                       next-public-pages.ts, embedding-search-index.ts, make-property-service.ts      (server only)
    index.ts           browser API: domain types, propertyGateway, propertyFormSchema
    server.ts          import "server-only"; makePropertyService(supabase)
  photos/
    domain/            photo.ts (PropertyPhoto, PhotoRecord), gallery-draft.ts (GalleryDraft, add/remove/keep),
                       photo-rules.ts (MAX_PHOTOS = 10, checkPhotoFiles, messages; re-exports validateImageFile's rule),
                       photo-records.ts (planPhotoRecords: primary + sort order + alt), index.ts
    application/       photo-gateway.ts (browser port: add(id, records), remove(id, ids)),
                       photo-storage.ts (browser port: upload(id, file) -> url),
                       ports.server.ts (PhotoRepository), photo-use-cases.ts (addPhotos, removePhotos), index.ts
    adapters/
      http/            http-photo-gateway.ts
      storage/         supabase-photo-storage.ts (wraps uploadPropertyImage from @/lib/storage), compress.ts (compressImage)
      in-memory/       in-memory-photo-gateway.ts, in-memory-photo-storage.ts, in-memory-photo-repository.ts
      supabase/        supabase-photo-repository.ts                                                     (server only)
      next/            photo-schemas.ts, make-photo-service.ts                                          (server only)
    ui/                PhotosField.tsx (was ImageUpload), ExistingPhotos.tsx, NewPhotos.tsx, DropZone.tsx,
                       useGalleryDraft.ts
    index.ts           browser API: domain types, photoGateway, photoStorage, PhotosField, useGalleryDraft
    server.ts          import "server-only"; makePhotoService(supabase)
  editor/
    application/       submit-listing.ts (submitListing(mode, draft, gallery, deps): today's create and edit
                       sequences and messages, returns { ok: true } | { ok: false, field?: "photos", message }), index.ts
    ui/                PropertyForm.tsx (composition root, ~80 lines),
                       usePropertyForm.ts (useForm + resolver + plot re-validation effect),
                       usePropertySubmit.ts (isSubmitting, submitError, photoError, calls submitListing, router.push),
                       sections/ BasicInfoSection, LocationSection, DetailsSection (rendered from LAYOUT_FIELDS),
                                 FeaturesSection, PhotosSection, SubmitBar,
                       fields/   FormSection, FieldLabel, FieldError, TextInput, TextArea, NumberInput, SelectInput,
                                 RadioGroup
    index.ts           browser API: PropertyForm, PropertyFormProps

src/components/admin/PropertyForm.tsx   one line: export { default } from "@/modules/listings/editor/ui/PropertyForm"
src/components/admin/ImageUpload.tsx    re-export from PH4, deleted in LW1 (no other caller)
src/app/api/admin/properties/route.ts (POST), [id]/route.ts (PUT only), [id]/images/route.ts (POST, DELETE)
                                        inline auth (unchanged), then parse -> service.<useCase>() -> response
```

React Hook Form lives only in `editor/ui` and Zod only in `property/adapters/{form,next}` and `photos/adapters/next`; the domains know nothing about either. The editor fields are register-based, so they are not the controlled `catalogue/shared/ui/fields`; merging the two field kits is a possible later clean-up, not part of this plan.

**Dependency rules** (ESLint errors for `src/modules/listings/**`, added in L0.2; mirror the 6 catalogue rules):

1. `domain/` imports only its own `domain/` and `shared/domain/`: no React, Next, Supabase, Zod, React Hook Form or `@/lib`.
2. `application/` imports only `domain/` and `application/` (own and shared). Ports are types.
3. `adapters/` may import anything external, never `ui/`.
4. `ui/` imports everything except `adapters/supabase/`, `adapters/next/` and `server.ts`.
5. `property` and `photos` never import each other or `editor`. `editor` may import `property` and `photos`, but only their `index.ts` (browser API); `editor/application` only their `domain/` and `application/` types. `shared` imports no submodule.
6. Code outside `src/modules/listings` imports only `<sub>/index.ts` or `<sub>/server.ts`; `server.ts` starts with `import "server-only"`. Listings never imports `src/modules/catalogue` internals, and the catalogue never imports listings.

## Fitting the harness

The harness (`.claude/refactoring/`) runs plan 2 only: `lib.mjs` hard-codes `CONTEXTS = [features, categories, neighborhoods]`, the macro paths (`src/modules/catalogue/<ctx>/**`, `<X>Manager.tsx`), `REFACTOR_SCOPE`, the route regex and `catalogueLocation()`; `progress.json` has one `active` slot. It fits this plan after one generalisation, step L0.1:

- **Additive, so it merges cleanly with X1 to X5**: `steps.json` and `progress.json` stay exactly where they are and keep describing plan 2 (X1 to X5 keep changing them in the main checkout). Plan 3 gets its own pair: `.claude/refactoring/plans/3-property-form.json` (the table at the end of this plan) and `plans/3-property-form.progress.json`. The plan file declares its `module` root, its `contexts` (here `photos`, `property`, `editor`, plus `shared`), its macros, its route files and its allowed cross-context edges (here `editor -> property, photos` through `index.ts`).
- `lib.mjs` keeps plan 2's constants as the built-in plan and loads extra plan files next to it; `catalogueLocation()` gets a sibling `moduleLocation(rel, plan)` instead of being rewritten, so the X-step edits to `lib.mjs`/`harness.mjs` still apply; the 6 rules take the allowed edges from the plan; the "no `any`/no `select("*")`/no auth in module code" checks apply to every plan's module root; the inline-auth check applies to every plan's route files (it already counts handlers per file, so `[id]/route.ts` with its untouched `DELETE` is fine).
- Each plan has its own progress file and its own active step. `harness status` shows every plan; `start` refuses a second active step in the same working tree, so in the worktree only plan 3 steps run and in the main checkout only plan 2/X steps. `kind: "fix"` (from `4710cee`) is reused for this plan's behaviour fixes (LX1 to LX7).
- `selftest.mjs` gains cases for the listings rules (bad imports `property -> photos`, `editor/application -> photos/ui`, React in `property/domain`, `any` in listings, auth in `photos/adapters`); all old cases must still pass.
- Skills: `refactor-catalogue-step` is copied as `refactor-listings-step` with this plan's rules (or generalised to `refactor-step` with the plan as an argument); `next-refactor-step` picks the next step of whichever plan is open. The `characterisation-tester` agent and `write-characterisation-tests` skill are reused unchanged.

The harness files, `stryker.config.json` and the boundary part of `eslint.config.mjs` are protected by the hook, so L0.1 and L0.2 are done by Daniel or by a session started with `NOVA_REFACTOR_HARNESS=off`, in the plan 3 worktree, never in the main checkout. Until L0.1 is in, the plan can still be run by hand with the same gate.

**Where this plan runs: its own worktree, merged back into `dev/ai-refactoring`.** Plan 2's fix steps X1 to X5 keep running in Daniel's main checkout on `dev/ai-refactoring`; plan 3 runs in parallel in a separate git worktree on its own branch, so the two never share a working tree, a harness state or a dev server. `dev/ai-refactoring` is the target: plan 3 ends with its branch merged into it.

```bash
# from D:\MyCode\NovaNest\nova-nest-real-estate (Git Bash), at a moment when no X step is half-done there
git worktree add ../nova-nest-property-form -b refactor/property-form dev/ai-refactoring
cd ../nova-nest-property-form
cp ../nova-nest-real-estate/.env.local .        # gitignored, needed for the dev server and DB steps
npm ci                                          # own node_modules
npm run graph                                   # own graphify-out (gitignored)
npm run dev -- -p 3001                          # DB-step checks on port 3001; plan 2 keeps 3000
```

- The branch starts from the latest **committed** `dev/ai-refactoring` (today `4710cee` or later); uncommitted X-step work is not taken along.
- Claude Code for plan 3 (CLI, desktop or Remote Control) is started in `D:\MyCode\NovaNest\nova-nest-property-form`, so the hooks and `$CLAUDE_PROJECT_DIR` point at the worktree. The folder needs its own approval for folder access / Remote Control.
- **Sync points**: merge `dev/ai-refactoring` into `refactor/property-form` (never the other way round until the end) at three moments, each between two committed steps: (1) right before L0.1, so the harness generalisation starts from the finished X-step harness if X1 to X5 are committed by then; (2) before PR5, the first step after the Photos phase that touches shared tooling again; (3) before LW2. Listings touches no catalogue code, so these merges only meet in tooling files.
- **Merge back into `dev/ai-refactoring`** (step LW3) after LW2, and after the last sync point: merge `refactor/property-form` into `dev/ai-refactoring` in the main checkout, with no plan 2/X step active there. Because of the sync points the merge is a fast-forward or close to it; whatever is left is in tooling files: `.claude/refactoring/lib.mjs`/`harness.mjs`/`selftest.mjs` (keep both the X-step edits and the plan-file loading), `eslint.config.mjs` (both zone blocks), `stryker.config.json` (both module globs), `CLAUDE.md` (Tests paragraph and both module sections), the `.claude/skills` and agents. `steps.json`/`progress.json` don't conflict because plan 3 never edits them. Run the full gate and `node .claude/refactoring/selftest.mjs` on `dev/ai-refactoring` after the merge. Pushing stays Daniel's call.
- Remove the worktree afterwards with `git worktree remove ../nova-nest-property-form`.

## Rules for the executing agent

Same as plan 2, with these specifics:

1. **Where**: the worktree `D:\MyCode\NovaNest\nova-nest-property-form`, branch `refactor/property-form` (see "Where this plan runs"), never the main checkout, which X1 to X5 use. Target at the end: `dev/ai-refactoring` (LW3). Keep CRLF; compare with `git diff --ignore-cr-at-eol`.
2. **One step, then stop**: run the gate, report files changed, test count, type-check, lint, Stryker score on **M** steps, surprises. Never commit, push or open a PR; wait until Daniel has committed before the next step.
3. **Read first**: `CLAUDE.md` (Tests, Modules (DDD + Hexagonal), Admin Route Auth Pattern, Creating DB Changes), this plan, plan 2 (its rules and test strategy apply here), `docs/characterisation/CategoriesManager.md` as the report format. Use graphify (`graphify def/callers/outline`) before grepping when `graphify-out/graph.json` exists; `graphify update .` after each step.
4. **No behaviour change** until LW3 is done; behaviour changes come only as the `fix` steps LX1 to LX7. Characterisation tests and fakes are never edited to make a refactor step pass.
5. **Characterisation tests** import only `@/components/admin/PropertyForm` and the fakes/helpers in `src/test/`, never `src/modules`.
6. **Admin auth stays inline** in every route handler. Services get the Supabase client for data only.
7. **No `select("*")`**: the property repository lists its columns (the insert/update `.select()` today returns all; list the columns the form and `syncPropertyEmbedding` need, which is just `id` for the form; check callers of the response first).
8. **No new runtime or dev dependencies.** No database change.
9. **Tailwind classes byte for byte**, including the hard-coded `#D4AF37` (CLAUDE.md says to use tokens; that clean-up is a later visible change, not part of a behaviour-preserving split).
10. **Stop and ask** when a gate stays red after 2 honest attempts, when a step seems to need a DB change, a test edit or a rule exception.
11. **DB steps** (PH6, PR5): Daniel runs the manual check on his local dev server with Supabase; the agent writes the checklist.

## Test strategy

| Layer | What it covers | Tools | Fake | Budget |
| --- | --- | --- | --- | --- |
| Characterisation (3 suites) | What an admin sees and does on the create and edit screens, through the real form, real `fetch` and the real Supabase Storage client | Vitest + jsdom, RTL, user-event | MSW: `properties-backend.ts` (admin property + images routes) and a Storage fake | Under 5 s per suite, no test over 400 ms |
| Unit | Rules and messages, draft ↔ body mapping, plot exemption, feature groups, photo records, gallery draft, submit flow with every failure point, use cases | Vitest, node env | In-memory gateways, storage and repositories | Under 1 s per file |
| Gateway contract | HTTP gateways + MSW fake vs in-memory gateways, incl. every error kind | Vitest, `describePropertyGatewayContract()`, `describePhotoGatewayContract()` | Both | Under 1 s |
| Schema equivalence | The new server Zod schema accepts and refuses exactly what `AdminPropertySchema` does | Vitest, one table of ~40 payloads run through both | None | Under 1 s |
| Repository | Supabase repositories with the real client | Vitest | `src/test/fakes/properties-database.ts`, like `features-database.ts` | Under 1 s |
| Mutation | That the layers above fail when behaviour changes | Stryker, `--mutate` per step | None | Per step, ≥ 80 % without timeouts |
| Manual | Auth, Supabase, Storage, revalidation, embeddings | Daniel's dev server | None | ~10 min for create + edit |

**Test seams the form needs** (L0.3; none of them mocks a module):

- `next/navigation`'s `useRouter` needs the App Router context. `src/test/next-router.tsx` exports `renderWithRouter(ui)` that wraps the form in `AppRouterContext.Provider` (from `next/dist/shared/lib/app-router-context.shared-runtime`) with a recording router, so tests assert "navigated to /admin/properties/". This is an internal Next path; if a Next upgrade moves it, only this helper changes.
- `src/lib/env.ts` throws without `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY`: add `test.env` in `vitest.config.mts` (`http://database.test`, `test-anon-key`) so `getBrowserClient()` works and Storage calls go to MSW at `http://database.test/storage/v1/object/property-images/*`.
- jsdom has no `URL.createObjectURL`/`revokeObjectURL`: a two-line polyfill in `src/test/setup.ts` returning `blob:test/<n>`.
- Test files are tiny (`new File(["x"], "a.jpg", { type: "image/jpeg" })`), so `compressImage` skips them; one test with a 400 KB file pins the fail-open path (compression throws in jsdom, the original is uploaded).
- Long texts are entered with `user.click` + `user.paste`, not `user.type`, to stay inside the time budget; `userEvent.setup({ delay: null })` as in plan 2.

**Fake backend** (`src/test/fakes/properties-backend.ts`, L2): in-memory `properties`, `property_property_features`, `property_images` and Storage objects; `POST /api/admin/properties` (201 `{ property }`), `PUT /api/admin/properties/:id` (200), `POST/DELETE /api/admin/properties/:id/images`, `POST storage/v1/object/property-images/*`. It validates bodies with the real `AdminPropertySchema` from `@/lib/validations` (that file is outside the refactor and stays, so the fake keeps the server's exact acceptance), copies the routes' messages and quirks (raw `title_en || null`, `total_floors || null`, delete of any image id, files left in Storage), records the order of calls, and can fail the next call of a kind (`failNext("create" | "update" | "upload" | "addPhotos" | "removePhotos", status?)`).

## Step-by-step plan

36 steps in 7 phases. The phases follow the bounded contexts, like plan 2: after tooling and the safety net, each phase takes **one** context from domain to server (Photos, then Property, then Editor), and finishes with a close step (Stryker over the context, CLAUDE.md updated). While a context phase runs, the other contexts' code stays exactly as it is in `PropertyForm.tsx`; the form simply starts calling the finished context through its `index.ts`. Step ids carry the context: **PH** Photos, **PR** Property, **E** Editor, **L** for steps of the whole Listings module.

Why this order: Photos is the most self-contained context (it already is its own component, `ImageUpload`, and its own route file), so it goes first and creates the small `listings/shared` kernel, as Features did in plan 2. Property is next; it owns the biggest rule set and the property routes. Editor is downstream of both (it composes them in the submit flow and the form layout), so it can only be finished last.

**Gate for every step**: `npm test` green with no characterisation test or fake edited (from PH1 on), `npm run type-check`, `npm run lint` (incl. the listings boundary rules from L0.2), and a click-through of create and edit on `/admin/properties/`. **M** steps also run Stryker on the files they touched (≥ 80 % without timeouts). **DB** steps also need Daniel's manual check against Supabase.

### Phase 0: Tooling (Daniel or a harness-off session)

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| L0.1 | Harness for more than one plan | After sync point 1. As in "Fitting the harness", additively: `steps.json`/`progress.json` untouched; new `.claude/refactoring/plans/3-property-form.json` + `plans/3-property-form.progress.json`; `lib.mjs` loads extra plan files (module root, contexts, macros, routes, edges), one active step per working tree, `fix` kind reused; selftest cases for listings; skill `refactor-listings-step` (or a generalised `refactor-step`) | `node .claude/refactoring/selftest.mjs` all green (old, X-step and new cases); `harness status` shows plan 2 with its X steps unchanged and plan 3 with L0.2 next |
| L0.2 | Listings boundary lint | `eslint.config.mjs`: zones and `no-restricted-imports` for the 6 rules under `src/modules/listings/**` (incl. React Hook Form and Zod banned in `domain/`/`application/`); `stryker.config.json` default `mutate` also covers `src/modules/listings/**` | Lint green; throw-away files with bad imports (`property -> photos`, React in `property/domain`, `editor/application -> photos/ui`) fail, then are removed |
| L0.3 | Test seams | `vitest.config.mts` `test.env`; `URL.createObjectURL` polyfill in `src/test/setup.ts`; `src/test/next-router.tsx` | All existing tests still green; a throw-away test renders `<PropertyForm>` with the router helper and finds "Основна информация", then is removed |

### Phase 1: Safety net for the whole form (run the `characterisation-tester` agent, L1..L4 as one range)

The three contexts share one screen, so the screen is pinned once, before any context phase starts. The suites are split by what an admin does (create, edit, photos), not by context, and they never change during the refactor.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| L1 | Accessible names | No visual change. Operation type radios in `<fieldset>` + visually identical `<legend>` (or `role="radiogroup"` + `aria-labelledby` on the existing label text); file input `aria-label="Снимки"`; remove buttons `aria-label="Изтрий {file name}"` / `"Изтрий снимка {n}"` (titles stay); the photo and submit error boxes get `role="alert"`; each feature group `role="group"` with `aria-labelledby` its heading | Visual check of create and edit |
| L2 | Fake backend + Storage | `src/test/fakes/properties-backend.ts` as described above; seed helpers `property()`, `photo()`, `category()` lists incl. "Парцели", 5 features covering all 5 groups in a non-sorted order | Used by P3 |
| L3 | Characterisation suites | `src/components/admin/__tests__/PropertyForm.create.characterisation.test.tsx`, `PropertyForm.edit.characterisation.test.tsx`, `PropertyForm.photos.characterisation.test.tsx`, about 55 tests in total, outline below, every quirk 1–16 pinned | Green on unchanged code, each suite under 5 s |
| L4 **M** | Mutation baseline | Stryker on `PropertyForm.tsx` and `ImageUpload.tsx`; report `docs/characterisation/PropertyForm.md` (result table, survivors, deliberately untested, runtime) | ≥ 80 % without timeouts |

Outline for L3 (the agent may add tests, not drop any):

- **create**: three section headings and the photos heading; defaults (Продажба checked, selects on their placeholders, label "Добави имот" or the given `submitLabel`); required errors after submit for title, description, address; title min/max, description min 20/max 5000, address min; price < 1 message; every layout range message at both ends (table-driven); plot hint for "Парцел" and "Парцели", ranges skipped, switching to Апартамент re-validates and shows the messages; decimal rooms message (quirk 8); year 2026 refused (quirk 4); no photo → message, nothing stored; happy path stores the property with the exact body (NaN fields → null), feature ids, photos uploaded and recorded (first primary, sort 0..n, alt = title), navigates to `/admin/properties/`; saving state; server error message and button back; quirks 1, 2, 3, 5 (description of 15 characters is refused by the form), 11 (twice), 16, 17.
- **edit**: every field pre-filled, selects and features checked, existing photos shown with "Главна"; label "Запази промените"; changing fields stores them; status and coordinates kept (quirk 7); zero values cleared (quirk 6); feature toggles replace the set; removing an existing photo deletes its row and leaves the file (quirk 14); new photo with kept photos is not primary and gets kept count + index (quirk 13); removing all and adding one makes it primary; removing all without new photos → photo message; PUT error shows the server text; image DELETE/POST failures still navigate (quirk 12).
- **photos**: drop zone and limits text; type and size messages; "Максимум 10 снимки" and "Можете да добавите само още N снимки"; removing a new photo; counter and "Първата нова снимка ще стане главната."; existing/new section headings only in edit; 400 KB file uploaded after failed compression; feature groups order and the raw `buildingType` heading (quirk 10).

### Phase 2: Photos context

Starts from the `ImageUpload` component and the image part of the submit code. Ends with photos fully on `listings/photos` from picker to `property_images`; the property fields, the submit sequence and the form layout are untouched.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| PH1 **M** | Photos domain + shared kernel | `listings/shared/domain/listing-error.ts`. `photos/domain`: `PropertyPhoto`, `PhotoRecord`, `GalleryDraft` (`keep`, `remove(id)`, `add(files)`, `removeNew(index)`, `total`), `MAX_PHOTOS`, `checkPhotoFiles(files, total)` returning today's messages in today's order, the "at least one photo" rule and message, `planPhotoRecords({ mode, keptCount, urls, title })`. `ImageUpload` and the image part of `handleFormSubmit` use them | Unit tests incl. quirk 13 at record level + characterisation green |
| PH2 | Photo ports + adapters | `PhotoGateway` (`add`, `remove`), `PhotoStorage` (`upload`); `httpPhotoGateway` (keeps "response ignored" on edit by returning the status instead of throwing; create still throws "Грешка при запазване на снимките"), `supabasePhotoStorage` (wraps `uploadPropertyImage`), `compress.ts` (wraps `compressImage`); in-memory versions; `describePhotoGatewayContract()` against HTTP + MSW and in-memory. `PropertyForm` calls them instead of `fetch` and `uploadPropertyImage` | Contract tests + characterisation green |
| PH3 **M** | Gallery state | `photos/ui/useGalleryDraft.ts` (new files, kept photos, removed ids, compressing flag, picker error). The 3 image `useState`s leave `PropertyForm` and the 3 in `ImageUpload` go | Hook tests with `renderHook` + characterisation green |
| PH4 **M** | Photos UI | `photos/ui/PhotosField.tsx` split into `DropZone`, `ExistingPhotos`, `NewPhotos`; same markup and classes; `src/components/admin/ImageUpload.tsx` becomes a re-export of `PhotosField`; `photos/index.ts` | Characterisation green + visual check incl. drag and drop by hand |
| PH5 **M** | Photos server pieces | `photos/application/ports.server.ts` (`PhotoRepository`, `PublicPages`), `photo-use-cases.ts` (add: property exists → insert → revalidate; remove: delete the ids as today → revalidate), `photos/adapters/next/` (body checks with today's messages, responses with today's codes), in-memory repository | Use-case unit tests (order of checks, every message and status); no route uses them yet |
| PH6 **DB** | Photo routes | `SupabasePhotoRepository` (columns listed), `makePhotoService(supabase)` in `photos/server.ts`; both handlers of `[id]/images/route.ts` keep inline auth and the id check, then delegate; today's unscoped delete kept (quirk 14) | Unit + repository tests against `properties-database.ts` + manual: add photos on edit, remove one, check the property page shows the right primary, 401 without a session |
| PH7 **M** | Close the Photos context | Stryker over `listings/photos/**` and `listings/shared/**`; first version of a Listings part in the CLAUDE.md "Modules (DDD + Hexagonal)" section; report section in `docs/characterisation/PropertyForm.md` | ≥ 80 %; Daniel's review |

### Phase 3: Property context

Starts from the inline schema, the 6 number fields, the feature grouping and the property part of the submit code. Ends with the property record fully on `listings/property` from rules to `properties` and `property_property_features`; the submit sequence and the form layout are still in `PropertyForm`.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| PR1 **M** | Property domain | `property/domain`: `PropertyDraft`, `EMPTY_PROPERTY_DRAFT`, `propertyToDraft(initialData)` (keeps `\|\| undefined`, quirk 6), `draftToBody` (identity today; NaN → null happens in `JSON.stringify`, pin it in a test), `PROPERTY_FORM_RULES` + `PROPERTY_API_RULES` with messages, `CURRENT_YEAR = 2025`, `LAYOUT_FIELDS`, `validateLayoutValue(field, value, isPlot)`, `isPlotCategory`. `property/adapters/form/property-form-schema.ts` builds today's Zod schema from the rules; the form uses it and `LAYOUT_FIELDS` instead of the inline schema and the 6 inline `validate`s | Unit tests for every rule, message and edge (NaN, null, undefined, plot) + characterisation green |
| PR2 **M** | Feature groups | `property/domain/feature-groups.ts`: `groupFeatures(features)` with today's order and 4 labels (quirk 10); the features block of the form uses it | Unit tests + characterisation green |
| PR3 | Property port + adapters | `PropertyGateway` (`create`, `update`); `httpPropertyGateway` (rejects with `ListingError` carrying the server's `error` text, or none so the caller keeps today's fallback message); in-memory version; `describePropertyGatewayContract()`. `PropertyForm` calls it instead of `fetch`; `property/index.ts` | Contract tests + characterisation green |
| PR4 **M** | Property server pieces | `property/application/ports.server.ts` (`PropertyRepository`, `FeatureLinks`, `SearchIndex`, `PublicPages`), `property-use-cases.ts` (create: validate → insert → link features (errors logged) → sync search index (errors logged) → revalidate; update: validate → update → replace features when sent → revalidate → sync), `property/adapters/next/property-schemas.ts` built from `PROPERTY_API_RULES`, responses with today's codes and messages, in-memory repositories | Use-case unit tests (order of steps, every message and status) + **schema equivalence** test against `AdminPropertySchema`; no route uses them yet |
| PR5 **DB** | Property routes | `SupabasePropertyRepository` (insert/update with today's mapping incl. raw `title_en`, `description_en`, `total_floors`; columns listed), `SupabaseFeatureLinks`, `nextPublicPages`, `embeddingSearchIndex`, `makePropertyService(supabase)` in `property/server.ts`; `POST /api/admin/properties` and `PUT /api/admin/properties/[id]` keep inline auth and the id check, then delegate. `DELETE` in `[id]/route.ts` untouched | Unit + repository tests + characterisation green + manual: create with photos, edit fields and features, 401 without a session, 400 with a negative floor |
| PR6 **M** | Close the Property context | Stryker over `listings/property/**` and the changed shared files; update the CLAUDE.md Listings part | ≥ 80 %; Daniel's review |

### Phase 4: Editor context

Starts from what is left in `PropertyForm`: the submit sequence, the form state and the layout. Ends with `PropertyForm` as an ~80-line composition root. Editor has no server side; it uses Property and Photos only through their `index.ts`.

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| E1 **M** | Submit use case | `editor/application/submit-listing.ts`: `submitListing({ mode, propertyId?, draft, gallery }, { properties, photos, storage })` with today's sequence, parallel uploads, which failures throw and which are ignored, and every message. `handleFormSubmit` shrinks to: call it, set state, push | Unit tests with the in-memory adapters of both contexts for every branch and failure point (create: create / upload / add fails; edit: update / remove / add fails), incl. quirks 11 and 12 + characterisation green |
| E2 **M** | Form state hooks | `editor/ui/usePropertyForm.ts` (useForm config, defaults from `propertyToDraft`, `isPlot`, the re-validation effect), `editor/ui/usePropertySubmit.ts` (isSubmitting, submitError, photoError, router). The remaining `useState`s leave the form | Hook tests with `renderHook` + in-memory adapters + characterisation green |
| E3 **M** | Field kit + first sections | `editor/ui/fields/*` (register-based, same markup and classes), `BasicInfoSection`, `LocationSection`, `DetailsSection` rendered from `LAYOUT_FIELDS` (6 copy-pasted blocks become one map) | Characterisation green + both pages look identical |
| E4 **M** | Features, photos and submit sections | `FeaturesSection` (on `groupFeatures`), `PhotosSection` (wraps `PhotosField`), `SubmitBar` | Characterisation green + visual check |
| E5 **M** | Composition root | `editor/ui/PropertyForm.tsx` (~80 lines: hooks + sections), `editor/index.ts`; `src/components/admin/PropertyForm.tsx` becomes a one-line re-export with the same default export and props | Characterisation green |
| E6 **M** | Close the Editor context | Stryker over `listings/editor/**`; update the CLAUDE.md Listings part (flow `PropertyForm → usePropertySubmit → submitListing → gateways → routes → services`) | ≥ 80 %; Daniel's review |

### Phase 5: Wrap-up

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| LW1 **M** | Remove dead code | Delete `src/components/admin/ImageUpload.tsx` (no caller left), leftovers, the `any` in the form; final Stryker over `src/modules/listings/**`; line counts before/after | ≥ 80 % overall; full gate |
| LW2 | Document | Final CLAUDE.md Listings part and Tests paragraph naming the 3 suites; tick item 2 in `docs/refactoring-todo.md`; save this plan as `docs/3-property-form-refactoring-plan.md` when Daniel asks; `graphify update .` | Daniel's review |
| LW3 | Merge into `dev/ai-refactoring` | Sync point 3 done, no plan 2/X step active in the main checkout; Daniel (or the agent on his go) merges `refactor/property-form` into `dev/ai-refactoring` as described in "Where this plan runs"; worktree removed | Full gate + selftest green on `dev/ai-refactoring`; `harness status` shows both plans; Daniel decides when to push |

### Phase 6: Behaviour fixes (`kind: "fix"`, like plan 2's X1 to X5)

Only after LW3. Each step changes behaviour on purpose, flips its `quirk:` tests (a `fix` step may edit the safety net), and updates `docs/characterisation/PropertyForm.md` and the CLAUDE.md known-bugs list. They run on `dev/ai-refactoring` (or a fresh worktree), one at a time, Daniel commits each. Reuse what X1 to X5 built where it fits (toasts through `useAdminToast()`, the X1 pattern).

| # | Step | What changes | Proof |
| --- | --- | --- | --- |
| LX1 **M DB** | One rule set | `PROPERTY_FORM_RULES` and `PROPERTY_API_RULES` become one `PROPERTY_RULES`: price required ≥ 1, category and neighborhood required with messages under the fields, floor −5–100 on both sides, description min 20 on both, year up to the current year (clock passed in, not hard-coded), the server validates `title_en`, `description_en`, `total_floors` and `features`, and server field errors show under the fields. Quirks 1–5, 8, 17 | Flipped quirk tests + schema tests; manual: basement floor saves, empty price refused |
| LX2 **M** | Keep zeros on edit | `propertyToDraft` keeps 0 (floor 0, area 0). Quirk 6 | Flipped quirk test |
| LX3 **M DB** | Safe create, honest edit | Create never leaves a half-saved property: delete it again when photos fail (or create photos first), so a retry can't duplicate; on edit, image failures are reported. Quirks 11, 12 | Flipped quirk tests + use-case tests; manual with a forced Storage failure |
| LX4 **M DB** | Photo housekeeping | Image delete scoped to the property, files removed from Storage, unique sort orders, a new primary when the primary is removed. Quirks 13, 14 | Flipped quirk tests + repository tests; manual on edit |
| LX5 **M** | Plot by slug | `isPlotCategory` by category slug (no DB change), not by name. Quirk 9 | Flipped quirk test |
| LX6 **M** | Feature groups from the catalogue | Groups in `FEATURE_CATEGORIES` order with the 5 labels, imported from `@/modules/catalogue/features` (its `index.ts`, a published-language dependency). Quirk 10 | Flipped quirk test |
| LX7 **M** | Smaller fixes | Compress once; after a successful save a toast and the button resets; design tokens instead of `#D4AF37` across the form. Quirks 15, 16 | Flipped quirk tests + visual check |

## Draft step table for the harness

For `.claude/refactoring/plans/3-property-form.json` (progress in `plans/3-property-form.progress.json`) once L0.1 exists. Macros: `PROPERTY`/`PHOTOS`/`EDITOR`/`LSHARED` = `src/modules/listings/<context>/**`; `FORM` = `src/components/admin/PropertyForm.tsx`; `UPLOAD` = `src/components/admin/ImageUpload.tsx`; `ROUTES_PROPERTY` = `src/app/api/admin/properties/route.ts`, `src/app/api/admin/properties/[id]/route.ts`; `ROUTES_PHOTOS` = `src/app/api/admin/properties/[id]/images/route.ts`; `TEST` = `src/components/admin/__tests__/PropertyForm.*.characterisation.test.tsx`; `FAKE` = `src/test/fakes/properties-backend.ts`, `src/test/fakes/properties-database.ts`; `REPORT` = `docs/characterisation/PropertyForm.md`. All three contexts share the baseline L4, because they share one screen.

```json
{
  "plan": "docs/3-property-form-refactoring-plan.md",
  "module": "src/modules/listings",
  "contexts": ["photos", "property", "editor"],
  "edges": { "editor": ["property", "photos"] },
  "routes": ["src/app/api/admin/properties/route.ts", "src/app/api/admin/properties/[id]/route.ts", "src/app/api/admin/properties/[id]/images/route.ts"],
  "baseline": { "photos": "L4", "property": "L4", "editor": "L4" },
  "steps": [
    { "id": "L0.1", "context": "all", "kind": "tooling", "title": "Harness for more than one plan", "edit": [] },
    { "id": "L0.2", "context": "all", "kind": "tooling", "title": "Listings boundary lint", "edit": [] },
    { "id": "L0.3", "context": "all", "kind": "tooling", "title": "Test seams", "edit": ["src/test/setup.ts", "src/test/next-router.tsx", "vitest.config.mts"] },

    { "id": "L1", "context": "all", "kind": "a11y", "group": "property-form-characterisation", "title": "Accessible names", "edit": ["FORM", "UPLOAD", "REPORT"] },
    { "id": "L2", "context": "all", "kind": "fake", "group": "property-form-characterisation", "title": "Fake backend + Storage", "edit": ["FAKE", "REPORT"] },
    { "id": "L3", "context": "all", "kind": "suite", "group": "property-form-characterisation", "title": "Characterisation suites", "edit": ["TEST", "FAKE", "REPORT"] },
    { "id": "L4", "context": "all", "kind": "baseline", "mutation": true, "group": "property-form-characterisation", "title": "Mutation baseline", "edit": ["TEST", "FAKE", "REPORT"], "mutate": ["FORM", "UPLOAD"] },

    { "id": "PH1", "context": "photos", "kind": "refactor", "mutation": true, "title": "Photos domain + shared kernel", "edit": ["PHOTOS", "LSHARED", "FORM", "UPLOAD", "REPORT"] },
    { "id": "PH2", "context": "photos", "kind": "refactor", "title": "Photo ports + adapters", "edit": ["PHOTOS", "LSHARED", "FORM", "UPLOAD", "REPORT"] },
    { "id": "PH3", "context": "photos", "kind": "refactor", "mutation": true, "title": "Gallery state", "edit": ["PHOTOS", "FORM", "UPLOAD", "REPORT"] },
    { "id": "PH4", "context": "photos", "kind": "refactor", "mutation": true, "title": "Photos UI", "edit": ["PHOTOS", "FORM", "UPLOAD", "REPORT"] },
    { "id": "PH5", "context": "photos", "kind": "refactor", "mutation": true, "title": "Photos server pieces", "edit": ["PHOTOS", "LSHARED", "REPORT"] },
    { "id": "PH6", "context": "photos", "kind": "server", "db": true, "title": "Photo routes", "edit": ["PHOTOS", "LSHARED", "ROUTES_PHOTOS", "REPORT"] },
    { "id": "PH7", "context": "photos", "kind": "close", "mutation": true, "title": "Close the Photos context", "edit": ["PHOTOS", "LSHARED", "REPORT"], "mutate": ["src/modules/listings/photos/**", "src/modules/listings/shared/**"] },

    { "id": "PR1", "context": "property", "kind": "refactor", "mutation": true, "title": "Property domain", "edit": ["PROPERTY", "LSHARED", "FORM", "REPORT"] },
    { "id": "PR2", "context": "property", "kind": "refactor", "mutation": true, "title": "Feature groups", "edit": ["PROPERTY", "FORM", "REPORT"] },
    { "id": "PR3", "context": "property", "kind": "refactor", "title": "Property port + adapters", "edit": ["PROPERTY", "LSHARED", "FORM", "REPORT"] },
    { "id": "PR4", "context": "property", "kind": "refactor", "mutation": true, "title": "Property server pieces", "edit": ["PROPERTY", "LSHARED", "REPORT"] },
    { "id": "PR5", "context": "property", "kind": "server", "db": true, "title": "Property routes", "edit": ["PROPERTY", "LSHARED", "ROUTES_PROPERTY", "REPORT"] },
    { "id": "PR6", "context": "property", "kind": "close", "mutation": true, "title": "Close the Property context", "edit": ["PROPERTY", "LSHARED", "REPORT"], "mutate": ["src/modules/listings/property/**", "src/modules/listings/shared/**"] },

    { "id": "E1", "context": "editor", "kind": "refactor", "mutation": true, "title": "Submit use case", "edit": ["EDITOR", "FORM", "REPORT"] },
    { "id": "E2", "context": "editor", "kind": "refactor", "mutation": true, "title": "Form state hooks", "edit": ["EDITOR", "FORM", "REPORT"] },
    { "id": "E3", "context": "editor", "kind": "refactor", "mutation": true, "title": "Field kit + first sections", "edit": ["EDITOR", "FORM", "REPORT"] },
    { "id": "E4", "context": "editor", "kind": "refactor", "mutation": true, "title": "Features, photos and submit sections", "edit": ["EDITOR", "FORM", "REPORT"] },
    { "id": "E5", "context": "editor", "kind": "refactor", "mutation": true, "title": "Composition root", "edit": ["EDITOR", "FORM", "REPORT"] },
    { "id": "E6", "context": "editor", "kind": "close", "mutation": true, "title": "Close the Editor context", "edit": ["EDITOR", "REPORT"], "mutate": ["src/modules/listings/editor/**"] },

    { "id": "LW1", "context": "all", "kind": "wrapup", "mutation": true, "title": "Remove dead code", "edit": ["PROPERTY", "PHOTOS", "EDITOR", "LSHARED", "FORM", "UPLOAD", "ROUTES_PROPERTY", "ROUTES_PHOTOS", "REPORT"], "mutate": ["src/modules/listings/**"] },
    { "id": "LW2", "context": "all", "kind": "wrapup", "title": "Document", "edit": ["REPORT"] },
    { "id": "LW3", "context": "all", "kind": "wrapup", "title": "Merge into dev/ai-refactoring", "edit": [] },

    { "id": "LX1", "context": "all", "kind": "fix", "mutation": true, "db": true, "title": "One rule set", "edit": ["PROPERTY", "PHOTOS", "EDITOR", "LSHARED", "FORM", "ROUTES_PROPERTY", "TEST", "FAKE", "REPORT"] },
    { "id": "LX2", "context": "all", "kind": "fix", "mutation": true, "title": "Keep zeros on edit", "edit": ["PROPERTY", "EDITOR", "TEST", "FAKE", "REPORT"] },
    { "id": "LX3", "context": "all", "kind": "fix", "mutation": true, "db": true, "title": "Safe create, honest edit", "edit": ["PROPERTY", "PHOTOS", "EDITOR", "LSHARED", "ROUTES_PROPERTY", "ROUTES_PHOTOS", "TEST", "FAKE", "REPORT"] },
    { "id": "LX4", "context": "all", "kind": "fix", "mutation": true, "db": true, "title": "Photo housekeeping", "edit": ["PHOTOS", "EDITOR", "LSHARED", "ROUTES_PHOTOS", "TEST", "FAKE", "REPORT"] },
    { "id": "LX5", "context": "all", "kind": "fix", "mutation": true, "title": "Plot by slug", "edit": ["PROPERTY", "EDITOR", "TEST", "FAKE", "REPORT"] },
    { "id": "LX6", "context": "all", "kind": "fix", "mutation": true, "title": "Feature groups from the catalogue", "edit": ["PROPERTY", "EDITOR", "TEST", "FAKE", "REPORT"] },
    { "id": "LX7", "context": "all", "kind": "fix", "mutation": true, "title": "Smaller fixes", "edit": ["PHOTOS", "EDITOR", "FORM", "TEST", "FAKE", "REPORT"] }
  ]
}
```

The ids don't overlap with plan 2 (F, C, N, W, X), so one global id space in L0.1 is enough. Editor steps may change only `EDITOR` and the form: if one of them needs a change inside `property/` or `photos/`, that is a sign the context isn't finished, and the agent stops and reports instead.

## Risks

| Risk | Where | Likelihood | Mitigation |
| --- | --- | --- | --- |
| The App Router context helper uses an internal Next path | L0.3, all suites | Medium on a Next upgrade | One helper file; if it breaks, only it changes |
| React Hook Form behaviour (onChange mode, `valueAsNumber`, unregistered default values like `status`) shifts when fields move into components | PR1, E2, E3 | Medium | Characterisation covers sent bodies exactly; the register calls keep the same options; `useForm` config is moved, not rewritten |
| The submit flow's ignored vs thrown failures change by accident | PH2, E1 | Medium | Every failure point has a unit test and a characterisation test; the HTTP photo gateway returns status on edit instead of throwing |
| Server field mapping drifts (raw `title_en`, `total_floors \|\| null`, `\|\| null` on falsy) | PR4, PR5 | Medium | Schema equivalence test + repository tests on the exact insert/update bodies; manual DB check |
| Supabase or Storage access hidden in a helper fails at runtime (CLAUDE.md warning) | PH6, PR5 | Medium | Auth stays inline; services only read/write data; manual check incl. 401 |
| The suites are slow (a big form, many fields) | L3, L4 | Medium | Paste instead of type, `delay: null`, three suites, shared seed; Stryker `related: true` |
| The plan 3 branch drifts from `dev/ai-refactoring` and the merge gets hard | Merge back | Low | Listings shares only tooling files with plan 2; the expected conflicts are listed in "Where this plan runs"; merge as soon as plan 3 closes |
| Embedding sync tries to reach OpenAI from tests | PR4, PR5 | Low | Use cases get `SearchIndex` as a port; only the Next adapter calls `syncPropertyEmbedding` |
| Moving `ImageUpload` breaks a caller nobody knew about | PH4, LW1 | Low | graphify `importers` before deleting; only PropertyForm imports it today |

## After the refactor

Phase 6 (LX1 to LX7) covers these; listed here with the reasoning:

1. One rule set: the form and the API share `PROPERTY_RULES` (price required ≥ 1, category and neighborhood required with messages under the fields, floor −5–100 on both, description min 20 on both, year up to the current year from the clock, server validates `title_en`, `description_en`, `total_floors` and `features`), and the server's field errors are shown under the fields.
2. Keep zeros on edit (floor 0, area 0).
3. Safe create: upload photos and write the records before the property becomes visible, or delete the half-created property on failure, so a retry never creates a duplicate; on edit, report image failures.
4. Photo housekeeping: scope image deletes to the property, remove the files from Storage, keep sort orders unique, promote a new primary when the primary is removed.
5. Plot exemption by category slug (or a column), not by name.
6. Feature groups in `FEATURE_CATEGORIES` order with the 5 labels, through `@/modules/catalogue/features` (its public `index.ts`).
7. Compress once; the button resets after success or shows a success toast (`useAdminToast()`).
8. Use the design tokens instead of `#D4AF37` across the form.
9. Not in this plan (todo item 3): the edit page's `as any`, property DELETE and bulk-delete into the listings module, and retiring the legacy write handlers in `src/app/api/properties/*`.

**Decisions for Daniel before the agent starts** (the plan assumes the first option of each):

- Module shape: three bounded contexts `src/modules/listings/{photos,property,editor}` + `shared`, or one flat `src/modules/listings/{domain,application,adapters,ui}`.
- Server steps inside each context phase (PH5 to PH6, PR4 to PR5, as planned), or browser side only in this round and the server later.
- Harness: generalise it for several plans (L0.1), or run plan 3 by hand with the same gate.
- Context order: Photos, Property, Editor (planned: the most self-contained first, the downstream one last), or Property first.
- Where: a separate worktree on `refactor/property-form` merged back into `dev/ai-refactoring` at the end (planned, runs in parallel with X1 to X5), or directly on `dev/ai-refactoring` after X5 is committed.
