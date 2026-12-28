/*
 * Adapted from EskiMojo14/eskimojo:
 * https://github.com/EskiMojo14/eskimojo/blob/main/vite/symbols.ts
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import * as nodeUrl from "node:url";

import { runnerImport, type Plugin } from "vite-plus";

import { symbolsUrl } from "../src/shared/components/symbol";

const sourcePattern = /\.[jt]sx$/;

interface Options {
  /** Names used in interpolated children, which cannot be extracted statically. */
  knownSymbols?: Array<string>;
  /**
   * Load registered names at build time so changing their dependencies does not
   * restart the dev server.
   */
  knownSymbolsModule?: string;
}

type AstNode = Record<string, unknown>;

function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && "type" in value;
}

function collectSymbols(node: unknown, symbols: Set<string>): boolean {
  if (!isNode(node)) return false;

  if (node.type === "JSXExpressionContainer") return collectSymbols(node.expression, symbols);

  if (typeof node.value === "string") {
    symbols.add(node.value.trim());
    return true;
  }

  if (node.type === "TemplateLiteral" && Array.isArray(node.quasis) && node.quasis.length === 1) {
    const [quasi] = node.quasis;
    const cooked = isNode(quasi) && isNode(quasi.value) ? quasi.value.cooked : undefined;
    if (typeof cooked !== "string") return false;

    symbols.add(cooked.trim());
    return true;
  }

  if (node.type !== "ConditionalExpression") return false;

  const consequentKnown = collectSymbols(node.consequent, symbols);
  const alternateKnown = collectSymbols(node.alternate, symbols);

  return consequentKnown && alternateKnown;
}

function visit(node: unknown, onElement: (node: AstNode) => void): void {
  if (!isNode(node)) return;

  if (node.type === "JSXElement") onElement(node);

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const child of value) visit(child, onElement);
      continue;
    }

    visit(value, onElement);
  }
}

function getAttributes(element: AstNode): Array<AstNode> {
  const opening = element.openingElement;
  if (!isNode(opening) || !Array.isArray(opening.attributes)) return [];

  return opening.attributes.filter(isNode);
}

function isMdSymbol(element: AstNode): boolean {
  const opening = element.openingElement;
  if (!isNode(opening) || !isNode(opening.name)) return false;

  return opening.name.type === "JSXIdentifier" && opening.name.name === "MdSymbol";
}

function findAttribute(element: AstNode, name: string): AstNode | undefined {
  return getAttributes(element).find(
    (attribute) =>
      attribute.type === "JSXAttribute" && isNode(attribute.name) && attribute.name.name === name,
  );
}

/** The node holding the element's children, or `undefined` when they are not a single value. */
function findChildNode(element: AstNode): unknown {
  const children = Array.isArray(element.children)
    ? element.children.filter(
        (child: unknown) =>
          isNode(child) &&
          !(child.type === "JSXText" && typeof child.value === "string" && !child.value.trim()),
      )
    : [];

  if (children.length === 1) return children[0];
  if (children.length) return undefined;

  return findAttribute(element, "children")?.value;
}

/** Whether the element declares its dynamic children registered with a literal `registered` prop. */
function isMarkedRegistered(element: AstNode): boolean {
  const attribute = findAttribute(element, "registered");
  if (!attribute) return false;

  const value = attribute.value;
  if (value === null) return true;

  return isNode(value) && isNode(value.expression) && value.expression.value === true;
}

function getLocation(code: string, position: number) {
  const precedingLines = code.slice(0, position).split("\n");

  return {
    line: precedingLines.length,
    column: precedingLines.at(-1)?.length ?? 0,
  };
}

export default function materialSymbols({
  knownSymbols = [],
  knownSymbolsModule,
}: Options = {}): Array<Plugin> {
  const usedSymbols = new Set<string>();

  function addSymbolNames(source: string): string {
    if (!usedSymbols.size) return source;

    // Google Fonts requires alphabetically sorted names.
    // oxlint-disable-next-line unicorn/no-array-sort
    const names = [...usedSymbols].sort().join(",");
    return source.replaceAll(symbolsUrl, `${symbolsUrl}&icon_names=${names}`);
  }

  return [
    {
      name: "used-symbols:collect",
      enforce: "pre",
      apply: "build",
      buildStart: {
        // Registered names can come from files other plugins generate as the build starts.
        order: "post",
        async handler() {
          usedSymbols.clear();
          const registeredSymbols = [...knownSymbols];

          if (knownSymbolsModule) {
            const { module } = await runnerImport<{ default: Array<string> }>(knownSymbolsModule, {
              resolve: {
                alias: { "#": nodeUrl.fileURLToPath(new URL("../src", import.meta.url)) },
              },
            });
            registeredSymbols.push(...module.default);
          }

          for (const symbol of registeredSymbols) {
            const name = symbol.trim();
            if (!name)
              this.error("Registered Material Symbol names must not be empty or whitespace.");
            usedSymbols.add(name);
          }
        },
      },
      // Collect from the authored JSX, before the React Compiler can move children
      // out of the element and before production builds drop source maps.
      transform(code, id) {
        const [file = id, query] = id.split("?");
        // Query variants, such as route code splits, derive from a file collected without one.
        if (query !== undefined || !sourcePattern.test(file) || !code.includes("MdSymbol")) return;

        const lang = file.endsWith(".tsx") ? "tsx" : "jsx";

        visit(this.parse(code, { lang }), (element) => {
          if (!isMdSymbol(element)) return;

          const children = findChildNode(element);
          if (collectSymbols(children, usedSymbols) || isMarkedRegistered(element)) return;

          const position = isNode(children) ? children.start : element.start;
          const { line, column } = getLocation(code, typeof position === "number" ? position : 0);

          this.warn({
            id,
            loc: { file, line, column },
            message:
              `${file}:${line}:${column + 1}: ` +
              "Unresolved dynamic MdSymbol children; add all possible names to vite/known-symbols.ts and pass `registered`.",
          });
        });
      },
    },
    {
      name: "used-symbols:post",
      enforce: "post",
      apply: "build",
      // Add names before file names are hashed. Assets are cached as immutable, so a
      // changed list under an unchanged file name would leave browsers with the old one.
      renderChunk(code) {
        if (!usedSymbols.size || !code.includes(symbolsUrl)) return null;

        return { code: addSymbolNames(code), map: null };
      },
      generateBundle(_options, bundle) {
        for (const output of Object.values(bundle)) {
          if (output.type !== "asset" || !output.fileName.endsWith(".html")) continue;
          if (typeof output.source === "string") output.source = addSymbolNames(output.source);
        }
      },
    },
  ];
}
