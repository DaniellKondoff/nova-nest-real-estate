# CategoriesManager: characterisation and mutation baseline

Steps C1 to C4 of [the admin managers refactoring plan](../2-admin-managers-refactoring-plan.md), run on 19 Dec 2026 against `src/components/admin/CategoriesManager.tsx`. The only production change is accessible names.

> **Since then (20 Dec 2026):** steps X1-X4 fixed most of the quirks below on purpose and flipped their tests: silent errors, Cyrillic slugs, the slug that followed a rename, and the spinner on every reload. This report describes the screen before those fixes. The quirks that are left are listed in `CLAUDE.md`, section 12.

## Result

| Round | Tests | Killed | Survived | No coverage | Timeouts | Ignored | Score |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 51 | 174 | 35 | 4 | 0 | 11 | **81.69 %** |

The score is the same with and without timeouts. The gate (80 %) needs 171 of 213 counted mutants killed, so there are 3 to spare. One round was enough: none of the 39 left points to a missing behaviour test.

The suite takes about 4.6 s (budget 5 s). See "Runtime".

## For Daniel to look at first

1. Renaming a category silently changes its stored slug (plan quirk 2). `CATEGORY_LANDING_NAMES` in `src/lib/seo/landing.ts` looks categories up by that slug, so a rename can cut the link to a public landing page.
2. The new quirks below, above all: a new category goes to the top of the list, a duplicate name is refused silently, and a status change is undone by a form that was already open.
3. The suite time: about 0.4 s of headroom.

## Outline

Seed, in server order: Къщи (`kashti`, sort 1, no icon), Апартаменти (`apartamenti`, sort 2, icon `home`), Парцели (`partseli`, sort 2 but created later, inactive, no icon or English name).

- **loading and list**
  - shows a loading message until the list arrives
  - lists categories in server order with their details
  - shows the screen title and names every column of the table
  - shows a dash for a missing icon and a missing English name
  - says there are no categories when the list is empty
  - quirk: a failed load shows the empty list message and no error
  - quirk: every reload replaces the whole screen with the loading message, and an open form comes back with its values
- **create**
  - opens an empty form with defaults
  - stores a valid category with every field, lists it and closes the form
  - stores an active category with empty optional fields when only the name is filled in (Loft)
  - cancel closes the form, stores nothing, and reopening starts empty without errors
  - quirk: a new category always gets sort order 0, so it goes to the top of an ordered list
  - quirk: after a server error the form stays open with its values and no message, and saving again works
  - quirk: a slug that is already used is refused with no message, and a corrected slug is saved
  - quirk: a Bulgarian name that is already used is refused with no message
  - quirk: when the reload after a save fails, the form closes and the old list stays without the new category
- **validation**
  - requires a Bulgarian name (empty, only spaces) and stores nothing
  - rejects a Bulgarian name over 50 characters and accepts exactly 50
  - requires a slug (empty, only spaces) and stores nothing
  - rejects a slug with a capital first letter, a Cyrillic last letter, a space, and stores nothing
  - clears a field's error only when that field is edited
  - quirk: a slug filled in from the name keeps its old 'required' message until the next save
- **slug**
  - fills the slug from the Bulgarian name ("Studio 24", "Loft   & (Studio)!")
  - quirk: a Cyrillic name fills in a Cyrillic slug, which the form then rejects
  - quirk: spaces around the name become hyphens in the slug, and both are stored as typed
  - quirk: a hyphen in the name is dropped from the slug, so the words run together (Co-working)
  - quirk: changing the name again overwrites a slug typed by hand
  - quirk: renaming an existing category replaces its slug, and the new slug is stored
- **edit**
  - opens the form prefilled with the category
  - shows a missing English name and icon as empty fields
  - saves the changes in place, and cleared optional fields become empty
  - cancel keeps the category, and 'Добави категория' then opens an empty form
  - editing another category replaces the form's values
  - quirk: 'Добави категория' while editing keeps the form in edit mode
  - quirk: error messages from a rejected form stay when another category is opened
  - quirk: another category's slug is refused with no message and the form stays open
  - quirk: after a server error the edit form stays open with no message, and saving again works
- **activation**
  - toggles a category between active and inactive and changes nothing else
  - quirk: a failed change leaves the list as it was with no reload or message, and clicking again works
  - quirk: saving a form that was open during a status change puts the old status back
- **delete**
  - asks for confirmation; cancel and Escape keep the category
  - removes the category after confirmation
  - quirk: a category with listings is not deleted; the dialog closes with no message
  - quirk: after a server error the list stays with no reload or message, and deleting again works
  - quirk: when the reload after a delete fails, the deleted category stays in the list
  - quirk: deleting the category being edited leaves its form open, and saving it does nothing

### Plan quirks and their tests

| Plan | Test |
| --- | --- |
| 1. Cyrillic slug | slug: a Cyrillic name fills in a Cyrillic slug |
| 2. Rename overwrites the slug | slug: renaming an existing category replaces its slug |
| 3. Outer spaces become hyphens | slug: spaces around the name become hyphens |
| 4. 50 characters | validation: over 50 characters (a plain test: it is a limit, not odd on its own) |
| 5. Silent failures | create and edit: server error, used slug; activation: failed change; delete: with listings, server error |
| 6. Failed load looks empty | loading: a failed load |
| 7. "Добави категория" while editing | edit: keeps the form in edit mode |
| 8. Sort order can't be set | create: always gets sort order 0 |
| All three: full-screen reload | loading: every reload replaces the whole screen |

### New quirks, not in the plan

1. A new category goes to the **top** of the list when the others have a sort order above 0. The default is 0.
2. A duplicate Bulgarian name is refused with no message. The route checks only the slug; the table's unique index makes the insert or update fail with a 500. This comes from `scripts/migrations/002_create_base_tables.sql` and wasn't checked against the real database.
3. After a failed save, "Slug е задължителен" stays visible even though typing the name has just filled the slug in.
4. Errors from a rejected form stay visible when another category is opened for editing, although its fields are valid.
5. A hyphen in the name is dropped, so "Co-working" becomes `coworking`.
6. Changing the name again overwrites a slug typed by hand, also in a new category.
7. Names are stored with their outer spaces.
8. A form that was open during a status change puts the old status back when saved.
9. Deleting the category being edited leaves the form open, and saving it does nothing (a silent 404).
10. A failed reload hides the result: a new category is missing from the list, a deleted one still shows.

### Not covered

- 401 and 403 answers and "Невалидни данни": the form's own checks stop bad data first, and admin sign-in is a manual check.
- The semantic-search embeddings (out of scope in the plan) and the refresh of public pages: neither shows on this screen.
- Clicking outside the dialog: that belongs to `DeleteConfirmModal`, not to this component.

## Production changes

Accessible names only. Classes, texts, structure and behaviour are unchanged.

- `aria-label="Редактирай {name_bg}"` and `aria-label="Изтрий {name_bg}"` on the two icon buttons
- `htmlFor`/`id` pairs: `category-name-bg`, `category-name-en`, `category-slug`, `category-icon`; `is_active` is now `category-is-active`

Visual check: Настройки → Категории looks the same as before. Clicking a field's label now puts the cursor in that field.

## Remaining survivors (39)

Lines refer to `CategoriesManager.tsx` after C1. Numbers are Stryker mutant ids in round 1.

### Equivalent: no difference an admin or the backend could observe (38)

| Lines | Mutants | Count | Why |
| --- | --- | --- | --- |
| 54, 135, 166, 186 | 19, 106-109, 132-135, 151-154 | 13 | Text of an error that is only written to the console |
| 57, 140, 170, 190 | 24, 110, 136, 155 | 4 | The `catch` block only logs; an empty one swallows the error just the same |
| 129, 180 | 100, 101, 143, 144 | 4 | `Content-Type` header. The routes read `request.json()` and never look at it |
| 56 | 23 | 1 | Fallback for a missing `categories` key. The route always sends one |
| 43, 208, 212 | 10, 163, 166 | 3 | `{}` behaves like a closed dialog, and confirm can't be clicked without a category |
| 66 | 29 | 1 | A constant dependency still runs the effect once |
| 70, 73, 74 | 31, 36, 39, 40 | 4 | Dead steps in the slug: hyphens are already removed and spaces already replaced, so `trim()` finds nothing, and `/\s/g` gives double hyphens that the next line merges |
| 83 | 50 | 1 | `name_bg` is always text |
| 91 | 54 | 1 | Clearing an error that isn't there changes nothing |
| 270, 298 | 185, 194 | 2 | Same message text, without its styling |
| 459 | 217, 218, 219, 221 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |

### Real, but not testable here (1)

| Line | Mutant | Why | What would catch it |
| --- | --- | --- | --- |
| 39 | 8 | The first frame would show an empty table instead of "Зареждане...". The effect corrects it before a test can look | Hook test of the initial state (C6) |

## After C5: domain and slug rule in the module

The sections above describe the C4 baseline. C5 moved the form's types, rules and slug suggestion to `src/modules/catalogue/categories/domain/` and the slug rule to `shared/domain/slug.ts`. Stryker ran on the changed files with the unit tests and this suite.

| File | Killed | Survived | No coverage | Score |
| --- | --- | --- | --- | --- |
| `CategoriesManager.tsx` | 123 | 31 | 4 | 77.8 % |
| `categories/domain/category.ts` | 29 | 4 | 0 | 87.9 % |
| `shared/domain/slug.ts` | 12 | 0 | 0 | 100 % |
| Together | 164 | 35 | 4 | **80.79 %** |

No timeouts; the score is the same with and without them. The gate needs 163, so there is 1 to spare. The component alone is under 80 % because its well-tested rules moved out and the console-only code stayed; C6 replaces that code with the shared hook and gateway.

### Survivors (39)

Lines refer to the files after C5. All are equivalent except the one marked real.

| File and lines | Mutants | Count | Why |
| --- | --- | --- | --- |
| `CategoriesManager.tsx` 37, 95, 120, 140 | 13, 60-63, 77-80, 96-99 | 13 | Text of an error that is only written to the console |
| `CategoriesManager.tsx` 40, 100, 124, 144 | 18, 64, 81, 100 | 4 | The `catch` block only logs; an empty one swallows the error just the same |
| `CategoriesManager.tsx` 89, 134 | 54, 55, 88, 89 | 4 | `Content-Type` header. The routes read `request.json()` and never look at it |
| `CategoriesManager.tsx` 39 | 17 | 1 | Fallback for a missing `categories` key. The route always sends one |
| `CategoriesManager.tsx` 26, 162, 166 | 4, 108, 111 | 3 | `{}` behaves like a closed dialog, and confirm can't be clicked without a category |
| `CategoriesManager.tsx` 49 | 23 | 1 | A constant dependency still runs the effect once |
| `CategoriesManager.tsx` 56 | 33 | 1 | `name_bg` is always text |
| `CategoriesManager.tsx` 64 | 37 | 1 | Clearing an error that isn't there changes nothing |
| `CategoriesManager.tsx` 224, 252 | 130, 139 | 2 | Same message text, without its styling |
| `CategoriesManager.tsx` 413 | 162-164, 166 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |
| `category.ts` 73, 76, 77 | 192, 197, 200, 201 | 4 | Dead steps in the slug, kept as they were: every run of spaces is already one hyphen and typed hyphens are gone, so `--+` and `trim()` find nothing, and `/\s/g` gives double hyphens that the next line merges |
| `CategoriesManager.tsx` 22 | 2 | 1 | **Real, not testable here.** The first frame would show an empty table instead of "Зареждане...". A hook test of the initial state (C6) would catch it |

## After C7: UI on the shared kit

C7 split the screen into `CategoryForm`, `category-columns` and the `CategoriesManager` composition root in `src/modules/catalogue/categories/ui/`; `src/components/admin/CategoriesManager.tsx` is a one-line re-export. Stryker ran on the changed files: 54 of 54 mutants killed, **100 %**, no timeouts and no survivors.

A throwaway test compared the old and new markup in nine states (loading, empty, list, new form, form with errors, after typing, edit form, delete dialog, dialog closed). Inside `<body>` everything is the same.

One difference outside the screen's own markup: the old, always mounted delete dialog set `overflow: unset` on `<body>` as soon as the tab re-rendered. `DeleteTermDialog` mounts only when it opens, so the body keeps its `overflow-x: clip` from `globals.css` until the first dialog opens. It can only show when the page is wider than the window. The Features tab uses the same dialog.

## After the refactoring (C9)

The whole context, server included, now lives in `src/modules/catalogue/categories/`. Mutation run over `categories/**` and `shared/**`, without tests: **95.47 %** (548 of 574), timeouts not counted as caught. Categories 96.04 % (194 of 202), shared 95.16 % (354 of 372). Two small files are under 80 % on their own: `responses.ts` (11 of 15) and `CatalogueTable.tsx` (7 of 9).

| Round | Killed | Survived | Timeouts | Score without timeouts |
| --- | --- | --- | --- | --- |
| 1 | 546 | 28 | 0 | 95.12 % |
| 2 | 548 | 24 | 2 | 95.47 % |

Round 1 showed one missing test: an update without a slug must not look one up. It is now in `crud-use-cases.test.ts` and kills both mutants. The 2 timeouts in round 2 survived in round 1, so they are listed below with the survivors.

None of these 26 makes a difference an admin or an API caller could notice:

| File | Count | Why |
| --- | --- | --- |
| `category.ts` | 4 | Dead steps in the slug suggestion, kept as they were (see C5) |
| `supabase-category-repository.ts` | 2 | Ascending is the Supabase default |
| `supabase-category-usage.ts` | 1 | Only the number of rows is used, not their columns |
| `useCategoriesManager.ts` | 1 | Console label |
| `responses.ts` | 4 | Only decide whether a failure is written to the server log |
| `useCatalogueManager.ts` | 3 | The `catch` blocks only log |
| `useCatalogueManager.ts` | 2 | Guards for a missing switch or dialog; without them the error is caught and nothing is stored |
| `useCatalogueManager.ts` | 2 | Effect dependencies that never change |
| `http-catalogue-gateway.ts` | 3 | An empty method is sent as GET; a JSON header on a request without a body; `undefined` instead of `null` for an unreadable body. The first two are the timeouts |
| `CatalogueTable.tsx` | 2 | A class string, and the width of the empty-list cell |
| `TextField.tsx` | 1 | Same message text, without its styling |
| `in-memory-gateway.ts` | 1 | A default that matches no id |

## Runtime

Measured on Daniel's PC with nothing else running.

| | First version (54 tests, 2 failing) | Final (51 tests, 3 runs) | Budget |
| --- | --- | --- | --- |
| Suite test time | 7.7 s | 4.55-4.58 s | 5 s |
| Slowest test | 1.1 s (a failing wait) | 0.20-0.21 s | 400 ms |

The slowest test is "stores a valid category with every field, lists it and closes the form" or the one for a used slug. No existing test was changed.

## Decisions

- **The fake has `holdList()`**, which the Features fake doesn't: the list waits until the test lets it answer. Without it the loading message is gone before a test can see it. It also shows that a failed delete or status change doesn't reload the list, which the Features suite couldn't test.
- **The fake validates like the routes**, with the same rules and messages, and refuses duplicate names because the table does.
- **51 tests instead of about 25**: the plan's estimate left out the slug variants and the 10 new quirks. Five tests come from `it.each` tables beyond their first row.
- **"Loft" as a name** where the slug doesn't matter: a Latin name fills in a valid slug, which saves one field per test.
- **Two fields and one case were cut for speed**: a separate English-name test (the full create test covers it), and the underscore and "Garage" slug cases (they pass or fail with the others).
- **Line endings**: the new files and the component are LF on disk, like the Features suite and its fake. Git stores all of them as LF.

## Manual checks on the real database

Настройки → Категории, on the local dev server. Use a throw-away category and delete it at the end.

1. Open the tab. The list, icons and statuses look as before.
2. Add "Тест" with slug `test-kategoria`. It appears in the list, at the top if the others have a sort order above 0.
3. Add another "Тест" with slug `test-2`. Expected: the form stays open with no message. If it is saved instead, the database has no unique index on the name, and new quirk 2 and the fake need correcting.
4. Add "Тест 2" with slug `test-kategoria`. The form stays open with no message.
5. Edit "Тест" and change only the English name. It is saved and the slug is unchanged.
6. Click its status twice. It goes to "Неактивна" and back to "Активна".
7. Delete a category that has listings. The dialog closes, the row stays and there is no message.
8. Delete "Тест". The row disappears.
