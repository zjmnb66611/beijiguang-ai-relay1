import * as React from "react";
import { cn } from "@/lib/utils";

export const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "rounded-[var(--radius)] border border-white/[.08] bg-card/70 text-card-foreground shadow-panel backdrop-blur-2xl",
      className,
    )}
    {...props}
  />
));
Card.displayName = "Card";
