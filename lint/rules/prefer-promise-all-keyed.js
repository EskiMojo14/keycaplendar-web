// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { propertyName } from "./helpers.js";

/** @typedef {import("vite-plus/lint/plugins").ESTree.Node} Node */

/**
 * Whether a node is a `Promise.all` call, awaited or not.
 * @param {Node | null | undefined} node
 */
function isPromiseAll(node) {
  const call = node?.type === "AwaitExpression" ? node.argument : node;
  if (call?.type !== "CallExpression" || call.callee.type !== "MemberExpression") return false;
  const { object } = call.callee;
  return (
    object.type === "Identifier" && object.name === "Promise" && propertyName(call.callee) === "all"
  );
}

export default defineRule({
  meta: {
    messages: {
      preferKeyed:
        "Prefer promiseAllKeyed from #/utils, so each result is named, unless result order matters.",
    },
  },
  create(context) {
    return {
      // Destructuring by position reads different results by index, which keys would name.
      VariableDeclarator(node) {
        if (node.id.type === "ArrayPattern" && isPromiseAll(node.init)) {
          context.report({ node: node.init ?? node, messageId: "preferKeyed" });
        }
      },
      AssignmentExpression(node) {
        if (node.left.type === "ArrayPattern" && isPromiseAll(node.right)) {
          context.report({ node: node.right, messageId: "preferKeyed" });
        }
      },
    };
  },
});
