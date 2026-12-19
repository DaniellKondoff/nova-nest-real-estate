---
name: write-characterisation-tests
description: Pin down what an existing screen does today with behaviour-only characterisation tests (Vitest + React Testing Library + MSW in-memory backend), then prove them with a Stryker mutation baseline of at least 80 %. Use for the characterisation and mutation-baseline steps of the admin managers refactoring plan (F1, C1-C4, N1-N4) and for any screen that needs a safety net before a refactor.
---

# Write characterisation tests

Characterisation tests describe what the code does **today**, odd parts included, so it can be refactored without changing behaviour. They are not a spec of what it should do. Every test passes on the unchanged code from the start. Their strength is proven by mutation testing, not by watching them fail first.

This skill is the procedure for working with Daniel in a session. The `characterisation-tester` agent (`.claude/agents/characterisation-tester.md`) holds the same procedure in full and runs it on its own. When a rule changes, change it in both files. The reasoning behind the rules is in [references/sources.md](references/sources.md).

## Before you start

Run `git status --short` and `node .claude/refactoring/harness.mjs status` first. If your step (or range) is already active, resume it: build on its uncommitted work, leave it as it is, and name it in the report. Never commit, stash or discard it. Otherwise start it with `harness start C1..C4` / `N1..N4` for the whole flow, `harness start <id>` for one step, or `harness start F1`. If `start` refuses (plan order, an uncommitted previous step), stop and report.

The harness and its hooks (see `.claude/skills/refactor-catalogue-step/references/harness.md`) keep the active steps to the screen's component, fake, suite and report, and refuse `vi.mock`, test ids, class assertions, skipped tests and `src/modules` imports in characterisation suites. When all stages pass, run `harness gate` (tests, type-check, lint and Stryker on the screen; the score counts **without** timeouts) and `harness finish`, and leave the changes uncommitted.

Then read:
- `CLAUDE.md`, especially the "Tests" section and the commands. If `graphify-out/graph.json` exists, follow the graphify rule.
- `docs/2-admin-managers-refactoring-plan.md`. Its "Test strategy" and "Quirks to pin before refactoring" sections, and the row for the step you are on, are part of the spec.
- The reference suite `src/components/admin/__tests__/FeaturesManager.characterisation.test.tsx` and its fake `src/test/fakes/features-backend.ts`. They define the house style.
- `stryker.config.json` and `stryker/ignore-noise.mjs`.

Ground rules:
- **Describe the code as it is.** Never fix a bug and never change behaviour. Never edit an existing characterisation test to make something pass. The one edit allowed is making it faster, with the same name and the same assertions, and the report must say so. Odd behaviour gets a test whose name starts with `quirk:`.
- **One production change is allowed:** accessible names that change nothing visually (stage 1). Anything else needs Daniel.
- **Leave everything uncommitted.** Keep the CRLF line endings on Daniel's checkout and review diffs with `git diff --ignore-cr-at-eol`. Never commit, push or open a pull request.
- Keep a running report in `docs/characterisation/<Component>.md` from the first stage on.

## Stages and plan steps

| Stage | Plan step | Output |
| --- | --- | --- |
| 0. Discover and example map | (part of C1/N1) | outline in the report |
| 1. Accessible names | C1, N1 | markup only |
| 2. In-memory backend | C2, N2 | `src/test/fakes/<resource>-backend.ts` |
| 3. Characterisation suite | C3, N3 | `<Component>.characterisation.test.tsx` |
| 4. Mutation baseline | F1, C4, N4 | score of at least 80 %, survivors documented |

The default is the whole flow: run every stage the screen still needs, in order, without stopping between them, and report at the end. Only if you were asked for a single plan step (for example "C3"), do that stage alone (stage 0 runs first if its outline isn't in the report yet), run its gate, report, and stop. F1 is stage 4 alone, because Features already has its suite.

## Stage 0. Discover and example map

- Find the component's public entry point and import path (`@/components/admin/<X>Manager`), its one caller (`src/app/admin/settings/page.tsx`) and every API route it calls. Read the real route handlers: their status codes, ordering, normalising and exact Bulgarian messages.
- Run `npm test`. If it is red before you have changed anything, stop and report.
- Check the screen can be rendered in jsdom without mocking modules. That means a client component with no Next router, cookies or Supabase auth. If it can't, stop and ask.
- List what an admin can see and do, grouped into rules, for example: loading and list, create, validation, edit, slug, activation, delete. These become the `describe` blocks.
- Under each rule write concrete examples with real Bulgarian data ("Апартаменти", "Лозенец"). Probe each one with Liz Keogh's two questions:
  - **Context:** is there another context where the same action gives a different result? Try an empty list, whitespace-only text, both sides of every limit (50/51, 100/101, ±90, ±180), 0, Cyrillic vs Latin text, a duplicate slug, a term in use, and a server error on every method.
  - **Outcome:** is there another outcome that matters? Check what the screen shows, what the backend stores, what stays unchanged, and which message appears where.
- Get the actual outcome by reading the code, not by guessing what it should be. Every surprise becomes a `quirk:` example. Every quirk listed in the plan for this screen must appear.
- Write the outline into the report: the `describe` and `it` names in order, the values each test uses, which ones are quirks, and what isn't covered and why. When you work with Daniel interactively, show him the outline and wait for his OK. The agent writes it down and carries on.

## Stage 1. Accessible names (C1, N1)

- Give every icon-only button a name, such as `aria-label="Редактирай {name_bg}"` or `aria-label="Изтрий {name_bg}"`. Link every label to its input with `htmlFor`/`id`, using the entity prefix from the plan (`category-`, `neighborhood-`). Existing `title` attributes stay.
- Change no classes, texts or structure. Gate: `npm run type-check`, `npm run lint`, `npm test`, and a visual check, which you list for Daniel because you can't do it yourself.

## Stage 2. In-memory backend (C2, N2)

Write `src/test/fakes/<resource>-backend.ts` with the same API as `features-backend.ts`:
- `install<Resource>Backend(seed, options)` registers MSW handlers through `server.use()` and keeps the rows in memory.
- It behaves like the real route handler: list order, 201 on create, partial PUT with "" turned into null, 404 for unknown ids, a 400 for a slug conflict and for a term in use with the exact messages, and the plan's normalising quirks (for example, a coordinate of 0 becomes null).
- It returns `all()`, `find(name)` and `failNext(method, status)`, plus a seed builder with defaults.
- Options cover what the routes check against other tables, for example `usedIds`.

The fake mirrors the routes. It never mirrors the component.

## Stage 3. Characterisation suite (C3, N3)

File: `src/components/admin/__tests__/<Component>.characterisation.test.tsx`. It opens with the same header comment as the reference suite, then one `describe("<Component> – <rule>")` per rule, ordered from the walking skeleton (loading and list) outwards.

Test rules:
1. Render only `<XManager />` from its stable path. Never import from `src/modules`. Tests are the fixed point of the refactor.
2. Find things by role, label and visible text only. No CSS classes, `data-testid`, DOM structure, position, component names or hooks.
3. Never mock `fetch`, hooks, Next.js or app modules, and never use `vi.mock`. The MSW fake is the only fake. `onUnhandledRequest: "error"` is on.
4. Assert outcomes, not calls: what the screen shows and what the fake stores (`backend.find("Апартаменти")?.slug`). Never assert on requests, payloads or call counts.
5. One behaviour per test, named in plain English after the behaviour ("rejects a Bulgarian name over 50 characters and accepts exactly 50"). Odd behaviour is named `quirk: ...` and says what happens, not what should happen.
6. Body order is setup, action, then a blank line, then assertion. No comments. Helpers keep bodies declarative (`renderScreen`, `openCreateForm`, `rowOf`, `listedNames`, `fillCategoryForm`). Reuse the reference suite's helper names where they fit.
7. Seed data is frozen constants built with the seed builder. Every test seeds its own backend, and nothing mutable is shared.
8. Create the user in the render helper with `userEvent.setup({ delay: null })`, a new one for each test. Without `delay: null`, every step waits about 15 ms on Windows, which made the Features suite three times slower. Wait with `findBy…` or `waitFor`, never with timers. Paste long text instead of typing it. Where jsdom can't do what a browser does, use a named helper with `fireEvent.change` and a doc comment explaining why (see `enterSortOrder`).
9. Merge or drop any two tests that pass or fail together.

The tests are **not** skipped. Each one has to pass on the unchanged code. If one fails, you described the behaviour wrongly: re-read the code and fix the test, never the code.

Gate: `npx vitest run <file>` green. The suite must stay under 5 s of test time, with no test over 400 ms. Measure with `--reporter=verbose` over 2 or 3 runs with nothing else running, because load inflates the times. Then `npm test`, `npm run type-check` and `npm run lint`, all green; these three don't depend on each other, so run them at the same time.

## Stage 4. Mutation baseline (F1, C4, N4)

Later refactoring steps marked **M** use this stage too, with every file they touched in one comma-separated `--mutate`.

- Run `npm run test:mutation -- --mutate src/components/admin/<X>Manager.tsx --reporters clear-text,progress,html,json`. The config's default `mutate` covers only `src/modules/catalogue`, so always pass `--mutate` for the screen. The `json` reporter writes `reports/mutation/mutation.json` for you to read. Stryker is pinned to 9.6.x for Node 20, so don't upgrade it. Run it on its own: on a busy machine mutants time out, and Stryker counts a timeout as caught.
- The ignorers already skip `className` attributes and `console.*` calls. Bulgarian text mutants stay in, because the tests read visible text. Don't add new ignorers or `// Stryker disable` comments.
- Handle each surviving or no-coverage mutant one of three ways:
  - **Missing test:** add or tighten a behaviour test under the same rules as stage 3. Never assert on internals just to kill a mutant. If the gap is in a unit or contract test, fix it there.
  - **Equivalent:** no difference a user or the backend could observe (for example, a mutated default that is overwritten before it is used, a comparator that returns 0 or 1 for ties and gives the same order, or an error text that only goes to the console). Record it in the report with a one-line reason.
  - **Real but not testable here:** for example, timing, or something jsdom can't do. Record it with the reason and say which kind of test would catch it.
- Re-run after each batch, for up to 3 rounds. The gate is the config's `break: 80`. The score counts every mutant that isn't ignored, so an equivalent survivor still counts against it. If the score is under 80 % after 3 rounds, stop and report the remaining survivors. For several files, the gate is the combined score; report the score per file as well.
- Report the score with and without timed-out mutants. If it only passes with them, the gate is not met. Say so when the margin is thin (under 1 point).
- Repeat the stage 3 gate after every round, including the time budget.

## When the real API routes are touched

The suite talks to the MSW fake, so it can't notice a change in the real routes. Characterisation alone never touches them, but a refactoring step that does must also:
- compare the old and new validation rules, messages, status codes and order of checks, and list every difference
- run the old and new rules against the same generated inputs (missing, null, wrong type, both sides of every limit) in a throwaway script outside the repo, and expect identical results. The same works for any pure logic that moves, such as a sort.

## Report and hand-off

`docs/characterisation/<Component>.md` holds:
- the outline, with quirks marked, each plan quirk mapped to its test, and newly found quirks listed separately
- the production changes (accessible names only), and the visual checks Daniel should make
- the mutation score per round, the final score (with and without timeouts), and every survivor left, with its category and reason
- the runtime: total suite time and the slowest test, before and after if a suite already existed
- the decisions you made yourself, and what Daniel should look at first
- a manual check list for Daniel on his real database: which tab, which actions, and what he should see

End with a short summary: tests added, score, runtime, new quirks, the files changed (`git status --short`), the manual checks, and the next plan step. Don't commit, and don't run `harness record` or `abort`: those are Daniel's.

## Anti-patterns to refuse

- "Fixing" odd behaviour instead of pinning it as a `quirk:`.
- Tests written from the component's structure (one per handler or branch) instead of from what the admin sees and does.
- Mocking `fetch`, hooks or modules, or a fake that copies the component instead of the routes.
- Asserting CSS classes, test ids, requests or internal state, including doing it to kill a mutant.
- Skipped tests, or tests that only pass after changing production code beyond accessible names.
- Hiding survivors with ignore comments, or lowering the threshold.
