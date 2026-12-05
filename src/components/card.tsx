// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * A titled box on a screen: one section, named by its heading. The heading's level
 * follows the screen's outline (CR-24): 2 under the screen's h1, 3 under an h2.
 */
export function Card({ title, level, children }: { title: string; level: 2 | 3; children: React.ReactNode }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="flex flex-col gap-3 rounded-card border-ink bg-surface px-4 py-3.5 shadow-hard-md" aria-label={title}>
      <Heading className="text-[17px] font-bold">{title}</Heading>
      {children}
    </section>
  );
}
