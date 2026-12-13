import { CHROME_WIDTH } from "@/components/layout/app-frame";
import { FeedbackLinks } from "@/components/ui/feedback-links";
import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter() {
  return (
    <footer
      className={`mx-auto flex w-full ${CHROME_WIDTH} items-center justify-between gap-4 px-6 pb-8`}
    >
      <FeedbackLinks />
      <ReleaseTag />
    </footer>
  );
}
