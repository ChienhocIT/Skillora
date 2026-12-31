import Link from "next/link";

import { StarMark } from "@/components/art";
import { cn } from "@/lib/utils";

const sizes = {
  sm: { mark: "w-7 sm:w-8", text: "text-[21px] sm:text-2xl" },
  md: { mark: "w-9 xl:w-10", text: "text-[25px] xl:text-[28px]" },
  lg: { mark: "w-12", text: "text-[34px]" },
};

export function BrandLogo({ size = "md", href, className }: { size?: keyof typeof sizes; href?: string; className?: string }) {
  const content = (
    <>
      <StarMark
        className={cn(
          sizes[size].mark,
          "transition-[rotate] duration-500 ease-pop group-hover/logo:rotate-[72deg]",
        )}
      />
      <span className={cn("font-extrabold leading-none tracking-[-0.065em] text-foreground", sizes[size].text)}>
        Skill
        <span className="relative isolate after:absolute after:inset-[64%_-6%_-6%] after:-z-1 after:-rotate-4 after:rounded-[74%_14%_62%_25%] after:bg-gold dark:after:bg-[#a37a00]">
          ora
        </span>
      </span>
    </>
  );
  const classes = cn("group/logo inline-flex shrink-0 -rotate-2 items-center gap-1.5 whitespace-nowrap rounded-xl", className);

  return href ? (
    <Link href={href} className={classes} aria-label="Skillora home">
      {content}
    </Link>
  ) : (
    <span className={classes}>{content}</span>
  );
}
