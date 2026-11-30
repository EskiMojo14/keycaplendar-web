// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

import { isProductionSource, jsxAttributeStringValue } from "./helpers.js";

const userFacingAttributes = new Set(["alt", "aria-label", "placeholder", "title"]);

/**
 * @param {import("vite-plus/lint/plugins").ESTree.JSXElement} element
 */
function isDecorativeElement(element) {
  const isMaterialSymbol =
    element.openingElement.name.type === "JSXIdentifier" &&
    element.openingElement.name.name === "MdSymbol";
  const isAriaHidden = element.openingElement.attributes.some(
    (attribute) =>
      attribute.type === "JSXAttribute" &&
      attribute.name.type === "JSXIdentifier" &&
      attribute.name.name === "aria-hidden" &&
      (attribute.value === null ||
        jsxAttributeStringValue(attribute) === "true" ||
        (attribute.value.type === "JSXExpressionContainer" &&
          attribute.value.expression.type === "Literal" &&
          attribute.value.expression.value === true)),
  );

  return isMaterialSymbol || isAriaHidden;
}

export default defineRule({
  meta: {
    messages: {
      useCopyModule: "Move application-authored user-facing text to a nearby copy module.",
    },
  },
  create(context) {
    if (!isProductionSource(context.filename)) {
      return {};
    }

    return {
      JSXAttribute(node) {
        if (node.name.type !== "JSXIdentifier" || !userFacingAttributes.has(node.name.name)) {
          return;
        }

        const value = jsxAttributeStringValue(node);
        if (typeof value === "string" && value !== "") {
          context.report({ node, messageId: "useCopyModule" });
        }
      },
      JSXText(node) {
        if (!node.value.trim()) {
          return;
        }

        const parent = node.parent;
        if (parent.type === "JSXElement" && isDecorativeElement(parent)) {
          return;
        }

        context.report({ node, messageId: "useCopyModule" });
      },
      JSXExpressionContainer(node) {
        const parent = node.parent;
        if (parent.type !== "JSXElement" && parent.type !== "JSXFragment") {
          return;
        }

        if (
          node.expression.type !== "Literal" ||
          typeof node.expression.value !== "string" ||
          !node.expression.value.trim()
        ) {
          return;
        }

        if (parent.type === "JSXElement" && isDecorativeElement(parent)) {
          return;
        }

        context.report({ node, messageId: "useCopyModule" });
      },
    };
  },
});
