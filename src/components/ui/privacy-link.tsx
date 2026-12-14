import Link from "next/link";
import { FOOTER_LINK } from "@/components/ui/feedback-links";
import { common } from "@/content/en/common";

/** Footer link to the privacy page. */
export function PrivacyLink() {
  return (
    <Link href="/privacy" className={FOOTER_LINK}>
      {common.nav.privacy}
    </Link>
  );
}
