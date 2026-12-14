import { CHROME_WIDTH } from "@/components/layout/app-frame";
import { PrivacyLink } from "@/components/ui/privacy-link";
import { FeedbackLinks } from "@/components/ui/feedback-links";
import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter() {
  return (
    <footer
      className={`mx-auto flex w-full ${CHROME_WIDTH} items-center justify-between gap-4 px-6 pb-8`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4">
        <FeedbackLinks />
        <PrivacyLink />
      </div>
      <ReleaseTag />
    </footer>
  );
}
