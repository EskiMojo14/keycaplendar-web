/*
 * Adapted from EskiMojo14/eskimojo:
 * https://github.com/EskiMojo14/eskimojo/blob/main/vite/symbols.ts
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import * as nodeModule from "node:module";
import * as nodeUrl from "node:url";

import { runnerImport, type Plugin } from "vite-plus";

import { symbolsUrl } from "../src/shared/components/symbol";

const jsxCallNamePattern = /^(?:_?jsx(?:s|DEV)?\d*|createElement)$/;

interface Options {
  /** Names used in interpolated children, which cannot be extracted statically. */
  knownSymbols?: Array<string>;
  /**
   * Load registered names at build time so changing their dependencies does not
   * restart the dev server.
   */
  knownSymbolsModule?: string;
}

function isNode(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && "type" in value;
}

function nameOf(node: unknown): unknown {
  if (!isNode(node)) return undefined;

  return node.type === "Identifier" ? node.name : node.value;
}

function collectSymbols(node: unknown, symbols: Set<string>): boolean {
  if (!isNode(node)) return false;

  if (typeof node.value === "string") {
    symbols.add(node.value.trim());
    return true;
  }

  if (node.type !== "ConditionalExpression") return false;

  const consequentKnown = collectSymbols(node.consequent, symbols);
  const alternateKnown = collectSymbols(node.alternate, symbols);

  return consequentKnown && alternateKnown;
}

function visit(node: unknown, onCall: (node: Record<string, unknown>) => void): void {
  if (!isNode(node)) return;

  if (node.type === "CallExpression") onCall(node);

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const child of value) visit(child, onCall);
      continue;
    }

    visit(value, onCall);
  }
}

function findPropNode(call: Record<string, unknown>, prop: string): unknown {
  const args = call.arguments;
  if (!Array.isArray(args)) return undefined;

  const properties = isNode(args[1]) ? args[1].properties : undefined;
  if (!Array.isArray(properties)) return undefined;

  const property = properties.find(
    (candidate: unknown) => isNode(candidate) && nameOf(candidate.key) === prop,
  );

  return isNode(property) ? property.value : undefined;
}

function findChildNode(call: Record<string, unknown>, name: string): unknown {
  if (name === "createElement") {
    const args = call.arguments;
    return Array.isArray(args) ? args[2] : undefined;
  }

  return findPropNode(call, "children");
}

/** Whether the call site declares its dynamic children registered with a literal `registered` prop. */
function isMarkedRegistered(call: Record<string, unknown>): boolean {
  const registered = findPropNode(call, "registered");

  return isNode(registered) && registered.value === true;
}

function getSymbolName(call: Record<string, unknown>): unknown {
  const callee = call.callee;

  if (isNode(callee) && callee.type === "MemberExpression") {
    return nameOf(callee.property);
  }

  return nameOf(callee);
}

export default function materialSymbols({
  knownSymbols = [],
  knownSymbolsModule,
}: Options = {}): Array<Plugin> {
  const usedSymbols = new Set<string>();

  return [
    {
      name: "used-symbols:collect",
      enforce: "post",
      apply: "build",
      async buildStart() {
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
      transform(code, id) {
        if (!code.includes("MdSymbol")) return;

        visit(this.parse(code), (call) => {
          const name = getSymbolName(call);
          const args = call.arguments;

          if (
            typeof name !== "string" ||
            !jsxCallNamePattern.test(name) ||
            !Array.isArray(args) ||
            nameOf(args[0]) !== "MdSymbol"
          )
            return;

          const children = findChildNode(call, name);
          if (collectSymbols(children, usedSymbols) || isMarkedRegistered(call)) return;

          const position = isNode(children) ? children.start : call.start;
          const precedingLines =
            typeof position === "number" ? code.slice(0, position).split("\n") : undefined;
          const generatedLine = (precedingLines?.length ?? 1) - 1;
          const generatedColumn = precedingLines?.at(-1)?.length ?? 0;
          const combinedSourcemap = this.getCombinedSourcemap();
          const original = new nodeModule.SourceMap({
            sourceRoot: "",
            ...combinedSourcemap,
            sources: combinedSourcemap.sources.map((source) => source ?? ""),
          }).findEntry(generatedLine, generatedColumn);
          const location =
            "originalLine" in original
              ? {
                  file: original.originalSource.startsWith("file:")
                    ? nodeUrl.fileURLToPath(original.originalSource)
                    : original.originalSource,
                  line: original.originalLine + 1,
                  column: original.originalColumn,
                }
              : { file: id, line: generatedLine + 1, column: generatedColumn };

          this.warn({
            id,
            loc: location,
            message:
              `${location.file}:${location.line}:${location.column + 1}: ` +
              "Unresolved dynamic MdSymbol children; add all possible names to vite/known-symbols.ts and pass `registered`.",
          });
        });
      },
    },
    {
      name: "used-symbols:post",
      enforce: "post",
      apply: "build",
      generateBundle(_options, bundle) {
        if (!usedSymbols.size) return;

        // Google Fonts requires alphabetically sorted names.
        // oxlint-disable-next-line unicorn/no-array-sort
        const names = [...usedSymbols].sort().join(",");
        const finalUrl = `${symbolsUrl}&icon_names=${names}`;

        for (const output of Object.values(bundle)) {
          if (output.type === "chunk") {
            output.code = output.code.replaceAll(symbolsUrl, finalUrl);
            continue;
          }

          if (typeof output.source === "string" && output.fileName.endsWith(".html")) {
            output.source = output.source.replaceAll(symbolsUrl, finalUrl);
          }
        }
      },
    },
  ];
}
