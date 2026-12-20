# FeaturesManager: characterisation and mutation baseline

Step F1 of [the admin managers refactoring plan](../2-admin-managers-refactoring-plan.md), run on 19 Dec 2026 against `src/components/admin/FeaturesManager.tsx`. No production code changed.

> **Since then (20 Dec 2026):** steps X1, X2 and X4 fixed some of the quirks below on purpose and flipped their tests: silent errors, public pages that weren't refreshed, and "Добави" while editing. This report describes the screen before those fixes. The quirks that are left are listed in `CLAUDE.md`, section 12.

## Result

| Round | Tests | Killed | Survived | No coverage | Ignored | Score |
| --- | --- | --- | --- | --- | --- | --- |
| 1 (suite as on master) | 31 | 224 | 66 | 14 | 11 | 73.68 % |
| 2 (9 tests added) | 40 | 245 | 53 | 6 | 11 | **80.59 %** |
| 3 (after the speed-up, same 40 tests) | 40 | 245, plus 1 timeout | 52 | 6 | 11 | 80.92 % |

Round 3 only confirms that the speed-up weakened nothing: every mutant killed in round 2 is still caught. Its extra 0.33 points are one mutant (14) that timed out instead of surviving, which Stryker counts as caught. Treat 80.59 % as the real score.

The gate (80 %) passes with 245 of 304 counted mutants killed. The margin is small: 244 is the minimum. No further tests were added, because none of the 59 left can be killed reliably by a test under the suite's rules.

The suite takes about 3.1 s, down from 9.1 s. See "Runtime".

## Outline

New tests are marked **new**.

- **loading and list**
  - shows a loading message until the list arrives
  - lists features in server order with their details
  - shows the icon name, or a dash when there is no icon or English name
  - says there are no features when the list is empty
  - quirk: a failed load shows the empty list message and no error
- **filter and sort**
  - lists every category with its count in the filter
  - filters by category and updates the counter
  - says when no feature matches the filter
  - sorts by name ignoring case, and the arrow flips the direction
  - quirk: sorting by category follows the internal category key, not the Bulgarian label
  - sorts by creation date
  - offers 'Изчисти филтри' only when filter or sort differ from the default, and it resets both
  - keeps the chosen filter and sort after a change is saved
  - **new** the direction button says which way the list is sorted, and a second click goes back
  - **new** offers 'Изчисти филтри' when only the category filter is set
  - **new** offers 'Изчисти филтри' when only the sort field is changed
  - **new** offers 'Изчисти филтри' when only the sort direction is changed
  - **new** keeps features of the same category in server order, in both directions (Паркинг and Градина, both exterior)
- **create**
  - opens an empty form with defaults
  - requires a Bulgarian name (empty, whitespace only) and stores nothing
  - rejects a Bulgarian name over 100 characters and accepts exactly 100
  - quirk: a negative sort order is stopped by the browser's own min=0 check, before the screen's validation
  - clears a field's error only when that field is edited
  - stores a non-numeric sort order as 0
  - stores a valid feature, lists it and closes the form
  - stores empty optional fields as empty (shown as a dash)
  - quirk: when the server rejects the save, the form stays open with the values and no message
  - cancel closes the form and reopening starts empty
  - **new** stores the form's defaults when only the Bulgarian name is filled in
  - **new** quirk: when the reload after a save fails, the form closes and the old list stays without the new feature
- **edit**
  - opens the form prefilled with the feature
  - saves the changes, and a cleared English name becomes empty
  - quirk: 'Добави характеристика' while editing keeps the form in edit mode
  - **new** shows a missing English name and icon as empty fields (климатик)
- **activation**
  - toggles a feature between active and inactive
  - **new** quirk: a failed change leaves the feature as it was with no message, and clicking again works
- **delete**
  - asks for confirmation; cancel and Escape keep the feature
  - removes the feature after confirmation
  - quirk: a feature used by properties is not deleted and no message is shown

The plan lists no separate Features quirks ("already pinned on master"). The two new quirks were not pinned before.

## Remaining survivors (59)

Lines refer to `FeaturesManager.tsx` at commit `095de42`. Numbers are Stryker mutant ids in round 2.

### Equivalent: no difference an admin or the backend could observe (54)

| Lines | Mutants | Count | Why |
| --- | --- | --- | --- |
| 69, 158, 190, 210 | 28, 138-141, 164-167, 183-186 | 13 | Text of an error that is only written to the console |
| 72, 163, 194, 214 | 33, 142, 168, 187 | 4 | The `catch` block only logs; an empty one swallows the error just the same |
| 152, 204 | 132, 133, 175, 176 | 4 | `Content-Type` header. The routes read `request.json()` and never look at it |
| 71 | 32 | 1 | Fallback for a missing `features` key. The route always sends one |
| 53, 232, 236 | 16, 195, 198 | 3 | `{}` behaves like a closed dialog, and confirm can't be clicked without a feature |
| 81 | 38 | 1 | A constant dependency still runs the effect once |
| 94 | 53, 54, 57 | 3 | Both compared values always have the same type |
| 100 | 64, 66, 67 | 3 | Supabase sends every `created_at` in one ISO format, so text order is date order |
| 106, 108 | 78-81, 88-91 | 8 | Only change whether the comparator returns 0 or 1. V8's stable sort treats both as "not before" |
| 320 | 219 | 1 | `""` instead of `"desc"` still sorts, shows and flips as descending |
| 116, 117 | 95, 99 | 2 | Differ only with two field errors at once, and the sort order error can't appear (next row) |
| 130, 131, 430 | 114, 117, 118, 280, 281, 282 | 6 | The sort order message is dead code: the browser's `min=0` check blocks the submit first (pinned as a quirk) |
| 370 | 265 | 1 | Same message text, without its styling |
| 590 | 308, 309, 310, 312 | 4 | `propertyTitle` is not shown when the dialog gets a `message` |

### Real, but not testable here (5)

| Lines | Mutants | Count | Why | What would catch it |
| --- | --- | --- | --- | --- |
| 49 | 14 | 1 | The first frame would show an empty table instead of "Зареждане...". The effect corrects it before a test can look | Server-render or hook test of the initial state (F6) |
| 188, 208 | 162, 163, 181, 182 | 4 | After a failed delete or toggle the list would be reloaded. The result is the same list after a short spinner, and "no reload happens" can't be awaited without timers or counting requests | Manager test with the in-memory gateway (F6) |

## Runtime

Measured on Daniel's PC with nothing else running.

| | Before F1 | F1 tests added | After the speed-up | Budget |
| --- | --- | --- | --- | --- |
| Suite test time | 7.7 s | 9.1 s | 3.1-3.2 s (3 runs) | 5 s |
| Slowest test | 1.85 s | 1.85 s | 0.23-0.27 s | 400 ms |

Most of the time was waiting. By default user-event waits for a zero-delay timer between steps, which takes about 15 ms each time on Windows. The suite now uses `userEvent.setup({ delay: null })`, and the 101-character name is pasted instead of typed. No assertion or test name changed.

**Budget:** the suite limit stays at 5 s, which leaves about 35 % headroom. The per-test limit goes from 300 to 400 ms, because the slowest test ("saves the changes, and a cleared English name becomes empty", up to 265 ms) was too close to 300 for a busy machine.

## Decisions

- Existing tests were edited only for speed, after Daniel chose that: the shared user-event setup and one paste.
- The direction button's `title` is read as its accessible description, which is what a screen reader gets.
- No artificial `created_at` formats were seeded to kill mutants 64, 66 and 67. Supabase never sends them.
- No ignorers, disable comments or threshold changes were added.

## For Daniel to look at first

1. The two new quirks: a failed reload after a save hides the new feature with no message, and a failed activation change shows nothing.
2. The new budget of 5 s per suite and 400 ms per test. The plan's "Test strategy" table still says 300 ms.

## After the refactoring (F10)

The sections above describe the single component as it was in F1. Since then the screen moved to `src/modules/catalogue/`. One characterisation test was added on the way, for the table's column headings (F7), so there are 41.

Mutation run over `features/**` and `shared/**`, without tests: **95.09 %** (601 of 632), no timeouts. Features 95.50 %, shared 94.75 %. Two small files are under 80 % on their own: `responses.ts` (11 of 15) and `CatalogueTable.tsx` (7 of 9).

None of the 31 survivors makes a difference an admin or an API caller could notice:

| File | Count | Why |
| --- | --- | --- |
| `responses.ts` | 4 | Only decide whether a failure is written to the server log |
| `useCatalogueManager.ts` | 3 | The `catch` blocks only log |
| `useCatalogueManager.ts` | 2 | Guards for a missing switch or dialog; without them the error is caught and nothing is stored |
| `useCatalogueManager.ts` | 2 | Effect dependencies that never change |
| `useFeaturesManager.ts` | 1 | Console label |
| `feature-list-view.ts` | 5 | 0 or 1 for ties, and upper instead of lower case, give the same order |
| `FeaturesToolbar.tsx` | 3 | Two class strings; `""` instead of `"desc"` still sorts descending |
| `CatalogueTable.tsx` | 2 | A class string, and the width of the empty-list cell |
| `TextField.tsx` | 1 | Same message text, without its styling |
| `feature.ts` | 1 | An undefined error counts as no error |
| `http-catalogue-gateway.ts` | 3 | An empty method is sent as GET; a JSON header on a request without a body; `undefined` instead of `null` for an unreadable body |
| `in-memory-gateway.ts` | 1 | A default that matches no id |
| `supabase-feature-repository.ts` | 2 | Ascending is the Supabase default |
| `supabase-feature-usage.ts` | 1 | Only the number of rows is used, not their columns |
