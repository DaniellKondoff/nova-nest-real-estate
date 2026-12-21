# PropertyForm: characterisation and mutation baseline

Steps L1 to L4 of [the PropertyForm refactoring plan](../3-property-form-refactoring-plan.md), run on 20 Dec 2026 against `src/components/admin/PropertyForm.tsx` and `src/components/admin/ImageUpload.tsx`. The only production change is accessible names.

## Result

| Step | What was mutated | Killed | Timed out | Survived | No coverage | Score without timeouts |
| --- | --- | --- | --- | --- | --- | --- |
| L4 | `PropertyForm.tsx` without the six dead checks, `ImageUpload.tsx` | 460 | 41 | 29 | 6 | **85.8 %** |

| PH1 | Photos domain, the form, the picker | 461 | 57 | 29 | 5 | **83.5 %** |

With the six dead checks (157 mutants nobody can reach) the score would be 68.6 %, and 80 % could not be reached. Daniel decided on 20 Dec 2026 to leave them out of L4, by line range in `.claude/refactoring/plans/3-property-form.json`. They were the per-field `validate` functions of Брой стаи, Спални, Бани, Етаж, Общо етажи and Година на строителство.

What is left over in L4:

- **Crash on load (13):** an empty list in `z.union([])` throws while the file loads, so no test runs, and Stryker calls that "survived".
- **No difference anyone can see:** `price_bgn`, `latitude` and `longitude` are left out of the request either way; the fake reads JSON whatever the content type says; the English message of a Zod union.
- **Only looks (3):** the highlight while a file is dragged over the drop area.
- **Not reachable here (6):** a picture that loads, defaults that are always given, the message for an error that isn't an `Error`.

## Decisions during the refactoring

- **PH1, the six dead checks are deleted here instead of in PR1.** PH1 and PH3 mutate the whole form, so the dead checks would count again, and leaving them out was agreed for L4 only. Deleting them changes nothing for an admin: they never ran.
- **PH2, the request for new photos no longer repeats `property_id`.** The route always took the id from the address.
- **PH3, one known race is kept.** A new photo removed while others are being made smaller comes back. A `quirk:` test in `useGalleryDraft.test.ts` pins it until LX4.
- **PH5, `PublicPages`, the responses and the id check are in `listings/shared/`**, because property needs the same ones.
- **PH6, the answer to new photos lists six columns** instead of all of them. Nothing reads it.

- **PR1, no `validateLayoutValue` and no `draftToBody` yet.** The first would be unused until LX1 makes the range messages appear. The second would do nothing: `JSON.stringify` turns an emptied number (NaN) into null, and a gateway test pins that.
- **PR3, the two messages for a refusal without text are in the HTTP gateway**, not in the caller.
- **PR5, the answers of `POST` and `PUT` hold only the property's `id`.** The form is their only reader and uses nothing else.

## Behaviour fixes

The outline and the quirk lists below describe the form before these fixes.

- **LX1, one rule set (quirks 1 to 5, 8 and 17, new quirks 1 and 2).** The form and the API check a property with the same schema. Price, category and neighborhood are required, with a message under the field. A basement (-1 to -5) can be saved. The last year is the current one. The range messages appear, for a plot too. Every message is in Bulgarian. What the server finds wrong shows under its field. **A stored listing without a price needs one before it can be saved again.**

- **LX2, a stored 0 stays (quirk 6).** Floor 0 is the ground floor, and is shown and saved as 0.

- **LX3, no half-saved listings (quirks 11 and 12).** When the photos of a new property fail, the property is deleted again, so a second try adds it once. If that fails too, the message says that the property is in the list without photos. On edit, photos that could not be removed or stored are reported, and saving again finishes the work. Files that were uploaded before such a failure can stay in Storage; nothing refers to them.

- **LX4, photo housekeeping (quirks 13 and 14).** Removing a photo works only for photos of that property, and deletes the file too. New photos come after the last kept one. When the main photo is removed, the first of the others takes its place. A new photo removed while others are being made smaller stays removed.

- **LX5, a plot is known by its slug (quirk 9).** The category with the slug `parcel` is a plot, whatever its name. That is the slug `src/lib/seo/landing.ts` uses for it.

- **LX6, feature groups from the catalogue (quirk 10).** The form shows the five groups of the Характеристики screen, in the same order and with the same names.

- **LX7, smaller fixes (quirks 15 and 16).** Photos are compressed once, when they are picked. After a save a message says so, and the button shows its own text again. It stays disabled until the list has loaded, because a second click would add the listing twice. Colours are the design tokens.

## What the plan got wrong

**The range messages of the six layout fields never appear.** "Брой стаи трябва да е между 1 и 20" and the five like it are in per-field `validate` functions. React Hook Form doesn't run those when the form has a schema (`resolver`), and this form has one. So today:

- A number out of range is stopped only by the browser, through the inputs' `min` and `max`. Our form shows nothing.
- The plot exemption doesn't reach that far: a plot with floor 101 can't be saved either.
- Choosing a plot only hides the messages about decimals, which do come from the schema.

The suites pin this as it is.

## Outline

Shared helpers are in `src/test/property-form.tsx`. Categories: Апартамент, Парцел, Парцели, Къща. Features come in an order that splits their groups.

**create** (`PropertyForm.create.characterisation.test.tsx`)

- the empty form: sections; empty fields with examples; sale, no category, neighborhood, feature or message; the offered categories and neighborhoods; the button name, own and given
- text and price rules: required title, description and address; minimum and maximum lengths on both sides; price under 1 euro; two decimals; quirk: negative area in English
- rooms, floors and year: what the browser allows, on both sides of every limit; quirks: out of range without a message, 2026 refused, decimals refused in English
- plots: the hint for both names and gone for another category; messages removed and brought back; quirks: out of range still stops a plot, decimals refused for a plot, only the Bulgarian name counts
- saving: every field, feature and photo; empty fields as nothing; a feature clicked twice; no photo; the saving state; quirks: the photo message stays until the next save, the button stays on "Запазване..."
- failures: the server's message and a second try; the form's own message; quirks: English message without a connection, empty price accepted, no category or neighborhood, basement floor, failed photos leave a property behind and saving again adds a second one (upload and records)

**edit** (`PropertyForm.edit.characterisation.test.tsx`)

- opening: every stored value; missing values; no feature list; a plot
- saving the property: no changes; changed fields; features; a stored 0 without a field stays; the server's message and a second try; the form's own message; the saving state; quirk: a stored 0 in a field becomes nothing
- saving the photos: new after kept; the first new one is the main photo when all are removed; no photo left; a failed upload; quirks: the file stays in Storage, no main photo left and a shared position, failed removal and failed records look like success

**photos** (`PropertyForm.photos.characterisation.test.tsx`)

- picking: texts and limits; accepted types; the file chooser; order, main photo and counter; dropped photos; removing; hover text
- limits: wrong type; accepted types; 5 MB on both sides; 10 photos; how many still fit; the message goes with a removal; photos over 300 KB; photos dropped meanwhile
- stored photos: apart from the new ones; the main photo when none is left
- features: quirk: group order and the raw `buildingType` heading; no groups without features

### Plan quirks and their tests

| Plan | Test |
| --- | --- |
| 1. Empty price accepted | create, failures |
| 2. No category or neighborhood | create, failures |
| 3. Basement floor | create, failures |
| 4. Last year is 2025 | create, rooms, floors and year |
| 5. 20 characters here, 10 on the server | create, text rules (the form's side) |
| 6. A stored 0 is lost | edit, saving the property |
| 7. No field for status and coordinates | create (stores `available`), edit (a save without changes keeps them) |
| 8. Decimals refused in English | create, rooms and plots |
| 9. Plot by Bulgarian name | create, plots |
| 10. Feature group order and raw key | photos, features |
| 11. Half-saved property, then a second one | create, failures (twice) |
| 12. Ignored photo failures on edit | edit, saving the photos (twice) |
| 13. Shared position, no main photo | edit, saving the photos |
| 14. File stays in Storage | edit, saving the photos |
| 15. Compressed twice | not visible on the screen; the second pass skips files under 300 KB |
| 16. Button stays on "Запазване..." | create, saving |
| 17. Server details never shown | create, failures (2 and 3: only "Невалидни данни") |

### New quirks, not in the plan

1. The range messages never appear, and the browser's limits also stop plots (see above).
2. A negative area is refused in English ("Too small: expected number to be >=0").
3. "Моля, добавете поне една снимка" stays after a photo is added, until the next save.
4. Without a connection the red box shows the browser's English text ("Failed to fetch" in Chrome).
5. A stored 0 in `price_bgn`, `latitude` or `longitude` stays: those have no field, so nothing is sent for them. Quirk 6 of the plan holds only for values with a field.

### Not covered

- 401 and 403: admin sign-in is a manual check.
- Real compression and real picture previews: jsdom can't load images. `src/test/setup.ts` reports an error for them, like a browser does for a broken file.
- How the drop area looks while a file is dragged over it: only a CSS class changes.
- The create and edit pages around the form (loading, "Имотът не е намерен").

## Production changes

Accessible names only. Classes, texts and behaviour are unchanged.

- Operation type: `role="radiogroup"`, named by its label text
- Feature groups: `role="group"`, named by their heading
- Photo message, photo picker message and save error: `role="alert"`
- File input: `aria-label="Снимки"`; remove buttons: `aria-label="Изтрий снимка {n}"` and `aria-label="Изтрий {file name}"` (titles stay)

Visual check for Daniel: the create and edit pages look the same as before.
