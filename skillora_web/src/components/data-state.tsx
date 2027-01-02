import { Mascot, type Character, type MascotMood } from "@/components/art";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="grid gap-6" role="status" aria-label="Loading">
      <div className="space-y-3">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {Array.from({ length: Math.min(rows, 3) }).map((_, index) => (
          <Skeleton key={index} className="h-28" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={`row-${index}`} className="h-12" />
      ))}
    </div>
  );
}

/** A centred message with a mascot: empty lists, errors, missing pages and access problems. */
export function StateCard({
  who = "pencil",
  mood = "happy",
  title,
  message,
  action,
  role,
  bare = false,
  as: Heading = "h3",
}: {
  who?: Character;
  mood?: MascotMood;
  title: string;
  message: React.ReactNode;
  action?: React.ReactNode;
  role?: "alert";
  bare?: boolean;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <div
      role={role}
      className={cn("mx-auto flex w-full max-w-[680px] flex-col items-center px-5 py-8 text-center", !bare && "sticker sm:px-12 sm:py-10")}
    >
      <Mascot who={who} mood={mood} className="w-40 sm:w-44" />
      <Heading className="mt-4 text-[1.45rem] leading-tight font-extrabold sm:text-3xl">{title}</Heading>
      <p className="mt-3 max-w-md leading-7 text-pretty text-muted-foreground [overflow-wrap:anywhere]">{message}</p>
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <StateCard
      role="alert"
      who="owl"
      mood="sad"
      title={title}
      message={message ?? "Please try again in a moment."}
      action={
        onRetry ? (
          <Button type="button" onClick={onRetry}>
            Retry
          </Button>
        ) : null
      }
    />
  );
}

export function EmptyState({
  title,
  message,
  action,
  who = "owl",
  mood = "thinking",
  bare,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
  who?: Character;
  mood?: MascotMood;
  bare?: boolean;
}) {
  return <StateCard who={who} mood={mood} title={title} message={message} action={action} bare={bare} />;
}
