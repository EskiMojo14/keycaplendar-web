// @ts-check

const testOrStoryFilename = /\.(?:browser|node|e2e)\.test\.[jt]sx?$|\.stories\.[jt]sx?$/;
const copyModuleFilename = /(?:^|\/)(?:-copy|copy)\.[jt]sx?$/;
const routeModuleSpecifier = /(?:^|\/)routes\//;

/** @param {string} filename */
export function normalizedFilename(filename) {
  return filename.replaceAll("\\", "/");
}

/** @param {string} filename */
export function isProjectSource(filename) {
  return normalizedFilename(filename).includes("/src/");
}

/** @param {string} filename */
export function isTestOrStory(filename) {
  return testOrStoryFilename.test(normalizedFilename(filename));
}

/** @param {string} filename */
export function isProductionSource(filename) {
  if (!isProjectSource(filename) || isTestOrStory(filename)) {
    return false;
  }

  return !copyModuleFilename.test(normalizedFilename(filename));
}

/**
 * @param {import("vite-plus/lint/plugins").ESTree.MemberExpression} memberExpression
 * @returns {string | undefined}
 */
export function propertyName(memberExpression) {
  if (!memberExpression.computed && memberExpression.property.type === "Identifier") {
    return memberExpression.property.name;
  }

  if (
    memberExpression.computed &&
    memberExpression.property.type === "Literal" &&
    typeof memberExpression.property.value === "string"
  ) {
    return memberExpression.property.value;
  }

  return undefined;
}

/** @param {import("vite-plus/lint/plugins").ESTree.MemberExpression} node */
export function isRuntimeEnvironmentAccess(node) {
  if (propertyName(node) !== "env") {
    return false;
  }

  if (node.object.type === "Identifier" && node.object.name === "process") {
    return true;
  }

  return (
    node.object.type === "MetaProperty" &&
    node.object.meta.name === "import" &&
    node.object.property.name === "meta"
  );
}

/** @param {string} source */
export function isRouteModule(source) {
  return routeModuleSpecifier.test(source.replaceAll("#", ""));
}

/**
 * @param {import("vite-plus/lint/plugins").ESTree.ImportDeclaration} declaration
 * @param {import("vite-plus/lint/plugins").ESTree.ImportSpecifier} specifier
 */
export function isTypeOnlyImport(declaration, specifier) {
  return declaration.importKind === "type" || specifier.importKind === "type";
}

/**
 * @param {import("vite-plus/lint/plugins").ESTree.JSXAttribute} attribute
 * @returns {string | undefined}
 */
export function jsxAttributeStringValue(attribute) {
  if (attribute.value?.type === "Literal") {
    return typeof attribute.value.value === "string" ? attribute.value.value : undefined;
  }

  if (
    attribute.value?.type === "JSXExpressionContainer" &&
    attribute.value.expression.type === "Literal" &&
    typeof attribute.value.expression.value === "string"
  ) {
    return attribute.value.expression.value;
  }

  return undefined;
}
