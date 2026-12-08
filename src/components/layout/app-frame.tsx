import type { ReactNode } from "react";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";

/**
 * App chrome around a page. Pass the same `width` class the page's `<main>`
 * uses so the header wordmark and footer line up with the content column.
 */
export default function AppFrame({
  width = "max-w-2xl",
  children,
}: {
  width?: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader width={width} />
      {children}
      <SiteFooter width={width} />
    </>
  );
}
