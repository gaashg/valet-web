// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * Where an arrow key moves the choice in a radio group (CR-25), or null for a key
 * that doesn't. Right to left: the left arrow goes to the next option, the right
 * arrow to the previous one; down and up do the same, and both ends wrap around.
 * Home and End go to the first and the last.
 */
export function radioStep(key: string, index: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return (index + 1) % count;
    case "ArrowRight":
    case "ArrowUp":
      return (index - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
