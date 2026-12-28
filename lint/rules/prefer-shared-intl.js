// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { isProjectSource, isTestOrStory, normalizedFilename, propertyName } from "./helpers.js";

/** The `Intl` constructors with shared instances, and the module that holds them. */
const sharedModules = new Map([
  ["NumberFormat", "numbers"],
  ["DateTimeFormat", "dates"],
  ["ListFormat", "lists"],
  ["Collator", "collators"],
]);
const localeMethods = new Set(["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]);

export default defineRule({
  meta: {
    messages: {
      preferSharedInstance:
        "Use an instance from #/shared/lib/intl/{{module}} instead of Intl.{{constructor}}, adding one there if none fits.",
      preferSharedFormatter:
        "Format with an instance from #/shared/lib/intl instead of {{method}}, adding one there if none fits.",
      preferSharedCollator:
        "Compare with a collator from #/shared/lib/intl/collators instead of localeCompare, adding one there if none fits.",
    },
  },
  create(context) {
    const filename = normalizedFilename(context.filename);
    if (
      !isProjectSource(filename) ||
      isTestOrStory(filename) ||
      filename.includes("/src/shared/lib/intl/")
    ) {
      return {};
    }

    /** @param {import("vite-plus/lint/plugins").ESTree.NewExpression | import("vite-plus/lint/plugins").ESTree.CallExpression} node */
    function checkConstructor(node) {
      const { callee } = node;
      if (
        callee.type !== "MemberExpression" ||
        callee.object.type !== "Identifier" ||
        callee.object.name !== "Intl"
      ) {
        return;
      }
      const constructor = propertyName(callee);
      const module = constructor && sharedModules.get(constructor);
      if (!module) return;
      context.report({ node, messageId: "preferSharedInstance", data: { constructor, module } });
    }

    return {
      NewExpression: checkConstructor,
      CallExpression(node) {
        // Intl constructors also work without `new`.
        checkConstructor(node);
        if (node.callee.type !== "MemberExpression") return;
        const method = propertyName(node.callee);
        if (method === "localeCompare") {
          context.report({ node, messageId: "preferSharedCollator" });
          return;
        }
        if (!method || !localeMethods.has(method)) return;
        context.report({ node, messageId: "preferSharedFormatter", data: { method } });
      },
    };
  },
});
