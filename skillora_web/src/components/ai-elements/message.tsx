"use client";

import { memo } from "react";
import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import { mermaid } from "@streamdown/mermaid";
import { Streamdown } from "streamdown";
// Without this the math plugin prints each formula twice.
import "katex/dist/katex.min.css";

const plugins = { cjk, code, math, mermaid };

/** An assistant reply: Markdown with code, formulas and diagrams. */
export const MessageResponse = memo(function MessageResponse({ children }: { children: string }) {
  return (
    <Streamdown className="size-full leading-7 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0" plugins={plugins}>
      {children}
    </Streamdown>
  );
});
