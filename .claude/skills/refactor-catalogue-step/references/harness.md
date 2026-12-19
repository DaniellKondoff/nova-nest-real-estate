# Refactoring harness

The harness makes the plan's stage order and architecture rules hard to break by accident. It has three parts:

| Part | File | Job |
| --- | --- | --- |
| Step table | `.claude/refactoring/steps.json` | Order of the 35 steps, their kind, M and DB flags, which files each may change, what Stryker mutates |
| Tracker | `.claude/refactoring/harness.mjs` (+ `lib.mjs`) | `status`, `start`, `gate`, `finish`; records progress in `.claude/refactoring/progress.json` |
| Hooks | `.claude/hooks/refactor-guard.mjs`, wired in `.claude/settings.json` | Block what breaks the rules before it happens |

Plain Node, no dependencies. Works in Git Bash on Windows and on Linux.

## Commands

```bash
node .claude/refactoring/harness.mjs status             # plan progress, the active step, its gate, the files it may change
node .claude/refactoring/harness.mjs start F9           # start the next step
node .claude/refactoring/harness.mjs start C1..C4       # characterisation steps of one context may run as one range
node .claude/refactoring/harness.mjs gate               # tests + type-check + lint (+ Stryker on M steps), recorded
node .claude/refactoring/harness.mjs gate --checks      # only tests + type-check + lint
node .claude/refactoring/harness.mjs gate --mutation    # only Stryker
node .claude/refactoring/harness.mjs finish             # close the step once the gate passed on the current changes
```

Daniel only (refused inside Claude Code, and the Bash hook blocks them):

```bash
node .claude/refactoring/harness.mjs record F9 --db-checked                 # after the manual Supabase check of a DB step
node .claude/refactoring/harness.mjs record F9 --done [--score 85] [--note "…"]   # mark work done outside the harness
node .claude/refactoring/harness.mjs abort                                  # drop the active step, files stay as they are
```

Check the hooks on a machine with `node .claude/refactoring/selftest.mjs`: it feeds 65 tool calls to the hook (bad imports, out-of-step edits, git and shell writes, early stops) with throwaway progress files and expects each to be allowed or blocked.

## What `start` checks

1. No other step is active.
2. The step is the next one in plan order; nothing is skipped. Ranges only within one characterisation group (C1..C4, N1..N4).
3. Every earlier **DB** step has Daniel's `--db-checked`.
4. A refactoring step of a context needs that context's mutation baseline (F1, C4, N4) done with a score of at least 80 %.
5. The working tree is clean (`.claude/settings.local.json` aside): the previous step is committed.

## What `gate` checks

- `npm test`, `npm run type-check`, `npm run lint` (in parallel).
- Refactor steps: no characterisation test (`src/components/admin/__tests__/*.characterisation.test.tsx`) or fake (`src/test/fakes/**`) changed.
- **M** steps: Stryker with `--mutate` set to the step's list (baselines: the `<X>Manager.tsx`; close steps and W2: the context folders) or, for the others, every non-test source file the step changed except the API routes. Pass = score **without** timeouts ≥ 80 %. Survivors are listed.
- Results are tied to a fingerprint of the working tree. Any change afterwards makes them stale, and `finish` refuses stale results.

## What the hooks block

**Edits (Write, Edit, MultiEdit)**, anywhere under `src/`:
- the six dependency rules of `src/modules/catalogue` (layers, contexts, `index.ts`/`server.ts` entry points)
- auth checks (`auth.getUser`, `admin_profiles`) in module code; `select("*")` or bare `.select()`; `any`; `server.ts` without `import "server-only"`
- a catalogue route handler that loses its inline admin auth
- in characterisation suites: `vi.mock`/`vi.spyOn`/`vi.stubGlobal`, replacing `fetch`, test ids, `querySelector`, class or style assertions, skipped or focused tests, imports from `src/modules`
- new `// Stryker disable` comments and `eslint-disable` of the boundary rules

**Edits in the refactor scope** (`src/modules/catalogue/**`, the three managers, their routes, suites, fakes, reports, `src/app/admin/settings/**`):
- with no active step
- to a file the active step may not change (`harness status` lists them)

**Always**: edits to the harness files, `progress.json`, `stryker.config.json`, `stryker/**` and the boundary part of `eslint.config.mjs`.

**Shell (Bash)**:
- `harness record` / `abort`, and shell writes to the protected files
- while a step is active: git commands that change the repo (commit, add, stash, checkout, reset, restore, push, pull …), installing or upgrading packages, Stryker threshold or ignorer overrides, shell writes into `src/` (sed -i, redirects, tee, writeFileSync …), moving or deleting refactor files outside the step

**Stop**: with an active step whose gate hasn't passed on the current changes, the first stop is turned back with a reminder to run the gate and finish. A final message that starts with `BLOCKED:` always gets through.

**Session start**: names the active step.

## Limits

- The hooks guard Claude Code running in this checkout (CLI, IDE, desktop app, Remote Control). Edits made by other tools (an editor, a cloud thread writing through folder access) bypass them; the `start` and `gate` checks and `npm run lint` still catch most of it.
- The shell checks are pattern-based guardrails, not a sandbox.
- `NOVA_REFACTOR_HARNESS=off` in the environment Claude Code starts in switches every hook off, for work that has nothing to do with the plan.
