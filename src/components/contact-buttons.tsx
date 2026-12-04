// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

import { MessageCircleIcon, MessageSquareTextIcon, PhoneIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Schemas } from "@/lib/api/client";
import { contactLinks } from "@/lib/bookings";
import { he } from "@/strings/he";

type Contact = Schemas["ContactOut"];

/**
 * The other side of a booking (design 6.1): a first name and, while the
 * booking is open, WhatsApp, SMS and call buttons with the cost note.
 */
export function ContactButtons({ role, contacts }: { role: string; contacts: Contact[] }) {
  if (contacts.length === 0) return null;
  const withPhone = contacts.some((c) => c.phone);
  return (
    <div className="flex flex-col gap-2.5">
      {contacts.map((contact, index) => {
        const name = contact.first_name ?? he.contact.noName;
        const links = contact.phone ? contactLinks(contact.phone) : null;
        return (
          <div key={index} className="flex flex-col gap-2">
            <p className="text-[15px]">
              <span className="text-muted-foreground">{role}: </span>
              <span className="font-semibold">{name}</span>
            </p>
            {links && (
              <div className="grid grid-cols-3 gap-2">
                <ContactLink href={links.whatsapp} label={he.contact.label(he.contact.whatsapp, name)} external>
                  <MessageCircleIcon strokeWidth={2.4} aria-hidden />
                  {he.contact.whatsapp}
                </ContactLink>
                <ContactLink href={links.sms} label={he.contact.label(he.contact.sms, name)}>
                  <MessageSquareTextIcon strokeWidth={2.4} aria-hidden />
                  {he.contact.sms}
                </ContactLink>
                <ContactLink href={links.tel} label={he.contact.label(he.contact.call, name)}>
                  <PhoneIcon strokeWidth={2.4} aria-hidden />
                  {he.contact.call}
                </ContactLink>
              </div>
            )}
          </div>
        );
      })}
      {withPhone && <p className="text-[13px] text-muted-foreground">{he.contact.note}</p>}
    </div>
  );
}

function ContactLink({
  href,
  label,
  external = false,
  children,
}: {
  href: string;
  label: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button asChild variant="surface" className="px-2 text-[14px]">
      <a
        href={href}
        aria-label={label}
        className="no-underline"
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    </Button>
  );
}
