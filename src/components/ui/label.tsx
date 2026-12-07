import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Simple form label (shadcn/ui look, no Radix dependency needed).
 */
function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn(
        "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
        className
      )}
      {...props}
    />
  );
}

export { Label };
