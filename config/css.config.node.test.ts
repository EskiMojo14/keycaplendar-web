import postcss from "postcss";
import { expect, test } from "vite-plus/test";

import { code } from "#/utils";

import { cssConfig } from "./css.config";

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

  expect(result.css).toContain(code.css`padding: calc(16px)`);
  expect(result.css).toContain(".card .icon");
  expect(result.css).toContain("rgb(from var(--color) r g b / 50%)");
  expect(result.css).toContain(code.css`@media (max-width: 599px)`);
  expect(result.css).not.toContain("--phone");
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
      declarations.push(code.css`${decl.prop}: ${decl.value}`);
    });
  });
  expect(declarations).toContain(code.css`font-weight: 700`);
  expect(declarations).toContain(code.css`margin: 0`);
  expect(result.css).not.toContain("@extend");
});

test("reports an extend with no matching selector", async () => {
  await expect(
    postcss(cssConfig.postcss.plugins).process(code.css`.title { @extend %missing; }`, {
      from: undefined,
    }),
  ).rejects.toThrow('Unused extend at-rule "%missing"');
});
