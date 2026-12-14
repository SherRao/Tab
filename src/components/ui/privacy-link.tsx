import Link from "next/link";
import { common } from "@/content/en/common";

/** Footer link to the privacy page, styled like the feedback links beside it. */
export function PrivacyLink() {
  return (
    <Link
      href="/privacy"
      className="label-mono text-stone-500 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground focus-visible:text-foreground focus-visible:decoration-foreground"
    >
      {common.nav.privacy}
    </Link>
  );
}
