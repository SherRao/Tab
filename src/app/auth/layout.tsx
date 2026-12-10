import type { ReactNode } from "react";
import SiteHeader from "@/components/layout/site-header";
import SiteFooter from "@/components/layout/site-footer";

/** The shared chrome for the sign-in flow, without a link back to sign in. */
export default function SignInFlowLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader showSignIn={false} />
      {children}
      <SiteFooter />
    </>
  );
}
