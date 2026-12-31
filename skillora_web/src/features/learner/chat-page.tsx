"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Copy, History, Plus } from "lucide-react";
import { toast } from "sonner";

import { Mascot } from "@/components/art";
import { AppShell } from "@/components/app-shell";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { MessageResponse } from "@/components/ai-elements/message";
import { ErrorState } from "@/components/data-state";
import { PageHeader } from "@/components/page-header";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { authApi, chatApi, courseApi, emptyPage } from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import type { ChatAskRequest, ChatConversation, ChatMessage, PageResponse, User } from "@/lib/types";
import { cn } from "@/lib/utils";

const CONVERSATION_PAGE_SIZE = 20;
const MESSAGE_PAGE_SIZE = 80;

function numberParam(value: string | null) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function conversationLabel(conversation: ChatConversation) {
  return conversation.title?.trim() || conversation.courseTitle || `Conversation #${conversation.id}`;
}

function promptSuggestions(user?: User, courseTitle?: string | null) {
  if (user?.roles?.includes("ADMIN")) {
    return [
      "Review this course for approval readiness.",
      "List learner-facing risks I should check before approving.",
      "Summarize curriculum quality and missing pieces.",
    ];
  }
  if (user?.roles?.includes("INSTRUCTOR")) {
    return [
      "Draft a clear lesson outline for this course.",
      "Suggest quiz questions with answer options.",
      "Improve this assignment brief for learners.",
    ];
  }
  if (courseTitle) {
    return [
      `Create a study plan for ${courseTitle}.`,
      "Explain the hardest concepts in this course.",
      "Quiz me on the next lesson in simple steps.",
    ];
  }
  return [
    "Help me choose what to learn next.",
    "Explain a concept from my course in simple terms.",
    "Create a 30-minute study plan for today.",
  ];
}

/** Messages come oldest first. A long conversation needs its last two pages, not its first one. */
async function latestMessages(conversationId: number): Promise<ChatMessage[]> {
  const load = (page: number) => chatApi.messages(conversationId, { page, size: MESSAGE_PAGE_SIZE });
  const first = await load(0);
  if (first.totalPages <= 1) return first.content;
  const last = await load(first.totalPages - 1);
  const previous = first.totalPages === 2 ? first : await load(first.totalPages - 2);
  return [...previous.content, ...last.content];
}

export function ChatPage() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const requestedCourseId = numberParam(searchParams.get("courseId"));

  const [activeId, setActiveId] = React.useState<number | null>(() => numberParam(searchParams.get("conversationId")) ?? null);
  const [conversationPage, setConversationPage] = React.useState(0);
  const [draft, setDraft] = React.useState(() => searchParams.get("prompt") ?? "");
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const { data: user } = useQuery({ queryKey: queryKeys.me, queryFn: () => authApi.me(), retry: false });
  const filters = { page: conversationPage, size: CONVERSATION_PAGE_SIZE };
  const conversations = useQuery({
    queryKey: queryKeys.chatConversations(filters),
    queryFn: () => chatApi.conversations(filters),
  });
  const messages = useQuery({
    queryKey: queryKeys.chatMessages(activeId ?? 0),
    queryFn: () => latestMessages(activeId!),
    enabled: activeId !== null,
  });

  const active = conversations.data?.content.find((conversation) => conversation.id === activeId);
  const courseId = activeId === null ? requestedCourseId : undefined;
  const course = useQuery({
    queryKey: queryKeys.course(requestedCourseId ?? 0),
    queryFn: () => courseApi.getById(requestedCourseId!),
    enabled: Boolean(requestedCourseId) && activeId === null,
    retry: false,
  });
  const courseTitle = activeId === null ? course.data?.title : active?.courseTitle;

  const send = useMutation({
    mutationFn: (body: ChatAskRequest) => chatApi.ask(body),
    onMutate: () => setDraft(""),
    onSuccess: (response, body) => {
      queryClient.setQueryData<ChatMessage[]>(queryKeys.chatMessages(response.conversationId), (current = []) => {
        const known = new Set(current.map((message) => message.id));
        return [...current, ...[response.userMessage, response.assistantMessage].filter((message) => !known.has(message.id))];
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.chatConversationsRoot });
      // Follow a new conversation, unless the person opened another one while waiting.
      setActiveId((current) => (current === (body.conversationId ?? null) ? response.conversationId : current));
    },
    // Nothing is lost: the text goes back into the box.
    onError: (_, body) => setDraft((current) => current || body.message),
  });
  const pendingHere = send.isPending && (send.variables.conversationId ?? null) === activeId;

  function handleSend() {
    const message = draft.trim();
    if (!message || send.isPending) return;
    send.mutate(activeId ? { message, conversationId: activeId } : { message, courseId });
  }

  function open(id: number | null) {
    setActiveId(id);
    setHistoryOpen(false);
    send.reset();
  }

  async function copyMessage(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Copied");
    } catch {
      toast.error("Your browser blocked copying. Select the text instead.");
    }
  }

  const history = (
    <ConversationList
      page={conversations.data}
      isLoading={conversations.isLoading}
      error={conversations.error}
      onRetry={() => conversations.refetch()}
      activeId={activeId}
      onOpen={open}
      onPageChange={setConversationPage}
    />
  );
  const list = activeId === null ? [] : (messages.data ?? []);
  const empty = !pendingHere && !messages.isLoading && !messages.isError && list.length === 0;

  return (
    <AppShell>
      <PageHeader
        title="Skillora AI Assistant"
        description="Ask about a lesson, a quiz or a whole course."
        actions={
          <>
            <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="lg:hidden">
                  <History aria-hidden="true" /> Conversations
                </Button>
              </SheetTrigger>
              <SheetContent className="w-[min(22rem,calc(100vw-2rem))]">
                <SheetHeader>
                  <SheetTitle>Conversations</SheetTitle>
                  <SheetDescription>Open one to carry on.</SheetDescription>
                </SheetHeader>
                {history}
              </SheetContent>
            </Sheet>
            <Button onClick={() => open(null)}>
              <Plus aria-hidden="true" strokeWidth={3} /> New chat
            </Button>
          </>
        }
      />

      <div className="sticker grid h-[calc(100dvh-20.5rem)] min-h-[34rem] overflow-hidden lg:grid-cols-[minmax(210px,0.42fr)_1fr]">
        <aside aria-label="Conversations" className="flex min-h-0 flex-col border-r-[1.7px] border-dashed bg-muted/50 p-4 max-lg:hidden">
          <h2 className="mb-3 text-lg font-extrabold">Conversations</h2>
          {history}
        </aside>

        <section aria-label="Chat" className="flex min-h-0 min-w-0 flex-col">
          {active || courseTitle ? (
            <div className="border-b-[1.7px] border-dashed px-5 py-3">
              {active ? <h2 className="truncate text-base font-extrabold">{conversationLabel(active)}</h2> : null}
              {courseTitle ? <p className="truncate text-[13px] text-muted-foreground">About {courseTitle}</p> : null}
            </div>
          ) : null}

          <Conversation className="min-h-0">
            <ConversationContent className="px-4 py-6 sm:px-6">
              {messages.isLoading ? (
                <>
                  <Skeleton className="ml-auto h-12 w-1/2" />
                  <Skeleton className="h-28 w-4/5" />
                </>
              ) : null}
              {messages.isError ? <ErrorState message={messages.error.message} onRetry={() => messages.refetch()} /> : null}
              {empty ? (
                <div className="m-auto grid max-w-lg justify-items-center gap-3 text-center lg:gap-4 lg:py-4">
                  <Mascot who="owl" mood="happy" className="w-24 lg:w-36" />
                  <h2 className="text-2xl font-extrabold">What are you stuck on?</h2>
                  <div className="grid w-full gap-2.5">
                    {promptSuggestions(user, courseTitle).map((suggestion) => (
                      <Button key={suggestion} variant="outline" className="h-auto min-h-11 w-full justify-start py-2.5 text-left whitespace-normal" onClick={() => setDraft(suggestion)}>
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
              {list.map((message) => (
                <ChatBubble key={message.id} message={message} onCopy={copyMessage} />
              ))}
              {pendingHere ? (
                <>
                  <ChatBubble message={{ id: -1, role: "USER", content: send.variables.message }} />
                  <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
                    <Mascot who="owl" mood="thinking" className="w-14" />
                    Thinking...
                  </div>
                </>
              ) : null}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <form
            className="grid gap-2.5 p-4 pt-0 sm:px-6 sm:pb-5"
            onSubmit={(event) => {
              event.preventDefault();
              handleSend();
            }}
          >
            {send.isError ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                Not sent: {send.error.message} Your message is still in the box.
              </p>
            ) : null}
            <div className="flex items-end gap-2 rounded-2xl border-2 border-stroke bg-card p-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring">
              <Textarea
                aria-label="Your message"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  // Enter also confirms a word in Vietnamese, Chinese and Japanese keyboards.
                  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  handleSend();
                }}
                rows={1}
                placeholder="Ask Skillora AI about a lesson, course, quiz, assignment, or review..."
                className="field-sizing-content max-h-40 min-h-11 resize-none border-0 bg-transparent py-2.5 shadow-none focus-visible:outline-none"
              />
              <Button type="submit" size="icon" aria-label="Send" disabled={!draft.trim() || send.isPending}>
                <ArrowUp aria-hidden="true" strokeWidth={3} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">AI can be wrong. Check the important parts yourself.</p>
          </form>
        </section>
      </div>
    </AppShell>
  );
}

function ConversationList({
  page = emptyPage<ChatConversation>(),
  isLoading,
  error,
  onRetry,
  activeId,
  onOpen,
  onPageChange,
}: {
  page?: PageResponse<ChatConversation>;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  activeId: number | null;
  onOpen: (id: number) => void;
  onPageChange: (page: number) => void;
}) {
  const [filter, setFilter] = React.useState("");
  const term = filter.trim().toLowerCase();
  const shown = page.content.filter((item) => `${conversationLabel(item)} ${item.courseTitle ?? ""}`.toLowerCase().includes(term));

  if (isLoading) return <Skeleton className="h-40" />;
  if (error) {
    return (
      <div className="grid justify-items-start gap-3 text-sm">
        <p>{error.message}</p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (!page.content.length) return <p className="text-sm leading-6 text-muted-foreground">Your chats are kept here, so you can come back to an answer.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Input aria-label="Filter conversations" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter this list..." />
      <ul className="grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto p-1">
        {shown.map((conversation) => (
          <li key={conversation.id}>
            <button
              type="button"
              aria-current={activeId === conversation.id ? "page" : undefined}
              onClick={() => onOpen(conversation.id)}
              className="nav-item w-full text-left"
            >
              <span className="min-w-0">
                <span className="line-clamp-2 leading-snug">{conversationLabel(conversation)}</span>
                <span className="block text-xs font-medium opacity-80">{formatRelativeTime(conversation.updatedAt)}</span>
              </span>
            </button>
          </li>
        ))}
        {!shown.length ? <li className="px-3 text-sm text-muted-foreground">Nothing matches.</li> : null}
      </ul>
      <Pager page={page} onPageChange={onPageChange} />
    </div>
  );
}

function ChatBubble({ message, onCopy }: { message: ChatMessage; onCopy?: (content: string) => void }) {
  const mine = message.role?.toUpperCase() === "USER";
  return (
    <div className={cn("grid max-w-[min(46rem,94%)] gap-1.5", mine ? "ml-auto justify-items-end" : "justify-items-start")}>
      <div
        className={cn(
          "min-w-0 max-w-full overflow-hidden px-4.5 py-3 text-[15px] leading-7 [overflow-wrap:anywhere]",
          mine ? "rounded-[18px_18px_3px_18px] bg-note text-coal" : "rounded-[18px_18px_18px_3px] bg-muted",
        )}
      >
        <span className="sr-only">{mine ? "You said:" : "Skillora AI said:"}</span>
        {mine ? <p className="whitespace-pre-wrap">{message.content}</p> : <MessageResponse>{message.content}</MessageResponse>}
      </div>
      <div className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
        {message.createdAt ? <span>{formatRelativeTime(message.createdAt)}</span> : null}
        {!mine && onCopy ? (
          <Button variant="ghost" size="icon-sm" aria-label="Copy this answer" onClick={() => onCopy(message.content)}>
            <Copy aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
