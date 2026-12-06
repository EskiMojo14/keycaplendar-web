// @ts-check

import { defineRule } from "vite-plus/lint/plugins";

const moduleExtension = /\.(?:[cm]?[jt]sx?)$/;
const indexSpecifier = /\/index$/;
const localSpecifier = /^(?:\.{1,2}\/|#)/;

export default defineRule({
  meta: {
    fixable: "code",
    messages: {
      preferDirectory:
        "Use extensionless local imports and import directories instead of index modules.",
    },
  },
  create(context) {
    /**
     * @param {import("vite-plus/lint/plugins").ESTree.Node | null | undefined} source
     */
    const reportNonCanonicalSpecifier = (source) => {
      if (source?.type !== "Literal" || typeof source.value !== "string") {
        return;
      }

      const specifier = source.value;
      if (!localSpecifier.test(specifier)) {
        return;
      }

      const withoutExtension = specifier.replace(moduleExtension, "");
      const replacement = withoutExtension.replace(indexSpecifier, "");
      if (replacement === specifier) {
        return;
      }

      context.report({
        node: source,
        messageId: "preferDirectory",
        fix(fixer) {
          const rawSpecifier = context.sourceCode.getText(source);
          const quote = rawSpecifier.charAt(0);
          const closingQuote = rawSpecifier.charAt(rawSpecifier.length - 1);
          return fixer.replaceText(source, `${quote}${replacement}${closingQuote}`);
        },
      });
    };

    return {
      ImportDeclaration(node) {
        reportNonCanonicalSpecifier(node.source);
      },
      ExportAllDeclaration(node) {
        reportNonCanonicalSpecifier(node.source);
      },
      ExportNamedDeclaration(node) {
        reportNonCanonicalSpecifier(node.source);
      },
      ImportExpression(node) {
        reportNonCanonicalSpecifier(node.source);
      },
      TSImportType(node) {
        reportNonCanonicalSpecifier(node.source);
      },
    };
  },
});
