#!/usr/bin/env node
// Step tracker for docs/2-admin-managers-refactoring-plan.md (steps.json) and for every plan in plans/.
// A step id belongs to exactly one plan; one step is active per working tree, whichever plan it is from.
//
//   node .claude/refactoring/harness.mjs status            where the plan stands, what's next
//   node .claude/refactoring/harness.mjs start <id>        start the next step (or a range in one group: C1..C4)
//   node .claude/refactoring/harness.mjs gate [--checks|--mutation]   run the active step's gate and record it
//   node .claude/refactoring/harness.mjs finish            close the active step once its gate passed on the current changes
//
// Daniel only (refused when run from Claude Code):
//   record <id> --done [--score <n>] [--note "..."]        mark a step done by hand (e.g. work done before the harness)
//   record <id> --db-checked                               confirm the manual Supabase check of a DB step
//   abort                                                  drop the active step without finishing it
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import {
  HARNESS_CMD,
  PROJECT_DIR,
  SAFETY_NET,
  activeSteps,
  architectureViolations,
  changedFiles,
  fingerprint,
  git,
  isCharacterisation,
  isDone,
  loadAllPlans,
  matchesAny,
  mayChangeSafetyNet,
  nextPendingStep,
  saveProgress,
} from "./lib.mjs";

const IGNORED_WHEN_CLEAN = [".claude/settings.local.json"];
const [cmd, ...args] = process.argv.slice(2);
const now = () => new Date().toISOString();
const findStep = (list, id) => list.find((s) => s.id.toLowerCase() === String(id).toLowerCase());

// The plan this command is about: the one that owns the step id, else the one with an active step, else the first open one.
const { all: plans, active: activePlan } = loadAllPlans();
const planOf = (id) => plans.find((p) => findStep(p.steps, id));
const named = cmd === "start" || cmd === "record" ? planOf(String(args[0] ?? "").split("..")[0]) : null;
const { plan, steps, progress } = named || activePlan || plans.find((p) => nextPendingStep(p.progress, p.steps)) || plans[0];
const byId = (id) => findStep(steps, id);
const save = () => saveProgress(progress, plan);
const PROGRESS_NAME = plan.builtIn ? ".claude/refactoring/progress.json" : `.claude/refactoring/plans/${plan.name}.progress.json`;

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

function humanOnly(what) {
  if (process.env.CLAUDECODE || process.env.CLAUDE_CODE_ENTRYPOINT)
    fail(`"${what}" is for Daniel only. Ask him to run it in his own terminal: ${HARNESS_CMD} ${process.argv.slice(2).join(" ")}`);
}

const baselineOf = (ctx) => (plan.baseline ? byId(plan.baseline[ctx]) : steps.find((s) => s.context === ctx && s.kind === "baseline"));

// ---------- status ----------

const BUILT_IN_PHASES = { F: "Phase 1 Features", C: "Phase 2 Categories", N: "Phase 3 Neighborhoods", W: "Phase 4 Wrap-up", X: "After the refactor" };
const phaseOf = (p, step) =>
  p.builtIn ? (step.id.startsWith("0") ? "Phase 0" : BUILT_IN_PHASES[step.id[0]]) : p.phases?.[step.id] ?? p.phases?.[step.id.replace(/[\d.]+$/, "")] ?? "";

function status() {
  plans.forEach((p, i) => {
    if (i) console.log("");
    planStatus(p);
  });
}

function planStatus({ plan, steps, progress }) {
  const active = activeSteps(progress, steps);
  const next = nextPendingStep(progress, steps);
  const pendingDb = steps.filter((s) => s.db && isDone(progress, s.id) && !progress.steps[s.id]?.dbChecked);
  const lines = [];
  let phase = "";
  for (const s of steps) {
    const ph = phaseOf(plan, s);
    if (ph !== phase) lines.push(`\n${(phase = ph)}`);
    const rec = progress.steps[s.id];
    const mark = active.includes(s) ? "▶" : rec?.status === "done" ? "✓" : "·";
    const flags = [s.mutation && "M", s.db && "DB"].filter(Boolean).join(" ");
    let note = "";
    if (rec?.status === "done") {
      if (rec.score != null) note += ` score ${rec.score}%`;
      if (rec.legacy) note += " (before the harness)";
      if (s.db && !rec.dbChecked) note += " — waiting for Daniel's DB check";
    }
    lines.push(`  ${mark} ${s.id.padEnd(4)} ${s.title}${flags ? ` [${flags}]` : ""}${note}`);
  }
  console.log(`Plan: ${plan.builtIn ? "docs/2-admin-managers-refactoring-plan.md" : plan.plan}${lines.join("\n")}\n`);
  if (active.length) {
    const g = progress.active.gate || {};
    const fp = fingerprint();
    const st = (part) => (!g[part] ? "not run" : g[part].fingerprint !== fp ? "stale (files changed since)" : g[part].ok ? "passed" : "FAILED");
    console.log(`Active: ${progress.active.ids.join(", ")} since ${progress.active.startedAt}`);
    console.log(`Gate: checks ${st("checks")}${needsMutation(active) ? `, mutation ${st("mutation")}` : ""}`);
    console.log(`Edits allowed now: ${allowedGlobs(active).join(", ") || "(no files in the refactor scope)"}`);
  } else if (next) {
    console.log(`No active step. Next: ${next.id} ${next.title} → ${HARNESS_CMD} start ${next.id}`);
  } else console.log("All steps are done.");
  if (pendingDb.length) console.log(`Waiting for Daniel's manual DB check: ${pendingDb.map((s) => s.id).join(", ")} (he runs: ${HARNESS_CMD} record <id> --db-checked)`);
}

const allowedGlobs = (active) => [...new Set(active.flatMap((s) => s.editGlobs))];
const needsMutation = (active) => active.some((s) => s.mutation);

// ---------- start ----------

function start(spec) {
  if (!spec) fail(`Which step? Next is ${nextPendingStep(progress, steps)?.id}.`);
  if (activePlan) fail(`Step ${activePlan.progress.active.ids.join(", ")} is still active. Finish it (${HARNESS_CMD} finish) or ask Daniel to abort it.`);

  const [fromId, toId] = spec.split("..");
  const from = byId(fromId);
  const to = toId ? byId(toId) : from;
  if (!from || !to) fail(`Unknown step "${spec}". Steps are listed by ${HARNESS_CMD} status.`);
  const range = steps.slice(from.index, to.index + 1);
  if (!range.length) fail(`"${spec}" is not a forward range.`);
  if (range.length > 1 && (!from.group || range.some((s) => s.group !== from.group)))
    fail(`Only the characterisation steps of one context run as a range (C1..C4, N1..N4). Everything else is one step at a time.`);

  // Plan order: every earlier step is done.
  const next = nextPendingStep(progress, steps);
  if (!next) fail("All steps are done.");
  if (next.id !== from.id) fail(`Steps run in plan order. The next step is ${next.id} (${next.title}), not ${from.id}.`);

  // DB steps need Daniel's manual check before anything after them starts.
  // (A plan may collect those checks and ask for all of them before one later step: "dbChecksBefore".)
  const checksDue = !plan.dbChecksBefore || from.index >= byId(plan.dbChecksBefore).index;
  const unchecked = checksDue ? steps.filter((s) => s.db && s.index < from.index && !progress.steps[s.id]?.dbChecked) : [];
  if (unchecked.length)
    fail(`${unchecked.map((s) => s.id).join(", ")} still needs Daniel's manual check against Supabase. He confirms it with: ${HARNESS_CMD} record ${unchecked[0].id} --db-checked`);

  // Refactoring a context needs its characterisation gate: the baseline passed at ≥ 80 %.
  for (const s of range) {
    // (A plan with its own baseline table may also touch a context another plan on the same module built.)
    const gated = plan.baseline ? s.context in plan.baseline : plan.contexts.includes(s.context);
    if (isCharacterisation(s) || !gated) continue;
    const base = baselineOf(s.context);
    const rec = progress.steps[base.id];
    if (!rec || rec.status !== "done") fail(`${s.id} refactors ${s.context}, but its characterisation gate ${base.id} isn't done.`);
    if (rec.score != null ? !(rec.score >= 80) : !rec.legacy) fail(`${s.id} refactors ${s.context}, but ${base.id} recorded a mutation score of ${rec.score}% (needs ≥ 80 %).`);
  }

  // The previous step is committed: nothing uncommitted in the tree.
  const dirty = changedFiles().filter((f) => !IGNORED_WHEN_CLEAN.includes(f.path));
  if (dirty.length)
    fail(
      `The working tree has uncommitted changes, so the previous step isn't committed yet. Daniel reviews and commits each step before the next one starts:\n` +
        dirty.slice(0, 15).map((f) => `    ${f.code} ${f.path}`).join("\n") +
        (dirty.length > 15 ? `\n    … and ${dirty.length - 15} more` : ""),
    );

  progress.active = { ids: range.map((s) => s.id), startedAt: now(), head: git(["rev-parse", "--short", "HEAD"]).trim(), gate: {} };
  save();
  console.log(`▶ Started ${range.map((s) => `${s.id} ${s.title}`).join(", ")} on ${progress.active.head}.`);
  console.log(`  Edits allowed in the refactor scope: ${allowedGlobs(range).join(", ")}`);
  console.log(`  When done: ${HARNESS_CMD} gate, then ${HARNESS_CMD} finish.`);
}

// ---------- gate ----------

function run(command) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(command, { cwd: PROJECT_DIR, shell: true, env: { ...process.env, FORCE_COLOR: "0", CI: "1" } });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ command, code, out, seconds: Math.round((Date.now() - t0) / 1000) }));
  });
}

const tail = (s, n = 25) => s.replace(/\x1b\[[0-9;]*m/g, "").trimEnd().split("\n").slice(-n).join("\n");

async function gate(flags) {
  const active = activeSteps(progress, steps);
  if (!active.length) fail(`No active step. Start one with ${HARNESS_CMD} start <id>.`);
  const doChecks = !flags.includes("--mutation");
  const doMutation = !flags.includes("--checks") && needsMutation(active);
  const fp = fingerprint();
  progress.active.gate ||= {};

  if (doChecks) {
    const problems = [];
    // Refactor steps never touch the safety net.
    if (!active.every(mayChangeSafetyNet)) {
      const touched = changedFiles().filter((f) => matchesAny(f.path, SAFETY_NET));
      if (touched.length) problems.push(`Characterisation tests or fakes changed in a refactor step: ${touched.map((f) => f.path).join(", ")}`);
    }
    if (!plan.builtIn) problems.push(...changeProblems(active));
    console.log("Running npm test, type-check and lint …");
    const results = await Promise.all(["npm test", "npm run type-check", "npm run lint"].map(run));
    for (const r of results) {
      const ok = r.code === 0;
      console.log(`${ok ? "✓" : "✗"} ${r.command} (${r.seconds}s)`);
      if (r.command === "npm test") {
        const clean = r.out.replace(/\x1b\[[0-9;]*m/g, "");
        const summary = clean.match(/Tests?\s+\d+[^\n]*passed[^\n]*/i)?.[0] || clean.match(/Tests?\s+[^\n]*failed[^\n]*/i)?.[0];
        if (summary) console.log(`  ${summary.trim()}`);
      }
      if (!ok) {
        problems.push(`${r.command} failed`);
        console.log(tail(r.out));
      }
    }
    progress.active.gate.checks = { ok: !problems.length, fingerprint: fp, at: now(), problems };
    if (problems.length) console.log(`✗ Checks failed:\n  - ${problems.join("\n  - ")}`);
  }

  if (doMutation) {
    const targets = mutateTargets(active);
    if (!targets.length) {
      console.log("Mutation: no mutable source files changed in this step, nothing to run.");
      progress.active.gate.mutation = { ok: true, fingerprint: fp, at: now(), files: [], score: null, note: "no source changes" };
    } else {
      const report = path.join(PROJECT_DIR, "reports", "mutation", "mutation.json");
      rmSync(report, { force: true });
      const command = `npm run test:mutation -- --mutate "${targets.join(",")}" --reporters clear-text,progress,html,json`;
      console.log(`Running Stryker on ${targets.join(", ")} … (run nothing else meanwhile: timeouts count as caught)`);
      const r = await run(command);
      const score = existsSync(report) ? mutationScore(JSON.parse(readFileSync(report, "utf8"))) : null;
      if (!score) {
        console.log(tail(r.out, 40));
        progress.active.gate.mutation = { ok: false, fingerprint: fp, at: now(), files: targets, score: null, note: "Stryker produced no report" };
      } else {
        const ok = score.total === 0 || score.withoutTimeouts >= 80;
        console.log(`${ok ? "✓" : "✗"} Mutation score ${score.withoutTimeouts}% without timeouts, ${score.withTimeouts}% with (${score.killed} killed, ${score.timeout} timed out, ${score.survived} survived, ${score.noCoverage} no coverage) in ${r.seconds}s`);
        for (const [file, s] of Object.entries(score.perFile)) console.log(`  ${s.withoutTimeouts}%  ${file}`);
        if (ok && score.withoutTimeouts < 81 && score.total) console.log("  Thin margin (under 1 point above the gate): say so in the report.");
        if (!ok && score.withTimeouts >= 80) console.log("  It only passes when timeouts count as caught, so the gate is not met. Re-run with nothing else running.");
        if (score.survivors.length) console.log(`  Survivors:\n${score.survivors.slice(0, 40).map((m) => `    ${m}`).join("\n")}`);
        progress.active.gate.mutation = { ok, fingerprint: fp, at: now(), files: targets, score: score.withoutTimeouts, scoreWithTimeouts: score.withTimeouts, survived: score.survived + score.noCoverage };
      }
    }
  }

  // Record against the fingerprint taken before the run (a change during the run makes it stale).
  save();
  const g = progress.active.gate;
  const passed = (!doChecks || g.checks?.ok) && (!doMutation || g.mutation?.ok);
  console.log(passed ? `\nGate passed for ${progress.active.ids.join(", ")}.${pendingParts(active).length ? ` Still to run: ${pendingParts(active).join(", ")}.` : ` Next: ${HARNESS_CMD} finish`}` : "\nGate not passed. Fix the cause and run the gate again.");
  process.exit(passed ? 0 : 1);
}

/** The edit hook's rules once more on what changed, for work done where the hook doesn't look (another worktree, the shell). */
function changeProblems(active) {
  const allowed = allowedGlobs(active);
  return changedFiles().flatMap(({ path: rel }) => {
    const found = matchesAny(rel, plan.scope) && !matchesAny(rel, allowed) ? [`${rel} is outside step ${active.map((s) => s.id).join(", ")}`] : [];
    const abs = path.join(PROJECT_DIR, rel);
    if (!rel.startsWith("src/") || !existsSync(abs)) return found;
    let before = "";
    try {
      before = git(["show", `HEAD:${rel}`]);
    } catch {
      /* new file */
    }
    return [...found, ...architectureViolations(rel, readFileSync(abs, "utf8"), before).map((problem) => `${rel}: ${problem}`)];
  });
}

function pendingParts(active) {
  const fp = fingerprint();
  const g = progress.active.gate || {};
  const parts = ["checks", ...(needsMutation(active) ? ["mutation"] : [])];
  return parts.filter((p) => !(g[p]?.ok && g[p].fingerprint === fp));
}

/** Files to mutate: the step's own list, else every non-test source file it changed (routes need Supabase, so they're left out). */
function mutateTargets(active) {
  const fixed = active.flatMap((s) => (s.mutation && s.mutateGlobs) || []);
  if (fixed.length) return [...new Set(fixed), "!**/__tests__/**", "!**/*.test.ts", "!**/*.test.tsx"];
  return changedFiles()
    .filter((f) => !f.code.includes("D"))
    .map((f) => f.path)
    .filter((p) => /^src\/.*\.tsx?$/.test(p) && !/(__tests__\/|\.test\.tsx?$|\.d\.ts$|^src\/test\/|^src\/app\/api\/)/.test(p));
}

function mutationScore(report) {
  const counts = { Killed: 0, Timeout: 0, Survived: 0, NoCoverage: 0 };
  const perFile = {};
  const survivors = [];
  for (const [file, data] of Object.entries(report.files || {})) {
    const c = { Killed: 0, Timeout: 0, Survived: 0, NoCoverage: 0 };
    for (const m of data.mutants || []) {
      if (!(m.status in c)) continue;
      c[m.status]++;
      counts[m.status]++;
      if (m.status === "Survived" || m.status === "NoCoverage")
        survivors.push(`${m.status === "Survived" ? "survived" : "no coverage"}  ${file.replace(/\\/g, "/")}:${m.location?.start?.line} ${m.mutatorName}${m.replacement ? ` → ${String(m.replacement).slice(0, 60).replace(/\s+/g, " ")}` : ""}`);
    }
    const t = c.Killed + c.Timeout + c.Survived + c.NoCoverage;
    if (t) perFile[file.replace(/\\/g, "/")] = { withoutTimeouts: pct(c.Killed, t) };
  }
  const total = counts.Killed + counts.Timeout + counts.Survived + counts.NoCoverage;
  return {
    total,
    killed: counts.Killed,
    timeout: counts.Timeout,
    survived: counts.Survived,
    noCoverage: counts.NoCoverage,
    withoutTimeouts: total ? pct(counts.Killed, total) : 100,
    withTimeouts: total ? pct(counts.Killed + counts.Timeout, total) : 100,
    perFile,
    survivors,
  };
}
const pct = (n, d) => Math.floor((n / d) * 1000) / 10;

// ---------- finish ----------

function finish() {
  const active = activeSteps(progress, steps);
  if (!active.length) fail("No active step.");
  const missing = pendingParts(active);
  if (missing.length)
    fail(`The gate hasn't passed on the current changes (${missing.join(" and ")} missing or stale). Run ${HARNESS_CMD} gate${missing.length === 1 ? ` --${missing[0]}` : ""} first.`);
  const g = progress.active.gate;
  for (const s of active)
    progress.steps[s.id] = {
      status: "done",
      finishedAt: now(),
      base: progress.active.head,
      ...(s.mutation && s === active[active.length - 1] ? { score: g.mutation?.score ?? null, mutated: g.mutation?.files } : {}),
      ...(s.db ? { dbChecked: false } : {}),
    };
  const ids = progress.active.ids;
  progress.active = null;
  save();
  const next = nextPendingStep(progress, steps);
  console.log(`✓ Finished ${ids.join(", ")}. Leave everything uncommitted for Daniel's review (including ${PROGRESS_NAME}).`);
  if (active.some((s) => s.db)) console.log(`  DB step: Daniel runs the manual Supabase check, then ${HARNESS_CMD} record ${active.find((s) => s.db).id} --db-checked.`);
  if (next) console.log(`  Next step after Daniel commits: ${next.id} ${next.title}.`);
}

// ---------- Daniel-only ----------

function record(id, flags) {
  humanOnly("record");
  const s = byId(id);
  if (!s) fail(`Unknown step ${id}.`);
  const rec = (progress.steps[s.id] ||= {});
  if (flags.includes("--done")) {
    rec.status = "done";
    rec.finishedAt = now();
    rec.legacy = true;
    const score = flags[flags.indexOf("--score") + 1];
    if (flags.includes("--score")) rec.score = Number(score);
    if (s.db) rec.dbChecked ??= false;
  }
  if (flags.includes("--note")) rec.note = flags[flags.indexOf("--note") + 1];
  if (flags.includes("--db-checked")) {
    if (!s.db) fail(`${s.id} is not a DB step.`);
    rec.dbChecked = true;
    rec.dbCheckedAt = now();
  }
  if (progress.active?.ids.includes(s.id) && rec.status === "done") progress.active = null;
  save();
  console.log(`Recorded ${s.id}: ${JSON.stringify(rec)}`);
}

function abort() {
  humanOnly("abort");
  if (!progress.active) fail("No active step.");
  console.log(`Dropped active step ${progress.active.ids.join(", ")}. Its file changes are left as they are.`);
  progress.active = null;
  save();
}

// ---------- main ----------

switch (cmd) {
  case "status":
  case undefined:
    status();
    break;
  case "start":
    start(args[0]);
    break;
  case "gate":
    await gate(args);
    break;
  case "finish":
    finish();
    break;
  case "record":
    record(args[0], args.slice(1));
    break;
  case "abort":
    abort();
    break;
  default:
    fail(`Unknown command "${cmd}". Use status, start <id>, gate, finish.`);
}
