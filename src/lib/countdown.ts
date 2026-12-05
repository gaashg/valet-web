// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

export type Countdown = {
  /** Stop the clock for a reason ("pointer", "focus", "hidden"). */
  hold(reason: string): void;
  /** Drop a reason; the clock runs again once none is left. */
  release(reason: string): void;
  /** Stop for good, without calling `onDone`. */
  cancel(): void;
};

/**
 * Calls `onDone` after `ms` of running time. Held time doesn't count, so a toast
 * that is pointed at, focused or on a hidden page waits for the person (CR-22).
 */
export function countdown(ms: number, onDone: () => void): Countdown {
  let left = ms;
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let over = false;
  const holds = new Set<string>();

  function run() {
    if (over || timer || holds.size > 0) return;
    startedAt = Date.now();
    timer = setTimeout(() => {
      timer = null;
      over = true;
      onDone();
    }, left);
  }

  function stop() {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    left = Math.max(0, left - (Date.now() - startedAt));
  }

  run();
  return {
    hold(reason) {
      holds.add(reason);
      stop();
    },
    release(reason) {
      holds.delete(reason);
      run();
    },
    cancel() {
      stop();
      over = true;
    },
  };
}
