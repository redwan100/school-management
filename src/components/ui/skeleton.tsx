import * as React from "react";
import { cn } from "cn";

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "relative overflow-hidden rounded-lg bg-muted/80 skeleton-shimmer",
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
