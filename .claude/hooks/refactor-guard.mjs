#!/usr/bin/env node
// Claude Code hooks for the refactoring plans (docs/2-admin-managers-refactoring-plan.md and .claude/refactoring/plans/).
// Modes (first argument):
//   edit     PreToolUse  Write|Edit|MultiEdit|NotebookEdit  architecture rules + one-step-at-a-time edit scope
//   bash     PreToolUse  Bash                               no git writes or installs mid-step, no shell edits around the guard
//   stop     Stop / SubagentStop                            don't stop with an active step whose gate hasn't passed
//   session  SessionStart                                   remind Claude of the active step
// Switch everything off with NOVA_REFACTOR_HARNESS=off. A crash here never blocks Claude (exit 0, message on stderr).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ALL_SCOPES,
  HARNESS_CMD,
  PROJECT_DIR,
  PROTECTED,
  architectureViolations,
  boundaryLintChanged,
  fingerprint,
  harnessDisabled,
  loadAllPlans,
  matchesAny,
  nextPendingStep,
  toRel,
} from "../refactoring/lib.mjs";

const mode = process.argv[2];

/** The steps in progress, of whichever plan, with their plan's progress. */
function activeWork() {
  const { active } = loadAllPlans();
  return active ? { active: active.active, progress: active.progress, plan: active.plan } : { active: [], progress: null, plan: null };
}

function readInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function deny(reasons) {
  const list = Array.isArray(reasons) ? reasons : [reasons];
  const reason = `Refactoring harness blocked this:\n- ${list.join("\n- ")}`;
  process.stdout.write(
    JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }),
  );
  process.exit(0);
}

const lf = (s) => (s ?? "").replace(/\r\n/g, "\n");

/** The file's content after the edit, as far as we can tell (LF line endings). */
function contentAfter(toolName, input, before) {
  if (toolName === "Write") return lf(input.content);
  if (toolName === "Edit") return applyEdit(before, input);
  if (toolName === "MultiEdit") return (input.edits || []).reduce((acc, e) => applyEdit(acc, e), before);
  return null;
}
function applyEdit(text, { old_string, new_string, replace_all }) {
  const o = lf(old_string);
  const n = lf(new_string);
  if (!o) return text + n;
  return replace_all ? text.split(o).join(n) : text.replace(o, () => n);
}

function editHook(input) {
  const toolName = input.tool_name;
  const ti = input.tool_input || {};
  const filePath = ti.file_path || ti.notebook_path;
  const rel = toRel(filePath);
  if (!rel) return;

  if (matchesAny(rel, PROTECTED))
    deny(`${rel} belongs to the refactoring harness or the mutation gate. Only Daniel changes it, by hand (thresholds, ignorers and step records can't be edited by Claude).`);

  const abs = path.join(PROJECT_DIR, rel);
  const before = existsSync(abs) ? lf(readFileSync(abs, "utf8")) : "";
  const after = contentAfter(toolName, ti, before);

  if (rel === "eslint.config.mjs" && after !== null && boundaryLintChanged(before, after))
    deny("eslint.config.mjs: the module boundary rules (catalogue zones, banned imports) are fixed by phase 0. Only Daniel changes them.");

  const problems = after !== null ? architectureViolations(rel, after, before) : [];

  let scopeProblem = null;
  if (matchesAny(rel, ALL_SCOPES)) {
    const { active } = activeWork();
    if (!active.length) {
      // Two plans may own the file (3 and 4 share a module): name the newest one that still has steps to do.
      const next = loadAllPlans()
        .all.filter(({ plan }) => matchesAny(rel, plan.scope))
        .map((owner) => nextPendingStep(owner.progress, owner.steps))
        .filter(Boolean)
        .at(-1);
      scopeProblem = `${rel} is part of the refactoring plan and no step is active. Start the next step first: ${HARNESS_CMD} start ${next?.id ?? "<id>"} (it checks plan order, the characterisation gate and that Daniel committed the previous step).`;
    } else {
      const allowed = [...new Set(active.flatMap((s) => s.editGlobs))];
      if (!matchesAny(rel, allowed)) {
        const ids = active.map((s) => s.id).join(", ");
        scopeProblem = `${rel} is outside step ${ids}. That step may change only: ${allowed.join(", ") || "nothing in the refactor scope"}.` +
          (/characterisation\.test\.tsx$|src\/test\/fakes\//.test(rel)
            ? " Characterisation tests and fakes are the fixed point of the refactor: if a step seems to need a change there, stop and report it to Daniel."
            : " Work on one step at a time; if this step really needs the file, stop and ask Daniel.");
      }
    }
  }
  if (scopeProblem) problems.unshift(scopeProblem);
  if (problems.length) deny(problems);
}

const GIT_WRITE = /\bgit\s+(?:-[cC]\s+\S+\s+)*(commit|push|stash|pull|fetch|reset|checkout|switch|restore|clean|rebase|merge|cherry-pick|revert|am|apply|rm|mv|add|tag|branch\s+-[dDmM])\b/;
const CONTENT_WRITERS = String.raw`(?:\bsed\s+(?:-[a-zA-Z]+\s+)*-[a-zA-Z]*i|\bperl\s+-[a-zA-Z]*i|\btee\b|\btruncate\b|\bdd\b|writeFile|appendFile|createWriteStream|Set-Content|Out-File|Add-Content)`;
const FILE_MOVERS = /\b(cp|mv|rm|rmdir|Remove-Item|Move-Item|Copy-Item|unlink|rmSync|renameSync|copyFileSync)\b/;
const SEGMENTS = /\|\||&&|;|\||\n/;

/** Drop redirects that write nothing to the repo (2>&1, >/dev/null, > $TMP…). */
const harmless = (cmd) => cmd.replace(/\d*>&\d+/g, " ").replace(/&?\d*>>?\s*\/dev\/null/g, " ").replace(/\d*>>?\s*["']?(\$TMP|\$TEMP|\$env:TEMP|\/tmp\/|%TEMP%)[^\s;&|]*/gi, " ");
const tokens = (seg) => seg.split(/[\s"'`(),=;<>]+/).filter(Boolean);
const relOf = (token) => (/[\\/]/.test(token) ? toRel(token.replace(/^\$CLAUDE_PROJECT_DIR[\\/]?/, "")) : null);
const isSrc = (rel) => Boolean(rel && rel.startsWith("src/"));
const isProtected = (rel) => Boolean(rel && matchesAny(rel, PROTECTED));

/** Does the command write into a path passing `test`, by redirect or by a content-writing tool in the same segment? */
function writesInto(cmd, test) {
  const c = harmless(cmd);
  for (const m of c.matchAll(/>>?\s*["']?([^\s"';&|]+)/g)) if (test(relOf(m[1]) ?? toRel(m[1]))) return true;
  return c.split(SEGMENTS).some((seg) => new RegExp(CONTENT_WRITERS).test(seg) && tokens(seg).some((t) => test(relOf(t))));
}
const movesFiles = (cmd, test) =>
  harmless(cmd).split(SEGMENTS).filter((seg) => FILE_MOVERS.test(seg)).flatMap((seg) => tokens(seg).map(relOf).filter(test));

function bashHook(input) {
  const cmd = String(input.tool_input?.command || "");
  const problems = [];

  if (/harness(\.mjs)?["']?\s+(record|abort)\b/.test(cmd))
    problems.push(`"record" and "abort" are Daniel's commands. Ask him to run it; report what you need instead.`);
  if (writesInto(cmd, isProtected) || movesFiles(cmd, isProtected).length)
    problems.push("Don't change the harness, its progress file or the Stryker config from the shell. Only Daniel changes them.");

  const { active } = activeWork();
  if (active.length) {
    const ids = active.map((s) => s.id).join(", ");
    if (GIT_WRITE.test(cmd))
      problems.push(`Step ${ids} is active: no git command that changes the repository (commit, stash, checkout, reset, push, add …). Leave everything uncommitted; Daniel reviews and commits each step. Read-only git (status, diff --ignore-cr-at-eol, log, show) is fine.`);
    if (/\bnpm\s+(i|install|add|update|up|upgrade|uninstall|remove|rm|un)\b(\s+-\S+)*\s+[^-\s&|;]/.test(cmd) || /\b(yarn|pnpm)\s+(add|remove|up|upgrade)\b/.test(cmd) || /npm-check-updates|\bncu\b/.test(cmd))
      problems.push("No dependency changes during the refactor (plan rule 8). Stryker stays on 9.6.x for Node 20.");
    if (/(stryker|test:mutation)/.test(cmd) && /(threshold|--break\b|ignorers|--ignore)/i.test(cmd))
      problems.push("Don't override the mutation thresholds or ignorers on the command line. The gate is break: 80.");
    if (writesInto(cmd, isSrc))
      problems.push("Change source files with Edit or Write, not the shell, so the refactoring guard can check each change. Throwaway scripts go outside the repo (e.g. the system temp folder).");
    else {
      const allowed = [...new Set(active.flatMap((s) => s.editGlobs))];
      const outside = movesFiles(cmd, (rel) => Boolean(rel && matchesAny(rel, ALL_SCOPES) && !matchesAny(rel, allowed)));
      if (outside.length) problems.push(`Moving or deleting ${[...new Set(outside)].join(", ")} is outside step ${ids}.`);
    }
  }
  if (problems.length) deny(problems);
}

function stopHook(input) {
  if (input.stop_hook_active) return;
  const last = String(input.last_assistant_message || "").trimStart();
  if (/^BLOCKED:/.test(last)) return;
  const { active, progress } = activeWork();
  if (!active.length) return;
  const fp = fingerprint();
  const g = progress.active.gate || {};
  const parts = ["checks", ...(active.some((s) => s.mutation) ? ["mutation"] : [])];
  const pending = parts.filter((p) => !(g[p]?.ok && g[p].fingerprint === fp));
  const ids = active.map((s) => s.id).join(", ");
  const reason = pending.length
    ? `Step ${ids} is still active and its gate hasn't passed on the current changes (${pending.join(" and ")} missing or stale). Run ${HARNESS_CMD} gate, fix what fails, then ${HARNESS_CMD} finish before you report. If you are truly blocked, start your final message with "BLOCKED:" and say what you need from Daniel.`
    : `Step ${ids} passed its gate but isn't closed. Run ${HARNESS_CMD} finish, then give the step report.`;
  process.stdout.write(JSON.stringify({ decision: "block", reason }));
}

function sessionHook() {
  const { active, plan } = activeWork();
  if (!active.length) return;
  process.stdout.write(
    `Refactoring harness: step ${active.map((s) => `${s.id} (${s.title})`).join(", ")} of ${plan.builtIn ? "docs/2-admin-managers-refactoring-plan.md" : plan.plan} is active. ` +
      `Edits in the refactor scope are limited to that step. See ${HARNESS_CMD} status; finish with gate + finish.\n`,
  );
}

try {
  if (!harnessDisabled() && existsSync(path.join(PROJECT_DIR, ".claude", "refactoring", "steps.json"))) {
    const input = mode === "session" ? readInput() : readInput();
    if (mode === "edit") editHook(input);
    else if (mode === "bash") bashHook(input);
    else if (mode === "stop") stopHook(input);
    else if (mode === "session") sessionHook(input);
  }
} catch (err) {
  process.stderr.write(`refactor-guard (${mode}) failed open: ${err?.message || err}\n`);
}
process.exit(0);
