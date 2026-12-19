---
name: refactor-catalogue-step
description: Do one refactoring step of the admin managers plan (docs/2-admin-managers-refactoring-plan.md) - F2-F10, C5-C9, N5-N9, W1-W3 - behind the characterisation safety net, inside the src/modules/catalogue layer rules, and through the harness gate (tests, type-check, lint, Stryker ≥ 80 % on M steps). Use for "do F9", "next refactoring step", "refactor the Categories domain (C5)". Characterisation steps (F1, C1-C4, N1-N4) use write-characterisation-tests instead.
---

# Refactor one catalogue step

The plan moves the three admin screens (Характеристики, Категории, Квартали) and their six `/api/admin/*` routes into `src/modules/catalogue/`, one bounded context at a time, in small steps that never change behaviour. This skill is the procedure for **one** refactoring step. The `catalogue-refactorer` agent (`.claude/agents/catalogue-refactorer.md`) loads it and runs it on its own. When a rule changes, change it here; the agent only points to this file.

A harness keeps the order. Its commands are in [references/harness.md](references/harness.md); hooks in `.claude/settings.json` enforce it, so a blocked edit or command is the harness talking, not a bug to work around.

## The step loop

| Stage | Command or action | Done when |
| --- | --- | --- |
| 1. Where are we | `node .claude/refactoring/harness.mjs status` | You know the next step and nothing is active, or you resume the active one |
| 2. Start | `node .claude/refactoring/harness.mjs start <id>` | It printed "Started". It refuses when the order, the characterisation gate, a DB check or an uncommitted previous step is in the way: that is a blocker, report it |
| 3. Read | The plan row, the sections it names, the code it touches | You can list every file you will change |
| 4. Change | Edit and Write only, inside the step's files | The step's "What changes" column is done, nothing more |
| 5. Prove | Unit tests for new pure code, contract tests from F5 on | Every new rule, message and branch has a test |
| 6. Gate | `node .claude/refactoring/harness.mjs gate` | "Gate passed" on the current changes |
| 7. Finish | `node .claude/refactoring/harness.mjs finish` | The step is recorded as done |
| 8. Report | Final message, then stop | Daniel has what he needs to review and commit |

One step per run. Never start the next one: Daniel reviews and commits each step, and `start` refuses until he has.

## 1-2. Before you start

1. Run `git status --short` and `harness status`. If a step is already active, resume it instead of starting one. If the tree is dirty and no step is active, the previous step isn't committed yet: stop and report.
2. Read `CLAUDE.md` (Tests, Admin Route Auth Pattern, API Response Envelope, Creating DB Changes, graphify) and in the plan: "Target module layout" with its dependency rules, "Rules for the executing agent", "Test strategy", "Risks" and the row of your step. For C and N steps also read the context's "Quirks to pin" and `docs/characterisation/<X>Manager.md`.
3. Look at what the earlier steps built before writing anything new: `src/modules/catalogue/shared/**` and the finished context (Features). Reuse its shapes and names; Categories and Neighborhoods follow the Features layout file for file.
4. If `graphify-out/graph.json` exists, use `graphify def/callers/importers/outline` before grepping. Run `graphify update .` after the step.

## 3-4. Making the change

**Scope**
- Do exactly the plan row's "What changes". A cleanup you notice goes into the report as a suggestion, not into the diff.
- `harness status` lists the files the step may touch. The edit hook blocks the rest. If the step truly needs a file outside its list, stop and ask Daniel; never route around the guard (shell writes into `src/` are blocked for the same reason).
- No behaviour change. Same texts, roles, labels, Tailwind classes (byte for byte), status codes, messages, order of checks and quirks. Behaviour fixes come after phase 4, one flipped `quirk:` test at a time.

**Architecture** (plan "Dependency rules", also enforced by the edit hook and by `npm run lint`)
1. `domain/` imports only its own `domain/` and `shared/domain/`: no packages, no `@/lib`.
2. `application/` imports only `domain/` and `application/`, own or shared. Ports are types.
3. `adapters/` never import `ui/`.
4. `ui/` never imports `adapters/supabase`, `adapters/next` or `server.ts`.
5. A context never imports another context; `shared/` imports no context. Extract to `shared/` only what two contexts use the same way today. If shared code would need `if (entity === …)`, the logic belongs in the context.
6. Outside the module only `<context>/index.ts` (browser) and `<context>/server.ts` (route handlers) are imported. `server.ts` starts with `import "server-only"`.

Plus:
- **Auth stays inline** in every handler of the six routes, exactly as CLAUDE.md shows. Module code may take the Supabase client for data access, never to check auth (no `auth.getUser`, no `admin_profiles` in `src/modules`).
- **No `select("*")` and no bare `.select()`** in module code: list the columns from the plan row.
- **No `any`** in `src/modules/catalogue`; use domain types or `unknown`.
- Plain types and functions. No classes unless behaviour needs them, no DI container, no event bus, no generic repository base class.
- No new dependencies, no database changes. A step that seems to need either is a blocker.
- Keep CRLF line endings where the file has them; review with `git diff --ignore-cr-at-eol`.

**Route steps** (F2, F9, C8, N8, W2). The characterisation suites talk to the MSW fake, so they can't see a route change. Also:
- compare old and new validation rules, messages, status codes and order of checks (id → auth → body → exists → slug → write), and list every difference in the report: there should be none
- run the old and new rules on the same generated inputs (missing, null, wrong type, both sides of every limit) in a throwaway script **outside the repo** (system temp folder), and expect identical results
- prepare Daniel's manual check: list, create, edit, toggle, delete, delete-in-use, duplicate slug where there is one, and a 401 without a session

## 5. Tests

- **Characterisation suites and fakes are fixed points.** Never edit them in a refactor step; the hook blocks it and the gate checks it. If one fails, your change altered behaviour: undo or rethink the change. If a suite seems wrong, stop and report.
- New pure code gets unit tests next to it in `__tests__/`, Vitest in the node environment, one behaviour per test, named in plain English. Test domain rules with their exact Bulgarian messages, read models, the reducer, use cases with the in-memory adapters, error mapping and Zod schemas built from domain rules.
- From F5 on, every gateway runs `describeGatewayContract()` against both the HTTP gateway (with MSW) and the in-memory one.
- Tests assert outcomes, not calls. No `vi.mock` of app modules; use the in-memory adapters from `shared/adapters/in-memory`.
- Budget: a unit test file under 1 s.

## 6. Gate

`harness gate` runs `npm test`, `npm run type-check` and `npm run lint` together, checks that no characterisation test or fake changed, and on **M** steps runs Stryker on the files the step changed (routes excluded, they need Supabase) or on the step's fixed list (F10, C9, N9, W2). It records the result against the current changes; any edit afterwards makes it stale.

- Run Stryker with nothing else running: timeouts count as caught. The harness gates on the score **without** timeouts, ≥ 80 %.
- Long runs: `gate --checks` and `gate --mutation` run the two parts separately.
- For every survivor the gate lists: add or tighten a unit test (missing test), or record it in `docs/characterisation/<X>Manager.md` with a one-line reason (equivalent, or real but not testable here, and which kind of test would catch it). Up to 3 rounds. Never add `// Stryker disable` comments, ignorers or threshold overrides; the hooks block them.
- A gate still red after 2 honest attempts (3 rounds for mutation) is a blocker.
- Also click through: you can't, so list the visual check (which tab, what to look at) for Daniel.

## 7-8. Finish and report

Run `harness finish`. It refuses unless the gate passed on exactly the current changes. Leave everything uncommitted, including `.claude/refactoring/progress.json`: Daniel commits the step and the record together.

Update `docs/characterisation/<X>Manager.md` when the step ran Stryker (score, survivors and reasons). Then report, in this order:
1. the step and whether it is complete
2. gate output: test count, type-check, lint, the mutation score with and without timeouts and the thin-margin note when under 81 %
3. files changed (`git status --short`) and line counts before and after where the plan asks for them
4. decisions you made alone, each with a one-line reason
5. route steps: the old/new comparison result
6. Daniel's checks: the visual click-through, and for **DB** steps the manual Supabase check list. After that check he runs `node .claude/refactoring/harness.mjs record <id> --db-checked`, otherwise the next step won't start
7. the next plan step

## Blockers

Stop and ask (as the agent: final message starting with `BLOCKED:`) when:
- `harness start` refuses
- a characterisation test fails and the cause isn't a mistake you can undo
- the step needs a file outside its list, a database change, a new dependency or an edit to a characterisation test or fake
- a gate stays red after 2 honest attempts, or the mutation score is under 80 % after 3 rounds
- a rule here, in the plan or in CLAUDE.md conflicts with what the code needs

Finish all work that doesn't depend on the answer first, and say what state the files are in.

## Never

- Commit, stash, reset, checkout, push, pull or open a pull request. Mid-step the hook blocks git writes.
- Run `harness record` or `harness abort`, or edit the harness, `progress.json`, `stryker.config.json`, `stryker/**` or the boundary rules in `eslint.config.mjs`. They are Daniel's.
- Start a second step in the same run.
- Change behaviour, "fix" a quirk, or edit a characterisation test or fake.
