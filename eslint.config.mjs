// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Hebrew letters and marks (U+0590–U+05FF).
const HEBREW = "/[\\u0590-\\u05FF]/";
// Tailwind classes for a physical side, where RTL needs a logical one (ps-, pe-, start-,
// end-, text-start). left-1/2 with -translate-x-1/2 only centres, so it is allowed.
const PHYSICAL_SIDE = "/(^|[\\s:])(-?(left|right|ml|mr|pl|pr)-(?!1.2)|text-(left|right)(\\s|$))/";

const HEBREW_MESSAGE = "Hebrew text goes in src/strings/he.ts (CR-36).";
const SIDE_MESSAGE = "Use a logical side (ps-, pe-, ms-, me-, start-, end-, text-start, text-end), not left or right (CR-36).";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/lib/api/schema.d.ts",
    // Playwright's output: traces of a failed run hold minified browser code.
    "test-results/**",
    "playwright-report/**",
  ]),
  {
    // The app's own conventions (CLAUDE.md), so they don't come back (CR-36).
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/strings/**", "src/test/**", "src/**/*.test.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: `JSXText[value=${HEBREW}]`, message: HEBREW_MESSAGE },
        { selector: `Literal[value=${HEBREW}]`, message: HEBREW_MESSAGE },
        { selector: `TemplateElement[value.raw=${HEBREW}]`, message: HEBREW_MESSAGE },
        { selector: `Literal[value=${PHYSICAL_SIDE}]`, message: SIDE_MESSAGE },
        { selector: `TemplateElement[value.raw=${PHYSICAL_SIDE}]`, message: SIDE_MESSAGE },
      ],
    },
  },
]);
