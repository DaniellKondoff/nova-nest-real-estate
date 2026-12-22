#!/usr/bin/env node
// Self-test for the refactoring hooks: feeds ~50 tool calls to .claude/hooks/refactor-guard.mjs and checks
// each is allowed or blocked as expected. Uses throwaway progress files in the temp folder, so the real
// .claude/refactoring/progress.json and the working tree are never touched.
//   node .claude/refactoring/selftest.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { PROJECT_DIR } from "./lib.mjs";

const HOOK = path.join(PROJECT_DIR, ".claude", "hooks", "refactor-guard.mjs");
const tmp = mkdtempSync(path.join(os.tmpdir(), "nova-harness-"));
const P = (rel) => path.join(PROJECT_DIR, rel);

const done = (ids) => Object.fromEntries(ids.map((id) => [id, { status: "done", legacy: true, ...(id === "F9" || id === "C8" ? { dbChecked: true } : {}) }]));
const BEFORE_F9 = ["0.1", "0.2", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8"];
const STATES = {
  idle: { version: 1, active: null, steps: done(BEFORE_F9) },
  F9: { version: 1, active: { ids: ["F9"], startedAt: "test", head: "test", gate: {} }, steps: done(BEFORE_F9) },
  "C1..C4": { version: 1, active: { ids: ["C1", "C2", "C3", "C4"], startedAt: "test", head: "test", gate: {} }, steps: done([...BEFORE_F9, "F9", "F10"]) },
};
for (const [name, state] of Object.entries(STATES)) writeFileSync(path.join(tmp, `${name.replace(/\W/g, "_")}.json`), JSON.stringify(state));

// The same for plan 3 (plans/3-property-form.json). Plan 2 is idle in these states, and plan 3 is idle in the ones above.
const BEFORE_PH1 = ["L0.1", "L0.2", "L0.3", "L1", "L2", "L3", "L4"];
const LISTINGS_STATES = {
  none: { version: 1, active: null, steps: {} },
  ...Object.fromEntries(
    ["PH1", "PH4", "PH6", "PR1", "E1", "E2", "LX6"].map((id) => [
      id,
      { version: 1, active: { ids: [id], startedAt: "test", head: "test", gate: {} }, steps: done(BEFORE_PH1) },
    ]),
  ),
};
for (const [name, state] of Object.entries(LISTINGS_STATES)) writeFileSync(path.join(tmp, `listings-${name}.json`), JSON.stringify(state));

// And for plan 4 (plans/4-admin-properties.json), which shares its module with plan 3.
const BEFORE_I5 = ["I0.1", "I0.2", "I0.3", "I1", "I2", "I3", "I4"];
const INVENTORY_STATES = {
  none: { version: 1, active: null, steps: {} },
  ...Object.fromEntries(
    ["I5", "I6", "IN2", "IN9"].map((id) => [
      id,
      { version: 1, active: { ids: [id], startedAt: "test", head: "test", gate: {} }, steps: done(BEFORE_I5) },
    ]),
  ),
};
for (const [name, state] of Object.entries(INVENTORY_STATES)) writeFileSync(path.join(tmp, `inventory-${name}.json`), JSON.stringify(state));

const write = (rel, content) => ({ tool_name: "Write", tool_input: { file_path: P(rel), content } });
const edit = (rel, old_string, new_string, replace_all = false) => ({ tool_name: "Edit", tool_input: { file_path: P(rel), old_string, new_string, replace_all } });
const bash = (command) => ({ tool_input: { command } });

// [state, mode, expected ("allow" | "deny" | "block"), what, input]
const CASES = [
  // Architecture, with the right step active
  ["F9", "edit", "deny", "domain imports React", write("src/modules/catalogue/features/domain/probe.ts", 'import { useState } from "react";\n')],
  ["F9", "edit", "deny", "domain imports @/lib", write("src/modules/catalogue/features/domain/probe.ts", 'import { cn } from "@/lib/utils";\n')],
  ["F9", "edit", "deny", "application imports an adapter", write("src/modules/catalogue/features/application/probe.ts", 'import { featureGateway } from "../adapters/http";\n')],
  ["F9", "edit", "deny", "application imports Zod", write("src/modules/catalogue/shared/application/probe.ts", 'import { z } from "zod";\n')],
  ["F9", "edit", "deny", "adapter imports ui", write("src/modules/catalogue/features/adapters/http/probe.ts", 'import { FeatureForm } from "../../ui/FeatureForm";\n')],
  ["F9", "edit", "deny", "ui imports the Supabase adapter", write("src/modules/catalogue/features/ui/probe.tsx", 'import { repo } from "../adapters/supabase/supabase-feature-repository";\n')],
  ["F9", "edit", "deny", "ui imports server.ts", write("src/modules/catalogue/features/ui/probe.tsx", 'import { makeFeatureService } from "../server";\n')],
  ["F9", "edit", "deny", "shared imports a context", write("src/modules/catalogue/shared/adapters/http/probe.ts", 'import type { Feature } from "../../../features/domain";\n')],
  ["F9", "edit", "deny", "auth check in module code", write("src/modules/catalogue/features/adapters/supabase/probe.ts", 'export const f = async (s: S) => { await s.auth.getUser(); };\n')],
  ["F9", "edit", "deny", "admin_profiles in module code", write("src/modules/catalogue/shared/adapters/next/probe.ts", 'export const t = "admin_profiles";\n')],
  ["F9", "edit", "deny", 'select("*")', write("src/modules/catalogue/features/adapters/supabase/probe.ts", 'export const q = (s: S) => s.from("property_features").select("*");\n')],
  ["F9", "edit", "deny", "bare .select()", write("src/modules/catalogue/features/adapters/supabase/probe.ts", 'export const q = (s: S) => s.from("x").insert({}).select().single();\n')],
  ["F9", "edit", "deny", "any in module code", write("src/modules/catalogue/features/adapters/supabase/probe.ts", "export const q = (s: any) => s;\n")],
  ["F9", "edit", "deny", 'server.ts without "server-only"', write("src/modules/catalogue/features/server.ts", 'export { x } from "./adapters/supabase";\n')],
  ["F9", "edit", "allow", 'server.ts with "server-only"', write("src/modules/catalogue/features/server.ts", 'import "server-only";\nexport { x } from "./adapters/supabase";\n')],
  ["F9", "edit", "allow", "repository importing its domain and shared ports", write("src/modules/catalogue/features/adapters/supabase/probe.ts", 'import type { Feature } from "../../domain";\nimport type { CatalogueRepository } from "../../../shared/application";\nexport const COLUMNS = "id, name_bg";\n')],
  ["F9", "edit", "deny", "new Stryker disable comment", write("src/modules/catalogue/features/application/probe.ts", "// Stryker disable next-line all\nexport const a = 1;\n")],
  ["F9", "edit", "deny", "route imports module internals", write("src/app/api/admin/features/route.ts", 'import { x } from "@/modules/catalogue/features/domain/feature";\nexport async function GET() { const { data: { user } } = await supabase.auth.getUser(); supabase.from("admin_profiles"); }\n')],
  ["F9", "edit", "deny", "route handler loses inline auth", write("src/app/api/admin/features/route.ts", 'import { makeFeatureService } from "@/modules/catalogue/features/server";\nexport async function GET() { return requireAdmin(); }\n')],
  ["F9", "edit", "allow", "route keeps inline auth and uses server.ts", write("src/app/api/admin/features/route.ts", 'import { makeFeatureService } from "@/modules/catalogue/features/server";\nexport async function GET() { const supabase = await getServerClient(); const { data: { user } } = await supabase.auth.getUser(); await supabase.from("admin_profiles").select("role"); }\n')],
  // One step at a time
  ["idle", "edit", "deny", "module edit with no active step", write("src/modules/catalogue/features/domain/probe.ts", "export const a = 1;\n")],
  ["idle", "edit", "allow", "file outside the refactor scope", edit("src/lib/utils.ts", "x", "y")],
  ["F9", "edit", "deny", "F9 edits the Features component", edit("src/components/admin/FeaturesManager.tsx", "x", "y")],
  ["F9", "edit", "deny", "F9 edits the Features characterisation suite", edit("src/components/admin/__tests__/FeaturesManager.characterisation.test.tsx", "x", "y")],
  ["F9", "edit", "deny", "F9 edits the Features fake", edit("src/test/fakes/features-backend.ts", "x", "y")],
  ["F9", "edit", "deny", "F9 starts the Categories module", write("src/modules/catalogue/categories/domain/category.ts", "export type Category = { id: number };\n")],
  ["F9", "edit", "allow", "F9 writes the Features report", write("docs/characterisation/FeaturesManager.md", "# report\n")],
  // Characterisation range
  ["C1..C4", "edit", "deny", "suite uses vi.mock and it.skip", write("src/components/admin/__tests__/CategoriesManager.characterisation.test.tsx", 'vi.mock("@/lib/x");\nit.skip("a", () => {});\n')],
  ["C1..C4", "edit", "deny", "suite uses test ids and classes", write("src/components/admin/__tests__/CategoriesManager.characterisation.test.tsx", 'screen.getByTestId("x"); expect(el).toHaveClass("bg-primary");\n')],
  ["C1..C4", "edit", "deny", "suite imports src/modules", write("src/components/admin/__tests__/CategoriesManager.characterisation.test.tsx", 'import { x } from "@/modules/catalogue/categories";\n')],
  ["C1..C4", "edit", "allow", "behaviour-only suite", write("src/components/admin/__tests__/CategoriesManager.characterisation.test.tsx", 'import CategoriesManager from "@/components/admin/CategoriesManager";\nimport { screen } from "@testing-library/react";\n')],
  ["C1..C4", "edit", "allow", "the Categories fake", write("src/test/fakes/categories-backend.ts", "export const x = 1;\n")],
  ["C1..C4", "edit", "allow", "accessible names on the component", edit("src/components/admin/CategoriesManager.tsx", "x", "y")],
  ["C1..C4", "edit", "deny", "the Features suite", edit("src/components/admin/__tests__/FeaturesManager.characterisation.test.tsx", "x", "y")],
  ["C1..C4", "edit", "deny", "the Categories domain before C5", write("src/modules/catalogue/categories/domain/category.ts", "export type C = { id: number };\n")],
  // Protected files
  ["idle", "edit", "deny", "lower the Stryker threshold", edit("stryker.config.json", '"break": 80', '"break": 70')],
  ["idle", "edit", "deny", "add an ignorer", write("stryker/ignore-noise.mjs", "export const strykerPlugins = [];\n")],
  ["idle", "edit", "deny", "edit progress.json", write(".claude/refactoring/progress.json", "{}")],
  ["idle", "edit", "deny", "edit the step table", write(".claude/refactoring/steps.json", "{}")],
  ["idle", "edit", "deny", "loosen the boundary lint", edit("eslint.config.mjs", '"import/no-restricted-paths": ["error", { zones: [...catalogueZones, ...listingsZones] }]', '"import/no-restricted-paths": ["warn", { zones: [...catalogueZones, ...listingsZones] }]')],
  ["idle", "edit", "deny", "drop a listings boundary rule", edit("eslint.config.mjs", 'target: LISTINGS,', 'target: "./src/nowhere",')],
  // Shell
  ["F9", "bash", "deny", "git commit mid-step", bash("git add -A && git commit -m step")],
  ["F9", "bash", "deny", "git stash mid-step", bash("git stash")],
  ["F9", "bash", "deny", "git checkout -- file mid-step", bash("git checkout -- src/components/admin/FeaturesManager.tsx")],
  ["F9", "bash", "allow", "git diff mid-step", bash("git diff --ignore-cr-at-eol --stat")],
  ["F9", "bash", "deny", "install a package", bash("npm install lodash")],
  ["F9", "bash", "deny", "upgrade Stryker", bash("npm i -D @stryker-mutator/core@10")],
  ["F9", "bash", "allow", "plain npm install", bash("npm install")],
  ["F9", "bash", "deny", "Stryker threshold override", bash("npx stryker run --thresholds.break 60")],
  ["F9", "bash", "deny", "sed -i on a source file", bash("sed -i 's/a/b/' src/modules/catalogue/features/domain/feature.ts")],
  ["F9", "bash", "deny", "heredoc into src", bash("cat > src/modules/catalogue/features/x.ts <<'EOF'\nexport {}\nEOF")],
  ["F9", "bash", "deny", "node writeFileSync into src", bash("node -e \"require('fs').writeFileSync('src/modules/catalogue/features/x.ts','')\"")],
  ["F9", "bash", "deny", "delete a file outside the step", bash("rm src/components/admin/CategoriesManager.tsx")],
  ["F9", "bash", "allow", "delete a file inside the step", bash("rm src/modules/catalogue/features/old.ts")],
  ["F9", "bash", "allow", "vitest with 2>&1", bash("npx vitest run src/modules/catalogue/features 2>&1 | tail -20")],
  ["F9", "bash", "allow", "gate piped to tail", bash("node .claude/refactoring/harness.mjs gate --checks 2>&1 | tail -40")],
  ["F9", "bash", "allow", "scratch script in the temp folder", bash("cat > /tmp/compare.mjs <<'EOF'\nimport x from './src/a'\nEOF\nnode /tmp/compare.mjs")],
  ["idle", "bash", "deny", "Claude runs record", bash("node .claude/refactoring/harness.mjs record F9 --db-checked")],
  ["idle", "bash", "deny", "Claude runs abort", bash("node .claude/refactoring/harness.mjs abort")],
  ["idle", "bash", "deny", "overwrite progress.json from the shell", bash("echo '{}' > .claude/refactoring/progress.json")],
  ["idle", "bash", "deny", "delete progress.json", bash("rm -f ./.claude/refactoring/progress.json")],
  ["idle", "bash", "allow", "git commit with no active step (Daniel's own sessions)", bash("git status --short")],
  // Plan 3: the listings module
  ["PR1", "edit", "deny", "listings: property imports photos", write("src/modules/listings/property/ui/probe.ts", 'import { MAX_PHOTOS } from "@/modules/listings/photos";\n')],
  ["PH1", "edit", "deny", "listings: photos imports editor", write("src/modules/listings/photos/ui/probe.ts", 'import { PropertyForm } from "@/modules/listings/editor";\n')],
  ["PR1", "edit", "deny", "listings: React in property/domain", write("src/modules/listings/property/domain/probe.ts", 'import { useState } from "react";\n')],
  ["PR1", "edit", "deny", "listings: Zod in property/domain", write("src/modules/listings/property/domain/probe.ts", 'import { z } from "zod";\n')],
  ["PR1", "edit", "allow", "listings: Zod in property/adapters/form", write("src/modules/listings/property/adapters/form/probe.ts", 'import { z } from "zod";\nimport { PROPERTY_FORM_RULES } from "@/modules/listings/property/domain";\n')],
  ["PR1", "edit", "deny", "listings: any in module code", write("src/modules/listings/property/domain/probe.ts", "export const f = (x: any) => x;\n")],
  ["PH1", "edit", "deny", "listings: auth in photos/adapters", write("src/modules/listings/photos/adapters/supabase/probe.ts", "export const f = async (s: S) => { await s.auth.getUser(); };\n")],
  ["PH1", "edit", "deny", "listings: bare .select() in photos/adapters", write("src/modules/listings/photos/adapters/supabase/probe.ts", 'export const q = (s: S) => s.from("property_images").insert([]).select();\n')],
  ["E1", "edit", "deny", "listings: editor/application imports photos/ui", write("src/modules/listings/editor/application/probe.ts", 'import { PhotosField } from "@/modules/listings/photos/ui/PhotosField";\n')],
  ["E1", "edit", "allow", "listings: editor/application uses its upstream contexts' domain and ports", write("src/modules/listings/editor/application/probe.ts", 'import { planPhotoRecords } from "@/modules/listings/photos/domain";\nimport type { PropertyGateway } from "@/modules/listings/property/application";\n')],
  ["E2", "edit", "deny", "listings: editor/ui imports photos internals", write("src/modules/listings/editor/ui/probe.tsx", 'import { useGalleryDraft } from "@/modules/listings/photos/ui/useGalleryDraft";\n')],
  ["E2", "edit", "allow", "listings: editor/ui uses photos through its index.ts", write("src/modules/listings/editor/ui/probe.tsx", 'import { useGalleryDraft } from "@/modules/listings/photos";\n')],
  ["E2", "edit", "deny", "listings: ui imports server.ts", write("src/modules/listings/editor/ui/probe.tsx", 'import { makePhotoService } from "@/modules/listings/photos/server";\n')],
  ["PR1", "edit", "deny", "listings: domain imports the catalogue", write("src/modules/listings/property/domain/probe.ts", 'import { FEATURE_CATEGORIES } from "@/modules/catalogue/features";\n')],
  ["LX6", "edit", "allow", "listings: ui uses the catalogue through an index.ts", write("src/modules/listings/editor/ui/probe.tsx", 'import { FEATURE_CATEGORIES } from "@/modules/catalogue/features";\n')],
  ["LX6", "edit", "deny", "listings: ui imports catalogue internals", write("src/modules/listings/editor/ui/probe.tsx", 'import { FEATURE_CATEGORIES } from "@/modules/catalogue/features/domain";\n')],
  ["LX6", "edit", "deny", "the catalogue imports listings", write("src/modules/catalogue/features/index.ts", 'export { PropertyForm } from "@/modules/listings/editor";\n')],
  ["PH4", "edit", "deny", "listings: PH4 edits the property context", write("src/modules/listings/property/domain/probe.ts", "export const a = 1;\n")],
  ["PH4", "edit", "deny", "listings: PH4 edits a characterisation suite", edit("src/components/admin/__tests__/PropertyForm.photos.characterisation.test.tsx", "x", "y")],
  ["PH4", "edit", "allow", "listings: PH4 edits the photo picker", edit("src/components/admin/ImageUpload.tsx", "x", "y")],
  ["PH6", "edit", "deny", "listings: photo route loses inline auth", write("src/app/api/admin/properties/[id]/images/route.ts", 'import { makePhotoService } from "@/modules/listings/photos/server";\nexport async function POST() { return requireAdmin(); }\n')],
  ["PH6", "edit", "deny", "listings: route imports module internals", write("src/app/api/admin/properties/[id]/images/route.ts", 'import { addPhotos } from "@/modules/listings/photos/application";\n')],
  ["PH6", "bash", "deny", "listings: git commit mid-step", bash("git commit -am step")],
  ["PH6", "stop", "block", "listings: stop before the gate", { stop_hook_active: false, last_assistant_message: "PH6 is done." }],
  ["none", "edit", "deny", "listings: module edit with no active step", write("src/modules/listings/property/domain/probe.ts", "export const a = 1;\n")],
  ["none", "edit", "deny", "listings: edit the plan 3 progress", write(".claude/refactoring/plans/3-property-form.progress.json", "{}")],
  // Plan 4: the inventory context, on the same module as plan 3
  ["IN2", "edit", "allow", "inventory: adapters use property through its index.ts", write("src/modules/listings/inventory/adapters/http/probe.ts", 'import { propertyGateway } from "@/modules/listings/property";\n')],
  ["IN2", "edit", "allow", "inventory: application uses property/application types", write("src/modules/listings/inventory/application/probe.ts", 'import type { PropertyRepository } from "@/modules/listings/property/application";\n')],
  ["IN2", "edit", "allow", "inventory: adapters/next composes photos/server.ts", write("src/modules/listings/inventory/adapters/next/probe.ts", 'import { storagePhotoFiles } from "@/modules/listings/photos/server";\n')],
  ["IN2", "edit", "deny", "inventory: adapters/http imports photos/server.ts", write("src/modules/listings/inventory/adapters/http/probe.ts", 'import { storagePhotoFiles } from "@/modules/listings/photos/server";\n')],
  ["IN2", "edit", "deny", "inventory: adapters/next imports photos internals", write("src/modules/listings/inventory/adapters/next/probe.ts", 'import { x } from "@/modules/listings/photos/adapters/supabase/supabase-photo-repository";\n')],
  ["IN2", "edit", "deny", "inventory: ui imports property/server.ts", write("src/modules/listings/inventory/ui/probe.tsx", 'import { makePropertyService } from "@/modules/listings/property/server";\n')],
  ["IN2", "edit", "deny", "inventory: imports the editor", write("src/modules/listings/inventory/ui/probe.tsx", 'import { PropertyForm } from "@/modules/listings/editor";\n')],
  ["IN2", "edit", "deny", "inventory: React in inventory/domain", write("src/modules/listings/inventory/domain/probe.ts", 'import { useState } from "react";\n')],
  ["IN2", "edit", "deny", "inventory: IN2 edits the property context", write("src/modules/listings/property/domain/probe.ts", "export const a = 1;\n")],
  ["IN2", "edit", "deny", "inventory: IN2 edits a characterisation suite", edit("src/components/admin/__tests__/PropertiesPage.browse.characterisation.test.tsx", "x", "y")],
  ["IN2", "edit", "deny", "inventory: IN2 edits the fake", edit("src/test/fakes/admin-listings-backend.ts", "x", "y")],
  ["I5", "edit", "deny", "inventory: property imports inventory", write("src/modules/listings/property/ui/probe.ts", 'import { InventoryScreen } from "@/modules/listings/inventory";\n')],
  ["I6", "edit", "deny", "inventory: React in photos/domain", write("src/modules/listings/photos/domain/probe.ts", 'import { useState } from "react";\n')],
  ["IN9", "edit", "deny", "inventory: bulk delete loses inline auth", write("src/app/api/admin/properties/bulk-delete/route.ts", 'import { makeInventoryService } from "@/modules/listings/inventory/server";\nexport async function POST() { return requireAdmin(); }\n')],
  ["I5", "edit", "deny", "inventory: edit the plan 4 progress", write(".claude/refactoring/plans/4-admin-properties.progress.json", "{}")],
  // Stop
  ["F9", "stop", "block", "stop before the gate", { stop_hook_active: false, last_assistant_message: "F9 is done." }],
  ["F9", "stop", "allow", "second stop attempt", { stop_hook_active: true, last_assistant_message: "F9 is done." }],
  ["F9", "stop", "allow", "BLOCKED report", { stop_hook_active: false, last_assistant_message: "BLOCKED: F9 needs a DB change" }],
  ["idle", "stop", "allow", "stop with no active step", { stop_hook_active: false, last_assistant_message: "done" }],
];

let failed = 0;
for (const [state, mode, expected, what, input] of CASES) {
  const inventory = state !== "none" && state in INVENTORY_STATES;
  const listings = state in LISTINGS_STATES;
  const r = spawnSync(process.execPath, [HOOK, mode], {
    input: JSON.stringify(input),
    encoding: "utf8",
    env: {
      ...process.env,
      CLAUDE_PROJECT_DIR: PROJECT_DIR,
      NOVA_REFACTOR_PROGRESS: path.join(tmp, `${(listings || inventory ? "idle" : state).replace(/\W/g, "_")}.json`),
      NOVA_REFACTOR_PROGRESS_3_property_form: path.join(tmp, `listings-${listings ? state : "none"}.json`),
      NOVA_REFACTOR_PROGRESS_4_admin_properties: path.join(tmp, `inventory-${inventory ? state : "none"}.json`),
      NOVA_REFACTOR_HARNESS: "",
    },
  });
  let got = "allow";
  let reason = "";
  if (r.stdout) {
    const out = JSON.parse(r.stdout);
    if (out.hookSpecificOutput?.permissionDecision === "deny") [got, reason] = ["deny", out.hookSpecificOutput.permissionDecisionReason];
    else if (out.decision === "block") [got, reason] = ["block", out.reason];
  }
  const ok = got === expected;
  if (!ok) failed++;
  console.log(`${ok ? "✓" : "✗"} [${state}] ${mode.padEnd(5)} ${expected.padEnd(5)} ${what}${ok ? "" : `  → got ${got}${reason ? `: ${reason.split("\n").slice(1).join(" ")}` : ""}${r.stderr ? ` (stderr: ${r.stderr.trim()})` : ""}`}`);
}
rmSync(tmp, { recursive: true, force: true });
console.log(`\n${CASES.length - failed}/${CASES.length} passed`);
process.exit(failed ? 1 : 0);
