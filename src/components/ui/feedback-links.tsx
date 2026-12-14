import { common } from "@/content/en/common";
import { feedbackUrls } from "@/lib/feedback";

/** The look of every text link in the footers. */
export const FOOTER_LINK =
  "label-mono text-stone-500 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground focus-visible:text-foreground focus-visible:decoration-foreground";

const LINKS = [
  { href: feedbackUrls.bug, label: common.feedback.reportBug },
  { href: feedbackUrls.feature, label: common.feedback.requestFeature },
];

/** Footer links to the GitHub bug-report and feature-request forms. */
export function FeedbackLinks() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4">
      {LINKS.map(({ href, label }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${FOOTER_LINK} inline-flex items-center gap-1`}
        >
          {label}
          {/* Arrow leaving to the top right: opens another site in a new tab. */}
          <svg
            aria-hidden
            viewBox="0 0 10 10"
            className="size-2.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 8 8 2M3.5 2H8v4.5" />
          </svg>
        </a>
      ))}
    </div>
  );
}
