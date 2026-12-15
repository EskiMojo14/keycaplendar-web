/*
 * Adapted from EskiMojo14/eskimojo:
 * https://github.com/EskiMojo14/eskimojo/blob/main/vite/server-fn-registry.ts
 * Copyright (c) 2026 eskimojo. Licensed under MIT; see THIRD_PARTY_NOTICES.
 */
import * as fsPromises from "node:fs/promises";
import * as path from "node:path";

import { transformWithOxc, type Plugin } from "vite-plus";

interface ServerFnMetadata {
  id: string;
  name: string;
  filename: string;
}

function isNode(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && "type" in value;
}

function nameOf(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  const name = node.type === "Identifier" ? node.name : node.value;
  return typeof name === "string" ? name : undefined;
}

function metadataFrom(node: unknown): ServerFnMetadata {
  if (!isNode(node) || node.type !== "ObjectExpression" || !Array.isArray(node.properties))
    throw new Error("Expected literal createServerRpc metadata.");
  const fields = new Map<string, string>();
  for (const property of node.properties) {
    if (!isNode(property) || property.type !== "Property" || property.computed)
      throw new Error("Unsupported createServerRpc metadata property.");
    const key = nameOf(property.key);
    if (key !== "id" && key !== "name" && key !== "filename") continue;
    if (
      !isNode(property.value) ||
      property.value.type !== "Literal" ||
      typeof property.value.value !== "string" ||
      !property.value.value
    )
      throw new Error(`Expected a non-empty literal createServerRpc ${key}.`);
    if (fields.has(key)) throw new Error(`Duplicate createServerRpc ${key}.`);
    fields.set(key, property.value.value);
  }
  const id = fields.get("id");
  const name = fields.get("name");
  const filename = fields.get("filename");
  if (!id || !name || !filename) throw new Error("Incomplete createServerRpc metadata.");
  return { id, name, filename };
}

function statements(ast: unknown): Array<unknown> {
  if (!isNode(ast) || ast.type !== "Program" || !Array.isArray(ast.body))
    throw new Error("Expected a JavaScript program.");
  return ast.body;
}

function exportedNames(ast: unknown): Map<string, Array<string>> {
  const exports = new Map<string, Array<string>>();
  function add(local: string | undefined, exported: string | undefined) {
    if (local && exported) exports.set(local, [...(exports.get(local) ?? []), exported]);
  }
  for (const statement of statements(ast)) {
    if (!isNode(statement)) continue;
    if (statement.type === "ExportDefaultDeclaration") {
      add(nameOf(statement.declaration), "default");
    } else if (statement.type === "ExportNamedDeclaration" && !statement.source) {
      const declaration = statement.declaration;
      if (
        isNode(declaration) &&
        declaration.type === "VariableDeclaration" &&
        Array.isArray(declaration.declarations)
      ) {
        for (const item of declaration.declarations) {
          if (isNode(item)) add(nameOf(item.id), nameOf(item.id));
        }
      }
      if (Array.isArray(statement.specifiers)) {
        for (const specifier of statement.specifiers) {
          if (isNode(specifier)) add(nameOf(specifier.local), nameOf(specifier.exported));
        }
      }
    }
  }
  return exports;
}

// This integration depends on TanStack's provider transform, not a public manifest API.
export default function serverFnRegistry(output: URL): Plugin {
  const functions = new Map<string, ServerFnMetadata>();
  let root: string;
  let base: string;
  let generated = "";
  return {
    name: "e2e-server-fn-registry",
    enforce: "post",
    apply: "build",
    applyToEnvironment: (environment) => environment.config.consumer === "server",
    configResolved(config) {
      root = config.root;
      const definedBase: unknown = config.define?.["process.env.TSS_SERVER_FN_BASE"];
      if (typeof definedBase !== "string")
        throw new Error("Missing TanStack server-function base.");
      const parsedBase: unknown = JSON.parse(definedBase);
      if (
        typeof parsedBase !== "string" ||
        !parsedBase.startsWith("/") ||
        !parsedBase.endsWith("/")
      )
        throw new Error("Expected an absolute, slash-terminated server-function base.");
      base = parsedBase;
    },
    buildStart() {
      functions.clear();
      generated = "";
    },
    transform(code, moduleId) {
      if (!code.includes("server-rpc")) return;
      const body = statements(this.parse(code));
      const imports = new Set<string>();
      for (const statement of body) {
        if (
          !isNode(statement) ||
          statement.type !== "ImportDeclaration" ||
          nameOf(statement.source) !== "@tanstack/react-start/server-rpc" ||
          !Array.isArray(statement.specifiers)
        )
          continue;
        for (const specifier of statement.specifiers) {
          if (
            !isNode(specifier) ||
            specifier.type !== "ImportSpecifier" ||
            nameOf(specifier.imported) !== "createServerRpc"
          )
            continue;
          const local = nameOf(specifier.local);
          if (local) imports.add(local);
        }
      }
      if (!imports.size) return;
      let found = false;
      for (const statement of body) {
        if (!isNode(statement)) continue;
        const declaration =
          statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
        if (
          !isNode(declaration) ||
          declaration.type !== "VariableDeclaration" ||
          !Array.isArray(declaration.declarations)
        )
          continue;
        for (const item of declaration.declarations) {
          if (
            !isNode(item) ||
            !isNode(item.init) ||
            item.init.type !== "CallExpression" ||
            !isNode(item.init.callee) ||
            item.init.callee.type !== "Identifier" ||
            !imports.has(nameOf(item.init.callee) ?? "") ||
            !Array.isArray(item.init.arguments)
          )
            continue;
          const metadata = metadataFrom(item.init.arguments[0]);
          found = true;
          const previous = functions.get(metadata.id);
          if (
            previous &&
            (previous.filename !== metadata.filename || previous.name !== metadata.name)
          )
            this.error(`Conflicting server-function ID ${metadata.id} in ${moduleId}.`);
          for (const fn of functions.values()) {
            if (
              fn.filename === metadata.filename &&
              fn.name === metadata.name &&
              fn.id !== metadata.id
            )
              this.error(`Conflicting IDs for ${metadata.filename}:${metadata.name}.`);
          }
          functions.set(metadata.id, metadata);
        }
      }
      if (!found)
        this.error(
          `No literal createServerRpc calls found in ${moduleId}; TanStack's compiler output may have changed.`,
        );
    },
    async generateBundle() {
      if (!functions.size)
        this.error("No server functions collected; TanStack's compiler output may have changed.");
      const modules = new Map<string, Map<string, string>>();
      const namesByFile = new Map<string, Map<string, Array<string>>>();
      for (const fn of functions.values()) {
        const filename = fn.filename.replaceAll("\\", "/");
        if (!filename.startsWith("src/") || filename.split("/").includes(".."))
          this.error(`Unsupported server-function source path: ${fn.filename}`);
        let names = namesByFile.get(filename);
        if (!names) {
          const source = await fsPromises.readFile(path.join(root, filename), "utf8");
          const transformed = await transformWithOxc(source, filename);
          names = exportedNames(this.parse(transformed.code));
          namesByFile.set(filename, names);
        }
        for (const exported of names.get(fn.name) ?? []) {
          const entries = modules.get(filename) ?? new Map<string, string>();
          const previous = entries.get(exported);
          if (previous && previous !== fn.id)
            this.error(`Conflicting exported server function ${filename}:${exported}.`);
          entries.set(exported, fn.id);
          modules.set(filename, entries);
        }
      }
      const entries = [...modules]
        .toSorted(([a], [b]) => a.localeCompare(b))
        .map(([filename, exports]) => {
          const specifier = `#/${filename.slice("src/".length)}`;
          const refs = [...exports]
            .toSorted(([a], [b]) => a.localeCompare(b))
            .map(
              ([name, id]) =>
                `    ${JSON.stringify(name)}: serverFnRef<typeof import(${JSON.stringify(specifier)})[${JSON.stringify(name)}]>(${JSON.stringify(`*${base}${id}`)}),`,
            )
            .join("\n");
          return `  ${JSON.stringify(filename)}: {\n${refs}\n  },`;
        })
        .join("\n");
      generated = `// Generated by vite/server-fn-registry.ts. Regenerate with vp run build.\nimport { serverFnRef } from "#e2e/fixtures/msw";\n\nexport const serverFns = {\n${entries}\n};\n`;
    },
    async writeBundle() {
      if (!generated) throw new Error("Server-function registry was not generated.");
      await fsPromises.writeFile(output, generated);
    },
  };
}
