import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/section-heading";

/** Paper surface for a dashboard section: a ruled heading and a padded body. */
export function SectionCard({
  id,
  heading,
  children,
}: {
  /** Lets a link scroll to this card. */
  id?: string;
  heading: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="paper-card mt-6 p-5 sm:p-6">
      <SectionHeading>{heading}</SectionHeading>
      <div className="mt-4">{children}</div>
    </section>
  );
}
