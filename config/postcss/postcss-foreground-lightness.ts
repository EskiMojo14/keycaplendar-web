import { rule } from "postcss";
import type { Declaration, PluginCreator } from "postcss";
import valueParser from "postcss-value-parser";

import {
  foregroundGradeProperty,
  foregroundIsLightProperty,
  isDerivedLightnessProperty,
  isPaletteColorProperty,
  lightnessProperty,
  schemeLightnessValue,
  schemeLightnessProperties,
} from "#/shared/lib/palette/foreground-lightness.ts";

type ValueNode = valueParser.Node;
type FunctionNode = valueParser.FunctionNode;

const isVar = (node: ValueNode): node is FunctionNode =>
  node.type === "function" && node.value.toLowerCase() === "var";

function findFirstVar(nodes: Array<ValueNode>): FunctionNode | undefined {
  for (const node of nodes) {
    if (node.type !== "function") continue;
    if (node.value.toLowerCase() === "var") return node;
    const nested = findFirstVar(node.nodes);
    if (nested) return nested;
  }
  return undefined;
}

const varName = (node: FunctionNode) => node.nodes.find((child) => child.type === "word")?.value;

function lightnessOfVar(node: FunctionNode): string | undefined {
  const name = varName(node);
  if (!name?.startsWith("--")) return undefined;

  if (isPaletteColorProperty(name)) return `var(${lightnessProperty(name)})`;

  const comma = node.nodes.findIndex((child) => child.type === "div" && child.value === ",");
  const fallback = comma === -1 ? undefined : lightnessOfValue(node.nodes.slice(comma + 1));
  const property = lightnessProperty(name);
  return fallback ? `var(${property}, ${fallback})` : `var(${property})`;
}

function lightnessOfValue(nodes: Array<ValueNode>): string | undefined {
  const node = findFirstVar(nodes);
  return node && lightnessOfVar(node);
}

function collectVarNames(nodes: Array<ValueNode>, names: Set<string>) {
  valueParser.walk(nodes, (node) => {
    if (!isVar(node)) return;
    const name = varName(node);
    if (name) names.add(name);
  });
}

/** A lone color expression, such as var(--x) or color-mix(…), that starts from a palette token. */
function isPaletteColorValue(nodes: Array<ValueNode>) {
  const significant = nodes.filter((node) => node.type !== "space" && node.type !== "comment");
  if (significant.length !== 1 || significant[0]?.type !== "function") return false;
  const node = findFirstVar(significant);
  const name = node && varName(node);
  return name !== undefined && isPaletteColorProperty(name);
}

/**
 * Pairs every `color` declaration with a flag for whether that color is light,
 * so typography can lower the grade of light text on dark backgrounds.
 * Custom properties that feed `color` get a matching `-is-light` twin, and
 * `font` shorthands are followed by the grade they would otherwise reset.
 */
export const postcssForegroundLightness: PluginCreator<void> = () => ({
  postcssPlugin: "local-foreground-lightness",
  OnceExit(root) {
    const customProperties = new Map<string, Array<Declaration>>();
    const colorDeclarations: Array<Declaration> = [];
    const fontDeclarations: Array<Declaration> = [];
    const colorSources = new Set<string>();

    root.walkDecls((decl) => {
      const prop = decl.prop.toLowerCase();
      if (prop === "font") {
        fontDeclarations.push(decl);
      } else if (prop === "color") {
        colorDeclarations.push(decl);
        collectVarNames(valueParser(decl.value).nodes, colorSources);
      } else if (decl.prop.startsWith("--") && !isDerivedLightnessProperty(decl.prop)) {
        const declarations = customProperties.get(decl.prop) ?? [];
        declarations.push(decl);
        customProperties.set(decl.prop, declarations);
      }
    });

    const pending = [...colorSources];
    for (let name = pending.pop(); name !== undefined; name = pending.pop()) {
      for (const decl of customProperties.get(name) ?? []) {
        const referenced = new Set<string>();
        collectVarNames(valueParser(decl.value).nodes, referenced);
        for (const reference of referenced) {
          if (colorSources.has(reference)) continue;
          colorSources.add(reference);
          pending.push(reference);
        }
      }
    }

    for (const decl of fontDeclarations) {
      // The font shorthand resets font-variation-settings, discarding the grade.
      decl.cloneAfter({
        prop: "font-variation-settings",
        value: `"GRAD" var(${foregroundGradeProperty})`,
      });
    }

    for (const decl of colorDeclarations) {
      const lightness = lightnessOfValue(valueParser(decl.value).nodes);
      if (lightness) decl.cloneAfter({ prop: foregroundIsLightProperty, value: lightness });
    }

    for (const [name, declarations] of customProperties) {
      for (const decl of declarations) {
        const { nodes } = valueParser(decl.value);
        if (isPaletteColorProperty(name)) {
          // Re-pointed palette tokens, e.g. --md-sys-color-primary: var(--md-extended-color-red-color).
          const source = isPaletteColorValue(nodes) ? findFirstVar(nodes) : undefined;
          const sourceName = source && varName(source);
          if (!sourceName) continue;
          const target = schemeLightnessProperties(name);
          const origin = schemeLightnessProperties(sourceName);
          decl
            .cloneAfter({ prop: target.dark, value: `var(${origin.dark})` })
            .cloneBefore({ prop: target.light, value: `var(${origin.light})` })
            .cloneAfter({
              prop: lightnessProperty(name),
              value: `var(${lightnessProperty(sourceName)})`,
            });
          continue;
        }
        if (!colorSources.has(name) && !isPaletteColorValue(nodes)) continue;
        const lightness = lightnessOfValue(nodes);
        if (lightness) decl.cloneAfter({ prop: lightnessProperty(name), value: lightness });
      }
    }

    const paletteTokens = [...colorSources].filter(isPaletteColorProperty);
    if (paletteTokens.length === 0) return;

    const aliases = rule({ selector: ":root, [data-theme], [data-contrast]", source: root.source });
    for (const token of paletteTokens) {
      aliases.append({
        prop: lightnessProperty(token),
        value: schemeLightnessValue(token),
        source: root.source,
      });
    }
    root.append(aliases);
  },
});

postcssForegroundLightness.postcss = true;
