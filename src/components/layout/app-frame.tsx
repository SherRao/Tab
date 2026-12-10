import type { ReactNode } from "react";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";

/** Content-column widths in use. Literal classes so Tailwind picks them up. */
export type FrameWidth = "max-w-xl" | "max-w-2xl" | "max-w-6xl";

/** The header and footer span this on every page, whatever the content column. */
export const CHROME_WIDTH = "max-w-6xl";

/**
 * App chrome and the page's `<main>` column. The header and footer always sit
 * at `CHROME_WIDTH` so they never shift between pages; `width` sets only the
 * content column, and `className` adds page padding.
 */
export default function AppFrame({
  width = "max-w-2xl",
  className,
  showNewTab = true,
  children,
}: {
  width?: FrameWidth;
  className: string;
  /** Hide the header's "New tab" button, on the page that already is one. */
  showNewTab?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader showNewTab={showNewTab} />
      <main className={`mx-auto w-full ${width} flex-1 px-6 pt-8 ${className}`}>{children}</main>
      <SiteFooter />
    </>
  );
}
