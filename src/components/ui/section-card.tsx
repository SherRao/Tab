import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/section-heading";

/** Paper surface for a dashboard section: a ruled heading and a padded body. */
export function SectionCard({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  return (
    <section className="paper-card mt-6 p-5 sm:p-6">
      <SectionHeading>{heading}</SectionHeading>
      <div className="mt-4">{children}</div>
    </section>
  );
}
