import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";

import GithubIcon from "#/shared/assets/icons/github.svg?react";
import { ExternalLinkButton } from "#/shared/components/buttons/button";

import * as copy from "./copy";

const footerBem = BEMHelper("site-footer");

export function Footer({ className, ...props }: ComponentPropsWithRef<"footer">) {
  return (
    <footer {...props} {...footerBem({ extra: className })}>
      <ExternalLinkButton
        href="https://github.com/EskiMojo14/keycaplendar-web"
        color="text"
        size="extra-small"
        icon={<GithubIcon aria-hidden="true" fill="currentColor" height="1em" width="1em" />}
      >
        {copy.github}
      </ExternalLinkButton>
    </footer>
  );
}
