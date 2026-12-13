// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { useOnline } from "@/lib/online";
import { cn } from "@/lib/utils";

// Based on shadcn/ui's Button, restyled as a toy key (design 11.3): a 3px ink
// border and a hard shadow that disappears when pressed. Every size is at
// least 48px high (design 11.1). The focus ring is the global :focus-visible rule.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 border-ink font-semibold whitespace-nowrap transition-[transform,box-shadow] duration-75 select-none active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground",
        free: "bg-free text-free-foreground",
        urgent: "bg-urgent text-urgent-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        // White on white cards: the ticket theme, which has no outlines, keeps a thin one here.
        surface: "bg-surface text-foreground flat:border-2",
        // Ink text: blue text is below 4.5:1 on the sky background. The underline keeps the theme's link colour.
        link: "h-auto min-h-12 border-0 bg-transparent px-1 text-foreground underline decoration-(--link-line) decoration-2 underline-offset-4 shadow-none active:translate-y-0",
      },
      size: {
        default: "h-12 rounded-small px-5 text-[15px] shadow-hard-sm",
        lg: "h-16 rounded-button px-6 text-[21px] font-bold shadow-hard-lg",
        icon: "size-12 rounded-small shadow-hard-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

function Button({
  className,
  variant = "primary",
  size = "default",
  asChild = false,
  needsNetwork,
  disabled,
  title,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /**
     * Off while the browser is offline (design 12.4, CR-29); the offline banner
     * says why. On by default for a form's submit button.
     */
    needsNetwork?: boolean;
  }) {
  const online = useOnline();
  const offline = (needsNetwork ?? props.type === "submit") && !online;
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || offline ? true : disabled}
      // An icon has no text: its name shows as a tooltip under a mouse pointer.
      title={title ?? (size === "icon" ? props["aria-label"] : undefined)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
