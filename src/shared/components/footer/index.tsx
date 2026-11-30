import BEMHelper from "react-bem-helper";

import { ExternalLinkButton } from "#/shared/components/buttons/button";

import * as copy from "./copy";

const footerBem = BEMHelper("site-footer");

export function Footer() {
  return (
    <footer {...footerBem()}>
      <ExternalLinkButton href="https://github.com/EskiMojo14/keycaplendar-web" color="text">
        {copy.github}
      </ExternalLinkButton>
    </footer>
  );
}
