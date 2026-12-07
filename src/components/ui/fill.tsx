import { Fragment, type ReactNode } from "react";
import { fillParts } from "@/content/format";

/**
 * Render a content template whose `{slots}` hold markup (names in <strong>,
 * amounts in a mono span), keeping the sentence itself in content.
 */
export function Fill({
  template,
  values,
}: {
  template: string;
  values: Record<string, ReactNode>;
}) {
  return (
    <>
      {fillParts(template, values).map((part, i) => (
        <Fragment key={i}>{part}</Fragment>
      ))}
    </>
  );
}
