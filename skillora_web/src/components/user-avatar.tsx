import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function initials(name?: string | null) {
  return (name?.trim() || "Skillora")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const colors = ["bg-[#cdb8ff]", "bg-gold", "bg-[#8cf1c8]"];

export function UserAvatar({ name, src, className }: { name?: string | null; src?: string | null; className?: string }) {
  return (
    <Avatar className={cn(colors[(name?.length ?? 0) % colors.length], className)}>
      <AvatarImage src={src ?? undefined} alt="" />
      <AvatarFallback className="text-[length:inherit]">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
