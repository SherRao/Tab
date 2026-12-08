import type { FrameWidth } from "@/components/layout/app-frame";
import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter({ width }: { width: FrameWidth }) {
  return (
    <footer className={`mx-auto flex w-full ${width} items-center justify-end px-6 pb-8`}>
      <ReleaseTag />
    </footer>
  );
}
