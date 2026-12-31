import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[var(--radius-button)] border-2 border-transparent text-sm font-extrabold tracking-[-0.012em] whitespace-nowrap transition-[translate,scale,box-shadow,background-color] duration-150 select-none hover:-translate-y-0.5 active:translate-y-0.5 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "-rotate-[0.7deg] border-stroke bg-gold text-coal shadow-stamp-sm hover:bg-gold-soft active:shadow-none",
        ink: "border-coal bg-coal text-white shadow-[0_0_0_3px_#fff,2px_6px_0_1px_#1e1b2e] hover:bg-[#35304f] active:shadow-none",
        outline:
          "border-stroke bg-card text-foreground shadow-press hover:bg-muted active:shadow-none aria-expanded:bg-muted",
        secondary:
          "border-stroke bg-lilac-soft text-plum shadow-press hover:bg-lilac-mid active:shadow-none",
        ghost:
          "hover:bg-muted aria-expanded:bg-muted",
        destructive:
          "border-stroke bg-blush text-berry shadow-press hover:bg-[#ffc9c3] active:shadow-none",
        link: "text-foreground underline decoration-gold decoration-[3px] underline-offset-4 hover:translate-y-0 hover:decoration-coral",
      },
      size: {
        default:
          "h-11 gap-2 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-7 gap-1 rounded-[var(--radius-button)] px-2.5 text-xs in-data-[slot=button-group]:rounded-none has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 rounded-[var(--radius-button)] px-3 text-[0.82rem] in-data-[slot=button-group]:rounded-none has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2.5 px-6 text-base has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-11 rounded-full",
        "icon-xs":
          "size-7 rounded-full in-data-[slot=button-group]:rounded-none [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-9 rounded-full in-data-[slot=button-group]:rounded-none",
        "icon-lg": "size-12 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
