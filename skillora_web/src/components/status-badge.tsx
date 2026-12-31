import { Badge } from "@/components/ui/badge";

const variantByStatus: Record<string, React.ComponentProps<typeof Badge>["variant"]> = {
  ACTIVE: "mint",
  COMPLETED: "mint",
  PUBLISHED: "mint",
  APPROVED: "mint",
  PAID: "mint",
  GRADED: "mint",
  REVIEWING: "default",
  PENDING: "default",
  REQUESTED: "default",
  SUBMITTED: "sky",
  SUSPENDED: "destructive",
  REJECTED: "destructive",
  FAILED: "destructive",
  BANNED: "destructive",
  DELETED: "destructive",
};

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const value = status ?? "UNKNOWN";
  return (
    <Badge variant={variantByStatus[value] ?? "secondary"} className={className}>
      {value}
    </Badge>
  );
}
