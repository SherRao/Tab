import { ReleaseTag } from "@/components/ui/release-tag";

export default function SiteFooter({ width = "max-w-2xl" }: { width?: string }) {
  return (
    <footer className={`mx-auto flex w-full ${width} items-center justify-end px-6 pb-8`}>
      <ReleaseTag />
    </footer>
  );
}
