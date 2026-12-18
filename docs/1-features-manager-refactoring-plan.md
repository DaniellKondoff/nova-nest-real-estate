# FeaturesManager refactoring plan

_18 Dec 2026 · Living version: [Claude Doc](https://claude.ai/artifact/6cwREo7akShZiUBgrJtgNy)_

Scope: `src/components/admin/FeaturesManager.tsx` (589 lines, 11 `useState`, 4 `fetch` calls), its API routes `src/app/api/admin/features/route.ts` and `[id]/route.ts`, and its one caller, `src/app/admin/settings/page.tsx`. Based on master as of today.

## Summary

1. Lock in today’s behaviour with about 30 characterisation tests that only touch two stable contracts: what the admin sees and clicks (roles and visible Bulgarian text), and the HTTP API `/api/admin/features`. Nothing in between is mocked or asserted, so the whole inside of the component can be rewritten without editing a test.
2. Reorganise the feature into a small module, `src/modules/features/`, with a pure domain layer (Feature, its value objects and rules), application use cases behind ports, and adapters (HTTP client in the browser, Supabase on the server, React as the UI).
3. Get there in 10 small steps. After each step the tests are green, `type-check` and `lint` pass, and the settings page works.

## Part 1: Characterisation tests

### Tooling

- **Vitest + jsdom** as the runner (fast, ESM and TypeScript native, understands the `@/*` alias via `vite-tsconfig-paths`).
- **React Testing Library + user-event** to drive the component like an admin would: find things by role, label and visible text, click and type.
- **MSW (Mock Service Worker)** to fake the backend at the network level. The component still calls real `fetch`; MSW answers `/api/admin/features`.

Why not Playwright here: admin pages need a real Supabase login, and the cloud sandbox can’t reach Supabase. RTL + MSW runs anywhere (your PC, CI, cloud) in a few seconds. The existing Playwright plan stays useful for public pages.

### Rules that keep the tests decoupled

- Render only the public entry point: `<FeaturesManager />` from `@/components/admin/FeaturesManager`. That import path is the one thing the refactor must keep (the settings page uses it too).
- Query by role, label and visible text only. No CSS classes, `data-testid`, component names, hooks or internal state.
- Never mock `fetch`, React hooks or modules. The only fake is the MSW server.
- The MSW handlers are an **in-memory fake backend** that behaves like the real routes: GET returns `{ features }` sorted by `sort_order`, then `created_at`; POST returns 201; PUT is a partial update that turns empty `name_en`/`icon` into `null`; DELETE returns 400 "Не можете да изтриете характеристика, която се използва в имоти" for features marked as in use. Each test seeds it with a small fixture list.
- Assert outcomes, not calls: “the row now shows Неактивна” and “the fake backend now stores is\_active=false”, rather than “fetch was called with X”. This survives a later switch to, say, optimistic updates.
- Codify today’s quirks as they are, even the odd ones, and tag them `// quirk:` in the test name. When we later decide to change one, that test changes on purpose, in its own commit.

### Prerequisite (tiny production change)

Two things in the current markup can’t be found without coupling to structure:

- The edit and delete buttons are icon-only with no accessible name.
- Form labels aren’t linked to their inputs (only the checkbox has `htmlFor`).

Fix: add `aria-label="Редактирай {name_bg}"` / `aria-label="Изтрий {name_bg}"` and `htmlFor`/`id` pairs. No visual change, better for screen readers, and tests can then say `getByRole('button', { name: 'Изтрий Паркинг' })` and `getByLabelText('Име (български) *')`. The alternative (finding buttons by position in a row, inputs by placeholder) would couple tests to layout.

### Scenarios

**A. Loading and list**

1. Shows "Зареждане..." until the list arrives, then the table.
2. Rows appear in server order (sort order ascending) with Bulgarian name, English name or “—”, category label (Интериор, Екстериор, Сграда, Локация, Тип сграда), sort order and status Активна/Неактивна.
3. Icon column shows the icon name as text, or “—” when empty.
4. No features: "Няма създадени характеристики".
5. quirk: the GET fails with 500: the same empty message, no error shown.

**B. Filter and sort**

6. The category filter lists "Всички категории (N)" and each category with its count.
7. Choosing a category shows only its rows, and the counter reads "Показване на X от Y характеристики".
8. A category with no rows shows "Няма характеристики, отговарящи на филтъра".
9. Sort by name is case-insensitive; the ↑/↓ button flips the order.
10. quirk: sort by category orders by the internal key (building, buildingType, exterior, interior, location), not by the Bulgarian label.
11. Sort by creation date orders by `created_at`.
12. "Изчисти филтри" only shows when filter or sort differs from the default, and resets all three.
13. Filter and sort stay as chosen after a create, edit, toggle or delete.

**C. Create**

14. "Добави характеристика" opens "Нова характеристика" with defaults: category Интериор, active checked, sort order 0, empty names.
15. Empty or whitespace-only Bulgarian name: "Българското име е задължително", nothing is stored.
16. 101-character name: "Българското име не може да бъде повече от 100 символа"; exactly 100 is accepted.
17. Negative sort order: "Сортиращият ред не може да бъде отрицателен".
18. Typing in a field clears that field’s error only.
19. Non-numeric sort order is stored as 0.
20. A valid submit stores the feature, the new row appears and the form closes.
21. quirk: the server rejects the save: the form stays open with the entered values and no message is shown.
22. "Отказ" closes the form; reopening shows empty defaults.

**D. Edit**

23. The edit button opens "Редактиране на характеристика" prefilled, with "Запази промените".
24. Saving updates the row; clearing the English name shows “—” (stored as null).
25. quirk: clicking "Добави характеристика" while editing keeps the form in edit mode with the old values.

**E. Activation**

26. Clicking "Активна" makes it "Неактивна" (and back), and the backend stores it.

**F. Delete**

27. The delete button opens a dialog "Изтриване на характеристика" naming the feature; "Отказ" or Escape keeps the row.
28. Confirming removes the row.
29. quirk: deleting a feature that is used by properties: the dialog closes, the row stays, no message.

The same suite shape will later be reused for CategoriesManager and NeighborhoodsManager.

### Speed and mutation testing

The suite must stay fast enough to run on every save while refactoring. Budget: the whole Features suite under 5 seconds, and no single test over 300 ms.

- Measured in the PR 27 draft: 31 tests run in about 3.2 s of test time (4.4 s with startup). The slowest test is the 101-character name check at about 580 ms, because user-event types each key. Pasting the long name instead brings it under 100 ms without changing what it checks.
- jsdom is the main fixed cost. Vitest runs test files in parallel, so adding Categories and Neighborhoods suites later shouldn’t add much wall time.

**Mutation testing** checks that the tests catch real behaviour changes, not just that lines run. Proposed experiment, with no production change:

1. Add StrykerJS with its Vitest runner (`@stryker-mutator/core`, `@stryker-mutator/vitest-runner`) and a `stryker.config.json` that mutates only `src/components/admin/FeaturesManager.tsx`.
2. Skip mutants that can’t change behaviour: Tailwind `className` strings, and the `console.error` calls in catch blocks. Keep Bulgarian text mutations, because the tests do read visible text.
3. Run it once and read the report. Every surviving mutant either gets a new test or gets written down as deliberately untested, with the reason.
4. Goal for the baseline: a mutation score of at least 80 % on behaviour-relevant mutants before step 3 starts. Re-run it after each refactoring step. Once the domain and read-model code are pure functions (steps 3 and 4), mutation testing gets cheaper and more precise there.

A manual spot check already did this on a small scale. Three hand-made mutants (case-insensitive sort removed, activation toggle broken, form left open after save) were each caught by the expected tests.

## Part 2: Analysis of today’s code

### What the one component does

| Concern | Where it lives today |
| --- | --- |
| Domain model: Feature shape, the 5 categories, Bulgarian labels | Local `interface Feature`, `FeatureFormData`, `categoryLabels` in the component |
| Business rules: name required, max 100, sort order ≥ 0 | `validateForm()` in the component **and** two Zod schemas in the routes (3 copies, plus the DB enum) |
| Rule: a feature used by properties can’t be deleted | DELETE route only |
| Use cases: list, create, edit, toggle active, delete | Handler functions in the component, each with its own `fetch`, URL and error parsing |
| Read model: filter by category, sort, counts | Inline in render, with an `any`-typed comparator |
| UI state: form open, edit mode, dialog, errors, filter, sort | 11 `useState` hooks |
| Presentation: header, toolbar, form, table, dialog | One 330-line JSX tree |
| Server: auth, validation, persistence, null-normalising | Each route handler, repeated per method |

### Problems this causes

- Rules are duplicated and can drift (the UI checks length on the untrimmed name, the API on the raw value).
- Nothing can be tested without rendering the whole screen and faking HTTP.
- Failures are swallowed with `console.error`, against the CLAUDE.md rule to use `useAdminToast()`.
- Every mutation reloads the list and swaps the whole screen for the spinner.
- It is a near-copy of CategoriesManager and NeighborhoodsManager (see docs/refactoring-todo.md on the PR 26 branch).
- Found along the way, not part of the refactor: feature changes never call `revalidateTag('features')`, so the public filter’s cached feature list (`getCachedFeatureOptions`, 1 hour) lags behind admin edits.

### Domain model (DDD)

Features, categories and neighbourhoods are reference data of a **Listing catalogue** context: the vocabulary used to describe a property. Feature is a small aggregate on its own.

- **Entity `Feature`**: id, name, category, icon, active flag, sort order, created at. Behaviour: `rename`, `recategorise`, `activate`/`deactivate`, `reorder`.
- **Value objects**: `FeatureName` (Bulgarian required, trimmed, max 100; English optional), `FeatureCategory` (the 5 values plus their Bulgarian labels, one source of truth), `SortOrder` (integer ≥ 0), `IconName` (optional Lucide name).
- **Domain rule / policy**: a feature that is linked to any property can’t be deleted. Needs a port `FeatureUsage.isUsed(id)`.
- **Domain errors**: `InvalidFeature` (with per-field messages in Bulgarian), `FeatureInUse`, `FeatureNotFound`.
- **Read model**: `FeatureListView` = filter + sort + per-category counts, a pure function.

### Target structure (hexagonal)

```
src/modules/features/
  domain/          pure TS, no React/Next/Supabase
    feature.ts            entity, value objects, validateFeatureDraft()
    feature-category.ts   categories + labels
    errors.ts
  application/
    ports.ts              FeatureGateway (browser), FeatureRepository + FeatureUsage (server)
    feature-list-view.ts  filter/sort/count read model
    use-cases/            listFeatures, createFeature, updateFeature,
                          toggleFeatureActivation, deleteFeature
  adapters/
    http/feature-api-client.ts               browser -> /api/admin/features
    supabase/supabase-feature-repository.ts  server -> property_features
    in-memory/                               fakes for fast tests
  ui/
    useFeaturesManager.ts   driving adapter: wires use cases to React state (useReducer)
    FeaturesToolbar.tsx, FeatureForm.tsx, FeaturesTable.tsx
    FeaturesManager.tsx     composition root, default gateway = HTTP client
src/components/admin/FeaturesManager.tsx  re-export, keeps the import path stable
```

There are two hexagons sharing one domain:

- **Browser**: React is the driving adapter, the HTTP client is the driven adapter behind `FeatureGateway`.
- **Server**: the route handler is the driving adapter, Supabase is the driven adapter behind `FeatureRepository`/`FeatureUsage`. The Zod schemas are derived from the domain constants, so the rules exist once.

Constraint from CLAUDE.md: admin auth must stay inlined in every route handler. The handler keeps its inline auth block, then builds the Supabase repository from the same client and calls the use case. This is data access, not auth, but since CLAUDE.md warns that a helper taking the client “silently fails at runtime”, that step gets a manual check on your PC before merging.

Kept deliberately light: no DI container, no classes where a function and a type do, no events bus. The goal is clear seams and testable rules, not ceremony.

## Part 3: Step-by-step plan

Each step is one small PR (or commit) that leaves the app working. Gate for every step: characterisation suite green, `npm run type-check`, `npm run lint`, and a quick click-through of Настройки → Характеристики.

| # | Step | Production change | Proof |
| --- | --- | --- | --- |
| 0 | Test harness: Vitest, RTL, user-event, MSW, jsdom; `npm test`; replace the `test:ci` placeholder; add a test step to `ci.yml` | None | A smoke test runs locally and in CI |
| 1 | Accessible names: `aria-label` on edit/delete, `htmlFor`/`id` on form labels | Markup only, no visual change | Manual check |
| 2 | Characterisation suite (29 scenarios) against the unchanged component, plus the in-memory MSW backend | None | All green on current code |
| 3 | Domain: move Feature types, categories + labels and `validateFeatureDraft()` into `modules/features/domain`; component and both routes use them; Zod schemas derived from them | Code moves only | Suite green + new domain unit tests |
| 4 | Read model: extract `buildFeatureListView(features, filter, sort)` without `any` | Code moves only | Suite green + unit tests for sort/filter/counts |
| 5 | Browser port: `FeatureGateway` interface + `createHttpFeatureGateway()`; component calls the gateway instead of `fetch` | Code moves only | Suite green (MSW still at HTTP level) |
| 6 | Use cases + `useFeaturesManager(gateway)` hook with a reducer replacing the 11 `useState`s; gateway injectable (default HTTP) | Code moves only | Suite green + fast use-case tests with in-memory gateway |
| 7 | Split UI into `FeaturesToolbar`, `FeatureForm`, `FeaturesTable`; `FeaturesManager` becomes the composition root; old path re-exports | Code moves only | Suite green, file sizes \~100 lines each |
| 8 | Server port: `FeatureRepository` + `FeatureUsage`, Supabase adapter (explicit column list, no `select *`), server use cases incl. the in-use rule; handlers keep inline auth and delegate | Code moves only | Use-case tests with in-memory repo + manual CRUD check on your PC |
| 9 | Clean-up: delete dead code, document the module pattern in CLAUDE.md | Docs | Suite green |

After step 9 the refactor is done and the behaviour is byte-for-byte the same as today.

### Then: behaviour fixes (each flips one quirk test on purpose)

- Show save/delete/toggle errors with `useAdminToast()` (scenarios 5, 21, 29).
- Call `revalidateTag('features')` / `revalidatePublicPages()` after mutations.
- "Добави" while editing starts a fresh form (scenario 25).
- Keep the dialog open with a spinner until the delete finishes; no full-screen spinner on refresh.
- Sort by category uses the Bulgarian label (scenario 10).

### Then: the other two managers

CategoriesManager and NeighborhoodsManager get their own characterisation suites first (same harness, same rules), then move onto the same module shape. Only once three modules exist side by side do we extract what is truly shared (table, toolbar, form field components, a generic gateway), instead of guessing a generic `AdminEntityManager` up front.

## Decision

Daniel decided on 18 Dec 2026: the first round covers steps 0 to 7 (browser side only). Step 8 (server side) comes in a later round.
