import { materialShape } from "@kyralabs/m3e-shapes";
import type { PayloadAction } from "@reduxjs/toolkit";
import { useEffect, useId, useRef, useState } from "react";
import type { SubmitEvent } from "react";
import BEMHelper from "react-bem-helper";
import { useLocalSlice } from "use-local-slice";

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

type Step =
  | { name: "link" }
  | { name: "email"; alert?: string }
  | { name: "code"; email: string; error?: string };

type Method = "link" | "email" | "code" | "github";

interface SignInState {
  step: Step;
  /** The method in progress. It stays set once signed in, while the page redirects. */
  busy: Method | null;
}

interface InitialStateOptions {
  callbackError: boolean;
  hasLink: boolean;
}

function getInitialState({ callbackError, hasLink }: InitialStateOptions): SignInState {
  if (hasLink) return { step: { name: "link" }, busy: null };
  const alert = callbackError ? copy.signIn.callbackError : undefined;
  return { step: { name: "email", alert }, busy: null };
}

const signInReducers = {
  started(state: SignInState, { payload }: PayloadAction<Method>) {
    state.busy = payload;
  },
  failed(state: SignInState) {
    state.busy = null;
  },
  emailSent(state: SignInState, { payload }: PayloadAction<string>) {
    state.step = { name: "code", email: payload };
    state.busy = null;
  },
  codeRejected(state: SignInState) {
    if (state.step.name === "code") state.step.error = copy.checkEmail.invalidCode;
    state.busy = null;
  },
  codeEdited(state: SignInState) {
    if (state.step.name === "code") state.step.error = undefined;
  },
  linkRejected(state: SignInState) {
    state.step = { name: "email", alert: copy.emailLink.expired };
    state.busy = null;
  },
  emailRequested(state: SignInState) {
    state.step = { name: "email" };
  },
};

export function SignInPanel({
  callbackError = false,
  signInWithGithub,
  sendEmail,
  verifyCode,
  verifyLink,
  onError,
}: SignInPanelProps) {
  const [{ step, busy }, actions] = useLocalSlice({
    initialState: getInitialState({ callbackError, hasLink: verifyLink !== undefined }),
    reducers: signInReducers,
  });
  const [email, setEmail] = useState("");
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

  async function handleEmailSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    actions.started("email");
    try {
      const result = await sendEmail(address);
      if (result === "sent") {
        actions.emailSent(address);
        return;
      }
      actions.failed();
      onError(copy.signIn.rateLimited);
    } catch (error) {
      console.error("Could not send the sign-in email.", error);
      actions.failed();
      onError(copy.signIn.sendError);
    }
  }

  async function handleCodeSubmit(event: SubmitEvent<HTMLFormElement>, address: string) {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get("code");
    if (typeof code !== "string") return;
    actions.started("code");
    try {
      if (await verifyCode({ email: address, code: code.trim() })) return;
      actions.codeRejected();
      codeRef.current?.focus();
    } catch (error) {
      console.error("Could not verify the sign-in code.", error);
      actions.failed();
      onError(copy.checkEmail.verifyError);
    }
  }

  async function handleLink(verify: () => Promise<boolean>) {
    actions.started("link");
    try {
      if (await verify()) return;
      actions.linkRejected();
    } catch (error) {
      console.error("Could not verify the sign-in link.", error);
      actions.failed();
      onError(copy.emailLink.verifyError);
    }
  }

  async function handleGithub() {
    actions.started("github");
    try {
      await signInWithGithub();
    } catch (error) {
      console.error("Could not start sign-in.", error);
      actions.failed();
      onError(copy.signIn.githubError);
    }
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
              loading={busy === "link"}
              icon={<MdSymbol>login</MdSymbol>}
              onClick={() => handleLink(verifyLink)}
            >
              {copy.emailLink.continue}
            </Button>
            <Button color="text" disabled={busy !== null} onClick={() => actions.emailRequested()}>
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
                error={step.error}
                onChange={() => actions.codeEdited()}
                leadingIcon={<MdSymbol>key</MdSymbol>}
              />
              <Button
                type="submit"
                color="filled"
                size="medium"
                loading={busy === "code"}
                icon={<MdSymbol>login</MdSymbol>}
              >
                {copy.checkEmail.verify}
              </Button>
              <Button
                type="button"
                color="text"
                disabled={busy !== null}
                onClick={() => actions.emailRequested()}
              >
                {copy.checkEmail.differentEmail}
              </Button>
            </form>
          </FieldRequirements>
        }
      />
    );
  }

  const alert = step.name === "email" ? step.alert : undefined;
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
          {alert && <p role="alert">{alert}</p>}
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
                loading={busy === "email"}
                disabled={busy === "github"}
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
            loading={busy === "github"}
            disabled={busy === "email"}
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
