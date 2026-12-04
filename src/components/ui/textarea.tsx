import * as React from "react";

import { cn } from "@/lib/utils";

// Based on shadcn/ui's Textarea, in the same toy style as Input.
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-24 w-full min-w-0 rounded-small border-ink bg-surface px-4 py-3 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-55",
        "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "aria-invalid:border-urgent",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
