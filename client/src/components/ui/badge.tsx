import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  // Base styles including your padding
  "group/badge inline-flex min-h-6 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent !px-4 !py-1.5 text-[10px] font-bold tracking-wide uppercase whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary: "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive: "bg-destructive/10 text-destructive [a]:hover:bg-destructive/20",
        outline: "border-border text-foreground [a]:hover:bg-muted",
        ghost: "hover:bg-muted hover:text-muted-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        gold: "bg-gold-glow text-gold-20 border-cinema-border-gold",
        success: "bg-cinema-success-bg text-cinema-success",
        warning: "bg-cinema-warning-bg text-cinema-warning",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends useRender.ComponentProps<"span">,
  VariantProps<typeof badgeVariants> { }

function Badge({
  className,
  variant,
  render,
  ...props
}: BadgeProps) {
  // 1. Compute the classes first
  const mergedClassName = cn(badgeVariants({ variant }), className);

  // 2. Pass them into useRender
  return useRender({
    defaultTagName: "span",
    props: mergeProps(
      {
        className: mergedClassName,
      },
      props
    ),
    render,
    state: {
      variant,
    },
  })
}

export { Badge, badgeVariants }