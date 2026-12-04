import { CircleAlertIcon, CircleCheckIcon, InfoIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const tones = {
  info: { className: "bg-chip", Icon: InfoIcon },
  success: { className: "bg-free", Icon: CircleCheckIcon },
  error: { className: "bg-surface text-urgent", Icon: CircleAlertIcon },
} as const;

/** A boxed message. The icon backs up the colour (design 11.3). */
export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
  className?: string;
}) {
  const { className: toneClass, Icon } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-2 rounded-small border-ink p-3 text-[15px] font-semibold", toneClass, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={2.6} aria-hidden />
      <div className="text-foreground">{children}</div>
    </div>
  );
}
