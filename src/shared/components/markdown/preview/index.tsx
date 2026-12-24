import BEMHelper from "react-bem-helper";
import Markdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { Checkbox } from "#/shared/components/checkbox";
import { MarkdownBody } from "#/shared/components/markdown/body";
import type { MarkdownBodyProps } from "#/shared/components/markdown/body";

import * as copy from "./copy";

// The checkbox belongs to the body block, which styles the lists containing it.
const bodyBem = BEMHelper("markdown-body");
const remarkPlugins = [remarkGfm];
const markdownComponents: Components = {
  input({ type, checked, disabled }) {
    if (type !== "checkbox") {
      return <input type={type} checked={checked} disabled={disabled} />;
    }

    return (
      <Checkbox
        {...bodyBem({ element: "task-checkbox" })}
        aria-label={copy.taskCompletion}
        checked={checked}
        disabled={disabled}
      />
    );
  },
};

export interface MarkdownPreviewProps extends Omit<
  MarkdownBodyProps,
  "children" | "dangerouslySetInnerHTML"
> {
  value: string;
}

export function MarkdownPreview({ value, ...props }: MarkdownPreviewProps) {
  return (
    <MarkdownBody {...props}>
      <Markdown components={markdownComponents} remarkPlugins={remarkPlugins} skipHtml>
        {value}
      </Markdown>
    </MarkdownBody>
  );
}
