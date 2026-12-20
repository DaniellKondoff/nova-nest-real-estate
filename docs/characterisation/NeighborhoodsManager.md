# NeighborhoodsManager: characterisation and mutation baseline

Steps N1 to N4 of [the admin managers refactoring plan](../2-admin-managers-refactoring-plan.md), run on 20 Dec 2026 against `src/components/admin/NeighborhoodsManager.tsx`. The only production change is accessible names.

> **Since then (20 Dec 2026):** steps X1-X5 fixed most of the quirks below on purpose and flipped their tests: silent errors, the slug that followed the English name, fields that couldn't be cleared, coordinates of 0, and the spinner on every reload. This report describes the screen before those fixes. The quirks that are left are listed in `CLAUDE.md`, section 12.

## Result

| Round | Tests | Killed | Survived | No coverage | Timeouts | Ignored | Score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 59 | 268 | 32 | 3 | 0 | 13 | **88.45 %** |

The score is the same with and without timeouts. The gate (80 %) needs 243 of 303 counted mutants killed, so there are 25 to spare. One round was enough: none of the 35 left points to a missing behaviour test.

The suite takes about 4.7 s (budget 5 s). See "Runtime".

## For Daniel to look at first

1. Changing the English name of a neighborhood silently changes its stored slug, and with it the public address `/{slug}/` (plan quirk 1).
2. A neighborhood without an English name can't be saved until one is typed in, and typing it replaces the slug (new quirk 1). So filling in a missing English name can also move a public page.
3. Clearing the description, SEO fields or coordinates looks like it worked, because the form closes, but the old values stay (plan quirk 2).
4. The suite time: about 0.3 s of headroom.

## Outline

Seed, in server order: Лозенец (`lozenets`, no coordinates), Самара (`samara`, no English name or coordinates), Център (`center`, every field filled, 42.42583 / 25.63452, with amenities and transport info).

- **loading and list**
  - shows a loading message until the list arrives
  - lists neighborhoods by Bulgarian name with their details, coordinates rounded to 4 decimals
  - shows the screen title and names every column of the table, with no status column
  - shows a dash for missing coordinates and a missing English name
  - says there are no neighborhoods when the list is empty
  - quirk: a failed load shows the empty list message and no error
  - quirk: every reload replaces the whole screen with the loading message, and an open form comes back with its values
- **create**
  - opens an empty form with a hint in every field
  - stores a valid neighborhood with every field, lists it and closes the form
  - stores empty optional fields as missing when only the names are filled in
  - accepts a Bulgarian name that is already used
  - cancel closes the form, stores nothing, and reopening starts empty without errors
  - quirk: names are stored with their outer spaces
  - quirk: after a server error the form stays open with its values and no message, and saving again works
  - quirk: a slug that is already used is refused with no message, and a corrected slug is saved
  - quirk: when the reload after a save fails, the form closes and the old list stays without the new neighborhood
- **validation**
  - requires both names and a slug when the form is empty, and stores nothing
  - rejects a Bulgarian name of only spaces and stores nothing
  - rejects an English name of only spaces and stores nothing
  - rejects a Bulgarian / English name over 100 characters and accepts exactly 100
  - treats a slug of only spaces as missing and stores nothing
  - rejects a slug with a capital first letter, a Cyrillic last letter, a space, and stores nothing
  - clears a field's error only when that field is edited
  - quirk: a slug filled in from the English name keeps its old 'required' message until the next save
- **coordinates**
  - rejects a latitude above 90 or below -90, and stores nothing (90.5, -90.5)
  - rejects a longitude above 180 or below -180, and stores nothing (180.5, -180.5)
  - accepts the limits 90 / 180 and -90 / -180
  - quirk: only a latitude / longitude shows the same message under both fields, and filling in the other clears only its own
  - quirk: a latitude / longitude of 0 is stored as missing, and the table shows a dash for both
  - quirk: a neighborhood left with one coordinate can't be saved again until the other is filled in
  - quirk: a 0 already in the database shows a dash in the table but 0 in the form
- **slug**
  - fills the slug from the English name ("Tri   Chuchura 2 & (Sever)!", " - Center - ")
  - quirk: a Cyrillic English name empties the slug, which the form then requires
  - quirk: changing the English name again overwrites a slug typed by hand
  - quirk: changing the English name of an existing neighborhood replaces its slug, and the new slug is stored
- **edit**
  - opens the form prefilled with the neighborhood
  - shows missing details as empty fields
  - saves the changes and keeps everything else, the slug, amenities and transport info included
  - cancel keeps the neighborhood, and 'Добави квартал' then opens an empty form
  - editing another neighborhood replaces the form's values
  - quirk: clearing the description, SEO fields and coordinates closes the form but keeps the old values
  - quirk: a neighborhood without an English name can't be saved until one is typed in
  - quirk: 'Добави квартал' while editing keeps the form in edit mode
  - quirk: error messages from a rejected form stay when another neighborhood is opened
  - quirk: another neighborhood's slug is refused with no message and the form stays open
  - quirk: after a server error the edit form stays open with no message, and saving again works
- **delete**
  - asks for confirmation; cancel and Escape keep the neighborhood
  - removes the neighborhood after confirmation
  - quirk: a neighborhood with listings is not deleted; the dialog closes with no message
  - quirk: after a server error the list stays with no reload or message, and deleting again works
  - quirk: when the reload after a delete fails, the deleted neighborhood stays in the list
  - quirk: deleting the neighborhood being edited leaves its form open, and saving it does nothing

### Plan quirks and their tests

| Plan | Test |
| --- | --- |
| 1. Slug follows the English name, also on edit | slug: changing the English name of an existing neighborhood replaces its slug |
| 2. Clearing fields on edit does nothing | edit: clearing the description, SEO fields and coordinates |
| 3. English name required in the form only | validation: an English name of only spaces; edit: a neighborhood without an English name |
| 4. One coordinate, same message twice | coordinates: only a latitude / longitude |
| 5. 0 becomes missing | coordinates: a latitude / longitude of 0; a 0 already in the database |
| 6. Ordered by Bulgarian name | loading: lists neighborhoods by Bulgarian name (a plain test) |
| 7. No activation toggle | loading: names every column, with no status column (a plain test) |
| 8. Silent failures | create and edit: server error, used slug; delete: with listings, server error |
| All three: full-screen reload | loading: every reload replaces the whole screen |

### New quirks, not in the plan

1. A neighborhood saved without an English name can't be edited at all until one is typed in, and typing it replaces the slug.
2. A coordinate of 0 leaves a neighborhood with only one coordinate. Any later edit is then refused until the other is filled in.
3. A 0 that is already in the database shows "—" in the table but "0" in the form.
4. An English name typed in Cyrillic empties the slug, and the form then asks for a slug, not for a Latin name.
5. After a failed save, "Slug е задължителен" stays visible even though the English name has just filled the slug in.
6. Filling in the missing coordinate clears the message under that field only; the other one stays until the next save.
7. Errors from a rejected form stay visible when another neighborhood is opened, although its fields are valid.
8. Typing the English name again overwrites a slug typed by hand, also in a new neighborhood.
9. Names are stored with their outer spaces; the slug drops them.
10. "Добави квартал" while editing keeps the form in edit mode, as in Categories.
11. Deleting the neighborhood being edited leaves the form open, and saving it does nothing (a silent 404).
12. A failed reload hides the result: a new neighborhood is missing from the list, a deleted one still shows.

Not odd, but different from Categories: two neighborhoods may share a Bulgarian name, because neither the routes nor the table forbid it (a plain test).

### Not covered

- 401 and 403 answers and "Невалидни данни": the form's own checks stop bad data first, and admin sign-in is a manual check.
- Text in a coordinate field: a number input gives the screen an empty value for it, and browsers block the save with their own message, which jsdom doesn't show.
- The semantic-search embeddings (out of scope in the plan) and the refresh of public pages: neither shows on this screen.
- Links from CRM contacts: by `scripts/migrations/013_create_crm_schema.sql`, deleting a neighborhood also removes them. This screen doesn't show or mention it.
- Clicking outside the dialog: that belongs to `DeleteConfirmModal`, not to this component.

## Production changes

Accessible names only. Classes, texts, structure and behaviour are unchanged, and the `title` attributes stay.

- `aria-label="Редактирай {name_bg}"` and `aria-label="Изтрий {name_bg}"` on the two icon buttons
- `htmlFor`/`id` pairs: `neighborhood-name-bg`, `-name-en`, `-slug`, `-description`, `-center-lat`, `-center-lng`, `-seo-title`, `-seo-description`, `-seo-keywords`

Visual check: Настройки → Квартали looks the same as before. Clicking a field's label now puts the cursor in that field.

## Remaining survivors (35)

Lines refer to `NeighborhoodsManager.tsx` after N1. Numbers are Stryker mutant ids in round 1.

### Equivalent: no difference an admin or the backend could observe (34)

| Lines | Mutants | Count | Why |
| --- | --- | --- | --- |
| 67, 184, 219 | 23, 173-176, 221-224 | 9 | Text of an error that is only written to the console |
| 70, 189, 223 | 28, 177, 225 | 3 | The `catch` block only logs; an empty one swallows the error just the same |
| 178 | 167, 168 | 2 | `Content-Type` header. The routes read `request.json()` and never look at it |
| 69 | 27 | 1 | Fallback for a missing `neighborhoods` key. The route always sends one |
| 56, 241, 245 | 14, 233, 236 | 3 | `{}` behaves like a closed dialog, and confirm can't be clicked without a neighborhood |
| 79 | 33 | 1 | A constant dependency still runs the effect once |
| 94 | 42 | 1 | Clearing an error that isn't there changes nothing |
| 121, 122, 171 | 90, 95, 163, 164 | 4 | A number input never holds spaces, so `trim()` finds nothing |
| 171 | 162 | 1 | Validation has already made sure that both coordinates are filled in or neither |
| 303, 319, 335, 369, 387 | 255, 262, 269, 278, 285 | 5 | Same message text, without its styling |
| 540 | 309-311, 313 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |

### Real, but not testable here (1)

| Line | Mutant | Why | What would catch it |
| --- | --- | --- | --- |
| 52 | 12 | The first frame would show an empty table instead of "Зареждане...". The effect corrects it before a test can look | Hook test of the initial state (N6) |

## After N5: domain in the module

The sections above describe the N4 baseline. N5 moved the form's types, rules and request body to `src/modules/catalogue/neighborhoods/domain/`, and `generateSlug` from `src/lib/utils.ts` to `shared/domain/slug.ts`. Stryker ran on the changed files with the unit tests and this suite.

| File | Killed | Survived | No coverage | Score |
| --- | --- | --- | --- | --- |
| `NeighborhoodsManager.tsx` | 124 | 27 | 3 | 80.5 % |
| `neighborhoods/domain/coordinates.ts` | 39 | 0 | 0 | 100 % |
| `neighborhoods/domain/neighborhood.ts` | 66 | 0 | 0 | 100 % |
| `shared/domain/slug.ts` | 24 | 4 | 0 | 85.7 % |
| `src/lib/utils.ts` | 105 | 2 | 0 | 98.1 % |
| Together | 358 | 33 | 3 | **90.86 %** |

No timeouts. `utils.ts` only lost `generateSlug`, but Stryker mutates whole files and its other functions (dates, inquiry labels, class names) had no unit tests, so the first run scored 64.2 %. Daniel approved `src/lib/__tests__/utils.test.ts`, which pins what they do today.

The code was committed before this second run, and the harness mutates only uncommitted files. The score therefore comes from running `npm run test:mutation` directly on the five files; `progress.json` holds no score for N5.

### Survivors (36)

Lines refer to the files after N5. All are equivalent except the one marked real.

| File and lines | Mutants | Count | Why |
| --- | --- | --- | --- |
| `NeighborhoodsManager.tsx` 38, 96, 121 | 13, 55-58, 72-75 | 9 | Text of an error that is only written to the console |
| `NeighborhoodsManager.tsx` 41, 101, 125 | 18, 59, 76 | 3 | The `catch` block only logs; an empty one swallows the error just the same |
| `NeighborhoodsManager.tsx` 90 | 49, 50 | 2 | `Content-Type` header. The routes read `request.json()` and never look at it |
| `NeighborhoodsManager.tsx` 40 | 17 | 1 | Fallback for a missing `neighborhoods` key. The route always sends one |
| `NeighborhoodsManager.tsx` 27, 143, 147 | 4, 84, 87 | 3 | `{}` behaves like a closed dialog, and confirm can't be clicked without a neighborhood |
| `NeighborhoodsManager.tsx` 50 | 23 | 1 | A constant dependency still runs the effect once |
| `NeighborhoodsManager.tsx` 65 | 32 | 1 | Clearing an error that isn't there changes nothing |
| `NeighborhoodsManager.tsx` 205, 221, 237, 271, 289 | 106, 113, 120, 129, 136 | 5 | Same message text, without its styling |
| `NeighborhoodsManager.tsx` 442 | 160-162, 164 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |
| `slug.ts` 18, 22, 24 | 392, 397, 403, 405 | 4 | Overlapping steps in the slug, kept as they were: outer spaces become hyphens that the last line trims, and runs of hyphens are already merged into one |
| `utils.ts` 65 | 249, 250 | 2 | The status `closed` has the same classes as the default |
| `NeighborhoodsManager.tsx` 23 | 2 | 1 | **Real, not testable here.** The first frame would show an empty table instead of "Зареждане...". A hook test of the initial state (N6) would catch it |

## After N6: state in the module

N6 replaced the screen's state and `fetch` calls with `useNeighborhoodsManager` and `neighborhoodGateway`. It isn't a mutation step, but Stryker ran once by hand on the files below, to check the one real survivor.

| File | Killed | Survived | Score |
| --- | --- | --- | --- |
| `NeighborhoodsManager.tsx` | 68 | 9 | 88.3 % |
| `neighborhoods/ui/useNeighborhoodsManager.ts` | 8 | 1 | 88.9 % |
| `neighborhoods/adapters/http/neighborhood-gateway.ts` | 3 | 0 | 100 % |
| `shared/ui/catalogue-manager-state.ts` | 53 | 0 | 100 % |
| Together | 132 | 10 | **92.96 %** |

No timeouts. The real survivor is gone: the first `loading` value now lives in `catalogue-manager-state.ts`, where every mutant is killed. `useNeighborhoodsManager.test.ts` also checks that this screen is loading from its very first render.

### Survivors (10), all equivalent

| File and lines | Count | Why |
| --- | --- | --- |
| `NeighborhoodsManager.tsx` 72, 88, 104, 138, 156 | 5 | Same message text, without its styling |
| `NeighborhoodsManager.tsx` 309 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |
| `useNeighborhoodsManager.ts` 31 | 1 | `logLabel` is only written to the console |

## After N7: screen on the shared kit

N7 split the screen into `NeighborhoodsManager`, `NeighborhoodForm` and `neighborhood-columns` in `src/modules/catalogue/neighborhoods/ui/`, built from `shared/ui/`. The old path only re-exports it. The kit gained `TextAreaField`, a `step` on `TextField` and optional tooltips on `RowActions`, which Features and Categories don't use.

| File | Score |
| --- | --- |
| `neighborhoods/ui/NeighborhoodsManager.tsx`, `NeighborhoodForm.tsx`, `neighborhood-columns.tsx` | 100 % |
| `shared/ui/RowActions.tsx`, `shared/ui/fields/TextAreaField.tsx` | 100 % |
| `shared/ui/fields/TextField.tsx` | 80 % |
| Together (74 killed, 1 survived, no timeouts) | **98.6 %** |

The survivor is equivalent: `TextField.tsx` 31 shows the same message text, without its styling.

## After the refactoring (N9)

The whole context, server included, now lives in `src/modules/catalogue/neighborhoods/`. Mutation run over `neighborhoods/**` and `shared/**`, without tests: **96.24 %** (665 of 691), timeouts not counted as caught. Neighborhoods 98.99 % (296 of 299), shared 94.13 % (369 of 392).

| Round | Killed | Survived | Timeouts | Score without timeouts |
| --- | --- | --- | --- | --- |
| 1 | 664 | 23 | 4 | 96.09 % |
| 2 | 665 | 23 | 3 | 96.24 % |

Two small files are under 80 % on their own: `responses.ts` (11 of 15) and `CatalogueTable.tsx` (7 of 9), the same as in C9. No test was missing, so this step changes no code and no tests. Nothing changed in the code between the rounds either: only the number of timeouts moved.

All timeouts are in `http-catalogue-gateway.ts`. Two of them (an empty method, and a JSON header on a request without a body) survived in C9, so they are listed below with the survivors. The others drop or empty the JSON header, which the test "sends changes as JSON" checks; one of them timed out in round 1 and was killed in round 2.

None of these 25 makes a difference an admin or an API caller could notice:

| File | Count | Why |
| --- | --- | --- |
| `supabase-neighborhood-repository.ts` | 1 | Ascending is the Supabase default |
| `supabase-neighborhood-usage.ts` | 1 | Only the number of rows is used, not their columns |
| `useNeighborhoodsManager.ts` | 1 | Console label |
| `slug.ts` | 4 | Overlapping steps in the slug, kept as they were (see N5) |
| `responses.ts` | 4 | Only decide whether a failure is written to the server log |
| `useCatalogueManager.ts` | 3 | The `catch` blocks only log |
| `useCatalogueManager.ts` | 2 | Guards for a missing switch or dialog; without them the error is caught and nothing is stored |
| `useCatalogueManager.ts` | 2 | Effect dependencies that never change |
| `http-catalogue-gateway.ts` | 1 | `undefined` instead of `null` for an unreadable body |
| `http-catalogue-gateway.ts` | 2 | The timeouts: an empty method is sent as GET, and a JSON header on a request without a body |
| `CatalogueTable.tsx` | 2 | A class string, and the width of the empty-list cell |
| `TextField.tsx` | 1 | Same message text, without its styling |
| `in-memory-gateway.ts` | 1 | A default that matches no id |

Line counts, without tests:

| | Before N5 | After N8 |
| --- | --- | --- |
| `NeighborhoodsManager.tsx` | 548 | 1 (re-export) |
| `api/admin/neighborhoods/route.ts` | 181 | 79 |
| `api/admin/neighborhoods/[id]/route.ts` | 260 | 89 |
| `catalogue/neighborhoods/` | - | 621 |

## The whole module (W2)

W2 removed ten unused `export` keywords in the module and the unused `request` parameter of the three list routes. Final mutation run over all of `src/modules/catalogue/**`, without tests: **95.94 %** (1134 of 1182), timeouts not counted as caught.

| Part | Killed | Survived | Timeouts | Score without timeouts |
| --- | --- | --- | --- | --- |
| Features | 276 | 13 | 0 | 95.50 % |
| Categories | 194 | 8 | 0 | 96.04 % |
| Neighborhoods | 296 | 3 | 0 | 98.99 % |
| Shared | 368 | 18 | 6 | 93.88 % |

All 42 survivors are in the tables of F10, C9 and N9. The timeouts are the two effect dependencies of `useCatalogueManager.ts` and four mutants of the request in `http-catalogue-gateway.ts`, also described there.

Line counts for all three screens, without tests:

| | Before the plan (`eabf267`) | After W2 |
| --- | --- | --- |
| The three managers in `src/components/admin/` | 1596 | 3 (re-exports) |
| The six routes | 1301 | 545 |
| `src/modules/catalogue/` | - | 2690 (features 635, categories 426, neighborhoods 621, shared 1008) |
| Together | 2897 | 3238 |

## Runtime

Measured on Daniel's PC with nothing else running, with the verbose reporter.

| | First version (65 tests, 3 runs) | Final (59 tests, 3 runs) | Budget |
| --- | --- | --- | --- |
| Suite test time | 6.62-6.74 s | 4.71-4.76 s | 5 s |
| Slowest test | 0.27 s | 0.14-0.16 s | 400 ms |

About 3 s of the first version was waiting: each user-event call costs about 15 ms on Windows, even with `delay: null`. `fill` now selects the text and pastes over it, which is one call instead of two. Merging overlapping tests saved the rest. No existing test was changed.

## Decisions

- **The fake has `nextRefusal()`**, which the other two don't: it resolves when the backend answers with an error, so the "no message" tests look at the screen after the refusal, not before it. As a check, the suite ran against a temporary in-memory variant of the component that shows its errors: all 10 tests about silent failures failed, as they should. It also has `holdList()`, like the Categories fake.
- **The fake's error texts are the routes' own**, per method, so one pattern in the tests covers every server message.
- **The fake sorts names with Bulgarian rules.** The real order comes from the database's collation, which could differ for mixed Cyrillic and Latin names.
- **59 tests instead of about 25**: the plan's estimate left out the coordinate variants and the 12 new quirks.
- **Six tests were merged or dropped for speed**: the empty cases of the three required fields are one empty-form test, each pair of out-of-range coordinates shares a form, and two slug tests repeated others.
- **Coordinates are set with `fireEvent.change`**, because jsdom has no text selection in number inputs (as in the Features suite).
- **Line endings**: the new files and the component are LF on disk, like the Categories ones.

## Manual checks on the real database

Настройки → Квартали, on the local dev server. Use a throw-away neighborhood and delete it at the end.

1. Open the tab. The list is ordered by Bulgarian name and looks as before, with coordinates to 4 decimals.
2. Add "Тест" / "Test area" with coordinates 42.4258 and 25.6345 and a description. The slug fills in as `test-area`, and the row appears with "42.4258, 25.6345".
3. Edit it, clear the description and both coordinates, and save. The form closes, the row still shows the coordinates, and the description is back when you open it again.
4. Edit it and set the latitude to 0. The row shows "—". Open it again: the latitude is empty, and saving shows the same message under both coordinates. Press "Отказ".
5. Add "Тест 2" / "Test 2" and change its slug to `test-area`. The form stays open with no message. Press "Отказ".
6. Delete a neighborhood that has listings. The dialog closes, the row stays and there is no message. Check first that it really has listings.
7. Delete "Тест". The row disappears.
