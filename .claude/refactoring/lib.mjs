// Shared code for the refactoring harness (harness.mjs) and its hooks (.claude/hooks/refactor-guard.mjs).
// Plain Node 20, no dependencies. Works on Windows (Git Bash) and Linux.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HARNESS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR
  ? path.resolve(process.env.CLAUDE_PROJECT_DIR)
  : path.resolve(HARNESS_DIR, "..", "..");
export const STEPS_FILE = path.join(HARNESS_DIR, "steps.json");
/** NOVA_REFACTOR_PROGRESS points the hooks at another progress file (used by selftest.mjs only). */
export const PROGRESS_FILE = process.env.NOVA_REFACTOR_PROGRESS || path.join(HARNESS_DIR, "progress.json");
export const PROGRESS_REL = ".claude/refactoring/progress.json";
export const HARNESS_CMD = "node .claude/refactoring/harness.mjs";

/** Set NOVA_REFACTOR_HARNESS=off before starting Claude Code to switch every hook off. */
export const harnessDisabled = () => (process.env.NOVA_REFACTOR_HARNESS || "").toLowerCase() === "off";

export const CONTEXTS = ["features", "categories", "neighborhoods"];
const PASCAL = { features: "Features", categories: "Categories", neighborhoods: "Neighborhoods" };

/** Files of one context, by macro name. */
export function contextFiles(ctx) {
  const X = PASCAL[ctx];
  return {
    MOD: [`src/modules/catalogue/${ctx}/**`],
    SHARED: ["src/modules/catalogue/shared/**"],
    UI: [`src/components/admin/${X}Manager.tsx`],
    ROUTES: [`src/app/api/admin/${ctx}/**`],
    TEST: [`src/components/admin/__tests__/${X}Manager.characterisation.test.tsx`],
    FAKE: [`src/test/fakes/${ctx}-backend.ts`],
    REPORT: [`docs/characterisation/${X}Manager.md`],
  };
}

/** Every file the refactor plan owns. Edits here need an active step that allows them. */
export const REFACTOR_SCOPE = [
  "src/modules/catalogue/**",
  ...CONTEXTS.flatMap((ctx) => Object.values(contextFiles(ctx)).flat()),
  "src/app/admin/settings/**",
];

/** Characterisation safety net: never edited by refactor steps. */
export const SAFETY_NET = [
  "src/components/admin/__tests__/*.characterisation.test.tsx",
  "src/test/fakes/**",
];

/** Harness and mutation-gate files Claude may never edit (Daniel changes them by hand). */
export const PROTECTED = [
  ".claude/refactoring/**",
  ".claude/hooks/refactor-guard.mjs",
  "stryker.config.json",
  "stryker/**",
];

// ---------- globs and paths ----------

const globCache = new Map();
export function globToRegExp(glob) {
  if (globCache.has(glob)) return globCache.get(glob);
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += ".*";
      i++;
      if (glob[i + 1] === "/") i++;
    } else if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  const out = new RegExp(`^${re}$`);
  globCache.set(glob, out);
  return out;
}
export const matchesAny = (rel, globs) => globs.some((g) => globToRegExp(g).test(rel));

/** Path relative to the project, with forward slashes; null when outside the project. */
export function toRel(filePath) {
  if (!filePath) return null;
  const abs = path.resolve(PROJECT_DIR, filePath);
  const rel = path.relative(PROJECT_DIR, abs);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join("/").replace(/\\/g, "/");
}

// ---------- steps ----------

export function loadSteps() {
  const { steps } = JSON.parse(readFileSync(STEPS_FILE, "utf8"));
  return steps.map((s, index) => ({
    ...s,
    index,
    mutation: Boolean(s.mutation),
    db: Boolean(s.db),
    editGlobs: expandMacros(s.edit || [], s.context),
    mutateGlobs: s.mutate ? expandMacros(s.mutate, s.context) : null,
  }));
}

function expandMacros(list, stepCtx) {
  return list.flatMap((entry) => {
    const [macro, ctx] = entry.split(":");
    if (!/^[A-Z]+$/.test(macro)) return [entry];
    const files = contextFiles(ctx || stepCtx);
    if (!files[macro]) throw new Error(`Unknown macro ${entry} in steps.json`);
    return files[macro];
  });
}

export const CHARACTERISATION_KINDS = new Set(["a11y", "fake", "suite", "baseline"]);
export const isCharacterisation = (step) => CHARACTERISATION_KINDS.has(step.kind);
/** Behaviour fixes ("After the refactor" in the plan) flip `quirk:` tests on purpose, so they may change the safety net too. */
export const mayChangeSafetyNet = (step) => isCharacterisation(step) || step.kind === "fix";

// ---------- progress state ----------

export function loadProgress() {
  if (!existsSync(PROGRESS_FILE)) return { version: 1, active: null, steps: {} };
  return JSON.parse(readFileSync(PROGRESS_FILE, "utf8"));
}

export function saveProgress(progress) {
  // Keep the file's existing line endings (Daniel's checkout may be CRLF).
  const eol = existsSync(PROGRESS_FILE) && readFileSync(PROGRESS_FILE, "utf8").includes("\r\n") ? "\r\n" : "\n";
  writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2).replace(/\n/g, eol) + eol);
}

export const isDone = (progress, id) => progress.steps[id]?.status === "done";

/** The active step objects (a range like C1..C4 gives several), or []. */
export function activeSteps(progress, steps) {
  if (!progress.active) return [];
  return progress.active.ids.map((id) => steps.find((s) => s.id === id)).filter(Boolean);
}

export function nextPendingStep(progress, steps) {
  return steps.find((s) => !isDone(progress, s.id)) || null;
}

// ---------- git (read-only, never takes the index lock) ----------

export function git(args, opts = {}) {
  return execFileSync("git", args, {
    cwd: PROJECT_DIR,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    ...opts,
  });
}

/** Changed and untracked files (not ignored), relative paths. */
export function changedFiles() {
  const out = git(["-c", "core.quotepath=off", "status", "--porcelain=v1", "-uall"]);
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const p = line.slice(3);
      const arrow = p.indexOf(" -> ");
      return { code: line.slice(0, 2), path: (arrow >= 0 ? p.slice(arrow + 4) : p).replace(/^"|"$/g, "") };
    });
}

/** A hash of the working tree's changes (diff to HEAD plus untracked files), without progress.json. */
export function fingerprint() {
  const h = createHash("sha256");
  h.update(git(["rev-parse", "HEAD"]));
  h.update(git(["diff", "HEAD", "--binary", "--", ".", `:(exclude)${PROGRESS_REL}`]));
  for (const f of changedFiles()) {
    if (f.code !== "??" || f.path === PROGRESS_REL) continue;
    h.update(f.path);
    try {
      h.update(readFileSync(path.join(PROJECT_DIR, f.path)));
    } catch {
      /* deleted between calls */
    }
  }
  return h.digest("hex").slice(0, 16);
}

// ---------- architecture rules (pure, used by the edit hook and by tests) ----------

const IMPORT_RE = [
  /\bimport\s+(?:type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"']+)["']/g,
  /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+["']([^"']+)["']/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  /\brequire\(\s*["']([^"']+)["']\s*\)/g,
];

export function importsOf(source) {
  const found = new Set();
  const code = stripComments(source);
  for (const re of IMPORT_RE) for (const m of code.matchAll(re)) found.add(m[1]);
  return [...found];
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** Resolve an import to a project-relative path (no extension), or { pkg } for a bare package. */
export function resolveImport(spec, fromRel) {
  if (spec.startsWith("@/")) return { rel: path.posix.normalize("src/" + spec.slice(2)) };
  if (spec.startsWith(".")) return { rel: path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec)) };
  if (spec.startsWith("src/")) return { rel: path.posix.normalize(spec) };
  return { pkg: spec };
}

/** { context, layer, sub } for a path under src/modules/catalogue, else null. */
export function catalogueLocation(rel) {
  const m = /^src\/modules\/catalogue\/([^/]+)(?:\/(.*))?$/.exec(rel);
  if (!m) return null;
  const rest = m[2] || "";
  const [layer = "", sub = ""] = rest.split("/");
  const isServerEntry = /^server(\.tsx?)?$/.test(rest);
  const isIndex = /^index(\.tsx?)?$/.test(rest);
  return { context: m[1], layer: isServerEntry ? "server.ts" : isIndex ? "index.ts" : layer, sub, rest };
}

const TEST_FILE = /(^|\/)__tests__\/|\.test\.tsx?$/;
const PURE_LAYERS = new Set(["domain", "application"]);
const ROUTE_FILE = /^src\/app\/api\/admin\/(features|categories|neighborhoods)\/(\[id\]\/)?route\.ts$/;
const CHAR_TEST = /^src\/components\/admin\/__tests__\/.*\.characterisation\.test\.tsx$/;

/**
 * Architecture violations in `content` if it were saved at `rel`.
 * `before` (the file's current content, or "") lets a rule judge only what the edit adds.
 * Returns a list of human-readable messages; empty means fine.
 */
export function architectureViolations(rel, content, before = "") {
  const problems = [];
  if (!/\.(ts|tsx|mts|js|mjs)$/.test(rel)) return problems;
  const code = stripComments(content);
  const added = (re) => re.test(code) && !re.test(stripComments(before));
  const here = catalogueLocation(rel);
  const isTest = TEST_FILE.test(rel);

  for (const spec of importsOf(content)) {
    const target = resolveImport(spec, rel);
    const there = target.rel ? catalogueLocation(target.rel) : null;

    if (here) {
      // Rules 1 and 2: domain/ and application/ are pure TypeScript.
      if (PURE_LAYERS.has(here.layer) && !isTest) {
        if (target.pkg) {
          problems.push(`Rule ${here.layer === "domain" ? 1 : 2}: ${here.layer}/ is pure TypeScript and can't import the package "${spec}".`);
          continue;
        }
        if (!there) {
          problems.push(`Rule ${here.layer === "domain" ? 1 : 2}: ${here.layer}/ can't import app code outside the catalogue module ("${spec}").`);
          continue;
        }
        const ok =
          here.layer === "domain"
            ? there.layer === "domain" && (there.context === here.context || there.context === "shared")
            : (there.layer === "domain" || there.layer === "application") &&
              (there.context === here.context || there.context === "shared");
        if (!ok) {
          problems.push(
            here.layer === "domain"
              ? `Rule 1: domain/ may import only its own domain/ and shared/domain/ ("${spec}").`
              : `Rule 2: application/ may import only domain/ and application/, own or shared ("${spec}").`,
          );
          continue;
        }
      }
      if (there) {
        // Rule 3: adapters never import ui.
        if (here.layer === "adapters" && there.layer === "ui")
          problems.push(`Rule 3: adapters/ must not import ui/ ("${spec}").`);
        // Rule 4: ui never imports server-only adapters or server.ts.
        if (
          here.layer === "ui" &&
          ((there.layer === "adapters" && (there.sub === "supabase" || there.sub === "next")) || there.layer === "server.ts")
        )
          problems.push(`Rule 4: ui/ must not import server-only adapters (supabase/, next/) or server.ts ("${spec}").`);
        // Rule 5: contexts don't import each other; shared imports no context.
        if (there.context !== here.context && there.context !== "shared")
          problems.push(
            here.context === "shared"
              ? `Rule 5: shared/ must not import a context ("${spec}").`
              : `Rule 5: ${here.context} must not import ${there.context}; share code through shared/ ("${spec}").`,
          );
      }
    } else if (there) {
      // Rule 6: outside the module only <context>/index.ts or <context>/server.ts.
      if (CHAR_TEST.test(rel))
        problems.push(`Characterisation tests are the fixed point of the refactor and never import from src/modules ("${spec}").`);
      else if (there.context === "shared")
        problems.push(`Rule 6: shared/ is internal to the catalogue module ("${spec}").`);
      else if (there.layer !== "index.ts" && there.layer !== "server.ts" && there.rest !== "")
        problems.push(`Rule 6: import a catalogue context only through its index.ts or server.ts ("${spec}").`);
    }
  }

  if (here && !isTest) {
    // No auth in shared module code: auth stays inline in the route handlers (CLAUDE.md, Admin Route Auth Pattern).
    if (/\bauth\s*\.\s*(getUser|getSession|getClaims)\s*\(/.test(code) || /["'`]admin_profiles["'`]/.test(code) || importsOf(content).some((s) => /auth-server|\/auth$|useAuth/.test(s)))
      problems.push("Auth must stay inline in each admin route handler (CLAUDE.md, Admin Route Auth Pattern). Module code may take the Supabase client for data access only, never to check auth.");
    // No select("*") and no bare .select() in module code: list the columns.
    if (/\.select\(\s*["'`]\s*\*\s*["'`]\s*\)/.test(code) || /\.select\(\s*\)/.test(code))
      problems.push('No select("*") or bare .select() in module code: list the columns the screen and routes need (plan rule 7).');
    // No any in module code.
    if (/(:\s*any\b|\bas\s+any\b|<any>|\bany\[\])/.test(code))
      problems.push("No `any` in src/modules/catalogue: use the domain types or `unknown` (plan, W2).");
    // server.ts starts with import "server-only".
    if (here.layer === "server.ts" && !/^\s*import\s+["']server-only["'];?/.test(code))
      problems.push('Rule 6: server.ts must start with import "server-only".');
  }

  // Inline auth must survive in the six catalogue route handlers.
  if (ROUTE_FILE.test(rel)) {
    const handlers = (code.match(/export\s+(async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b/g) || []).length;
    const getUsers = (code.match(/supabase\.auth\.getUser\(\)/g) || []).length;
    const profiles = (code.match(/["']admin_profiles["']/g) || []).length;
    if (getUsers < handlers || profiles < handlers)
      problems.push(`Every handler in ${rel} must keep the inline admin auth from CLAUDE.md (supabase.auth.getUser() + admin_profiles check): found ${handlers} handlers, ${getUsers} getUser calls, ${profiles} admin_profiles checks.`);
  }

  // Characterisation suites: behaviour only.
  if (CHAR_TEST.test(rel)) {
    const bad = [
      [/\bvi\.(mock|doMock|spyOn|stubGlobal)\s*\(/, "no vi.mock / vi.spyOn / vi.stubGlobal: the MSW fake is the only fake"],
      [/\b(global|globalThis|window)\.fetch\s*=/, "never replace fetch"],
      [/getByTestId|queryByTestId|findByTestId|getAllByTestId|data-testid/, "no test ids: query by role, label or visible text"],
      [/\.querySelector(All)?\(|\.className\b|toHaveClass\(|toHaveStyle\(/, "no DOM structure, CSS classes or styles: query by role, label or visible text"],
      [/\b(it|test|describe)\.(skip|only|todo)\b|\b(xit|xdescribe|fit|fdescribe)\s*\(/, "no skipped, focused or todo tests"],
    ];
    for (const [re, msg] of bad) if (added(re)) problems.push(`Characterisation tests: ${msg}.`);
  }

  // Don't hide mutants or boundary errors with comments.
  const before2 = before || "";
  const countOf = (re, s) => (s.match(re) || []).length;
  if (rel.startsWith("src/") && countOf(/Stryker\s+disable/g, content) > countOf(/Stryker\s+disable/g, before2))
    problems.push("No new `// Stryker disable` comments: give a surviving mutant a test or record it as equivalent in the report.");
  if (rel.startsWith("src/") && countOf(/eslint-disable[^\n]*(no-restricted-paths|no-restricted-imports)/g, content) > countOf(/eslint-disable[^\n]*(no-restricted-paths|no-restricted-imports)/g, before2))
    problems.push("Don't switch off the module boundary lint rules; fix the import instead.");

  return problems;
}

/** The ESLint boundary section must not change (zones, banned imports). */
export function boundaryLintChanged(before, after) {
  const keyLines = (s) =>
    s
      .replace(/\r\n/g, "\n")
      .split("\n")
      .filter((l) => /catalogue|CONTEXTS|Zones|zones|PURE_LAYER|no-restricted|OUTSIDE_MODULES/.test(l))
      .join("\n");
  return keyLines(before) !== keyLines(after);
}
