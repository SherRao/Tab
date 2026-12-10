import { CHROME_WIDTH } from "@/components/layout/app-frame";
import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter() {
  return (
    <footer className={`mx-auto flex w-full ${CHROME_WIDTH} items-center justify-end px-6 pb-8`}>
      <ReleaseTag />
    </footer>
  );
}
