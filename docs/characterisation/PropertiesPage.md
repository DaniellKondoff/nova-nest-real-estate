# Admin properties page: characterisation and refactoring report

Steps of [the admin properties page plan](../4-admin-properties-refactoring-plan.md), run on 21 Dec 2026. I1 to I4 worked on `src/app/admin/properties/page.tsx`, `src/components/admin/PropertiesTable.tsx` and `src/components/admin/PropertiesSearchBar.tsx`. Their only production change is accessible names.

## Mutation scores

Without timeouts. The gate is 80 %.

| Step | What was mutated | Killed | Timed out | Survived | No coverage | Score |
| --- | --- | --- | --- | --- | --- | --- |
| I4 | the page, the table, the search bar | 306 | 17 | 16 | 6 | **88.7 %** |
| I5 | deleting a property record | 43 | 0 | 6 | 0 | **87.7 %** |
| I6 | photo files for the server | 5 | 0 | 0 | 0 | **100 %** |
| IN1 | inventory domain, page, table, search bar | 288 | 0 | 22 | 0 | **92.9 %** |
| IN4 | the reducer and the page | 174 | 11 | 2 | 0 | **93 %** |
| IN5 | `useInventory`, page, search bar | 105 | 4 | 5 | 0 | **92.1 %** |
| IN6 | table, row, badge, toolbar | 67 | 4 | 6 | 0 | **87 %** |
| IN7 | the screen and its parts | 91 | 5 | 3 | 0 | **91.9 %** |
| IN8 | removal rules, request and answer | 123 | 0 | 5 | 0 | **96 %** |
| IW1 | all of `src/modules/listings/` | 1424 | 0 | 72 | 7 | **94.7 %** |

What is left over in I4:

- **Not reachable here (6):** defaults that are always given, and the messages for an error that isn't an `Error`.
- **No difference anyone can see (15):** checks that repeat an earlier one (nothing selected, no listing to delete), an empty filter as "" or as nothing, a search for nothing, a view count of 0 with or without its own rule, the content type the fake doesn't read, and the log line of a failed category load.
- **Not tested (1):** the photos after a bulk delete. IN2 removes that second copy of the query.

## Lines

| | Before | After |
| --- | --- | --- |
| `src/app/admin/properties/page.tsx` | 379 | 1 |
| `PropertiesTable.tsx` | 256 | deleted (table 83, row 82, badge 18) |
| `PropertiesSearchBar.tsx` | 106 | deleted (toolbar 80) |
| `api/admin/properties/[id]/route.ts`, `PUT` and `DELETE` | 161 | 87 |
| `api/admin/properties/bulk-delete/route.ts` | 135 | 46 |
| `src/modules/listings/inventory/` without tests | 0 | 1129 in 37 files, the longest 114 |

After IW1, before the behaviour fixes.

## Decisions during the refactoring

- **I0.1 and I0.2 were prepared as a patch and applied by Daniel**, because the guard lets only him change the harness and the boundary lint. IX7 is not in the step file until he decides about it.
- **I2, the fake answers like the real API.** Ranges, brackets, commas and wildcards were compared with the live database, read only, on 21 Dec 2026.

- **I5, no in-memory property repository.** Nothing would use it: the removal rules are tested on `in-memory-listing-records.ts`.
- **I6, `makePhotoService` has a test now.** Its wiring had none, and the mutation gate asked for it.
- **IN1, the selection holds numbers**, not texts. The bulk delete route reads both.
- **IN1, the texts of the two questions stay in `DeleteConfirmModal`**, which other screens share, so they aren't written twice. IX3 gives the bulk question its own.
- **IN2, the list reads 10 columns instead of everything**: what a row shows, and nothing else.
- **IN4, one `queryChanged` action** instead of one each for the search, category, status and page: all four do the same.
- **IN4, the green box appears together with the new list**, a moment later than before, and each box stays its own 5 s.
- **IN7, the re-exports `PropertiesTable.tsx` and `PropertiesSearchBar.tsx` were deleted here**, not in IW1. The page is a server file now, so `inventory/index.ts` may not export components with hooks.
- **IN9, `vitest.config.mts` resolves `server-only`** to the empty file Next itself uses, because the inventory service imports the `server.ts` of the other two contexts.

## Behaviour fixes

The outline and the quirk lists below describe the page before these fixes.

- **IX1, the filters are in the address (quirk 1).** `?q=…&category=…&status=…&page=…`. A reload, the back button and a shared link keep the view, and another filter starts at the first page. The plan asked for `router.replace` and for a back button that restores the filter before, which exclude each other: a filter or a page is a step back, and typing a search is one step however long it takes. What makes no sense in an address is left out.
- **IX2, honest empty lists (quirks 2 and 3).** When a search or a filter matches nothing the page says "Няма имоти по тези критерии" and offers "Изчисти филтрите". Without listings, "Добави имот" opens the page for a new one.
- **IX3, the same feedback for one and for many (quirks 7 to 11, new quirk 2).** After every deletion a message says so and the list is loaded again, so the next listing moves up. A page without listings left gives way to the last one, also when a link points to it. A deleted listing leaves the selection. The green box is gone. When only some could be deleted, the message is a red one, because `AdminToast` has no warning and stays as it is for the other screens. The question before a bulk deletion says that the listings go for good, with their photos.
- **IX4, safe search and loading (quirks 5, 6, 12 and 13, new quirk 1).** The search takes every sign literally; only `*` still stands for any one character, because Supabase offers no way to escape it. The escaping was checked against the live database, read only. When the list can't be loaded, the message is under the filters with "Опитай отново". Only the answer to the latest request counts, and none after the page is left. Without a connection, or with an answer that isn't JSON, a deletion fails with the Bulgarian message.
- **IX5, honest bulk deletion (quirks 15 and 16).** The row goes before the files, for one listing and for many, so a failure never leaves a listing without its photos. Files that can't be removed stay in Storage and are logged; nothing refers to them. A repeated id counts once, one that is no number refuses the whole request, and listings that weren't there are counted apart: "Изтрити 1 от 2 имота (1 вече не съществуват)". When none of them is there, the answer is a 404. A database lookup that fails still counts as "not there", as everywhere in the module.
- **IX6, small fixes (quirks 4 and 14).** The heading is "Имоти" in Bulgarian letters, 999 950 views show as "1.0M", and a price of 0 as "€0". Colours are the design tokens. Pointing at the edit button now gives the light gold it was meant to have: `hover:bg-opacity-10` doesn't exist in Tailwind 4, so the gold icon used to disappear on solid gold.

All 16 quirks of the plan and both new ones are fixed. What is still open:

- "Избрани 1 имота": the counts have no singular.
- When everything selected is already gone, or a single listing is, the message says so but the list isn't loaded again.
- `AdminPagination` has English accessible names and fixed colours. Three other screens use it.
- The edit page loads its listing in the browser and has an `any`.

## What the plan got wrong

- **Quirk 1.** A filter that leaves you past the last page doesn't show an empty table with "Показани 41-5 от 5". The database answers 416 for such a range, so the whole page is replaced by "Грешка при зареждане на имотите". Only when the filter still has that many pages does the page number stay.
- **Quirk 5.** A comma does break the search. A closing bracket doesn't: it cuts the search off, so only the title is searched, for text that ends there. An opening bracket works.

## Outline

Shared helpers are in `src/test/properties-page.tsx`. The clock runs on by itself and `passTime()` skips ahead, for the 300 ms before a search and the 5 s of the green box.

**browse** (`PropertiesPage.browse.characterisation.test.tsx`)

- the list: heading while loading; newest first; every column; dashes; prices; statuses; view counts; thumbnail; load failure
- going to a listing: edit, new
- pages: 20 per page, forward, back, the 21st listing, loading in between
- search: title, address, cleared, 300 ms
- filters: the offered options, category, each status, both with a search, categories that can't be loaded

**remove** (`PropertiesPage.remove.characterisation.test.tsx`)

- deleting one: the question; three ways to cancel; the listing, its photos and files; busy; the server's message and a second try; the page's own message
- selecting: count, whole page, none/some/all, Отмени избора, dropped when the page, category, status or search changes
- deleting the selected: the question, Отказ, success for 5 s, the same search, filters and page, busy, the messages

### Quirks and their tests

| Plan | Test |
| --- | --- |
| 1. A filter keeps the page number | browse, filters (twice) |
| 2. "Няма добавени имоти" when nothing matches | browse, search |
| 3. The button of the empty list | browse, the list |
| 4. Ukrainian І | browse, the list |
| 5. A comma in the search | browse, search |
| 6. % and _ in the search | browse, search |
| 7. Nothing reloads after one deletion | remove, deleting one (twice) |
| 8. No message after one deletion | remove, deleting one |
| 9. "ще бъдат архивирани", singular title | remove, deleting the selected |
| 10. Partial failure in the green box | remove, deleting the selected |
| 11. A deleted listing stays selected | remove, selecting |
| 12. English message for an answer that isn't JSON | remove (both) |
| 13. A late answer wins | browse, filters |
| 14. "1000.0K", price of 0 | browse, the list (twice) |
| 15, 16. Server only | use-case tests of IN8 |

New quirks, not in the plan:

1. A closing bracket cuts the search off (browse, search).
2. When the list can't be loaded again after a bulk delete, the deleted listings stay on the screen (remove, deleting the selected).

### Not covered

- 401 and 403: admin sign-in is a manual check.
- Looks: classes and icons.

## Production changes of I1

Accessible names only. Classes, texts and behaviour are unchanged.

- Search box, category and status: `aria-label` "Търсене", "Категория", "Статус"
- Checkboxes: "Избери всички на страницата", "Избери {title}"
- Row buttons: "Редактирай {title}", "Изтрий {title}" (their `title` stays)
- Loading and the green box: `role="status"`; the load error: `role="alert"`

Visual check for Daniel: `/admin/properties/` looks the same as before.
