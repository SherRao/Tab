import type { Metadata, ResolvingMetadata } from "next";
import { fill, fillPlural, type PluralForms } from "@/content/format";
import { formatEventDates } from "./event-dates";
import { getEventPreviewByToken } from "./queries";

/** Copy from `content/en/meta` shared by every page under `/e/[token]`. */
type EventMetadataCopy = { missing: string; people: PluralForms };

/**
 * `generateMetadata` for a page under `/e/[token]`: `template` filled with the tab's
 * name (`{eventName}`), plus a link preview of the tab's name, date, number of
 * people, and currency. Chat apps cache previews and show them to a whole
 * channel, so never add money or anyone's name. A token matching no tab gets
 * the `missing` title and the site's own preview.
 */
export function eventPageMetadata(template: string, copy: EventMetadataCopy) {
  return async (
    { params }: { params: Promise<{ token: string }> },
    parent: ResolvingMetadata,
  ): Promise<Metadata> => {
    const { token } = await params;
    const preview = await getEventPreviewByToken(token);
    if (!preview) return { title: copy.missing };

    const { name, currency, participantCount } = preview;
    const description = [
      formatEventDates(preview, { withYear: true }),
      fillPlural(participantCount, copy.people),
      currency,
    ]
      .filter(Boolean)
      .join(" · ");
    // A page's `openGraph` replaces the root one, so carry over its site name
    // and image.
    const { openGraph } = await parent;
    return {
      title: fill(template, { eventName: name }),
      description,
      openGraph: {
        type: "website",
        siteName: openGraph?.siteName,
        images: openGraph?.images,
        title: name,
        description,
      },
    };
  };
}
