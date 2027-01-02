import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "animate-shimmer rounded-xl bg-[linear-gradient(100deg,var(--mute)_20%,var(--rule)_45%,var(--mute)_70%)] bg-size-[220%_100%]",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
