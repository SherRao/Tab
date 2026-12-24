"use client";

import { CopyButton } from "@/components/ui/copy-button";
import { common } from "@/content/en/common";

export default function CopyLinkButton({ path }: { path: string }) {
  return <CopyButton getText={() => `${window.location.origin}${path}`} labels={common.copyLink} />;
}
