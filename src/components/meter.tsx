// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { cn } from "@/lib/utils";

/**
 * The "מדחן" theme's parts (docs/mockups/home-meter.html): the parking meter's dial
 * on the active card, and the curb stripes under home's two buttons.
 */

const MAX_MINUTES = 120;
const CENTRE = 60;

/** A point on the dial, `angle` degrees counter-clockwise from 3 o'clock. */
function polar(angle: number, radius: number): [number, number] {
  const rad = (angle * Math.PI) / 180;
  return [round(CENTRE + radius * Math.cos(rad)), round(CENTRE - radius * Math.sin(rad))];
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 0 minutes is at 7 o'clock and 120 at 5 o'clock, 2° a minute. */
function angleOf(minutes: number): number {
  return 210 - 2 * Math.min(Math.max(minutes, 0), MAX_MINUTES);
}

/** The number in the dial's window: minutes, or hours and minutes from 100 up. */
export function dialReading(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  if (m < 100) return String(m);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

const TICKS = Array.from({ length: 13 }, (_, i) => {
  const angle = angleOf(i * 10);
  const major = i % 3 === 0;
  return { outer: polar(angle, 48), inner: polar(angle, major ? 39 : 43), major };
});

const LABELS = [
  { text: "0", x: 34, y: 78 },
  { text: "30", x: 35, y: 47 },
  { text: "60", x: 60, y: 33 },
  { text: "90", x: 85, y: 47 },
  { text: "120", x: 85, y: 78 },
];

/**
 * The meter's dial: a needle on 0–120 minutes (pinned at 120 above it) and the
 * time left in its window. The first 15 minutes are red. `label` is the time left
 * in words, for screen readers.
 */
export function MeterDial({ minutes, label, className }: { minutes: number; label: string; className?: string }) {
  const angle = angleOf(minutes);
  const [tipX, tipY] = polar(angle, 44);
  const [tailX, tailY] = polar(angle + 180, 8);
  const [arcFromX, arcFromY] = polar(angleOf(0), 48);
  const [arcToX, arcToY] = polar(angleOf(15), 48);
  const reading = dialReading(minutes);
  const windowWidth = Math.max(34, reading.length * 7.5 + 6);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 120 120"
      direction="ltr"
      className={cn("size-[132px] shrink-0", className)}
    >
      <circle cx={CENTRE} cy={CENTRE} r={59} className="fill-dial-rim" />
      <circle cx={CENTRE} cy={CENTRE} r={57} className="fill-dial-bezel" />
      <circle cx={CENTRE} cy={CENTRE} r={52} className="fill-dial-face" />
      <path
        d={`M${arcFromX} ${arcFromY} A48 48 0 0 1 ${arcToX} ${arcToY}`}
        fill="none"
        strokeWidth={5}
        className="stroke-urgent"
      />
      <g strokeLinecap="round" className="stroke-ink">
        {TICKS.map(({ outer, inner, major }) => (
          <line
            key={`${outer[0]},${outer[1]}`}
            x1={outer[0]}
            y1={outer[1]}
            x2={inner[0]}
            y2={inner[1]}
            strokeWidth={major ? 2.5 : 1.5}
          />
        ))}
      </g>
      <g className="font-dial fill-ink font-bold" textAnchor="middle">
        {LABELS.map(({ text, x, y }) => (
          <text key={text} x={x} y={y} fontSize={8}>
            {text}
          </text>
        ))}
      </g>
      <rect x={CENTRE - windowWidth / 2} y={80} width={windowWidth} height={16} rx={2} className="fill-ink" />
      <text x={CENTRE} y={92} fontSize={12} textAnchor="middle" className="font-dial fill-surface font-bold">
        {reading}
      </text>
      <line x1={tailX} y1={tailY} x2={tipX} y2={tipY} strokeWidth={3} strokeLinecap="round" className="stroke-urgent" />
      <circle cx={CENTRE} cy={CENTRE} r={5} className="fill-ink" />
    </svg>
  );
}

/** The curb stripes along the bottom of one of home's two buttons, in the meter theme only. */
export function Curb({ tone }: { tone: "blue" | "red" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute inset-x-0 bottom-0 hidden h-2.5 border-t-2 border-t-ink meter:block",
        tone === "blue" ? "curb-blue" : "curb-red",
      )}
    />
  );
}
