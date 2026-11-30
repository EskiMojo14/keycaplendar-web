// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { isProjectSource, isTestOrStory, normalizedFilename, propertyName } from "./helpers.js";

/** @typedef {import("vite-plus/lint/plugins").ESTree.CallExpression} CallExpression */

export default defineRule({
  meta: {
    messages: {
      groupListeners:
        "Group multiple event listeners with radEventListeners from rad-event-listeners.",
    },
  },
  create(context) {
    const filename = normalizedFilename(context.filename);
    if (!isProjectSource(filename) || isTestOrStory(filename)) return {};

    // Calls are counted per function so listeners in separate callbacks stay independent.
    /** @type {Array<Array<CallExpression>>} */
    const scopes = [[]];

    const enterScope = () => {
      scopes.push([]);
    };
    const exitScope = () => {
      const calls = scopes.pop() ?? [];
      if (calls.length < 2) return;
      for (const node of calls) context.report({ node, messageId: "groupListeners" });
    };

    return {
      FunctionDeclaration: enterScope,
      FunctionExpression: enterScope,
      ArrowFunctionExpression: enterScope,
      "FunctionDeclaration:exit": exitScope,
      "FunctionExpression:exit": exitScope,
      "ArrowFunctionExpression:exit": exitScope,
      "Program:exit": exitScope,
      CallExpression(node) {
        if (node.callee.type !== "MemberExpression") return;
        if (propertyName(node.callee) !== "addEventListener") return;
        scopes.at(-1)?.push(node);
      },
    };
  },
});
