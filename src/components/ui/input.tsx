import * as React from "react";

import { cn } from "@/lib/utils";

// Based on shadcn/ui's Input, in the toy style. 48px high (design 11.1).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-small border-ink bg-surface px-4 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-55",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "aria-invalid:border-urgent",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
