---
name: next-refactor-step
description: Run the next step of the admin managers refactoring plan (docs/2-admin-managers-refactoring-plan.md) with the right agent - characterisation-tester for F1, C1-C4, N1-N4, catalogue-refactorer for every other step - then hand the result to Daniel for review. Use for "next step", "continue the refactoring", "/next-refactor-step", or "where is the refactoring?".
---

# Next refactoring step

This is the entry point to the refactoring harness. It decides what comes next, hands it to the agent built for it, and stops for Daniel's review. One step (or one characterisation range) per run.

## 1. Where the plan stands

Run `node .claude/refactoring/harness.mjs status` and `git status --short`.

- **A step is active**: hand it to its agent to resume (section 2).
- **No step is active and the tree is dirty**: the last step isn't committed. Tell Daniel which step is waiting for his review and commit, and stop.
- **A DB step is waiting for its check**: give Daniel the manual Supabase check list from that step's report (or the plan row) and the command he runs afterwards, `node .claude/refactoring/harness.mjs record <id> --db-checked`, and stop.
- **Asked only where things stand**: report status and stop.

## 2. Pick the agent

| Next step | Agent | Prompt |
| --- | --- | --- |
| F1, or the first of C1-C4 / N1-N4 | `characterisation-tester` | "Run <C1..C4 / N1..N4 / F1> of docs/2-admin-managers-refactoring-plan.md." The whole range by default; a single step only when Daniel asked for one |
| F2-F10, C5-C9, N5-N9, W1-W3 | `catalogue-refactorer` | "Run step <id> of docs/2-admin-managers-refactoring-plan.md." |

Give the agent only the step and anything Daniel said about it. It reads the plan, the skill and CLAUDE.md itself. If `graphify-out/graph.json` exists, add: "Use graphify before grepping."

## 3. After the agent

- **It finished**: check with `harness status` that the step is recorded as done and the tree holds its changes. Relay the report: the gate result, the files, the decisions, and Daniel's checks (visual, and for DB steps the Supabase list plus the `record … --db-checked` command). Say the step is ready for his review and commit.
- **It answered `BLOCKED:`**: put the question to Daniel as it is, with the state of the files. Don't answer it yourself and don't retry with another approach.

Never start a second step in the same run, never commit, and never run `harness record` or `abort`: those are Daniel's.
