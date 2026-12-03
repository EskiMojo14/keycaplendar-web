import type { ComponentPropsWithRef } from "react";
import BEMHelper from "react-bem-helper";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const previewBem = BEMHelper("markdown-preview");
const remarkPlugins = [remarkGfm];

export interface MarkdownPreviewProps extends Omit<
  ComponentPropsWithRef<"div">,
  "children" | "dangerouslySetInnerHTML"
> {
  value: string;
}

export function MarkdownPreview({ value, className, ...props }: MarkdownPreviewProps) {
  return (
    <div {...props} {...previewBem({ extra: className })}>
      <Markdown remarkPlugins={remarkPlugins} skipHtml>
        {value}
      </Markdown>
    </div>
  );
}
