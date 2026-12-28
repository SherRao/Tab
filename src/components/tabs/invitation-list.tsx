import Link from "next/link";
import { SectionHeading } from "@/components/ui/section-heading";
import { tabs } from "@/content/en/tabs";

const copy = tabs.invitations;

/** Tabs waiting for the viewer's answer, by name only: no amounts until they join. */
export function InvitationList({
  invitations,
}: {
  invitations: { name: string; shareToken: string }[];
}) {
  if (invitations.length === 0) return null;

  return (
    <section className="mt-12">
      <SectionHeading>{copy.heading}</SectionHeading>
      <p className="mt-3 text-sm text-stone-500">{copy.hint}</p>
      <ul className="divide-y divide-dashed divide-foreground/10">
        {invitations.map(({ name, shareToken }) => (
          <li key={shareToken}>
            <Link
              href={`/e/${shareToken}`}
              className="group flex items-baseline justify-between gap-3 py-3.5"
            >
              <span className="truncate font-medium transition-colors group-hover:text-accent-strong">
                {name}
              </span>
              <span
                aria-hidden="true"
                className="label-mono inline-block shrink-0 text-stone-500 transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
