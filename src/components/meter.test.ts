// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { describe, expect, it } from "vitest";

import { dialReading } from "./meter";

describe("the meter dial's window", () => {
  it("shows minutes below 100, and hours and minutes from 100 up", () => {
    expect(dialReading(0)).toBe("0");
    expect(dialReading(42)).toBe("42");
    expect(dialReading(99)).toBe("99");
    expect(dialReading(100)).toBe("1:40");
    expect(dialReading(125)).toBe("2:05");
    expect(dialReading(720)).toBe("12:00");
  });

  it("never shows a negative time", () => {
    expect(dialReading(-5)).toBe("0");
  });
});
