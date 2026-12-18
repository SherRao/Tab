import type { Metadata } from "next";
import { connection } from "next/server";
import { getAnnouncedReleases } from "@/lib/queries";
import AppFrame from "@/components/layout/app-frame";
import { ReleaseList } from "@/components/releases/release-list";
import { meta } from "@/content/en/meta";
import { whatsNew } from "@/content/en/whats-new";

export const metadata: Metadata = meta.whatsNew;

/** Public: anyone, signed in or not, can read what changed in Tab. */
export default async function WhatsNewPage() {
  // Read the database per request, never at build time.
  await connection();
  const releases = await getAnnouncedReleases();
  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <h1 className="display text-4xl sm:text-5xl">{whatsNew.heading}</h1>
      <p className="mt-2 text-stone-500">{whatsNew.intro}</p>
      <ReleaseList releases={releases} />
    </AppFrame>
  );
}
