import { code } from "#/utils";

interface ContrastDeclarations {
  standard: string;
  medium: string;
  high: string;
}

// Mirrors the contrast selectors in src/shared/styles/theme.css.
export function contrastStylesheet(selector: string, declarations: ContrastDeclarations): string {
  const { standard, medium, high } = declarations;
  return [
    code.css`${selector},[data-contrast="standard"] ${selector}{${standard}}`,
    code.css`@media (prefers-contrast:more){:where(:root:not([data-contrast]),[data-contrast="system"]) ${selector}{${high}}}`,
    code.css`[data-contrast="medium"] ${selector}{${medium}}`,
    code.css`[data-contrast="high"] ${selector}{${high}}`,
  ].join("\n");
}
