import type { ReactNode } from "react";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";

/**
 * App chrome and the page's `<main>` column. The header, content, and footer
 * share one `width` class so they line up; `className` adds page padding.
 */
export default function AppFrame({
  width = "max-w-2xl",
  className,
  children,
}: {
  width?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader width={width} />
      <main className={`mx-auto w-full ${width} flex-1 px-6 pt-8 ${className}`}>{children}</main>
      <SiteFooter width={width} />
    </>
  );
}
