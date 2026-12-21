// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

export default defineRule({
  meta: {
    messages: {
      preferWithResolvers:
        "Use an existing promise API or Promise.withResolvers() instead of a Promise executor. Keep the constructor for one-line adapters, such as new Promise(requestAnimationFrame).",
    },
  },
  create(context) {
    return {
      NewExpression(node) {
        if (node.callee.type !== "Identifier" || node.callee.name !== "Promise") return;
        const [executor] = node.arguments;
        // A function passed by reference, or an arrow returning one expression, adapts a
        // callback in one line.
        if (executor?.type === "ArrowFunctionExpression" && executor.body.type !== "BlockStatement")
          return;
        if (executor?.type !== "ArrowFunctionExpression" && executor?.type !== "FunctionExpression")
          return;
        context.report({ node, messageId: "preferWithResolvers" });
      },
    };
  },
});
