// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { propertyName } from "./helpers.js";

/** @typedef {import("vite-plus/lint/plugins").ESTree.FunctionBody} FunctionBody */
/** @typedef {import("vite-plus/lint/plugins").ESTree.Expression} Expression */

/**
 * Whether an executor body only starts a timer.
 * @param {FunctionBody | Expression} body
 */
function onlyStartsTimer(body) {
  const expression =
    body.type === "BlockStatement" &&
    body.body.length === 1 &&
    body.body[0]?.type === "ExpressionStatement"
      ? body.body[0].expression
      : body;
  if (expression.type !== "CallExpression") return false;
  const { callee } = expression;
  if (callee.type === "Identifier") return callee.name === "setTimeout";
  return callee.type === "MemberExpression" && propertyName(callee) === "setTimeout";
}

export default defineRule({
  meta: {
    messages: {
      preferDelay: "Use delay from msw instead of a Promise around setTimeout.",
      preferWithResolvers:
        "Use an existing promise API or Promise.withResolvers() instead of a Promise executor. Keep the constructor for one-line adapters, such as new Promise(requestAnimationFrame).",
    },
    schema: [
      {
        type: "object",
        properties: { preferDelay: { type: "boolean" } },
        additionalProperties: false,
      },
    ],
    defaultOptions: [{ preferDelay: false }],
  },
  create(context) {
    const [options] = context.options;
    const preferDelay =
      typeof options === "object" &&
      options !== null &&
      !Array.isArray(options) &&
      options.preferDelay === true;
    return {
      NewExpression(node) {
        if (node.callee.type !== "Identifier" || node.callee.name !== "Promise") return;
        const [executor] = node.arguments;
        if (executor?.type !== "ArrowFunctionExpression" && executor?.type !== "FunctionExpression")
          return;
        const { body } = executor;
        if (!body) return;
        if (preferDelay && onlyStartsTimer(body)) {
          context.report({ node, messageId: "preferDelay" });
          return;
        }
        // An arrow returning one expression adapts a callback in one line.
        if (body.type !== "BlockStatement") return;
        context.report({ node, messageId: "preferWithResolvers" });
      },
    };
  },
});
