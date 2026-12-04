import { CheckIcon } from "lucide-react";
import Link from "next/link";

import { AuthScreen } from "@/components/auth-screen";
import { Button } from "@/components/ui/button";
import { he } from "@/strings/he";

export default function WelcomePage() {
  return (
    <AuthScreen title={he.welcome.tagline}>
      <ul className="flex flex-col gap-3">
        {he.welcome.points.map((point) => (
          <li key={point} className="flex items-center gap-3 text-[15px] font-semibold">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-free">
              <CheckIcon className="size-4" strokeWidth={2.8} aria-hidden />
            </span>
            {point}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3">
        <Button asChild size="lg">
          <Link href="/login">{he.welcome.login}</Link>
        </Button>
        <Button asChild variant="surface" size="lg">
          <Link href="/signup">{he.welcome.signup}</Link>
        </Button>
      </div>
      <p className="text-[13px] text-muted-foreground">{he.welcome.inviteHint}</p>
    </AuthScreen>
  );
}
