import { materialShape } from "@kyralabs/m3e-shapes";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { SubmitEvent } from "react";
import BEMHelper from "react-bem-helper";

import GithubIcon from "#/shared/assets/icons/github.svg?react";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { FieldRequirements } from "#/shared/components/field-requirements";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

import * as copy from "./copy";

const panelBem = BEMHelper("sign-in-panel");
const puffy = materialShape("Puffy");

export type SendEmailResult = "sent" | "rate-limited";

export interface SignInPanelProps {
  /** Shows that a previous sign-in attempt failed. */
  callbackError?: boolean;
  /** Starts GitHub sign-in. The panel stays busy after it resolves, while the page redirects. */
  signInWithGithub: () => Promise<void>;
  /** Sends an email containing a sign-in link and code. */
  sendEmail: (email: string) => Promise<SendEmailResult>;
  /**
   * Verifies an emailed code. Resolve `true` once signed in (the panel stays busy while the page
   * redirects) or `false` when the code is incorrect or has expired. Reject for other failures.
   */
  verifyCode: (input: { email: string; code: string }) => Promise<boolean>;
  /**
   * Verifies an opened emailed link once the person confirms, and starts the panel on that step.
   * Resolve `true` once signed in (the panel stays busy while the page redirects) or `false` when
   * the link has expired or was already used. Reject for other failures.
   */
  verifyLink?: () => Promise<boolean>;
  /** Reports an action failure, such as by showing a snackbar. */
  onError: (message: string) => void;
}

type Step = { name: "link" } | { name: "email" } | { name: "code"; email: string };

export function SignInPanel({
  callbackError = false,
  signInWithGithub,
  sendEmail,
  verifyCode,
  verifyLink,
  onError,
}: SignInPanelProps) {
  const [step, setStep] = useState<Step>(verifyLink ? { name: "link" } : { name: "email" });
  const [linkExpired, setLinkExpired] = useState(false);
  const [email, setEmail] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const [redirecting, setRedirecting] = useState(false);
  const [sending, startSending] = useTransition();
  const [verifying, startVerifying] = useTransition();
  const [startingGithub, startGithub] = useTransition();
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const previousStep = useRef(step.name);
  const sentId = useId();

  useEffect(() => {
    if (previousStep.current === step.name) return;
    previousStep.current = step.name;
    if (step.name === "link") return;
    (step.name === "code" ? codeRef : emailRef).current?.focus();
  }, [step.name]);

  function handleEmailSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    startSending(async () => {
      try {
        const result = await sendEmail(address);
        if (result === "rate-limited") {
          onError(copy.signIn.rateLimited);
          return;
        }
        setCodeError(undefined);
        setStep({ name: "code", email: address });
      } catch (error) {
        console.error("Could not send the sign-in email.", error);
        onError(copy.signIn.sendError);
      }
    });
  }

  function handleCodeSubmit(event: SubmitEvent<HTMLFormElement>, address: string) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code");
    if (typeof code !== "string") return;
    startVerifying(async () => {
      try {
        if (await verifyCode({ email: address, code: code.trim() })) {
          setRedirecting(true);
          return;
        }
        setCodeError(copy.checkEmail.invalidCode);
        codeRef.current?.focus();
      } catch (error) {
        console.error("Could not verify the sign-in code.", error);
        onError(copy.checkEmail.verifyError);
      }
    });
  }

  function handleLink(verify: () => Promise<boolean>) {
    startVerifying(async () => {
      try {
        if (await verify()) {
          setRedirecting(true);
          return;
        }
        setLinkExpired(true);
        setStep({ name: "email" });
      } catch (error) {
        console.error("Could not verify the sign-in link.", error);
        onError(copy.emailLink.verifyError);
      }
    });
  }

  function handleGithub() {
    startGithub(async () => {
      try {
        await signInWithGithub();
        setRedirecting(true);
      } catch (error) {
        console.error("Could not start sign-in.", error);
        onError(copy.signIn.githubError);
      }
    });
  }

  if (step.name === "link" && verifyLink) {
    return (
      <EmptyState
        {...panelBem()}
        backdrop={puffy}
        icon={<MdSymbol>mark_email_read</MdSymbol>}
        title={copy.emailLink.title}
        headingLevel={2}
        supporting={<p>{copy.emailLink.description}</p>}
        action={
          <div {...panelBem({ element: "methods" })}>
            <Button
              color="filled"
              size="medium"
              loading={verifying || redirecting}
              icon={<MdSymbol>login</MdSymbol>}
              onClick={() => handleLink(verifyLink)}
            >
              {copy.emailLink.continue}
            </Button>
            <Button
              color="text"
              disabled={verifying || redirecting}
              onClick={() => setStep({ name: "email" })}
            >
              {copy.emailLink.otherMethod}
            </Button>
          </div>
        }
      />
    );
  }

  if (step.name === "code") {
    return (
      <EmptyState
        {...panelBem()}
        backdrop={puffy}
        icon={<MdSymbol>mark_email_unread</MdSymbol>}
        title={copy.checkEmail.title}
        headingLevel={2}
        supporting={
          <>
            <p id={sentId}>{copy.checkEmail.sent(step.email)}</p>
            <p>{copy.checkEmail.instructions}</p>
          </>
        }
        action={
          <FieldRequirements marking="optional">
            <form
              {...panelBem({ element: "form" })}
              onSubmit={(event) => handleCodeSubmit(event, step.email)}
            >
              <TextField
                ref={codeRef}
                label={copy.checkEmail.code}
                name="code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                maxLength={10}
                aria-describedby={sentId}
                supportingText={copy.checkEmail.codeHint}
                error={codeError}
                onChange={() => setCodeError(undefined)}
                leadingIcon={<MdSymbol>key</MdSymbol>}
              />
              <Button
                type="submit"
                color="filled"
                size="medium"
                loading={verifying || redirecting}
                icon={<MdSymbol>login</MdSymbol>}
              >
                {copy.checkEmail.verify}
              </Button>
              <Button
                type="button"
                color="text"
                disabled={verifying || redirecting}
                onClick={() => setStep({ name: "email" })}
              >
                {copy.checkEmail.differentEmail}
              </Button>
            </form>
          </FieldRequirements>
        }
      />
    );
  }

  // Only GitHub sign-in redirects from this step.
  const githubBusy = startingGithub || redirecting;
  return (
    <EmptyState
      {...panelBem()}
      backdrop={puffy}
      icon={<MdSymbol>account_circle</MdSymbol>}
      title={copy.signIn.title}
      headingLevel={2}
      supporting={
        <>
          <p>{copy.signIn.description}</p>
          {(linkExpired || callbackError) && (
            <p role="alert">{linkExpired ? copy.emailLink.expired : copy.signIn.callbackError}</p>
          )}
        </>
      }
      action={
        <div {...panelBem({ element: "methods" })}>
          <FieldRequirements marking="optional">
            <form {...panelBem({ element: "form" })} onSubmit={handleEmailSubmit}>
              <TextField
                ref={emailRef}
                type="email"
                label={copy.signIn.email}
                name="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                leadingIcon={<MdSymbol>mail</MdSymbol>}
              />
              <Button
                type="submit"
                color="filled"
                size="medium"
                loading={sending}
                disabled={githubBusy}
                icon={<MdSymbol>send</MdSymbol>}
              >
                {copy.signIn.sendEmail}
              </Button>
            </form>
          </FieldRequirements>
          <p {...panelBem({ element: "separator" })}>{copy.signIn.separator}</p>
          <Button
            color="outlined"
            size="medium"
            loading={githubBusy}
            disabled={sending}
            onClick={handleGithub}
            icon={<GithubIcon aria-hidden="true" fill="currentColor" height="1em" width="1em" />}
          >
            {copy.signIn.github}
          </Button>
        </div>
      }
    />
  );
}
