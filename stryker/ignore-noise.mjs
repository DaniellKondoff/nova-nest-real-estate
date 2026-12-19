// Stryker ignore-plugins: skip mutants that can't change behaviour a test could observe.
// See docs/2-admin-managers-refactoring-plan.md, "Test strategy" → "Mutation gate".
import { PluginKind, declareValuePlugin } from "@stryker-mutator/api/plugin";

const isConsoleCall = (path) =>
  path.isExpressionStatement() &&
  path.node.expression.type === "CallExpression" &&
  path.node.expression.callee.type === "MemberExpression" &&
  path.node.expression.callee.object.type === "Identifier" &&
  path.node.expression.callee.object.name === "console";

const isClassNameAttribute = (path) =>
  path.isJSXAttribute() && path.node.name.type === "JSXIdentifier" && path.node.name.name === "className";

export const strykerPlugins = [
  declareValuePlugin(PluginKind.Ignore, "class-names", {
    shouldIgnore(path) {
      if (isClassNameAttribute(path)) {
        return "Tailwind classes only change the look; characterisation tests read roles, labels and text.";
      }
    },
  }),
  declareValuePlugin(PluginKind.Ignore, "console-calls", {
    shouldIgnore(path) {
      if (isConsoleCall(path)) {
        return "console.* calls are logging only; errors shown to admins are tested through the UI.";
      }
    },
  }),
];
