import { releaseAnchor } from "@/lib/notifications";
import { formatTimestampDay, SERVER_TIME_ZONE } from "@/lib/timestamps";
import { EmptyState } from "@/components/ui/empty-state";
import { releaseNotes } from "@/content/en/releases";
import { whatsNew } from "@/content/en/whats-new";

/**
 * Announced releases, newest first, each with the day it was announced, its
 * headline, and its sentences. A release whose notes were removed is left
 * out. Each one has an anchor a notification can open at.
 */
export function ReleaseList({
  releases,
}: {
  releases: ReadonlyArray<{ version: string; announcedAt: Date }>;
}) {
  const shown = releases.flatMap((release) => {
    const note = releaseNotes[release.version];
    return note ? [{ ...release, note }] : [];
  });
  if (shown.length === 0) return <EmptyState message={whatsNew.empty} />;
  return (
    <ol className="mt-8 space-y-6">
      {shown.map(({ version, announcedAt, note }) => {
        const anchor = releaseAnchor(version);
        return (
          <li key={version}>
            <section
              id={anchor}
              aria-labelledby={`${anchor}-heading`}
              className="paper-card scroll-mt-24 p-5 sm:p-6"
            >
              <time dateTime={announcedAt.toISOString()} className="label-mono text-stone-500">
                {formatTimestampDay(announcedAt, SERVER_TIME_ZONE)}
              </time>
              <h2 id={`${anchor}-heading`} className="mt-2 text-xl font-medium break-words">
                {note.headline}
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed break-words text-stone-700">
                {note.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          </li>
        );
      })}
    </ol>
  );
}
