import { readdirSync } from "fs";
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

/*
 * Layer boundaries for src/modules/catalogue (DDD + hexagonal), see
 * docs/2-admin-managers-refactoring-plan.md, "Target module layout" → "Dependency rules".
 * Errors, not warnings: a broken boundary must fail lint.
 */
const CATALOGUE = "./src/modules/catalogue";
const CONTEXTS = ["features", "categories", "neighborhoods"];
const ALL_CONTEXTS = [...CONTEXTS, "shared"];
/** Everything under src/ that is not src/modules: it may use only a context's index.ts or server.ts. */
const OUTSIDE_MODULES = readdirSync(fileURLToPath(new URL("./src", import.meta.url)))
  .filter((entry) => entry !== "modules")
  .map((entry) => `./src/${entry}`);

const unique = (paths) => [...new Set(paths)];

const catalogueZones = [
  // 1. domain/ imports only its own domain/ and shared/domain/.
  ...ALL_CONTEXTS.map((context) => ({
    target: `${CATALOGUE}/${context}/domain`,
    from: "./src",
    except: unique([`./modules/catalogue/${context}/domain`, "./modules/catalogue/shared/domain"]),
    message: "Rule 1: domain/ may import only its own domain/ and shared/domain/.",
  })),
  // 2. application/ imports only domain/ (own and shared) and its own application/.
  ...ALL_CONTEXTS.map((context) => ({
    target: `${CATALOGUE}/${context}/application`,
    from: "./src",
    except: unique([
      `./modules/catalogue/${context}/application`,
      `./modules/catalogue/${context}/domain`,
      "./modules/catalogue/shared/application",
      "./modules/catalogue/shared/domain",
    ]),
    message: "Rule 2: application/ may import only domain/ and application/ (own and shared).",
  })),
  // 3. adapters/ never import ui/.
  ...ALL_CONTEXTS.flatMap((context) =>
    ALL_CONTEXTS.map((source) => ({
      target: `${CATALOGUE}/${context}/adapters`,
      from: `${CATALOGUE}/${source}/ui`,
      message: "Rule 3: adapters/ must not import ui/.",
    })),
  ),
  // 4. ui/ never imports the server-only adapters (supabase/, next/) or server.ts.
  ...ALL_CONTEXTS.flatMap((context) =>
    ALL_CONTEXTS.flatMap((source) => [
      { target: `${CATALOGUE}/${context}/ui`, from: `${CATALOGUE}/${source}/adapters/supabase` },
      { target: `${CATALOGUE}/${context}/ui`, from: `${CATALOGUE}/${source}/adapters/next` },
      { target: `${CATALOGUE}/${context}/ui`, from: `${CATALOGUE}/${source}/server.ts` },
    ]).map((zone) => ({ ...zone, message: "Rule 4: ui/ must not import server-only adapters or server.ts." })),
  ),
  // 5. A context never imports another context; shared/ never imports a context.
  ...ALL_CONTEXTS.flatMap((context) =>
    CONTEXTS.filter((other) => other !== context).map((other) => ({
      target: `${CATALOGUE}/${context}`,
      from: `${CATALOGUE}/${other}`,
      message: "Rule 5: contexts don't import each other; share code through shared/.",
    })),
  ),
  // 6. Code outside src/modules imports a context only through its index.ts or server.ts.
  ...CONTEXTS.map((context) => ({
    target: OUTSIDE_MODULES,
    from: `${CATALOGUE}/${context}`,
    except: ["./index.ts", "./server.ts"],
    message: "Rule 6: import a catalogue context only through its index.ts or server.ts.",
  })),
  {
    target: OUTSIDE_MODULES,
    from: `${CATALOGUE}/shared`,
    message: "Rule 6: shared/ is internal to the catalogue module.",
  },
];

/** Frameworks and app code that domain/ and application/ must not depend on (rules 1 and 2). */
const PURE_LAYER_BANNED_IMPORTS = {
  patterns: [
    {
      group: ["react", "react-dom", "react/*", "react-dom/*", "next", "next/*", "@supabase/*", "zod", "zod/*"],
      message: "domain/ and application/ are pure TypeScript: no React, Next, Supabase or Zod.",
    },
    {
      group: ["@/lib/*", "@/components/*", "@/hooks/*", "@/app/*", "@/config/*", "@/types/*"],
      message: "domain/ and application/ must not depend on app code outside the catalogue module.",
    },
  ],
};

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "reports/**",
      ".stryker-tmp/**",
    ],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      "react/no-unescaped-entities": "warn",
      "react/display-name": "warn",
      "@typescript-eslint/no-empty-object-type": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "@next/next/no-img-element": "warn",
      "jsx-a11y/role-supports-aria-props": "warn",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import/no-restricted-paths": ["error", { zones: catalogueZones }],
    },
  },
  {
    files: ["src/modules/catalogue/*/domain/**/*.{ts,tsx}", "src/modules/catalogue/*/application/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", PURE_LAYER_BANNED_IMPORTS],
    },
  },
];

export default eslintConfig;
