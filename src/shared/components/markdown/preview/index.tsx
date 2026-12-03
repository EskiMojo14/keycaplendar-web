import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";
import Markdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { Checkbox } from "#/shared/components/checkbox";

import * as copy from "./copy";

const previewBem = BEMHelper("markdown-preview");
const remarkPlugins = [remarkGfm];
const taskCheckboxClassName = previewBem({ element: "task-checkbox" }).className;
const markdownComponents: Components = {
  input({ type, checked, disabled }) {
    if (type !== "checkbox") {
      return <input type={type} checked={checked} disabled={disabled} />;
    }

    return (
      <Checkbox
        aria-label={copy.taskCompletion}
        checked={checked}
        className={taskCheckboxClassName}
        disabled={disabled}
      />
    );
  },
};

export interface MarkdownPreviewProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "dangerouslySetInnerHTML"
> {
  value: string;
}

export function MarkdownPreview({ value, className, ...props }: MarkdownPreviewProps) {
  return (
    <div {...props} {...previewBem({ extra: className })}>
      <Markdown components={markdownComponents} remarkPlugins={remarkPlugins} skipHtml>
        {value}
      </Markdown>
    </div>
  );
}
