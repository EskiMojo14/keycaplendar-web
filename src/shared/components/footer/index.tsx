import type { ComponentPropsWithRef, ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import DiscordIcon from "#/shared/assets/icons/discord.svg?react";
import GithubIcon from "#/shared/assets/icons/github.svg?react";
import KofiIcon from "#/shared/assets/icons/kofi.svg?react";
import { ExternalLinkButton, InternalLinkButton } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol";
import { Wordmark } from "#/shared/components/wordmark";

import * as copy from "./copy";

const footerBem = BEMHelper("site-footer");

const contactEmail = "keycaplendar@gmail.com";
const contactHref = `mailto:${contactEmail}?subject=${encodeURIComponent(copy.contact.subject)}`;

const linkProps = { color: "text", size: "extra-small" } as const;
const newTabProps = { target: "_blank", rel: "noopener noreferrer" } as const;
const iconProps = {
  "aria-hidden": true,
  fill: "currentColor",
  height: "1em",
  width: "1em",
} as const;

function LinkColumn({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div {...footerBem("column")}>
      <h2 {...footerBem("heading")}>{heading}</h2>
      <ul {...footerBem("links")}>{children}</ul>
    </div>
  );
}

export function Footer({ className, ...props }: ComponentPropsWithRef<"footer">) {
  return (
    <footer {...props} {...footerBem({ extra: className })}>
      <div {...footerBem("content")}>
        <div {...footerBem("introduction")}>
          <div {...footerBem("wordmark")}>
            <Wordmark />
          </div>
          <p {...footerBem("credits")}>{copy.credits}</p>
        </div>
        <div {...footerBem("columns")}>
          <LinkColumn heading={copy.community.heading}>
            <li>
              <ExternalLinkButton
                {...linkProps}
                {...newTabProps}
                href="https://discord.gg/zrcN3qF"
                icon={<DiscordIcon {...iconProps} />}
              >
                {copy.community.discord}
              </ExternalLinkButton>
            </li>
            <li>
              <ExternalLinkButton
                {...linkProps}
                {...newTabProps}
                href="https://github.com/EskiMojo14/keycaplendar-web"
                icon={<GithubIcon {...iconProps} />}
              >
                {copy.community.github}
              </ExternalLinkButton>
            </li>
          </LinkColumn>
          <LinkColumn heading={copy.support.heading}>
            <li>
              <ExternalLinkButton
                {...linkProps}
                {...newTabProps}
                href="https://github.com/sponsors/EskiMojo14"
                icon={<MdSymbol>favorite</MdSymbol>}
              >
                {copy.support.githubSponsors}
              </ExternalLinkButton>
            </li>
            <li>
              <ExternalLinkButton
                {...linkProps}
                {...newTabProps}
                href="https://ko-fi.com/eskimojo"
                icon={<KofiIcon {...iconProps} />}
              >
                {copy.support.kofi}
              </ExternalLinkButton>
            </li>
          </LinkColumn>
          <LinkColumn heading={copy.contact.heading}>
            <li>
              <ExternalLinkButton
                {...linkProps}
                href={contactHref}
                icon={<MdSymbol>mail</MdSymbol>}
                tooltip={contactEmail}
              >
                {copy.contact.email}
              </ExternalLinkButton>
            </li>
          </LinkColumn>
        </div>
        <ul {...footerBem("legal")}>
          <li>
            <InternalLinkButton {...linkProps} to="/privacy">
              {copy.legal.privacy}
            </InternalLinkButton>
          </li>
          <li>
            <InternalLinkButton {...linkProps} to="/terms">
              {copy.legal.terms}
            </InternalLinkButton>
          </li>
        </ul>
      </div>
    </footer>
  );
}
