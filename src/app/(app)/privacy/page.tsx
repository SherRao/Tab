import type { Metadata } from "next";
import AppFrame from "@/components/layout/app-frame";
import { SectionHeading } from "@/components/ui/section-heading";
import { feedbackUrls } from "@/lib/feedback";
import { meta } from "@/content/en/meta";
import { privacy } from "@/content/en/privacy";

export const metadata: Metadata = meta.privacy;

export default function PrivacyPage() {
  return (
    <AppFrame className="pb-20">
      <h1 className="display text-4xl sm:text-5xl">{privacy.heading}</h1>
      <p className="label-mono mt-3 text-stone-500">{privacy.updated}</p>
      <p className="mt-6 text-lg leading-relaxed text-stone-600">{privacy.intro}</p>

      {privacy.sections.map((section) => (
        <section key={section.heading} className="mt-10">
          <SectionHeading>{section.heading}</SectionHeading>
          <div className="mt-4 space-y-3 leading-relaxed text-stone-700">
            {section.paragraphs?.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {section.items && (
              <ul className="list-disc space-y-2 pl-5">
                {section.items.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )}
            {section.link && (
              <p>
                <a
                  href={feedbackUrls.bug}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground"
                >
                  {section.link}
                </a>
              </p>
            )}
          </div>
        </section>
      ))}
    </AppFrame>
  );
}
