---
name: refactor-listings-step
description: Do one refactoring step of the PropertyForm plan (docs/3-property-form-refactoring-plan.md) - PH1-PH7, PR1-PR6, E1-E6, LW1-LW2, or a behaviour fix LX1-LX7 - or of the admin properties page plan (docs/4-admin-properties-refactoring-plan.md) - I5, I6, IN1-IN10, IW1-IW2, or a fix IX1-IX7 - inside the src/modules/listings layer rules and through the harness gate (tests, type-check, lint, Stryker ≥ 80 % on M steps). Use for "do PH3", "run PR5", "fix LX2", "do IN4". The characterisation steps L1-L4 and I1-I4 use write-characterisation-tests instead.
---

# Refactor one listings step

Same step loop, gate, test rules, blockers and "never" list as [refactor-catalogue-step](../refactor-catalogue-step/SKILL.md). Read that first. This file holds only what is different for `src/modules/listings`.

- **Plan**: `docs/3-property-form-refactoring-plan.md`. Steps and allowed files: `.claude/refactoring/plans/3-property-form.json`, progress next to it. One step is active per working tree, whichever plan it is from.
- **Contexts**: `photos`, `property` and `editor`, plus `shared` (only `ListingError`). Property and photos never import each other. The editor is downstream of both: its `application/` uses their `domain/` and `application/`, everything else only their `index.ts`. Tests may combine layers and contexts.
- **Pure layers**: `domain/` and `application/` know no React, Next, Supabase, Zod or React Hook Form.
- **Catalogue**: listings may use a catalogue context only from `adapters/` or `ui/`, through its `index.ts`. The catalogue never imports listings.
- **Fixed points**: the three `PropertyForm.*.characterisation.test.tsx` suites, `src/test/property-form.tsx` and the two `src/test/fakes/properties-*.ts` files. Only a `fix` step (LX) may change them, by flipping the `quirk:` tests it is about.
- **Routes**: `POST /api/admin/properties`, `PUT /api/admin/properties/[id]`, `POST` and `DELETE /api/admin/properties/[id]/images` keep their inline auth and delegate to `makePropertyService` / `makePhotoService`. `DELETE /api/admin/properties/[id]` is not part of this plan.
- **Database checks** of PH6, PR5, LX1, LX3 and LX4 don't block the next step; all of them are due before LW3 (`dbChecksBefore`).
- **Report**: `docs/characterisation/PropertyForm.md`.

## Plan 4: the inventory context

Plan 4 (`docs/4-admin-properties-refactoring-plan.md`, steps in `.claude/refactoring/plans/4-admin-properties.json`) works on the same module. Everything above holds, plus:

- **Context**: `inventory`, the admin's list of properties and their removal. It is downstream of property and photos, like the editor, and never imports the editor. Property and photos never import it.
- **Server composition**: only `inventory/adapters/next/` may import `property/server.ts` and `photos/server.ts`.
- **`adapters/browser/`** reads with the browser Supabase client, so `ui/` may use it. Nothing in it is server only.
- **Fixed points**: the two `PropertiesPage.*.characterisation.test.tsx` suites, `src/test/properties-page.tsx` and `src/test/fakes/admin-listings-backend.ts`. Only a fix step (IX) may change them.
- **Shared admin components** (`AdminPagination`, `DeleteConfirmModal`, `AdminToast`) stay as they are: other screens use them.
- **Database checks** of I5, IN9 and IX5 are due before IW3.
- **Report**: `docs/characterisation/PropertiesPage.md`.
