import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl items-center justify-end px-6 pb-8">
      <ReleaseTag />
    </footer>
  );
}
