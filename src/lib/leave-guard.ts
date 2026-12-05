// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { useEffect } from "react";

// One screen at a time can hold work that isn't saved (CR-15). Read on a click, not
// rendered, so a module variable is enough.
let question: string | null = null;

/** The question to ask before leaving the screen, or null when nothing would be lost. */
export function leaveQuestion(): string | null {
  return question;
}

/**
 * While `ask` is set, closing or reloading the tab warns, and the admin's links
 * (ManageShell) ask it before moving on.
 */
export function useLeaveGuard(ask: string | null): void {
  useEffect(() => {
    if (!ask) return;
    question = ask;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      question = null;
      window.removeEventListener("beforeunload", warn);
    };
  }, [ask]);
}
