"use client";

import type { ComponentProps } from "react";
import { ArrowDown } from "lucide-react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Conversation({ className, ...props }: ComponentProps<typeof StickToBottom>) {
  return (
    <StickToBottom className={cn("relative flex-1 overflow-y-hidden", className)} initial="instant" resize="smooth" role="log" {...props} />
  );
}

export function ConversationContent({ className, ...props }: ComponentProps<typeof StickToBottom.Content>) {
  return <StickToBottom.Content className={cn("flex flex-col gap-6 p-4", className)} {...props} />;
}

export function ConversationScrollButton() {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) return null;
  return (
    <Button
      type="button"
      size="icon"
      aria-label="Jump to the latest message"
      className="absolute bottom-4 left-1/2 -translate-x-1/2"
      onClick={() => scrollToBottom()}
    >
      <ArrowDown aria-hidden="true" />
    </Button>
  );
}
