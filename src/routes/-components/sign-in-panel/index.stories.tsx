import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { SignInPanel, type SignInPanelProps } from ".";

import "./index.css";

const email = "sam@example.com";

const meta = preview.meta({
  title: "Features/Sign in/Panel",
  component: SignInPanel,
  args: {
    callbackError: false,
    signInWithGithub: fn<SignInPanelProps["signInWithGithub"]>(async () => {}),
    sendEmail: fn<SignInPanelProps["sendEmail"]>(async () => "sent"),
    verifyCode: fn<SignInPanelProps["verifyCode"]>(async () => true),
    onError: fn(),
  },
  argTypes: {
    signInWithGithub: { table: { disable: true } },
    sendEmail: { table: { disable: true } },
    verifyCode: { table: { disable: true } },
    verifyLink: { table: { disable: true } },
    onError: { table: { disable: true } },
  },
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({});

export const CallbackError = meta.story({
  args: { callbackError: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Sign-in failed. Please try again.");
  },
});

export const EmailSent = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), ` ${email} `);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await expect(args.sendEmail).toHaveBeenCalledWith(email);
    await expect(await canvas.findByRole("heading", { name: "Check your email" })).toBeVisible();
    const code = canvas.getByRole("textbox", { name: /Sign-in code/ });
    await expect(code).toHaveFocus();
    await expect(code).toHaveAccessibleDescription(
      `We've sent a sign-in link and code to ${email}. e.g. 123456`,
    );
  },
});

export const SignedInWithCode = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await userEvent.type(await canvas.findByRole("textbox", { name: /Sign-in code/ }), "123456");
    await userEvent.click(canvas.getByRole("button", { name: /^Sign in/ }));
    await expect(args.verifyCode).toHaveBeenCalledWith({ email, code: "123456" });
    await expect(canvas.getByRole("button", { name: /^Sign in/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(canvas.getByRole("button", { name: "Use a different email" })).toBeDisabled();
    await expect(args.onError).not.toHaveBeenCalled();
  },
});

export const InvalidCode = meta.story({
  args: { verifyCode: fn<SignInPanelProps["verifyCode"]>(async () => false) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    const code = await canvas.findByRole("textbox", { name: /Sign-in code/ });
    await userEvent.type(code, "000000");
    await userEvent.click(canvas.getByRole("button", { name: /^Sign in/ }));
    await expect(await canvas.findByText("That code is incorrect or has expired.")).toBeVisible();
    await expect(code).toBeInvalid();
    await expect(code).toHaveFocus();
    await expect(args.onError).not.toHaveBeenCalled();
    await userEvent.type(code, "1");
    await expect(canvas.queryByText("That code is incorrect or has expired.")).toBeNull();
  },
});

export const DifferentEmail = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Use a different email" }));
    const field = canvas.getByRole("textbox", { name: /Email/ });
    await expect(field).toHaveValue(email);
    await expect(field).toHaveFocus();
  },
});

export const SendFailure = meta.story({
  args: {
    sendEmail: fn<SignInPanelProps["sendEmail"]>(async () => {
      throw new Error("Network unavailable");
    }),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await expect(args.onError).toHaveBeenCalledWith(
      "Could not send the sign-in email. Please try again.",
    );
    await expect(canvas.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: /Email/ })).toHaveValue(email);
  },
});

export const RateLimited = meta.story({
  args: { sendEmail: fn<SignInPanelProps["sendEmail"]>(async () => "rate-limited") },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: /Email/ }), email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await expect(args.onError).toHaveBeenCalledWith(
      "You've asked for a few emails already. Please wait a moment and try again.",
    );
    await expect(canvas.getByRole("heading", { name: "Sign in" })).toBeVisible();
  },
});

export const GithubRedirecting = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sign in with GitHub" }));
    await expect(args.signInWithGithub).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("button", { name: /Sign in with GitHub/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(canvas.getByRole("button", { name: "Continue with email" })).toBeDisabled();
  },
});

const verifyLink = fn<NonNullable<SignInPanelProps["verifyLink"]>>(async () => true);

export const LinkOpened = meta.story({
  args: { verifyLink },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("heading", { name: "Finish signing in" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled();
    // Opening the link alone must not use it, as mail scanners open links too.
    await expect(args.verifyLink).not.toHaveBeenCalled();
  },
});

export const SignedInWithLink = meta.story({
  args: { verifyLink },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await expect(args.verifyLink).toHaveBeenCalledOnce();
    await expect(canvas.getByRole("button", { name: /^Continue/ })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(canvas.getByRole("button", { name: "Sign in another way" })).toBeDisabled();
    await expect(args.onError).not.toHaveBeenCalled();
  },
});

export const ExpiredLink = meta.story({
  args: { verifyLink: fn<NonNullable<SignInPanelProps["verifyLink"]>>(async () => false) },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "That sign-in link has expired or has already been used. Please sign in again.",
    );
    const field = canvas.getByRole("textbox", { name: /Email/ });
    await expect(field).toHaveFocus();
    await expect(args.onError).not.toHaveBeenCalled();
    // A new email replaces the expired link, so going back must not report it again.
    await userEvent.type(field, email);
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Use a different email" }));
    await expect(canvas.getByRole("textbox", { name: /Email/ })).toHaveFocus();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
  },
});

export const LinkFailure = meta.story({
  args: {
    verifyLink: fn<NonNullable<SignInPanelProps["verifyLink"]>>(async () => {
      throw new Error("Network unavailable");
    }),
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    await expect(args.onError).toHaveBeenCalledWith("Could not sign in. Please try again.");
    await expect(canvas.getByRole("heading", { name: "Finish signing in" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled();
  },
});

export const LinkOtherMethod = meta.story({
  args: { verifyLink },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sign in another way" }));
    await expect(canvas.getByRole("textbox", { name: /Email/ })).toHaveFocus();
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument();
    await expect(args.verifyLink).not.toHaveBeenCalled();
  },
});
