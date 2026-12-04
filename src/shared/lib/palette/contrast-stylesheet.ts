interface ContrastDeclarations {
  standard: string;
  medium: string;
  high: string;
}

// Mirrors the contrast selectors in src/shared/styles/theme.css.
export function contrastStylesheet(selector: string, declarations: ContrastDeclarations): string {
  const { standard, medium, high } = declarations;
  return [
    `${selector},[data-contrast="standard"] ${selector}{${standard}}`,
    `@media (prefers-contrast:more){:where(:root:not([data-contrast]),[data-contrast="system"]) ${selector}{${high}}}`,
    `[data-contrast="medium"] ${selector}{${medium}}`,
    `[data-contrast="high"] ${selector}{${high}}`,
  ].join("\n");
}
