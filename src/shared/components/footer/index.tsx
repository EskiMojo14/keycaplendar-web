import BEMHelper from "react-bem-helper";

import { ExternalLinkButton } from "#/shared/components/buttons/button";

const footerBem = BEMHelper("site-footer");

export function Footer() {
  return (
    <footer {...footerBem()}>
      <ExternalLinkButton href="https://github.com/EskiMojo14/keycaplendar-web" color="text">
        View on GitHub
      </ExternalLinkButton>
    </footer>
  );
}
