import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("box-border flex flex-col gap-2 rounded-xl border border-solid border-border bg-card p-4 text-card-foreground", className)}
      {...props}
    />
  );
}
