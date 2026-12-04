// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

// Ports of the end-to-end servers (playwright.config.ts starts them).
export const WEB_PORT = 3100;
export const API_PORT = 8100;
export const E2E_WEB = `http://localhost:${WEB_PORT}`;
export const E2E_API = `http://127.0.0.1:${API_PORT}`;
