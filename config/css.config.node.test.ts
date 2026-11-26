import postcss from "postcss";
import { expect, test } from "vite-plus/test";

import { code } from "#/utils";

import { cssConfig } from "./css.config.ts";

test("processes variables, nesting, calculations, custom media and alpha colors", async () => {
  const result = await postcss(cssConfig.postcss.plugins).process(
    code.css`
      $spacing: 8px;
      .card {
        padding: calc($spacing * 2);
        & .icon { color: alpha(from var(--color) / 50%); }
      }
      @media (--phone) { .card { padding: $spacing; } }
      @media (--modal-sidebar) { .card { margin: 0; } }
    `,
    { from: undefined },
  );

  expect(result.css).toContain("padding: calc(16px)");
  expect(result.css).toContain(".card .icon");
  expect(result.css).toContain("rgb(from var(--color) r g b / 50%)");
  expect(result.css).toContain("@media (max-width: 599px)");
  expect(result.css).not.toContain("--modal-sidebar");
  expect(result.css).not.toContain("$spacing");
});

test("resolves multiple extends within one rule", async () => {
  const result = await postcss(cssConfig.postcss.plugins).process(
    code.css`
      %heading { font-weight: 700; }
      %spacing { margin: 0; }
      .title {
        @extend %heading;
        @extend %spacing;
      }
    `,
    { from: undefined },
  );

  const declarations: Array<string> = [];
  result.root.walkRules(".title", (rule) => {
    rule.walkDecls((decl) => {
      declarations.push(`${decl.prop}: ${decl.value}`);
    });
  });
  expect(declarations).toContain("font-weight: 700");
  expect(declarations).toContain("margin: 0");
  expect(result.css).not.toContain("@extend");
});

test("reports an extend with no matching selector", async () => {
  await expect(
    postcss(cssConfig.postcss.plugins).process(code.css`.title { @extend %missing; }`, {
      from: undefined,
    }),
  ).rejects.toThrow('Unused extend at-rule "%missing"');
});
