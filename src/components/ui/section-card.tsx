import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/section-heading";

/** Paper surface for a dashboard section: a ruled heading and a padded body. */
export function SectionCard({
  heading,
  children,
  className = "",
}: {
  heading: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`paper-card mt-6 p-5 sm:p-6 ${className}`.trim()}>
      <SectionHeading>{heading}</SectionHeading>
      <div className="mt-4">{children}</div>
    </section>
  );
}
